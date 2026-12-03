-- هل بقي في القاعدة بابٌ مفتوحٌ للزائر لم نقصده؟ (الفحص الشامل، ٠٠٤٤ و٠٠٤٦)
--
-- وُجد في ٤ ديسمبر ٢٠٢٦ أنّ العرض `public_settings` يقبل الكتابة بالمفتاح العامّ المكتوب في الصفحة
-- (الآيبان واسم المستفيد ورقم واتساب وإيقاف الحجز)، وأنّ صور الإيصالات تُقرأ لأيّ مسجَّل، وأنّ
-- دوالَّ لا يناديها المتصفّح مفتوحةٌ له. لم يكشفها فحصٌ لأنّ أحدًا لم يسأل السؤال. فهذا يسأله
-- كلَّ مرّة، من فهرس القاعدة نفسه لا من قائمةٍ تتخلّف:
--
--   ١) لا عرضَ في public يكتب فيه المجهول أو المسجَّل — العرض البسيط قابلٌ للتحديث تلقائيًّا،
--      ومالكه يتخطّى RLS، فمنحُ الكتابة عليه كتابةٌ على جدوله.
--   ٢) لا جدولَ في public بلا RLS.
--   ٣) لا دالّةَ مالكة (security definer) يناديها المجهول إلّا المعدودة أدناه بسببها. دالّةٌ
--      جديدة تُفتح للمجهول تُسقط الفحص حتى تُذكر هنا أو تُسحب. (`hi_*` لتطبيقٍ آخر يشارك المشروع.)
--      **والعكس**: كلُّ دالّةٍ في القائمة موجودةٌ ومفتوحةٌ للمجهول — فإقفالٌ عامٌّ يومًا لا يعطّل
--      الحجز صامتًا، واسمٌ بلا دالّةٍ قائمةٌ تخلّفت.
--   ٤) سياسات الإيصالات والنسخ: القراءة والحذف للمديرة وحدها، والرفع من العميلة في pending/ وحده
--      — **وموجود**: بلا سياسة الرفع لا تصل صورة إيصال.
--   ٥) الدلوان الخاصّان خاصّان: receipts وbackups.
--   ٦) دوالّ النسخة اليوميّة: المفتاح لمفتاح الخدمة وحده، والإيقاظ لـ cron وحده.
--
-- قراءةٌ فقط، فيُشغَّل على الحيّ متى شئت:
--   psql "$DB_URL" -f supabase/tests/security_grants.sql
-- أو من لوحة Supabase ← SQL Editor. الرسالة الأخيرة هي النتيجة: «ROLLBACK_OK security_grants ok=N bad=0».

do $do$
declare
  /* ما يناديه المتصفّح عن قصد، وكلُّه مالكٌ يحرس نفسه:
     الحجز ومواعيده: available_slots · days_with_availability · open_days_ahead · create_booking
     والعربون والإيصال: deposit_needed · check_receipt (حكمٌ بعربون السلّة لا بمبلغٍ حرّ)
     والموقع: check_location · والإعدادات العامّة: get_public_settings
     وبطاقة الموعد: get_booking_by_token · request_cancel (برمز الحجز العشوائيّ)
     والعائدة: is_returning_client (يحدّه returning_checks) · وعدّ الزوّار: track_visit · track_ping · track_booked */
  allowed text[] := array[
    'available_slots', 'days_with_availability', 'open_days_ahead', 'create_booking',
    'deposit_needed', 'check_receipt', 'check_location', 'get_public_settings',
    'get_booking_by_token', 'request_cancel', 'is_returning_client',
    'track_visit', 'track_ping', 'track_booked'];
  v text; r_ok int; r_bad int; r_names text;
