/* ==========================================================================
   Shared data + formatting layer.

   Both surfaces talk to the database only through this file, so the security
   boundary stays legible: the public page calls the rpc* helpers, which map
   onto security-definer functions; everything under `admin` needs a session.
   ========================================================================== */

const CFG = window.APP_CONFIG || {};

/* «JWT issued at future»: حين يعود الجوال من النوم يُجدَّد رمز الدخول، وساعة
   خادم الدخول تسبق ساعة خادم البيانات بجزءٍ من الثانية — فأوّلُ طلبٍ بالرمز
   الجديد يُرفض ٤٠١ وتظهر اللوحة فارغةً بخطأٍ إنجليزيّ. وقع في ٣٠ أكتوبر: تجديدٌ
   ثمّ رفضٌ بعده بـ٠٫٣٦ ثانية. فالطلب يُعاد بعد مهلةٍ قصيرة، ثلاث مرّاتٍ أقصاها،
   ولا يُعاد غيرُه من الأخطاء. */
async function fetchSkewSafe(input, init) {
  for (let i = 0; ; i++) {
    const res = await fetch(input, init);
    if (res.status !== 401 || i >= 3) return res;
    const body = await res.clone().text().catch(() => '');
    if (!/issued at future/i.test(body)) return res;
    await new Promise((r) => setTimeout(r, 800 * (i + 1)));
  }
}

export const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  global: { fetch: fetchSkewSafe },
});

/* ── Formatting ────────────────────────────────────────────────────────────
   The previous system mixed Arabic-Indic and Western digits inside a single
   card, and stamped "م" on every time including 9 in the morning. Both are
   fixed here, once, for every screen.
   ------------------------------------------------------------------------ */

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DOW_LONG  = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DOW_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

export const WEEKDAYS = DOW_LONG.map((name, i) => ({ value: i, name, short: DOW_SHORT[i] }));

// Latin digits throughout, Arabic grouping. One rule, no mixed cards.
const NUM = new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 0 });

export const money = (v) => NUM.format(Math.round(Number(v) || 0));
export const riyal = (v) => `${money(v)} ر.س`;
export const int   = (v) => NUM.format(Number(v) || 0);

/** 'YYYY-MM-DD' for a Date, read in the local calendar — never via toISOString,
 *  which silently reports yesterday for anyone east of Greenwich. */
export function isoDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Parse 'YYYY-MM-DD' as a local date, so no timezone shift can occur. */
export function parseDate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const today    = () => isoDate(new Date());
export const addDays  = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return isoDate(d); };
export const weekday  = (s) => parseDate(s).getDay();
// عدد أيام نطاقٍ مغلق الطرفين: من السابع إلى السابع يومٌ واحد لا صفر.
/* بنودُ الحجز مصفوفةُ أشخاص: أربع سهراتٍ أربعةُ صفوف. وهي صحيحةٌ في
   القاعدة — كلُّ شخصٍ بندٌ له اسمُه وسعرُه — لكنّها تُقرأ فاتورةً طويلة
   مكرَّرة. هنا تُجمَع كما تُكتب الفواتير: سطرٌ للخدمة، وعددٌ، ومجموع.

   والمفتاح اسمُ الخدمة وسعرُ الوحدة معًا: سعرٌ خاصٌّ لشخصٍ يفتح سطرًا
   مستقلًّا، وإلّا كذب الضربُ على من يقرؤه. */
export function groupItems(items) {
  const out = [];
  const at = new Map();
  for (const it of items || []) {
    const name = it.service_name || 'خدمة';
    const unit = Number(it.price || 0);
    const key = `${name}\u0000${unit}`;
    let g = at.get(key);
    if (!g) {
      g = { name, unit, n: 0, total: 0, icon: it.service_icon || null, people: [] };
      at.set(key, g); out.push(g);
    }
    g.n += 1;
    g.total += unit;
    if (it.person_name) g.people.push(it.person_name);
  }
  return out;
}

export const daysBetween = (a, b) => {
  if (!a || !b) return 0;
  const ms = parseDate(b) - parseDate(a);
  return ms < 0 ? 0 : Math.round(ms / 86400000) + 1;
};

export function fmtDate(s, { withDow = true, short = false } = {}) {
  if (!s) return '';
  const d = parseDate(s);
  const body = `${d.getDate()} ${MONTHS[d.getMonth()]}${short ? '' : ` ${d.getFullYear()}`}`;
  return withDow ? `${DOW_LONG[d.getDay()]} ${body}` : body;
}

export function fmtDateRelative(s) {
  const t = today();
  if (s === t) return 'اليوم';
  if (s === addDays(t, 1)) return 'غدًا';
  if (s === addDays(t, -1)) return 'أمس';
  return fmtDate(s, { short: true });
}

/** 'HH:MM:SS' → '٩:٣٠ ص' / '٦:٠٠ م', with the meridiem actually correct. */
export function fmtTime(t) {
  if (!t) return '';
  const [hRaw, m] = String(t).split(':');
  const h24 = Number(hRaw);
  const meridiem = h24 < 12 ? 'ص' : 'م';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${meridiem}`;
}

export function fmtDuration(mins) {
  const n = Number(mins) || 0;
  const h = Math.floor(n / 60), m = n % 60;
  if (!h) return `${m} دقيقة`;
  const hw = h === 1 ? 'ساعة' : h === 2 ? 'ساعتان' : `${h} ساعات`;
  return m ? `${hw} و${m} دقيقة` : hw;
}

/** Wall-clock arithmetic that keeps the day, so a job crossing midnight stays
 *  ordered instead of wrapping to a smaller number than it started at. */
export function addMinutes(time, mins) {
  const [h, m] = String(time).split(':').map(Number);
  const total = h * 60 + m + Number(mins || 0);
  const dayOffset = Math.floor(total / 1440);
  const inDay = ((total % 1440) + 1440) % 1440;
  return {
    time: `${String(Math.floor(inDay / 60)).padStart(2, '0')}:${String(inDay % 60).padStart(2, '0')}`,
    dayOffset,
    absolute: total,
  };
}

export const endOf = (start, mins) => addMinutes(start, mins);

/* ── Phone ─────────────────────────────────────────────────────────────── */

/** Accepts 05…, +9665…, 009665…, spaces, dashes and Arabic-Indic digits.
 *  Returns the canonical 9665XXXXXXXX, or null when it is not a Saudi mobile. */
export function normalisePhone(raw) {
  if (!raw) return null;
  let s = String(raw)
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/\D/g, '');
  s = s.replace(/^00966/, '').replace(/^966/, '').replace(/^0/, '');
  const full = `966${s}`;
  return /^9665\d{8}$/.test(full) ? full : null;
}

/** 9665XXXXXXXX → 05X XXX XXXX, for display only. */
export function prettyPhone(p) {
  const n = normalisePhone(p);
  if (!n) return p || '';
  const local = `0${n.slice(3)}`;
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

export const telHref = (p) => `tel:+${normalisePhone(p) || p}`;

export function waHref(phone, message = '') {
  const n = normalisePhone(phone);
  if (!n) return '#';
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${n}${text}`;
}

