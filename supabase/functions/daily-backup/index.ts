/* النسخة الاحتياطيّة اليوميّة (٠٠٤٥).
 *
 * يوقظها cron كلَّ يومٍ الثالثة فجرًا بتوقيت الرياض عبر `run_daily_backup()`، ومعه مفتاحٌ في
 * الترويسة `x-backup-key` تسأل عنه القاعدةَ (`backup_key_ok`) قبل أيّ عمل: نداءٌ بلا المفتاح
 * ‎401 بلا تفاصيل. ولذلك تُنشر بلا تحقّق JWT (verify_jwt = false).
 *
 * ما تفعله، بالترتيب:
 *   ١) تأخذ اللقطة نفسها التي يأخذها زرّ النسخ (`admin_snapshot`) — مصدرٌ واحد لكلمة «نسخة كاملة».
 *   ٢) تنسخ كلَّ ملفٍّ في بيانها (`files`: { الدلو: [مسارات] }) إلى دلو `backups` نسخًا داخل
 *      التخزين لا يمرّ بها: الإيصالات في `files/<الاسم>/…` كما يفعل الزرّ منذ ٠٠٠٧، وما سواها في
 *      مجلّدٍ باسم دلوه (`service-media/<الاسم>/…`). فالزرّ يستعيد اليوميّة كما يستعيد نسخه.
 *   ٣) ترفع اللقطة آخرًا: `snapshots/<الوقت>-daily.json`. وجودها يعني أنّ ملفّاتها سبقتها.
 *   ٤) إن اكتملت بلا ملفٍّ فائت حذفت اليوميّات الأقدم منها وملفّاتها؛ وإلّا أبقت السابقة إلى غدٍ
 *      مكتمل. ولا تمسّ نسخةً يدويّة ولا `-auto` — لا يُحذف هنا إلّا اسمٌ ينتهي بـ`-daily`.
 */
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';

const BK = 'backups';
const SNAP_DIR = 'snapshots';
const SUFFIX = '-daily';
const dirOf = (bucket: string) => (bucket === 'receipts' ? 'files' : bucket);

type Tally = { total: number; copied: number; failed: string[] };

/** 2026-12-05_0300 بتوقيت المنصّة — يُقرأ تاريخًا ويُرتَّب نصًّا كأسماء الزرّ. */
function stampIn(tz: string, d = new Date()): string {
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(d).map((p) => [p.type, p.value]));
  } catch {
    return stampIn('Asia/Riyadh', d);
  }
  return `${parts.year}-${parts.month}-${parts.day}_${parts.hour}${parts.minute}`;
}

/** ما تحمله اللقطة من ملفّات: بيانها، وإلّا إيصالات حجوزاتها (لقطةٌ قبل ٠٠٤٥). */
function snapFiles(snap: any): [string, string[]][] {
  const clean = (l: unknown) => (Array.isArray(l) ? l : []).filter((p) => typeof p === 'string' && p) as string[];
  if (snap?.files && typeof snap.files === 'object') {
    return Object.entries(snap.files).map(([b, l]) => [b, clean(l)]);
  }
  return [['receipts', clean((snap?.bookings || []).map((b: any) => b?.receipt_path))]];
}

/** كلُّ ملفٍّ تحت مجلّد بأيّ عمق: list() مستوًى واحد، والمجلّد يأتي بلا id. */
async function listDeep(db: SupabaseClient, dir: string): Promise<string[]> {
  const out: string[] = [];
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop()!;
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.storage.from(BK).list(cur, { limit: 1000, offset });
      if (error || !data?.length) break;
      for (const f of data) (f.id ? out : stack).push(`${cur}/${f.name}`);
      if (data.length < 1000) break;
    }
  }
  return out;
}

async function removeAll(db: SupabaseClient, paths: string[]): Promise<number> {
  let n = 0;
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db.storage.from(BK).remove(paths.slice(i, i + 100));
    if (!error) n += Math.min(100, paths.length - i);
  }
  return n;
}