begin
  create temp table _r(ok boolean, name text) on commit drop;

  -- ١) العروض
  insert into _r
  select not (has_table_privilege(g, c.oid, 'INSERT') or has_table_privilege(g, c.oid, 'UPDATE')
              or has_table_privilege(g, c.oid, 'DELETE') or has_table_privilege(g, c.oid, 'TRUNCATE')),
         'العرض ' || c.relname || ' لا يكتب فيه ' || g
    from pg_class c, unnest(array['anon', 'authenticated']) g
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm');
  insert into _r values (exists (select 1 from pg_class where relnamespace = 'public'::regnamespace
                                   and relname = 'public_settings')
                         and has_table_privilege('anon', 'public.public_settings', 'SELECT'),
                         'والعرض public_settings يُقرأ (احتياط getPublicSettings)');

  -- ٢) RLS
  insert into _r
  select c.relrowsecurity, 'RLS على ' || c.relname
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p');

  -- ٣) الدوالّ المالكة المفتوحة للمجهول
  select string_agg(p.proname, ', ' order by p.proname) into v
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and has_function_privilege('anon', p.oid, 'execute')
     and p.proname not like 'hi\_%'
     and not (p.proname = any(allowed));
  insert into _r values (v is null, 'لا دالّة مالكة للمجهول خارج القائمة [' || coalesce(v, 'لا شيء') || ']');
  insert into _r
  select not has_function_privilege('anon', p.oid, 'execute'), p.proname || ' مقفلةٌ عن المجهول'
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('schedule_auto_messages', 'wa_params', 'render_template', 'admin_create_group',
                       'admin_reschedule_auto', 'receipt_state', 'admin_snapshot',
                       'admin_restore_snapshot', 'backup_key_ok', 'run_daily_backup');
  -- والعكس: ما تناديه صفحة الحجز يبقى لها
  insert into _r
  select exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
                   and p.proname = a and has_function_privilege('anon', p.oid, 'execute')),
         a || ' مفتوحةٌ لصفحة الحجز'
    from unnest(allowed) a;

  -- ٤) سياسات التخزين
  insert into _r
  select coalesce(qual, '') like '%is_admin()%', 'سياسة «' || policyname || '» للمديرة وحدها'
    from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and cmd in ('SELECT', 'DELETE', 'UPDATE', 'ALL')
     and coalesce(qual, '') ~ 'bucket_id = ''(receipts|backups)''';
  insert into _r
  select coalesce(with_check, '') like '%is_admin()%' or coalesce(with_check, '') like '%''pending/%',
         'سياسة «' || policyname || '»: رفعٌ للمديرة أو في pending/ وحده'
    from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and cmd = 'INSERT'
     and coalesce(with_check, '') ~ 'bucket_id = ''(receipts|backups)''';
  insert into _r values ((select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects'
                            and coalesce(qual, '') || coalesce(with_check, '') ~ 'bucket_id = ''receipts''') >= 3,
                         'سياسات الإيصالات موجودة');
  insert into _r values (exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                                   and cmd = 'INSERT' and roles && array['anon', 'public']::name[]
                                   and coalesce(with_check, '') ~ 'bucket_id = ''receipts'''
                                   and coalesce(with_check, '') like '%''pending/%'),
                         'العميلة ترفع إيصالها في pending/');

  -- ٥) الدلاء الخاصّة
  insert into _r
  select not b.public, 'الدلو ' || b.id || ' خاصّ'
    from storage.buckets b where b.id in ('receipts', 'backups');

  -- ٦) النسخة اليوميّة
  insert into _r values (has_function_privilege('service_role', 'public.backup_key_ok(text)', 'execute')
                         and not has_function_privilege('authenticated', 'public.backup_key_ok(text)', 'execute'),
                         'backup_key_ok لمفتاح الخدمة وحده');
  insert into _r values (not has_function_privilege('service_role', 'public.run_daily_backup()', 'execute')
                         and not has_function_privilege('authenticated', 'public.run_daily_backup()', 'execute'),
                         'run_daily_backup لـ cron وحده');
  insert into _r values (has_function_privilege('service_role', 'public.admin_snapshot()', 'execute'),
                         'اللقطة تُؤخذ بمفتاح الخدمة');

  select count(*) filter (where ok), count(*) filter (where not ok),
         coalesce(string_agg(name, ' | ') filter (where not ok), '')
    into r_ok, r_bad, r_names from _r;
  raise exception 'ROLLBACK_OK security_grants ok=% bad=% %', r_ok, r_bad, r_names;
end $do$;
