-- هل تحمل النسخة الاحتياطية كلَّ جدول؟
--
-- السؤال ليس «هل كتبنا الجداول الصحيحة يومها» بل «هل بقيت صحيحة بعد أن
-- نما المخطّط». قائمةٌ مكتوبة باليد تتخلّف صامتةً: أُضيفت الرسائل ثمّ
-- الطابور ثمّ الزوّار، وبقيت اللقطة على ستّة جداول — ونسخةٌ تُطمئن وهي
-- ناقصة أسوأ من لا نسخة.
--
-- فهذا الفحص يقارن مفاتيح اللقطة بجداول المخطّط نفسه. جدولٌ جديد لا
-- يدخل اللقطة ولا يُذكر في قائمة الاستثناء أدناه يُسقط الفحص. والدلاء
-- كذلك منذ ٠٠٤٥: دلوٌ لا يدخل بيان الملفّات `files` ولا استثناءه يُسقطه،
-- وملفٌّ في البيان غائبٌ عن دلوه يُسمّى.
--
--   psql "$DB_URL" -f supabase/tests/snapshot_coverage.sql
--
-- أو من لوحة Supabase ← SQL Editor. الرسالة الأخيرة هي النتيجة، وهي
-- استثناءٌ يُرجع المعاملة فلا يبقى أثر.

do $do$
declare
  uid uuid;
  snap jsonb;
  t text;
  uncovered text[] := '{}';
  stale text[] := '{}';
  leaked text[] := '{}';

  /* ما يبقى خارج اللقطة عن قصد، ومعه سببه:
     `admins` جدولُ صلاحية لا بيانات، ونسخةٌ تُسرَّب فتُعيد منح الوصول (0021_snapshot_all.sql).
     `returning_checks` عدّادُ دقائق يدور على نفسه بلا هويّة، لا يُستعاد منه شيء (0040_returning_client.sql). */
  excluded text[] := array['admins', 'returning_checks'];

  /* والدلاء كالجداول (٠٠٤٥): كلُّ دلوٍ في المشروع إمّا في بيان الملفّات `files` وإمّا هنا بسببه.
     `backups` دلو النسخ نفسه — نسخُه داخل نفسه دورانٌ بلا فائدة.
     `handover-photos` لتطبيقٍ آخر يشارك المشروع (`handover`)، ليس من المنصّة ولا يُنسخ معها. */
  excluded_buckets text[] := array['backups', 'handover-photos'];
  b text;
  unlisted text[] := '{}';
  missing text[] := '{}';
begin
  select user_id into uid from public.admins limit 1;
  if uid is null then
    raise exception 'ROLLBACK_OK لا مديرَ في الجدول، فلا يمكن أخذ اللقطة';
  end if;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid)::text, true);
  snap := public.admin_snapshot();
  perform set_config('role', 'postgres', true);

  -- ١) كلُّ جدولٍ في المخطّط: إمّا في اللقطة وإمّا في الاستثناء.
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
     order by 1
  loop
    if not (snap ? t) and not (t = any(excluded)) then
      uncovered := uncovered || t;
    end if;
  end loop;

  -- ٢) ولا مفتاحَ في اللقطة لجدولٍ لم يعد موجودًا.
  for t in select k from jsonb_object_keys(snap) k loop
    if t not in ('version', 'taken_at', 'counts', 'settings', 'files')
       and not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                        where n.nspname = 'public' and c.relkind = 'r' and c.relname = t)
    then stale := stale || t;
    end if;
  end loop;

  -- ٣) ولا يخرج ما قُرِّر ألّا يخرج.
  if snap::text like '%raw_text%' then leaked := leaked || 'raw_text'; end if;
  if snap ? 'admins'             then leaked := leaked || 'admins';   end if;

  -- ٤) ولكلّ جدولٍ في اللقطة عدّادٌ يُعرَض، وإلّا حُفظ ولم يُذكر.
  for t in select k from jsonb_object_keys(snap) k loop
    if t not in ('version', 'taken_at', 'counts', 'settings', 'files',
                 'availability_rules', 'date_overrides')
       and not (snap->'counts' ? t)
    then stale := stale || ('بلا عدّاد:' || t);
    end if;
  end loop;

  -- ٥) كلُّ دلوٍ: إمّا في بيان الملفّات وإمّا في استثنائه. دلوٌ جديد لا يُنسى صامتًا.
  for b in select id from storage.buckets order by 1 loop
    if not (coalesce(snap->'files', '{}'::jsonb) ? b) and not (b = any(excluded_buckets)) then
      unlisted := unlisted || b;
    end if;
  end loop;

  -- ٦) والبيان صادق: إيصالُ كلّ حجز، ووسائطُ كلّ خدمة، وكلُّ ملفٍّ فيه موجودٌ في دلوه.
  if jsonb_typeof(snap->'files'->'receipts') is distinct from 'array'
     or jsonb_array_length(snap->'files'->'receipts')
        <> (select count(distinct receipt_path) from public.bookings where receipt_path is not null)
  then stale := stale || 'بيان الإيصالات لا يطابق الحجوزات'::text;
  end if;
  if jsonb_typeof(snap->'files'->'service-media') is distinct from 'array'
     or jsonb_array_length(snap->'files'->'service-media')
        <> (select count(*) from (select media_path from public.services where media_path is not null
                                  union select poster_path from public.services where poster_path is not null) x)
  then stale := stale || 'بيان الوسائط لا يطابق الخدمات'::text;
  end if;
  select coalesce(array_agg(f.bucket || ':' || f.path), '{}') into missing
    from (select e.key as bucket, jsonb_array_elements_text(e.value) as path
            from jsonb_each(coalesce(snap->'files', '{}'::jsonb)) e
           where jsonb_typeof(e.value) = 'array') f
   where not exists (select 1 from storage.objects o where o.bucket_id = f.bucket and o.name = f.path);

  raise exception 'ROLLBACK_OK % — خارج اللقطة=[%] مفاتيح غريبة=[%] تسرّب=[%] دلاءٌ خارج البيان=[%] ملفّاتٌ غائبة=[%]',
    case when uncovered = '{}' and stale = '{}' and leaked = '{}' and unlisted = '{}' and missing = '{}'
         then 'اللقطة تغطّي المخطّط والدلاء' else '✗ نقص' end,
    array_to_string(uncovered, ','), array_to_string(stale, ','),
    array_to_string(leaked, ','), array_to_string(unlisted, ','), array_to_string(missing, ',');
end $do$;