/** اليوميّات الأقدم من `keep`: لقطاتها أوّلًا فتختفي من القائمة دفعةً واحدة، ثمّ كلُّ شجرة ملفّاتٍ
 *  يوميّة أقدم منها لا لقطة لها (ومنها بقايا حذفٍ انقطع أو نسخةٍ لم تكتمل). الأحدث منها لا يُمسّ:
 *  قد تكون نسخةً أُطلقت بعدها وما زالت تنسخ. */
async function pruneOlder(db: SupabaseClient, keep: string, dirs: string[]) {
  const { data } = await db.storage.from(BK).list(SNAP_DIR, { limit: 1000 });
  const snaps = (data || []).map((f) => f.name).filter((n) => n.endsWith('.json'));
  const olds = snaps.filter((n) => n.endsWith(`${SUFFIX}.json`) && n.replace(/\.json$/, '') < keep);
  const removed: string[] = [];
  for (const n of olds) {
    const { error } = await db.storage.from(BK).remove([`${SNAP_DIR}/${n}`]);
    if (!error) removed.push(n);
  }
  const alive = new Set(snaps.filter((n) => !removed.includes(n)).map((n) => n.replace(/\.json$/, '')));
  let files = 0;
  for (const dir of dirs) {
    const { data: tops } = await db.storage.from(BK).list(dir, { limit: 1000 });
    for (const t of tops || []) {
      if (t.id || !t.name.endsWith(SUFFIX) || t.name >= keep || alive.has(t.name)) continue;
      files += await removeAll(db, await listDeep(db, `${dir}/${t.name}`));
    }
  }
  return { removed, files_removed: files };
}

Deno.serve(async (req) => {
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  if (req.method !== 'POST') return reply({ ok: false }, 405);

  const db = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  const key = req.headers.get('x-backup-key') || '';
  const { data: allowed, error: kerr } = await db.rpc('backup_key_ok', { p_key: key });
  if (kerr || allowed !== true) return reply({ ok: false }, 401);

  const t0 = Date.now();
  const { data: snap, error: serr } = await db.rpc('admin_snapshot');
  if (serr || !snap) {
    console.error('daily-backup: snapshot failed', serr?.message);
    return reply({ ok: false, step: 'snapshot', error: serr?.message || 'empty' }, 500);
  }

  const base = `${stampIn(snap?.settings?.timezone || 'Asia/Riyadh')}${SUFFIX}`;
  const lists = snapFiles(snap);
  const tally: Record<string, Tally> = {};
  for (const [bucket, paths] of lists) {
    const t: Tally = { total: paths.length, copied: 0, failed: [] };
    for (let i = 0; i < paths.length; i += 6) {
      await Promise.all(paths.slice(i, i + 6).map(async (path) => {
        const { error } = await db.storage.from(bucket)
          .copy(path, `${dirOf(bucket)}/${base}/${path}`, { destinationBucket: BK });
        // نسخةٌ موجودة (نداءٌ ثانٍ في الدقيقة نفسها) نسخةٌ تمّت.
        const dup = error && (String((error as any).statusCode) === '409' || /exist/i.test(error.message));
        if (!error || dup) t.copied += 1; else t.failed.push(path);
      }));
    }
    tally[bucket] = t;
  }

  const body = new Blob([JSON.stringify(snap)], { type: 'application/json' });
  const up = await db.storage.from(BK)
    .upload(`${SNAP_DIR}/${base}.json`, body, { contentType: 'application/json', upsert: true });
  if (up.error) {
    console.error('daily-backup: upload failed', up.error.message);
    return reply({ ok: false, step: 'upload', error: up.error.message, files: tally }, 500);
  }

  const complete = Object.values(tally).every((t) => t.failed.length === 0);
  const dirs = [...new Set(['files', ...lists.map(([b]) => dirOf(b))])];
  const pruned = complete ? await pruneOlder(db, base, dirs) : { removed: [], files_removed: 0 };
  const result = {
    ok: complete, name: `${base}.json`, counts: snap.counts || {}, files: tally,
    ...pruned, ms: Date.now() - t0,
  };
  console.log('daily-backup:', JSON.stringify({ ...result, counts: undefined }));
  return reply(result, complete ? 200 : 207);
});