/* ── Escaping ──────────────────────────────────────────────────────────────
   Client names are rendered into markup in several places. Everything that
   is not a literal goes through here.
   ------------------------------------------------------------------------ */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ── Status vocabulary ─────────────────────────────────────────────────── */
export const STATUS = {
  pending:   { label: 'بانتظار التأكيد', icon: 'clock' },
  confirmed: { label: 'مؤكّد',           icon: 'check' },
  done:      { label: 'مكتمل',           icon: 'check' },
  cancelled: { label: 'ملغي',            icon: 'close' },
  rejected:  { label: 'معتذر عنه',       icon: 'close' },
  no_show:   { label: 'لم تحضر',         icon: 'close' },
};
export const statusLabel = (s) => (STATUS[s] || { label: s }).label;

/* ── Public reads (anon) ───────────────────────────────────────────────── */

// Read through the function rather than the view: the public surface should
// not hinge on a table-level grant, which is exactly what went missing in
// production and took the whole page down with it.
//
// The view is tried second so this file works against a database that has the
// migration and one that does not — the page must not depend on which of the
// two deploys landed first.
export async function getPublicSettings() {
  const viaRpc = await sb.rpc('get_public_settings');
  if (!viaRpc.error) {
    const d = viaRpc.data;
    return Array.isArray(d) ? d[0] || null : d;
  }

  const viaView = await sb.from('public_settings').select('*').maybeSingle();
  if (!viaView.error) return viaView.data;

  // Both closed: report the function's error, which names the supported path.
  throw viaRpc.error;
}

export async function getServices({ clientOnly = true } = {}) {
  let q = sb.from('services').select('*').eq('active', true).order('sort');
  if (clientOnly) q = q.eq('bookable_by_client', true);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

/* serviceIds: سلّةُ العميلة. القاعدة لا تفتح يومًا خصّصته إيمان لخدمةٍ ليست فيها (§٧ع) — وبلا
   خدماتٍ (null) لا حكم، فتعمل الدالّة كما كانت. */
export async function getAvailableSlots(date, durationMin, excludeId = null, serviceIds = null) {
  const { data, error } = await sb.rpc('available_slots', {
    p_date: date, p_duration_min: durationMin, p_exclude: excludeId,
    p_service_ids: serviceIds && serviceIds.length ? serviceIds : null,
  });
  if (error) throw error;
  return (data || []).map((r) => (typeof r === 'string' ? r : r.slot));
}

/* الأيام المفتوحة خارج مدى الحجز: ما فتحته صاحبة العمل «عمل خاص»، وأيامُ فترةٍ مخصّصة لمن في سلّتها
   خدمتُها (serviceIds، §٧ع). بها يبقى شهرُها في اللوح قابلًا للاختيار بدل شطبه. وبلا خدماتٍ تردّ
   أيام «عمل خاص» وحدها كما كانت. */
export async function getOpenDaysAhead(serviceIds = null) {
  const { data, error } = await sb.rpc('open_days_ahead', {
    p_service_ids: serviceIds && serviceIds.length ? serviceIds : null,
  });
  if (error) throw error;
  return (data || []).map((r) => r.the_date);
}

/* ويردّ لكلّ يومٍ `reserved` ورسالته `reserved_msg` حين كان سيُفتح لولا الفترة المخصّصة — ليُرسم
   «مخصّصًا» لا «مقفلًا» (§٧ع). */
export async function getDaysWithAvailability(from, days, durationMin, serviceIds = null) {
  const { data, error } = await sb.rpc('days_with_availability', {
    p_from: from, p_days: days, p_duration_min: durationMin,
    p_service_ids: serviceIds && serviceIds.length ? serviceIds : null,
  });
  if (error) throw error;
  return data || [];
}

/* ── إيصال العربون ──────────────────────────────────────────────────────

   المخزن خاص: العميلة ترفع ولا تقرأ، وصاحبة اللوحة تقرأ برابط موقّع
   قصير العمر. الرفع يسبق إنشاء الحجز لأن الحجز مرفوض بلا إيصال، ثم
   تربط create_booking الملفَ بالحجز داخل نفس العملية.                */

const RECEIPT_TYPES = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'image/heic': 'heic', 'image/heif': 'heic', 'application/pdf': 'pdf',
};
export const RECEIPT_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf';
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;

