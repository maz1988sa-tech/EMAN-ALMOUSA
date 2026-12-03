-- هل تعمل النسخة الاحتياطيّة اليوميّة؟ (٠٠٤٥، §٧ج في CLAUDE.md)
--
-- نسخةٌ تلقائيّة تتوقّف صامتةً أسوأ من لا نسخة: يُظَنّ بها الأمان. والعطب هنا لا يظهر في الصفحة
-- — مفتاحٌ سقط من الخزنة، أو مهمّةٌ أُوقفت، أو دالّةٌ تردّ ‎401، أو ملفّاتٌ لم تُنسخ — فيُسأل عنها
-- من القاعدة نفسها:
--
--   ١) مهمّة cron ‏`daily-backup` قائمةٌ ومفعّلة، كلَّ يومٍ ٠٠:٠٠ UTC (٠٣:٠٠ الرياض)، تنادي
--      `run_daily_backup()`؛ والمفتاح في الخزنة.
--   ٢) آخرُ يوميّةٍ في الدلو عمرُها دون ٢٦ ساعة، ولا يبقى منها أكثر من اثنتين (الثانية تبقى
--      فقط حين لم تكتمل الأحدث — وتُحذف مع أوّل يومٍ مكتمل).
--   ٣) ملفّاتها كاملة: كلُّ إيصالٍ ووسيطٍ كان في دلوه قبلها نُسخ معها بحجمه.
--   ٤) آخر تشغيلٍ لـ cron لم يسقط، وآخر ردٍّ محفوظٍ من الدالّة ‎200 (pg_net يحفظ الردود ساعاتٍ فقط).
--
-- قراءةٌ فقط، فيُشغَّل على الحيّ متى شئت:
--   psql "$DB_URL" -f supabase/tests/daily_backup.sql
-- أو من لوحة Supabase ← SQL Editor. الرسالة الأخيرة هي النتيجة: «ROLLBACK_OK daily_backup ok=N bad=0».

do $do$
declare
  v_job record; v_last timestamptz; v_name text; v_base text; v_n int; v_run record; v_resp record;
  r_ok int; r_bad int; r_names text;
begin
  create temp table _r(ok boolean, name text) on commit drop;

  -- ١) المهمّة والمفتاح
  select * into v_job from cron.job where jobname = 'daily-backup';
  insert into _r values (v_job.jobid is not null and v_job.active and v_job.schedule = '0 0 * * *'
                         and v_job.command = 'select public.run_daily_backup();',
                         'مهمّة cron يوميّة مفعّلة ٠٠:٠٠ UTC');
  insert into _r values (exists (select 1 from vault.secrets where name = 'daily_backup_key'), 'المفتاح في الخزنة');

  -- ٢) الأحدث وعددها
  select o.name, o.created_at into v_name, v_last
    from storage.objects o
   where o.bucket_id = 'backups' and o.name like 'snapshots/%-daily.json'
   order by o.name desc limit 1;
  insert into _r values (v_last > now() - interval '26 hours',
                         'آخر يوميّة دون ٢٦ ساعة [' || coalesce(v_name, 'لا شيء') || ']');
  select count(*) into v_n from storage.objects where bucket_id = 'backups' and name like 'snapshots/%-daily.json';
  insert into _r values (v_n between 1 and 2, 'يوميّةٌ واحدة تحلّ محلّ سابقتها [' || v_n || ']');

  -- ٣) ملفّاتها: ما كان في دلوه قبلها له نسخةٌ بحجمه
  if v_name is not null then
    v_base := regexp_replace(v_name, '^snapshots/(.*)\.json$', '\1');
    select count(*) into v_n
      from (select distinct receipt_path as p from public.bookings where receipt_path is not null) b
      join storage.objects s on s.bucket_id = 'receipts' and s.name = b.p and s.created_at < v_last
     where not exists (select 1 from storage.objects c where c.bucket_id = 'backups'
                         and c.name = 'files/' || v_base || '/' || b.p
                         and c.metadata->>'size' = s.metadata->>'size');
    insert into _r values (v_n = 0, 'كلُّ إيصالٍ سبقها منسوخٌ معها [ناقص ' || v_n || ']');
    select count(*) into v_n
      from (select media_path as p from public.services where media_path is not null
            union select poster_path from public.services where poster_path is not null) m
      join storage.objects s on s.bucket_id = 'service-media' and s.name = m.p and s.created_at < v_last
     where not exists (select 1 from storage.objects c where c.bucket_id = 'backups'
                         and c.name = 'service-media/' || v_base || '/' || m.p
                         and c.metadata->>'size' = s.metadata->>'size');
    insert into _r values (v_n = 0, 'وكلُّ وسيطٍ سبقها [ناقص ' || v_n || ']');
  end if;

  -- ٤) آخر تشغيلٍ وآخر ردّ
  select status, return_message, start_time into v_run
    from cron.job_run_details where jobid = v_job.jobid order by start_time desc limit 1;
  insert into _r values (v_run.status is null or v_run.status = 'succeeded',
                         'آخر تشغيلٍ لـ cron [' || coalesce(v_run.status || ' ' || v_run.start_time::text, 'لم يحن بعد') || ']');
  select status_code, timed_out, created into v_resp
    from net._http_response where content like '%-daily.json%' or content like '{"ok":false}%'
   order by created desc limit 1;
  insert into _r values (v_resp.status_code is null or v_resp.status_code = 200,
                         'آخر ردٍّ محفوظ من الدالّة [' || coalesce(v_resp.status_code::text || ' ' || v_resp.created::text, 'انقضى') || ']');

  select count(*) filter (where ok), count(*) filter (where not ok),
         coalesce(string_agg(name, ' | ') filter (where not ok), '')
    into r_ok, r_bad, r_names from _r;
  raise exception 'ROLLBACK_OK daily_backup ok=% bad=% %', r_ok, r_bad, r_names;
end $do$;
