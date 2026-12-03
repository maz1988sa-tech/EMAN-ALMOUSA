-- ٠٠٤٥ — نسخةٌ احتياطيّة يوميّة تلقائيّة تحلّ محلّ سابقتها (الفحص الشامل، ٤ ديسمبر ٢٠٢٦).
--
-- كانت النسخ كلُّها بيد المديرة (آخرها ١٤ نوفمبر)، وصورُ الخدمات خارجها: لا تنسخها اللقطة
-- ولا زرُّ النسخ. فصار:
--
-- ١) اللقطة تحمل بيانَ ملفّاتها: مفتاح `files` = { اسم الدلو: [مسارات] } — إيصالات الحجوزات
--    و`service-media` (فيديو الخدمة وصورة غلافها). زرّ النسخ والنسخة اليوميّة كلاهما يقرأ
--    البيان ولا يعرف الدلاء بأسمائها، فدلوٌ جديد يدخل هنا يُنسخ في الاثنين بلا سطرٍ في
--    الصفحة ولا في الدالّة. والحارس `snapshot_coverage.sql` يُسقط دلوًا لم يدخل البيان ولم
--    يُذكر في استثنائه — كما يُسقط الجدول.
--
-- ٢) اللقطة تُؤخذ بمفتاح الخدمة أيضًا (`auth.role() = 'service_role'`) لا بالمديرة وحدها،
--    فتأخذها دالّة الحافة `daily-backup` بلا جلسة. والمجهول والمسجَّل غير المديرة كما كانا:
--    ‎42501.
--
-- ٣) cron يوقظ الدالّة كلَّ يومٍ ٠٠:٠٠ UTC (الثالثة فجرًا بتوقيت الرياض) عبر
--    `run_daily_backup()`، ومعه مفتاحٌ عشوائيّ وُلد هنا في الخزنة (`daily_backup_key`) لا
--    يُكتب في المستودع ولا يُقرأ إلّا بمفتاح الخدمة. والدالّة تسأل `backup_key_ok()` قبل
--    أيّ شيء، فنداؤها من الخارج بلا المفتاح ‎401 بلا عمل.
--
-- الدالّة تنسخ الملفّات أوّلًا ثمّ ترفع اللقطة `snapshots/<الوقت>-daily.json`، فوجودُ اللقطة
-- يعني أنّ ملفّاتها سبقتها. ولا تحذف اليوميّة السابقة إلّا إن اكتملت الجديدة بلا ملفٍّ فائت؛
-- وإلّا بقيت السابقة إلى غدٍ مكتمل. ولا تمسّ نسخةً يدويّة ولا `-auto` أبدًا.
--
-- عند نسخ المنصّة لمشروع Supabase آخر: عنوان الدالّة في `run_daily_backup()` هو عنوان هذا
-- المشروع — يُبدَّل بعنوان المشروع الجديد قبل التطبيق.

do $do$
declare v_src text; v_new text;
begin
  select pg_get_functiondef(p.oid) into v_src
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'admin_snapshot';
  if v_src is null then raise exception 'admin_snapshot غير موجودة'; end if;

  -- ١) الحارس: المديرة أو مفتاح الخدمة.
  v_new := replace(v_src,
    E'  if not public.is_admin() then\n    raise exception ''not authorised'' using errcode = ''42501'';',
    E'  if not (public.is_admin() or coalesce(auth.role(), '''') = ''service_role'') then\n    raise exception ''not authorised'' using errcode = ''42501'';');
  if v_new = v_src then raise exception 'لم يُعثر على حارس اللقطة'; end if;
  v_src := v_new;

  -- ٢) بيان الملفّات بعد آخر جدول.
  v_new := replace(v_src,
    E'    ''receipt_scans'',      coalesce((select jsonb_agg(to_jsonb(x) - ''raw_text'' order by x.scanned_at) from public.receipt_scans x), ''[]''::jsonb)\n  ) into v;',
    E'    ''receipt_scans'',      coalesce((select jsonb_agg(to_jsonb(x) - ''raw_text'' order by x.scanned_at) from public.receipt_scans x), ''[]''::jsonb),\n'
    || E'    ''files'', jsonb_build_object(\n'
    || E'      ''receipts'',      coalesce((select jsonb_agg(f.p order by f.p) from (select distinct b.receipt_path as p from public.bookings b where b.receipt_path is not null) f), ''[]''::jsonb),\n'
    || E'      ''service-media'', coalesce((select jsonb_agg(f.p order by f.p) from (select s.media_path as p from public.services s where s.media_path is not null union select s.poster_path from public.services s where s.poster_path is not null) f), ''[]''::jsonb))\n'
    || E'  ) into v;');
  if v_new = v_src then raise exception 'لم يُعثر على سطر receipt_scans في اللقطة'; end if;
  v_src := v_new;

  -- ٣) عدّاد الوسائط بجوار عدّاد الإيصالات.
  v_new := replace(v_src,
    E'    ''receipts'', (select count(*) from public.bookings where receipt_path is not null)));',
    E'    ''receipts'', (select count(*) from public.bookings where receipt_path is not null),\n    ''media'', jsonb_array_length(v->''files''->''service-media'')));');
  if v_new = v_src then raise exception 'لم يُعثر على عدّاد الإيصالات'; end if;
  execute v_new;
end $do$;
revoke all on function public.admin_snapshot() from public, anon;
grant execute on function public.admin_snapshot() to authenticated, service_role;

-- ٤) مفتاح النداء: يولد مرّةً هنا ولا يُطبع.
do $do$
begin
  if not exists (select 1 from vault.secrets where name = 'daily_backup_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'daily_backup_key',
      'يرسله cron إلى دالّة daily-backup (٠٠٤٥). لا يُقرأ إلّا بمفتاح الخدمة.');
  end if;
end $do$;

create or replace function public.backup_key_ok(p_key text)
returns boolean language sql stable security definer
set search_path to 'vault', 'public', 'pg_temp' as $fn$
  select coalesce(length(p_key), 0) >= 32 and exists (
    select 1 from vault.decrypted_secrets where name = 'daily_backup_key' and decrypted_secret = p_key);
$fn$;
revoke all on function public.backup_key_ok(text) from public, anon, authenticated;
grant execute on function public.backup_key_ok(text) to service_role;

create or replace function public.run_daily_backup()
returns bigint language plpgsql security definer
set search_path to 'public', 'pg_temp' as $fn$
declare v_key text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'daily_backup_key' limit 1;
  if v_key is null then raise exception 'daily_backup_key غير موجود في الخزنة'; end if;
  return net.http_post(
    url     := 'https://fontnwbgomjuezwgbzqd.supabase.co/functions/v1/daily-backup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-backup-key', v_key),
    body    := jsonb_build_object('source', 'cron'),
    timeout_milliseconds := 120000);
end $fn$;
revoke all on function public.run_daily_backup() from public, anon, authenticated, service_role;

-- ٥) كلَّ يومٍ ٠٠:٠٠ UTC = ٠٣:٠٠ الرياض. cron.schedule باسمٍ يستبدل المهمّة إن وُجدت.
select cron.schedule('daily-backup', '0 0 * * *', 'select public.run_daily_backup();');