export async function uploadReceipt(file) {
  if (!file) throw new Error('اختاري صورة التحويل أولًا');
  const ext = RECEIPT_TYPES[file.type];
  if (!ext) throw new Error('صيغة الملف غير مدعومة — أرسلي صورة أو PDF');
  if (file.size > RECEIPT_MAX_BYTES) throw new Error('حجم الملف كبير — الحد 5 ميجابايت');

  const path = `pending/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from('receipts')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error('تعذّر رفع الإيصال، تأكدي من الاتصال وحاولي مرة أخرى');
  return path;
}

// Supabase يمنع الحذف المباشر من جداول التخزين، فالتنظيف يمرّ بواجهته.
// القاعدة تسمّي اليتيم فقط، واللوحة تحذفه بمفتاح جلستها.
export async function purgeOrphanReceipts() {
  const { data, error } = await sb.rpc('orphan_receipts');
  if (error || !data?.length) return 0;
  const names = data.map((r) => (typeof r === 'string' ? r : r.orphan_receipts)).filter(Boolean);
  if (!names.length) return 0;
  const { error: rmErr } = await sb.storage.from('receipts').remove(names);
  if (rmErr) throw rmErr;
  return names.length;
}

/* ── وسائط الخدمة ──────────────────────────────────────────────────
   فيديو تسويقي أو صورة، تُرفع لكل خدمة وتُعرض خلف بطاقتها في صفحة
   العميلة. الدلو عامّ القراءة: هذه وسائط تُعرض لكل من يفتح الرابط،
   وتوقيعُها المؤقّت يبطئ الصفحة بلا سرٍّ يُحمى. */
const MEDIA_TYPES = {
  'image/jpeg': { ext: 'jpg',  kind: 'image' },
  'image/png':  { ext: 'png',  kind: 'image' },
  'image/webp': { ext: 'webp', kind: 'image' },
  'video/mp4':  { ext: 'mp4',  kind: 'video' },
  'video/webm': { ext: 'webm', kind: 'video' },
  'video/quicktime': { ext: 'mov', kind: 'video' },
};
export const MEDIA_ACCEPT_VIDEO = 'video/mp4,video/webm,video/quicktime';
export const MEDIA_ACCEPT_IMAGE = 'image/jpeg,image/png,image/webp';
export const MEDIA_MAX_BYTES = 25 * 1024 * 1024;

export async function uploadServiceMedia(file, want) {
  if (!file) throw new Error('اختاري الملف أولًا');
  const t = MEDIA_TYPES[file.type];
  if (!t) throw new Error('صيغة الملف غير مدعومة — MP4 أو WebM للفيديو، JPG أو PNG للصورة');
  if (want && t.kind !== want) {
    throw new Error(want === 'video' ? 'هذا ليس ملف فيديو' : 'هذه ليست صورة');
  }
  if (file.size > MEDIA_MAX_BYTES) throw new Error('حجم الملف كبير — الحد 25 ميجابايت');

  const path = `svc/${crypto.randomUUID()}.${t.ext}`;
  const { error } = await sb.storage.from('service-media')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error('تعذّر الرفع، تأكدي من الاتصال وحاولي مرة أخرى');
  return { path, kind: t.kind };
}

/* الرابط العامّ يُبنى مرّةً بلا نداء شبكة — الدلو عامّ فلا توقيع. */
export function mediaUrl(path) {
  if (!path) return null;
  const { data } = sb.storage.from('service-media').getPublicUrl(path);
  return data?.publicUrl || null;
}

export async function removeServiceMedia(paths) {
  const list = (Array.isArray(paths) ? paths : [paths]).filter(Boolean);
  if (!list.length) return 0;
  const { error } = await sb.storage.from('service-media').remove(list);
  if (error) throw error;
  return list.length;
}

// للوحة التحكم وحدها: رابط مؤقت لعرض الإيصال.
export async function receiptUrl(path, seconds = 300) {
  if (!path) return null;
  const { data, error } = await sb.storage.from('receipts').createSignedUrl(path, seconds);
  if (error) throw error;
  return data?.signedUrl || null;
}

/* العربون: مبلغ ثابت تضعه صاحبة العمل بجانب كل خدمة، يُجمع على من
   اختارتهم العميلة — عنصر لكل شخص — ولا يتجاوز المستحقّ بعد الخصم.
   الرقم هنا للعرض فقط؛ الخادم يعيد حسابه من قاعدة البيانات عند الحجز. */
export const depositFor = (services, dueTotal) => {
  const sum = (services || []).reduce((n, s) => n + Number(s?.deposit_amount || 0), 0);
  const cap = Number(dueTotal ?? Infinity);
  return Math.max(0, Math.min(Math.round(sum), isFinite(cap) ? cap : Math.round(sum)));
};

/* يُبقى للتوافق مع نسخة قديمة من اللوحة قد تكون مفتوحة في تبويب. */
export const depositDue = (price, rate) =>
  Math.round(Number(price || 0) * Number(rate ?? 0.25));

/* يطلب من الخادم قراءة صورة الإيصال وتسجيل ما فيها. لا يُرجع حكمًا
   مُلزِمًا — الحكم في create_booking — لكنه يخبر العميلة مبكرًا إن كانت
   الصورة لا تصلح، فلا تكتشف ذلك بعد ملء كل شيء. */
export async function verifyReceipt(path) {
  try {
    const { data, error } = await sb.functions.invoke('verify-receipt', { body: { path } });
    if (error) return { ok: false, reason: 'unreachable' };
    return data || { ok: false, reason: 'empty' };
  } catch {
    return { ok: false, reason: 'unreachable' };
  }
}

/** حكم القاعدة على الإيصال: 'ok' أو 'bad' أو 'wait'.
 *
 *  الحرف الواحد كلُّ ما يعود — لا مبلغَ ولا سببَ ولا أيُّ شرطٍ سقط. ومن
 *  عرف السبب صنع صورةً تتجاوزه، فلا يُقال. والعربون يُحسب هناك من
 *  الخدمات لا مما يرسله هذا الملفّ. */
export async function checkReceipt(path, serviceIds) {
  const { data, error } = await sb.rpc('check_receipt',
    { p_path: path, p_service_ids: serviceIds });
  if (error) throw error;
  return data === 'ok' || data === 'bad' || data === 'wait' ? data : 'wait';
}

/* ــ عدّ الزوّار ــــــــــــــــــــــــــــــــــــــــــــــــــــــــــ
   معرّفٌ عشوائيّ يصنعه المتصفّح ويحفظه عنده: لا اسم ولا عنوان شبكة ولا
   بصمة. إن مسحته العميلة صارت زائرةً جديدة، وهذا مقبول — المطلوب مقياسٌ
   لا هويّة. وكلُّ نداءٍ هنا يبتلع خطأه: عدُّ الزوّار لا يُعطّل حجزًا. */
const VID_KEY = 'eman_vid';

function visitorId() {
  try {
    let v = localStorage.getItem(VID_KEY);
    if (v && v.length >= 8) return { vid: v, fresh: false };
    v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random())
      .replace(/[^a-zA-Z0-9-]/g, '');
    localStorage.setItem(VID_KEY, v);
    return { vid: v, fresh: true };
  } catch {
    return null;   // تخزينٌ ممنوع ⇒ لا عدّ. ولا تُصنع هويّةٌ بديلة.
  }
}

export async function trackVisit() {
  const who = visitorId();
  if (!who) return null;
  let host = null;
  try { host = document.referrer ? new URL(document.referrer).hostname : null; } catch { /* لا شيء */ }
  if (host && host === location.hostname) host = null;   // تنقّلٌ داخليّ ليس إحالة
  try {
    const { data } = await sb.rpc('track_visit', {
      p_vid: who.vid, p_new: who.fresh, p_ref: host,
      p_device: matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop',
    });
    return data || null;
  } catch { return null; }
}

export async function trackPing(id, step) {
  if (!id) return;
  try { await sb.rpc('track_ping', { p_id: id, p_step: Number(step) || 0 }); } catch { /* لا شيء */ }
}

export async function trackBooked(id) {
  if (!id) return;
  try { await sb.rpc('track_booked', { p_id: id }); } catch { /* لا شيء */ }
}

/* ترحيب العميلة العائدة (§٧ن): هل لهذا الرقم موعدٌ مكتمل؟ القاعدة تجاوب بنعم أو لا
   وحسب — لا اسم ولا تاريخ. وأيُّ عطبٍ أو تجاوزٍ للحدّ «لا» بصمت: الترحيب زيادةٌ لا
   تعطّل الحجز. */
export async function isReturningClient(phone) {
  try {
    const { data, error } = await sb.rpc('is_returning_client', { p_phone: phone });
    return !error && data === true;
  } catch { return false; }
}

/* قراءة الإحداثيّات من رابط الخرائط. موضعُها هنا لا في الصفحة لأنّ
   اللوحة تحتاجها أيضًا: مجرِّبُ الموقع عند صاحبة العمل يقرأ ما تقرؤه
   صفحة العميلة حرفًا بحرف — وإلّا اختبرت شيئًا وعاشت العميلة غيره. */
const SHORT_MAP = /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i;
const LATLNG = [
  /@(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/,
  /!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/,
  /[?&](?:q|query|ll|center|daddr|destination)=(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/i,
];
export function readLatLng(url) {
  const t = String(url || '');
  if (SHORT_MAP.test(t)) return null;
  for (const re of LATLNG) {
    const m = t.match(re);
    if (m) {
      const lat = +m[1], lng = +m[2];
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

/** نقطةُ الرابط: من نصّه إن حملها، وإلّا فبفكّ تحويلته على الخادم.
 *  تردّ `{lat,lng}` أو `{reason}` — والسببُ يُقال للعميلة، فـ«رابطُ مكانٍ
 *  محفوظ» علاجُه غير علاج «رابطٍ ناقص». */
export async function mapPoint(url) {
  return readLatLng(url) || await resolveMapLink(url);
}

/** ما تقرؤه العميلة حين يتعذّر الفكّ — لكلّ سببٍ علاجُه. */
export function mapPointMessage(reason) {
  if (reason === 'place_only') {
    /* المكان المحفوظ صار يُسأل عنه ويُعرف موضعه، فبلوغُ هذه الرسالة
       يعني أنّ السؤال نفسه تعذّر — لا أنّ الرابط من نوعٍ لا يُقرأ. */
    return 'تعذّر تحديد موقع هذا المكان الآن. أعيدي المحاولة بعد لحظات، '
         + 'أو افتحي الخرائط واضغطي مطوّلًا على موقعكِ حتى يظهر دبّوس ثمّ شاركي الرابط.';
  }
  if (reason === 'net') {
    return 'تعذّر الوصول إلى الخرائط الآن. تأكّدي من الاتصال وأعيدي المحاولة.';
  }
  return 'تعذّر قراءة موقع هذا الرابط. افتحيه في الخرائط ثمّ انسخي الرابط الكامل من شريط العنوان.';
}

/* فكُّ الرابط المختصر. زرّ «مشاركة الموقع» في تطبيق الخرائط يُخرج
   `maps.app.goo.gl/…` بلا إحداثيّات، والمتصفّح لا يتتبّع تحويلته لأنّها
   عابرةُ أصل. فتُفكّ على الخادم، حيث تُفحص القائمة البيضاء عند كل قفزة.
   وتعذّرُ الفكّ لا يُتّهم به أحد: يُردّ null فيقال للعميلة ما تفعل. */
export async function resolveMapLink(url) {
  try {
    const { data, error } = await sb.functions.invoke('resolve-map', { body: { url } });
    if (error) return { reason: 'net' };
    if (data?.ok) {
      const lat = Number(data.lat), lng = Number(data.lng);
      if (isFinite(lat) && isFinite(lng)) return { lat, lng };
    }
    return { reason: data?.reason || 'no_coords' };
  } catch { return { reason: 'net' }; }
}

/* فحص الموقع: يقول سببه — بخلاف حارس الإيصال الذي يكتم عمدًا. العميلة
   لا تختار حيَّها فلا شيء يُزوَّر، وكتمانُ السبب يجعلها تظنّ بالمنصّة
   عطبًا. والحكم هنا للعرض وحده: `create_booking` تعيده من الإحداثيّتين. */
/* الخدماتُ جزءٌ من الحكم لا زينة: مجموعةٌ تشترط شخصين قد تستثني خدمةً
   بعينها («تُقبل وحدها») برسومٍ تُضاف. فبلا معرّفاتها يُردّ الاستثناء. */
export async function checkLocation(lat, lng, people, preview = false, serviceIds = null) {
  const { data, error } = await sb.rpc('check_location', {
    p_lat: lat, p_lng: lng, p_people: Number(people) || 1, p_preview: !!preview,
    p_service_ids: serviceIds && serviceIds.length ? serviceIds : null,
  });
  if (error) throw error;
  return data || { state: 'ok', checked: false };
}

export async function createBooking(payload) {
  const { data, error } = await sb.rpc('create_booking', {
    p_client_name:  payload.name,
    p_client_phone: payload.phone,
    p_date:         payload.date,
    p_time:         payload.time,
    p_service_ids:  payload.serviceIds,
    p_person_names: payload.personNames || null,
    p_loc_text:     payload.locText || null,
    p_loc_map:      payload.locMap || null,
    p_notes:        payload.notes || null,
    // الإحداثيّتان لا الحكم: القاعدة تحسبه بنفسها.
    p_lat:          payload.lat ?? null,
    p_lng:          payload.lng ?? null,
    /* مصافحةُ النسخة. القاعدة لا تُلزم بالموقع إلّا من قال إنّه يعرفه —
       فصفحةٌ منشورةٌ قديمة لا تنكسر حين يُشعل المفتاح للتجربة. وقع
       مرّتين، والثانيةُ ضاع فيها حجزُ عميلة. */
    p_client_v:     2,
    p_receipt_path: payload.receiptPath || null,
    /* مصافحةُ الميزات (بتّ ١ = الفترات المخصّصة، §٧ع). القاعدة لا تردّ بالفترة إلّا من قال إنّه يعرفها،
       وإلّا ضاع عربونٌ حُوّل بصفحةٍ لا ترى المنع. وهي وسيطٌ مستقلّ عن p_client_v: صفحة الجذر لا
       تحمل فحص الموقع، فلا تدّعي رقمَه. */
    p_features:     1,
  });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}

export async function getBookingByToken(token) {
  const { data, error } = await sb.rpc('get_booking_by_token', { p_token: token });
  if (error) throw error;
  return Array.isArray(data) ? data[0] || null : data;
}

export async function requestCancel(token) {
  const { data, error } = await sb.rpc('request_cancel', { p_token: token });
  if (error) throw error;
  return data === true;
}

/* ── Admin (requires a session) ────────────────────────────────────────── */

/* ── الشبكة المتقطّعة ───────────────────────────────────────────────────
   على شبكة الجوّال يسقط الطلب أحيانًا قبل أن يصل، فيرمي المتصفّح خطأً بلا
   معنى للمستخدمة: سفاري يقول "Load failed" وكروم يقول "Failed to fetch".
   ما يلي يميّز هذا السقوط عن رفضٍ حقيقي من الخادم، فيُعيد المحاولة مرّتين
   بصمت ثمّ يشرح بالعربية إن أصرّ الانقطاع. الكتابة التي تُعاد ذرّيّةٌ
   ومحميّة بمفتاح تكرار، فالإعادة لا تُنتج حجزًا ثانيًا. */
export function isOffline(err) {
  const m = String(err?.message || err || '').toLowerCase();
  return m.includes('load failed') || m.includes('failed to fetch')
      || m.includes('networkerror') || m.includes('network request failed')
      || m.includes('the internet connection appears to be offline')
      || m.includes('timeout') || m.includes('aborted');
}

export const NET_MSG =
  'تعذّر الوصول للإنترنت. تأكّدي من الاتصال ثم أعيدي المحاولة — لن يتكرّر الحجز.';

/** يعيد المحاولة على الانقطاع وحده. أخطاء الخادم تمرّ كما هي فورًا. */
export async function retrying(fn, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (!isOffline(e)) throw e;
      if (i >= tries) { const err = new Error(NET_MSG); err.offline = true; throw err; }
      await new Promise((r) => setTimeout(r, 700 * i));
    }
  }
}

export const uuid = () => (crypto?.randomUUID
  ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    }));

/* ── النسخ الاحتياطي ────────────────────────────────────────────────────
   لقطةٌ كاملة تُحفظ في تخزين المشروع نفسه، باسمٍ هو تاريخها ووقتها. صور
   الإيصالات تُنسخ معها في دلوٍ منفصل، لأنّ كانس الملفّات اليتيمة يمسح ما
   لا يشير إليه حجزٌ قائم — فنسخةٌ داخل دلو الإيصالات كانت ستُمحى وحدها.

   والاستعادة تُرجع المفقود ولا تمسّ الموجود: هذا شرطٌ لا مساومة فيه، لأنّ
   أسوأ ما قد تفعله ميزةُ إنقاذ أن تصير هي الكارثة. */

const BK = 'backups';
const SNAP_DIR = 'snapshots';
const FILE_DIR = 'files';

/* أيُّ ملفٍّ يُنسخ يأتي من بيان اللقطة نفسها (`files`، ٠٠٤٥): { الدلو: [مسارات] } — إيصالات
   الحجوزات وفيديو الخدمات وصور أغلفتها. فدلوٌ جديد يدخل البيان في القاعدة يُنسخ هنا وفي النسخة
   اليوميّة (دالّة daily-backup) بلا سطرٍ آخر. مجلّد الإيصالات `files/` كما كان منذ ٠٠٠٧ فتُستعاد
   النسخ القديمة، وما سواها في مجلّدٍ باسم دلوه. ولقطةٌ قبل ٠٠٤٥ بلا بيان: إيصالات حجوزاتها. */
const dirOf = (bucket) => (bucket === 'receipts' ? FILE_DIR : bucket);
function snapFiles(snap) {
  const clean = (l) => (Array.isArray(l) ? l : []).filter((p) => typeof p === 'string' && p);
  if (snap && snap.files && typeof snap.files === 'object') {
    return Object.entries(snap.files).map(([bucket, list]) => [bucket, clean(list)]);
  }
  return [['receipts', clean((snap?.bookings || []).map((b) => b.receipt_path))]];
}

/** كلُّ ملفٍّ تحت مجلّد بأيّ عمق: list() مستوًى واحد، والمجلّد يأتي بلا id. */
async function listDeep(dir) {
  const out = [];
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.storage.from(BK).list(cur, { limit: 1000, offset });
      if (error || !data || !data.length) break;
      for (const f of data) (f.id ? out : stack).push(`${cur}/${f.name}`);
      if (data.length < 1000) break;
    }
  }
  return out;
}

/** 2026-08-22_2247 — يُقرأ كتاريخ ويُرتَّب كنصّ. */
function stamp(d = new Date()) {
  const p2 = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
       + `_${p2(d.getHours())}${p2(d.getMinutes())}`;
}

/** يقرأ الوقت من اسم الملف نفسه، فلا يعتمد على بيانات التخزين الوصفية. */
export function backupDate(name) {
  const m = /^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})/.exec(name || '');
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
}

export const backups = {
  /** لقطة جديدة. `auto` تُعلّم النسخة التي أخذها النظام قبل حذفٍ جماعي. */
  async create({ auto = false } = {}) {
    const { data: snap, error } = await sb.rpc('admin_snapshot');
    if (error) throw error;

    const base = `${stamp()}${auto ? '-auto' : ''}`;
    const body = new Blob([JSON.stringify(snap)], { type: 'application/json' });
    const up = await sb.storage.from(BK)
      .upload(`${SNAP_DIR}/${base}.json`, body, { contentType: 'application/json', upsert: true });
    if (up.error) throw up.error;

    // الملفّات محاولةٌ حسنة النيّة: فشل نسخة لا يُسقط النسخة الاحتياطية كلّها.
    const files = {};
    for (const [bucket, paths] of snapFiles(snap)) {
      let copied = 0;
      for (const path of paths) {
        try {
          const r = await sb.storage.from(bucket)
            .copy(path, `${dirOf(bucket)}/${base}/${path}`, { destinationBucket: BK });
          if (!r.error) copied += 1;
        } catch { /* ملفٌّ واحد لا يُفسد اللقطة */ }
      }
      files[bucket] = { copied, total: paths.length };
    }
    const rc = files.receipts || { copied: 0, total: 0 };
    const md = files['service-media'] || { copied: 0, total: 0 };
    return { name: `${base}.json`, counts: snap.counts || {}, receipts_copied: rc.copied,
             receipts_total: rc.total, media_copied: md.copied, media_total: md.total, files };
  },

  async list() {
    const { data, error } = await sb.storage.from(BK)
      .list(SNAP_DIR, { limit: 100, sortBy: { column: 'name', order: 'desc' } });
    if (error) throw error;
    return (data || [])
      .filter((f) => f.name.endsWith('.json'))
      .map((f) => ({
        name: f.name,
        base: f.name.replace(/\.json$/, ''),
        auto: f.name.includes('-auto'),
        at: backupDate(f.name),
        size: f.metadata?.size || 0,
      }));
  },

  async read(name) {
    const { data, error } = await sb.storage.from(BK).download(`${SNAP_DIR}/${name}`);
    if (error) throw error;
    return JSON.parse(await data.text());
  },

  /** يعيد الصفوف ثمّ الملفّات. الملفّات تُنسخ ولا تُستبدل: الموجود أحدث. */
  async restore(name, { includeSettings = false } = {}) {
    const snap = await this.read(name);
    const { data, error } = await sb.rpc('admin_restore_snapshot', {
      p_data: snap, p_include_settings: includeSettings,
    });
    if (error) throw error;

    const base = name.replace(/\.json$/, '');
    const back = {};
    for (const [bucket, paths] of snapFiles(snap)) {
      let n = 0;
      for (const path of paths) {
        try {
          const r = await sb.storage.from(BK)
            .copy(`${dirOf(bucket)}/${base}/${path}`, path, { destinationBucket: bucket });
          if (!r.error) n += 1;
        } catch { /* موجودٌ أصلًا، أو لم يُنسخ يوم اللقطة */ }
      }
      back[bucket] = n;
    }
    return { ...(data || {}), receipts_restored: back.receipts || 0,
             media_restored: back['service-media'] || 0 };
  },

  /** اللقطة وكلُّ ما نُسخ معها، في كلّ مجلّدٍ من مجلّدات الدلو (files/ وservice-media/ وما يأتي). */
  async remove(name) {
    const base = name.replace(/\.json$/, '');
    const { data: tops } = await sb.storage.from(BK).list('', { limit: 100 });
    const dirs = (tops || []).filter((t) => !t.id && t.name !== SNAP_DIR).map((t) => t.name);
    if (!dirs.includes(FILE_DIR)) dirs.push(FILE_DIR);
    const kids = [];
    for (const d of dirs) kids.push(...await listDeep(`${d}/${base}`));
    for (let i = 0; i < kids.length; i += 100) {
      try { await sb.storage.from(BK).remove(kids.slice(i, i + 100)); } catch { /* لاحقًا */ }
    }
    const { error } = await sb.storage.from(BK).remove([`${SNAP_DIR}/${name}`]);
    if (error) throw error;
  },

  async link(name, seconds = 300) {
    const { data, error } = await sb.storage.from(BK)
      .createSignedUrl(`${SNAP_DIR}/${name}`, seconds, { download: name });
    if (error) throw error;
    return data.signedUrl;
  },
};

/* ── رسائل التواصل ──────────────────────────────────────────────────────
   القوالب صارت صفوفًا في القاعدة تملكها إيمان، لا نصوصًا محفورة في الكود.
   والحقول بين قوسين معقوفين تُبدَّل هنا عند الإرسال: بدونها تكتب اسم كل
   عميلة بيدها في كل مرّة، وقالبٌ كهذا يُهجَر بعد ثالث استعمال. */

export const TEMPLATE_FIELDS = [
  '{الاسم}', '{التاريخ}', '{الوقت}', '{الخدمة}', '{الإجمالي}',
  '{العربون}', '{المتبقي}', '{الموقع}', '{رابط الحجز}', '{الاسم التجاري}',
];

/* رسائل الأعمال عند ميتا لا تُرسل نصًّا حرًّا: تُعتمد قوالبها مسبقًا،
   ومتغيّراتها مرقّمة. وهذا يترجم أسماء إيمان إلى أرقامها بترتيب ظهورها
   — نفس ترتيب wa_vars في القاعدة، فما تنسخه هو ما يُرسَل. */
export function waVars(body) {
  const out = [];
  for (const m of String(body || '').matchAll(/\{[^}]{1,24}\}/g)) {
    if (!out.includes(m[0])) out.push(m[0]);
  }
  return out;
}

export function waTemplateText(body) {
  let out = String(body || '');
  waVars(body).forEach((v, i) => { out = out.split(v).join(`{{${i + 1}}}`); });
  return out;
}

export function fillTemplate(body, b = {}, extra = {}) {
  const items = b.booking_items || b.items || [];
  const due = Number(b.price || 0) - Number(b.deposit || 0);
  const map = {
    '{الاسم}':          b.client_name || '',
    '{التاريخ}':        b.the_date ? fmtDate(b.the_date) : '',
    '{الوقت}':          b.start_time ? fmtTime(b.start_time) : '',
    '{الخدمة}':         items.map((i) => i.service_name).filter(Boolean).join(' + '),
    '{الإجمالي}':       riyal(b.price || 0),
    '{العربون}':        riyal(b.deposit || 0),
    '{المتبقي}':        riyal(Math.max(due, 0)),
    '{الموقع}':         b.loc_text || '',
    '{رابط الحجز}':     extra.link || '',
    '{الاسم التجاري}':  extra.business || CFG.BUSINESS_NAME || '',
  };
  // الحقل غير المعروف يبقى كما هو بدل أن يُمحى: خطؤها يجب أن يُرى لا يُبتلع.
  return String(body || '').replace(/\{[^}]{1,24}\}/g, (m) => (m in map ? map[m] : m));
}

export const admin = {
  async signIn(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },
  signOut: () => sb.auth.signOut(),
  async session() {
    const { data } = await sb.auth.getSession();
    return data.session;
  },

  /** الدخل (§٧ص): الحجوزات المكتملة كلُّها بتاريخها وسعرها وصاحبتها وسطور خدماتها (لعددها وحده)، فتجمعها الصفحة
   *  بشهر الموعد. لا تكفي
   *  حجوزات اللوحة — تُحمَّل من ١٢٠ يومًا مضت — فشهرٌ أقدم كان سيظهر ناقصًا. وتُقرأ صفحاتٍ من ألف لأنّ
   *  الخادم يقطع ما زاد على ألفٍ في الطلب الواحد بصمت، فيُجمع دخلٌ ناقص ولا خطأ يُرى. */
  async doneIncome() {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('bookings').select('the_date, start_time, price, client_name, client_phone, booking_items(id)')
        .eq('status', 'done').order('the_date', { ascending: true }).range(from, from + 999);
      if (error) throw error;
      rows.push(...(data || []));
      if (!data || data.length < 1000) return rows;
    }
  },

  async bookings({ from, to, statuses, search, limit = 300 } = {}) {
    let q = sb.from('bookings')
      .select('*, booking_items(*)')
      .order('the_date', { ascending: true })
      .order('start_time', { ascending: true })
      .limit(limit);
    if (from) q = q.gte('the_date', from);
    if (to) q = q.lte('the_date', to);
    if (statuses?.length) q = q.in('status', statuses);
    if (search) {
      const phone = normalisePhone(search);
      q = phone ? q.eq('client_phone', phone) : q.ilike('client_name', `%${search}%`);
    }
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },

  async booking(id) {
    const { data, error } = await sb.from('bookings')
      .select('*, booking_items(*)').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },

  async update(id, patch) {
    const { data, error } = await sb.from('bookings').update(patch).eq('id', id).select().maybeSingle();
    if (error) throw error;
    return data;
  },

  async setStatus(id, status, extra = {}) {
    const patch = { status, ...extra };
    if (status === 'confirmed') patch.confirmed_at = new Date().toISOString();
    if (status === 'done') patch.completed_at = new Date().toISOString();
    const row = await admin.update(id, patch);
    await admin.log(id, `status:${status}`);
    return row;
  },

  async log(bookingId, action, detail = null) {
    await sb.from('activity_log').insert({ booking_id: bookingId, actor: 'admin', action, detail });
  },

  /* الحجز وبنوده صفقةٌ واحدة في القاعدة. كانا طلبين، فكان انقطاعٌ بينهما
     يترك في الأجندة حجزًا بلا خدمات ولا سعر. والمفتاح يجعل الإعادة آمنة:
     إن كان الطلب قد وصل ونُفّذ وضاع جوابه، رُدّ الحجز نفسه لا حجزٌ ثانٍ. */
  async createBooking(row, items, idem = uuid()) {
    return retrying(async () => {
      const { data, error } = await sb.rpc('admin_create_booking', {
        p_booking: row, p_items: items, p_idem: idem,
      });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
    });
  },

  /** مجموعةٌ كاملة في نداءٍ ذرّي واحد: تتمّ أو لا تُبقي أثرًا. */
  async createGroup(people, label = null, idem = uuid()) {
    return retrying(async () => {
      const { data, error } = await sb.rpc('admin_create_group', {
        p_people: people, p_label: label, p_idem: idem,
      });
      if (error) throw error;
      return data || [];
    });
  },

  async replaceItems(bookingId, items, discountPerPerson = null) {
    return retrying(async () => {
      const { data, error } = await sb.rpc('admin_replace_items', {
        p_booking_id: bookingId, p_items: items,
        p_discount_per_person: discountPerPerson,
      });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
    });
  },

  async templates() {
    const { data, error } = await sb.from('message_templates')
      .select('*').eq('active', true).order('pinned', { ascending: false })
      .order('sort').order('created_at');
    if (error) throw error;
    return data || [];
  },
  async saveTemplate(row) {
    const { data, error } = await sb.from('message_templates').upsert(row).select().maybeSingle();
    if (error) throw error;
    return data;
  },
  async deleteTemplate(id) {
    // المدمجة تُخفى ولا تُحذف: حذفها يعني ضياع نصٍّ لا تملك استعادته.
    const { error } = await sb.from('message_templates').update({ active: false }).eq('id', id);
    if (error) throw error;
  },

  /** حصائل الزوّار — مجموعةً لا سطرًا سطرًا. */
  async visits(from, to) {
    const { data, error } = await sb.rpc('admin_visits', { p_from: from, p_to: to });
    if (error) throw error;
    return (Array.isArray(data) ? data[0] : data) || null;
  },
  async visitsMonthly(months = 12) {
    const { data, error } = await sb.rpc('admin_visits_monthly', { p_months: months });
    if (error) throw error;
    return data || [];
  },

  /* ــ اشتراطات الأحياء ــــــــــــــــــــــــــــــــــــــــــــــــــ

     مجموعاتٌ لا حيًّا حيًّا: تختار صاحبة العمل أحياءً وتضع عليها حكمًا
     واحدًا وتحفظه باسم، ثم تصنع مجموعةً أخرى بحكمٍ آخر. والحدود مزروعة
     في القاعدة مرّةً واحدة — لا استيراد ولا ملفّ.                     */

  /** كلّ حيّ ومجموعته إن كان في واحدة. */
  async districts() {
    const { data, error } = await sb.rpc('admin_districts');
    if (error) throw error;
    return data || [];
  },

  /** قاعدة العميلات: صفٌّ لكلّ عميلة، من سجلٍّ يبقى بعد الحذف الجماعيّ. */
  async clients() {
    const { data, error } = await sb.rpc('admin_clients');
    if (error) throw error;
    return data || [];
  },

  /** المجموعات بأحيائها وأسعارها. */
  async hoodGroups() {
    const { data, error } = await sb.rpc('admin_hood_groups');
    if (error) throw error;
    return data || [];
  },

  /** حفظُ مجموعة — جديدةً أو معدَّلة. القاعدة ترفض حيًّا في مجموعتين
      وتسمّيه، فالحكمان المتناقضان على موقعٍ واحد لا يُترك بينهما ترجيح. */
  async saveHoodGroup(group) {
    const { data, error } = await sb.rpc('admin_save_hood_group', { p_group: group });
    if (error) throw error;
    return data;
  },

  /* مجرِّب الموقع. المعاينة تتخطّى المفتاح في القاعدة — وصلاحيةُ المدير
     تُفحص هناك لا هنا — فتجرّب صاحبة العمل شرطًا بلا إشعال حارسٍ على
     العميلات. وقع مرّة أنّ التجربة الوحيدة الممكنة كانت إشعالَه. */
  async previewLocation(url, people = 1, serviceIds = null) {
    const pt = await mapPoint(url);
    if (!pt || pt.reason) return { ok: false, reason: pt?.reason || 'no_coords' };
    const r = await checkLocation(pt.lat, pt.lng, people, true, serviceIds);
    return { ok: true, ...pt, result: r };
  },

  async deleteHoodGroup(id) {
    const { error } = await sb.rpc('admin_delete_hood_group', { p_id: id });
    if (error) throw error;
  },

  /* ــ الرسائل التلقائية ــــــــــــــــــــــــــــــــــــــــــــــــــ */

  /** الطابور كما تراه اللوحة: ما جُدول وما أُرسل وما فشل ولماذا. */
  async outbox(limit = 100) {
    const { data, error } = await sb.rpc('admin_outbox', { p_limit: limit });
    if (error) throw error;
    return data || [];
  },

  /** بعد تغيير توقيت رسالةٍ تلقائية: تسري على الحجوزات القائمة لا القادمة
   *  وحدها. تمسح ما لم يُرسل وتعيد بناءه. */
  async rescheduleAuto() {
    const { data, error } = await sb.rpc('admin_reschedule_auto');
    if (error) throw error;
    return Number(data) || 0;
  },

  /** المعاينة تُصاغ في القاعدة لا في المتصفّح: النصّ الذي يظهر هنا هو
   *  النصّ الذي يصل العميلة حرفًا بحرف. */
  async renderTemplate(body, bookingId) {
    const { data, error } = await sb.rpc('render_template',
      { p_body: body, p_booking: bookingId });
    if (error) throw error;
    return data || '';
  },

  /** رسالة تجربة إلى رقمٍ تكتبه إيمان. نصٌّ حرّ لا قالب، فيلزم أن تكون
   *  راسلَت الرقمَ من جوّالها قبل قليل — وإلّا رفضه واتساب. */
  async sendTest(phone) {
    const { data, error } = await sb.rpc('admin_send_test', { p_phone: phone });
    if (error) throw error;
    return data;
  },

  /** قراءة جواب ميتا فورًا بدل انتظار الدورة. */
  async reconcile() {
    const { data, error } = await sb.rpc('admin_reconcile');
    if (error) throw error;
    return Number(data) || 0;
  },

  async services() {
    const { data, error } = await sb.from('services').select('*').order('sort');
    if (error) throw error;
    return data || [];
  },
  async saveService(row) {
    const { data, error } = await sb.from('services').upsert(row).select().maybeSingle();
    if (error) throw error;
    return data;
  },
  /* الحذف الجماعي: معاينة تعدّ ولا تمسّ شيئًا، ثم تنفيذ يحذف ويرجع
     مسارات الإيصالات لتُمحى من التخزين — القاعدة تمنع حذفها مباشرة. */
  async purgePreview(from = null, to = null) {
    const { data, error } = await sb.rpc('admin_purge_bookings',
      { p_from: from, p_to: to, p_dry: true });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return { count: Number(row?.affected || 0), receipts: row?.receipts || [] };
  },
  async purgeBookings(from = null, to = null) {
    const { data, error } = await sb.rpc('admin_purge_bookings',
      { p_from: from, p_to: to, p_dry: false });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    const files = (row?.receipts || []).filter(Boolean);
    // فشل محو الملفات لا يُبطل الحذف — الحجوزات ذهبت، والملفات تصير يتيمة
    // ويلتقطها تنظيف اليتامى في الفتح التالي.
    if (files.length) { try { await sb.storage.from('receipts').remove(files); } catch { /* لاحقًا */ } }
    return { count: Number(row?.affected || 0), files: files.length };
  },
  async deleteService(id) {
    // Soft delete: existing bookings snapshot their own service details, but
    // keeping the row means historical reports still resolve the reference.
    const { error } = await sb.from('services').update({ active: false }).eq('id', id);
    if (error) throw error;
  },

  async rules() {
    const { data, error } = await sb.from('availability_rules')
      .select('*').order('weekday').order('start_time');
    if (error) throw error;
    return data || [];
  },
  async saveRule(row) {
    const { data, error } = await sb.from('availability_rules').upsert(row).select().maybeSingle();
    if (error) throw error;
    return data;
  },
  async deleteRule(id) {
    const { error } = await sb.from('availability_rules').delete().eq('id', id);
    if (error) throw error;
  },

  async overrides(from, to) {
    let q = sb.from('date_overrides').select('*').order('the_date');
    if (from) q = q.gte('the_date', from);
    if (to) q = q.lte('the_date', to);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  async saveOverride(row) {
    const { data, error } = await sb.from('date_overrides').upsert(row).select().maybeSingle();
    if (error) throw error;
    return data;
  },
  async deleteOverride(id) {
    const { error } = await sb.from('date_overrides').delete().eq('id', id);
    if (error) throw error;
  },

  /* فتراتٌ مخصّصة لخدمة (§٧ع): المديرة تقرأ وتكتب مباشرةً (سياسة admin_all_reserved). والمشغّل في القاعدة
     يطبّع الأيام والخدمات ويردّ التعارض — فهذه تنقل خطأه كما هو، ولا تحكم بشيء. */
  async reservedPeriods() {
    const { data, error } = await sb.from('reserved_periods').select('*').order('created_at');
    if (error) throw error;
    return data || [];
  },
  async saveReserved(row) {
    const { id, ...rest } = row;
    const { data, error } = await (id
      ? sb.from('reserved_periods').update(rest).eq('id', id).select().maybeSingle()
      : sb.from('reserved_periods').insert(rest).select().maybeSingle());
    if (error) throw error;
    return data;
  },
  async deleteReserved(id) {
    const { error } = await sb.from('reserved_periods').delete().eq('id', id);
    if (error) throw error;
  },

  async settings() {
    const { data, error } = await sb.from('settings').select('*').eq('id', 1).maybeSingle();
    if (error) throw error;
    return data;
  },
  async saveSettings(patch) {
    const { data, error } = await sb.from('settings')
      .update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1).select().maybeSingle();
    if (error) throw error;
    return data;
  },

  /** New requests arrive without a refresh. Realtime honours RLS, so only a
   *  signed-in admin ever receives these rows. */
  onBookingChange(handler) {
    const ch = sb.channel('bookings-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' },
          (payload) => handler(payload))
      .subscribe();
    return () => sb.removeChannel(ch);
  },

  /** كلُّ شيء في ملفٍّ واحد.
   *
   *  كان هذا يقرأ ستّة جداول بنفسه، واللقطة السحابية تقرأ ستّةً أخرى —
   *  فكان لكلمة «نسخة كاملة» معنيان. والأسوأ أنّ ما لا سياسةَ قراءةٍ له
   *  (الزوّار، وفحوص الإيصال، وعدّاد الأرقام) لا يصل المتصفّح أصلًا،
   *  فكان يخرج فارغًا بلا شكوى.
   *
   *  فصار المصدر واحدًا: `admin_snapshot` في القاعدة. ما يُنزَّل هو نفسه
   *  ما يُحفَظ في السحابة، بايتًا ببايت. */
  async exportAll() {
    const { data, error } = await sb.rpc('admin_snapshot');
    if (error) throw error;
    return { ...data, exported_at: new Date().toISOString() };
  },
};

/* ── WhatsApp message templates ────────────────────────────────────────────
   One tap, already written. The previous system opened an empty chat and left
   the artist to type the same Arabic paragraph every time.
   ------------------------------------------------------------------------ */
export const templates = {
  confirm: (b, link) =>
    `أهلاً ${b.client_name} 🌸\nتم تأكيد موعدك مع ${CFG.BUSINESS_NAME}:\n\n`
    + `📅 ${fmtDate(b.the_date)}\n🕐 ${fmtTime(b.start_time)}\n`
    + `💄 ${(b.booking_items || []).map((i) => i.service_name).join(' + ')}\n`
    + `💰 الإجمالي: ${riyal(b.price)}${Number(b.deposit) > 0 ? `\n✅ العربون المستلم: ${riyal(b.deposit)}\n⏳ المتبقي: ${riyal(b.price - b.deposit)}` : ''}\n`
    + (link ? `\nلمتابعة حجزك:\n${link}` : '')
    + `\n\nبانتظارك 💗`,

  reminder: (b) =>
    `تذكير بموعدك غدًا مع ${CFG.BUSINESS_NAME} 🌸\n\n`
    + `📅 ${fmtDate(b.the_date)}\n🕐 ${fmtTime(b.start_time)}\n`
    + `${b.loc_text ? `📍 ${b.loc_text}\n` : ''}`
    + `${Number(b.price - b.deposit) > 0 ? `\nالمتبقي: ${riyal(b.price - b.deposit)}` : ''}`
    + `\n\nنراكِ غدًا 💗`,

  // العربون محسوب ومخزَّن مع الحجز، فلا يفترق ما يقوله القالب عمّا في اللوحة.
  deposit: (b) =>
    `أهلاً ${b.client_name} 🌸\nلتثبيت موعدك بتاريخ ${fmtDate(b.the_date)} الساعة ${fmtTime(b.start_time)}، `
    + `يلزم عربون ${riyal(Number(b.deposit_due || 0))} من إجمالي ${riyal(b.price)}.\n\nشاكرين لكِ 💗`,

  thanks: (b) =>
    `شكرًا لثقتك ${b.client_name} 🌸\nسعدنا بخدمتك اليوم.\n\n`
    + `إن أعجبك العمل نتشرف بتقييمك ومشاركة صورك معنا 💗`,

  reject: (b) =>
    `أهلاً ${b.client_name} 🌸\nنعتذر، موعد ${fmtDate(b.the_date)} الساعة ${fmtTime(b.start_time)} `
    + `غير متاح حاليًا.\n\nيسعدنا اقتراح موعد آخر يناسبك 💗`,

  driverDay: (bookings, dateStr) =>
    `خطة اليوم — ${fmtDate(dateStr)}\n\n`
    + bookings.map((b, i) =>
        `${i + 1}) ${fmtTime(b.start_time)} — ${b.client_name}\n`
        + `${b.loc_text ? `   ${b.loc_text}\n` : ''}`
        + `${b.loc_map ? `   ${b.loc_map}\n` : ''}`).join('\n'),

  driverOne: (b) =>
    `موقع العميلة: ${b.client_name}\n`
    + `الموعد: ${fmtDate(b.the_date)} — ${fmtTime(b.start_time)}\n`
    + `${b.loc_text ? `${b.loc_text}\n` : ''}${b.loc_map || ''}`,
};

/* ── Small UI utilities shared by both surfaces ────────────────────────── */

let toastHost = null;
export function toast(message, kind = '') {
  if (!toastHost) {
    toastHost = document.createElement('div');
    toastHost.className = 'toast-stack';
    toastHost.setAttribute('role', 'status');
    toastHost.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastHost);
  }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  toastHost.appendChild(el);
  // Each toast owns its own timer, so a burst queues instead of clobbering.
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

/** Opens a sheet with focus handling: Escape closes, focus is trapped while
 *  open and restored to whatever opened it. */
export function openSheet(el) {
  const opener = document.activeElement;
  el.classList.add('open');
  el.removeAttribute('hidden');
  document.body.style.overflow = 'hidden';
  /* الصفحة تتنحّى فيظهر خلف الورقة مشهدُ الساعة نفسه لا بطاقاتٌ مطموسة:
     تقرأ صاحبته التفاصيل وخلفها سماؤها. تعود الصفحة متى أُغلقت. */
  document.body.classList.add('sheeting');

  const focusables = () => el.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  setTimeout(() => focusables()[0]?.focus(), 60);

  function onKey(e) {
    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab') return;
    const items = Array.from(focusables()).filter((n) => !n.disabled && n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function onClick(e) { if (e.target === el) close(); }

  function close() {
    el.classList.remove('open');
    document.body.style.overflow = '';
    document.body.classList.remove('sheeting');
    document.removeEventListener('keydown', onKey);
    el.removeEventListener('click', onClick);
    setTimeout(() => { el.setAttribute('hidden', ''); opener?.focus?.(); }, 260);
  }

  document.addEventListener('keydown', onKey);
  el.addEventListener('click', onClick);
  el._close = close;
  return close;
}

export function closeSheet(el) { el?._close?.(); }

export function download(filename, text, type = 'application/json') {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  // Revoking synchronously cancels the download in some browsers.
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 2000);
}

/** RFC 4180 CSV: quote every field, double inner quotes. A comma in an
 *  address used to shift every column after it. */
export function toCSV(rows, headers) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = headers.map((h) => q(h.label)).join(',');
  const body = rows.map((r) => headers.map((h) => q(h.get(r))).join(',')).join('\r\n');
  return `﻿${head}\r\n${body}`;
}
