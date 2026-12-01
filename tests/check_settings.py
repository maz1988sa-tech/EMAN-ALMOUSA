# الإعدادات قائمةٌ تفتح صفحات (§٧س). يقيس ما تراه صاحبة العمل وما يصل القاعدة: القائمة
# بمجموعاتها وصفوفها بترتيبها، والأيقونات والعناوين والأسهم على خطٍّ واحد، والسطر تحت كلّ صفٍّ
# من الإعدادات نفسها؛ ومفتاح «استقبال حجوزات جديدة» يُحفظ لحظة الضغط والإيقاف يسأل أوّلًا؛ وكلّ
# صفحةٍ تحفظ أعمدتها وحدها وتردّ الخطأ قبل الإرسال؛ والخروج بتغييرٍ لم يُحفظ يسأل؛ والعميلات
# والزوّار صفحةٌ بزرّين؛ واشتراطات الأحياء تحت رابط الموقع؛ والدخل بأشهره وإجماليّه ومتوسّطه ونافذةِ كلّ
# شهرٍ ونسخِها بصيغة واتساب — على ٣٦٠ و٣٩٠ و٤٤٠.
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import harness as _H
import asyncio, os, re, math, calendar, datetime, http.server, socketserver, threading, functools
from playwright.async_api import async_playwright
ROOT = str(_H.ROOT)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(H, directory=ROOT))
PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = open(os.path.join(ROOT, "dev/mock-supabase.js"), encoding="utf-8").read()

GROUPS = ["الحجز", "الخدمات والمال", "التواصل", "العميلات والزوّار", "البيانات"]
ROWS = [("hours", "أوقات العمل"), ("exceptions", "الإجازات والاستثناءات"), ("rules", "قواعد الحجز"),
        ("location", "الموقع والأحياء"), ("services", "الخدمات والأسعار"), ("deposit", "العربون والتحويل"), ("income", "الدخل"),
        ("messages", "الرسائل"), ("numbers", "أرقام التواصل"), ("page", "صفحة الحجز"),
        ("clients", "العميلات"), ("visitors", "الزوّار"), ("backup", "النسخ الاحتياطي"), ("delete", "حذف الحجوزات")]
SUMS = {"hours": "4 أيام في الأسبوع", "rules": "مهلة 4 ساعات · حتى 120 يومًا",
        "location": "رابط الموقع اختياري · فحص الأحياء مطفأ",
        "services": "3 خدمات · خصم المجموعة 100", "deposit": "الراجحي · فحص الإيصال مطفأ",
        "messages": "3 رسائل · التلقائي في وضع المعاينة", "numbers": "واتساب 050 111 2222",
        "page": "إيمان آل موسى · إنستقرام وتيك توك", "backup": "لم تُؤخذ نسخةٌ بعد"}
KEYS = {"rules": {"travel_buffer_min", "slot_step_min", "min_lead_hours", "max_advance_days", "show_closed_months", "closed_month_word"},
        "deposit": {"receipt_ocr_required", "bank_name", "iban", "beneficiary_name"},
        "numbers": {"whatsapp_phone", "driver_phone"},
        "page": {"business_name", "tagline", "instagram_url", "tiktok_url"},
        "discount": {"group_discount_amount"}, "location": {"require_loc_map"}}
R = []
def rec(n, ok, note=""): R.append((n, ok)); print(("PASS " if ok else "FAIL ") + n + ((" — " + note) if note else ""))

LIST = """()=>{const rows=[...document.querySelectorAll('.setrow')], q=(e,s)=>e.querySelector(s).getBoundingClientRect();
  const spread=(xs)=>xs.length?Math.max(...xs)-Math.min(...xs):99;
  return {head:(document.querySelector('#view .sec-head h2')||{}).textContent,
    groups:[...document.querySelectorAll('.setgroup > p.label')].map(e=>e.textContent.trim()),
    rows:rows.map(e=>[e.dataset.setpage, e.querySelector('.t').textContent.trim()]),
    sums:Object.fromEntries(rows.map(e=>[e.dataset.setpage, e.querySelector('.s').textContent.trim()])),
    badge:+spread(rows.map(e=>q(e,'.badge').right)).toFixed(2), title:+spread(rows.map(e=>q(e,'.t').right)).toFixed(2),
    go:+spread(rows.map(e=>q(e,'.go').left)).toFixed(2), minH:Math.min(...rows.map(e=>e.getBoundingClientRect().height)),
    clip:rows.filter(e=>[...e.querySelectorAll('.t,.s')].some(x=>x.scrollWidth>x.clientWidth+1)).length,
    mid:Math.max(...rows.map(e=>{const a=q(e,'.badge'),c=e.getBoundingClientRect();return Math.abs((a.top+a.bottom)/2-(c.top+c.bottom)/2);})),
    over:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    arrow:getComputedStyle(document.querySelector('.setrow .go svg')).transform,
    old:document.querySelectorAll('.panebar,.panetab,#saveSettings').length}}"""
PAGE = """()=>{const b=document.getElementById('setBack'), h=document.querySelector('#view .sec-head h2');
  return {back:!!b, title:h?h.textContent.trim():'', al:b&&h?+(b.getBoundingClientRect().right-h.getBoundingClientRect().right).toFixed(2):null,
    seg:[...document.querySelectorAll('.setseg button')].map(e=>[e.dataset.setpage,e.getAttribute('aria-pressed')]),
    count:(()=>{const c=document.querySelector('#view .sec-head .count'); return c?c.hidden:null})()}}"""
UPD = "()=>(window.__UPDATES||[]).filter(x=>x.table==='settings').map(x=>x.v)"

# ── الدخل (§٧ص) ──────────────────────────────────────────────────────────────────
MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
def ar(n): return str(n).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))
def jsround(x): return math.floor(x + 0.5)          # Math.round في الصفحة، لا تقريبُ بايثون إلى الزوجيّ
def n_done(n): return ("شهرٍ واحدٍ منتهٍ" if n == 1 else "شهرين منتهيين" if n == 2
                       else f"{ar(n)} {'أشهرٍ منتهية' if n <= 10 else 'شهرًا منتهيًا'}")
def digits(t): return int(re.sub(r"[^0-9]", "", t or "") or 0)
def svc_word(n): return ("خدمة واحدة" if n == 1 else "خدمتان" if n == 2      # arTimes في اللوحة
                         else f"{n:,} {'خدمات' if n <= 10 else 'خدمة'}")
# صفحة الدخل كما تُرى: الأشهر بمبالغها، وبطاقة الإجمالي والمتوسّط، وحافّةُ المبالغ في البطاقتين معًا.
INC = """()=>{const MON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const num=(e)=>Number((e?e.textContent:'').replace(/[^0-9]/g,''));
  const rows=[...document.querySelectorAll('#incList .rowline')], tot=[...document.querySelectorAll('#incSum .rowline')];
  const xs=[...document.querySelectorAll('#incList .amt, #incSum .amt')].map(e=>e.getBoundingClientRect().left);
  return {n:rows.length, cur:MON[new Date().getMonth()],
    months:rows.map(r=>r.querySelector('.t').firstChild.textContent.trim()),
    years:rows.map(r=>(r.querySelector('.t small')||{}).textContent||''),
    amts:rows.map(r=>num(r.querySelector('.amt').firstChild)),
    keys:rows.map(r=>r.dataset.incm||''),
    zeros:rows.filter(r=>r.classList.contains('zero')).length,
    sum:tot.map(r=>[r.querySelector('.t').textContent.trim(), r.querySelector('.s').textContent.trim(), r.querySelector('.amt').textContent.trim()]),
    shown:!document.getElementById('incSum').hidden,
    edge:xs.length>1?+(Math.max(...xs)-Math.min(...xs)).toFixed(2):99}}"""
# نافذة الشهر: العنوان وسنته، وكلّ سطرٍ [الاسم، التاريخ، المبلغ، عدد الخدمات] ورقمُ ترتيبه، وسطرا صندوق الإجمالي
# بترتيبهما («عدد الخدمات» ثمّ المبلغ)؛ وبُعدُ التاريخ عن منتصف سطره، وفرقُ حوافّ المبالغ والعدد (يسارُها في الاتجاه
# من اليمين) وحوافّ الأسماء، وحجمُ خطّ الحبّة إلى خطّ الاسم؛ وزرّ النسخ يمين العنوان والإغلاق يساره.
SHEET = """()=>{const s=document.getElementById('sheet'), t=document.getElementById('sheetTitle');
  const R=(e)=>e.getBoundingClientRect(), cx=(e)=>{const r=R(e); return (r.left+r.right)/2;};
  const num=(e)=>Number((e?e.textContent:'').replace(/[^0-9]/g,'')), q=(r,c)=>r.querySelector(c);
  const ln=[...document.querySelectorAll('.inc-sheet .ln')], trs=[...document.querySelectorAll('.inc-sheet .tot .tr')], all=[...ln,...trs];
  const mon=document.querySelector('.inc-sheet .tr-sum'), cnt=document.querySelector('.inc-sheet .tr-svc');
  const sp=(xs)=>xs.length?+(Math.max(...xs)-Math.min(...xs)).toFixed(2):99;
  /* الاسم نصُّ خانته بلا الحبّة: آخر كلمةٍ منه والحبّة في `.nw` معًا. */
  const nmText=(r)=>{const c=q(r,'.nm')?q(r,'.nm').cloneNode(true):null; if(!c) return ''; c.querySelectorAll('.cnt').forEach(e=>e.remove()); return c.textContent.trim();};
  const pill=document.querySelector('.inc-sheet .ln .cnt'), nm=pill&&pill.closest('.nm'), cp=document.getElementById('incCopy'), x=document.getElementById('sheetClose');
  return {open:!s.hidden, title:t.firstChild?t.firstChild.textContent.trim():'', year:(t.querySelector('.inc-y')||{}).textContent||'',
    lines:ln.map(r=>[nmText(r), q(r,'i').textContent.trim(), num(q(r,'b')), q(r,'.cnt')?num(q(r,'.cnt')):-1]),
    nos:ln.map(r=>q(r,'.no')?q(r,'.no').textContent.trim():''),
    trs:trs.map(r=>r.classList.contains('tr-svc')?'count':r.classList.contains('tr-sum')?'money':'?'),
    tot:mon?[q(mon,'span').textContent.trim(), q(mon,'i').textContent.trim(), num(q(mon,'b'))]:null,
    count:cnt?[q(cnt,'span').textContent.trim(), num(q(cnt,'b'))]:null,
    mid:all.length?+Math.max(...all.map(r=>Math.abs(cx(q(r,'i'))-cx(r)))).toFixed(2):99,
    edge:sp(all.map(r=>R(q(r,'b')).left)), names:sp(ln.filter(r=>q(r,'.nm')).map(r=>R(q(r,'.nm')).right)),
    pill:pill&&nm?+(parseFloat(getComputedStyle(pill).fontSize)/parseFloat(getComputedStyle(nm).fontSize)).toFixed(2):99,
    /* الحبّة وآخر كلمةٍ من الاسم في `.nw` لا ينكسر: أسماء المحاكي قصيرةٌ لا تنكسر أصلًا، فتُقرأ القاعدة نفسها مع الهندسة. */
    glued:ln.every(r=>{const w=q(r,'.nw'), c=q(r,'.cnt'); if(!w||!c||!w.contains(c)) return false; const cs=getComputedStyle(w);
      return (cs.textWrapMode||cs.whiteSpace)==='nowrap' && R(w).height<30;}),
    head:!!cp && R(cp).width>0 && R(cp).left>=R(t).right-.5 && R(x).right<=R(t).left+.5}}"""
CLIP = """()=>{window.__COPIED=null; Object.defineProperty(navigator,'clipboard',{configurable:true,
  value:{writeText:(t)=>{window.__COPIED=t; return Promise.resolve();}}});}"""

def inc_totals(T, inc):
    a, s = inc["amts"], inc["sum"]; done = a[1:]
    ok = inc["shown"] and len(s) == 2 and s[0][:2] == ["إجمالي الدخل", f"منذ {inc['months'][-1]} {inc['years'][-1]} حتى اليوم"] \
        and digits(s[0][2]) == sum(a)
    rec(T + "«إجمالي الدخل» تحت الأشهر: مجموعها كلِّها والشهرُ الحاليّ داخله، منذ أوّل شهر", ok, f"{s[:1]} · المتوقّع {sum(a)}")
    if done:
        avg = jsround(sum(done) / len(done))
        ok = len(s) == 2 and s[1][:2] == ["متوسّط الدخل في الشهر", f"من {n_done(len(done))} · {inc['cur']} يدخل حين ينتهي"] \
            and digits(s[1][2]) == avg
    else:
        avg = None
        ok = len(s) == 2 and s[1] == ["متوسّط الدخل في الشهر", "يظهر حين ينتهي أوّلُ شهر", "—"]
    rec(T + "و«متوسّط الدخل في الشهر» من الأشهر المنتهية وحدها، والخالية منها أصفارٌ تُعدّ", ok, f"{s[1:]} · المتوقّع {avg}")
    rec(T + "ومبلغا الإجمالي والمتوسّط على حافّة مبالغ الأشهر", inc["edge"] < .6, f"فرق {inc['edge']}")

def sheet_checks(T, sh, key, amount, current):
    y, mo = map(int, key.split("-")); mn = MON[mo - 1]
    span = f"1 {mn} – اليوم" if current else f"1 – {calendar.monthrange(y, mo)[1]} {mn}"
    rec(T + f"نافذة {mn}: عنوانها «دخل {mn}» وسنتُها بخطٍّ صغير",
        sh["open"] and sh["title"] == f"دخل {mn}" and sh["year"] == ar(y), f"{sh['title']} · {sh['year']}")
    rec(T + "وكلّ عميلةٍ سطرٌ بتاريخ موعدها في الوسط، ومجموع الأسطر دخلُ الشهر",
        bool(sh["lines"]) and all(l[1].endswith(" " + mn) for l in sh["lines"]) and sum(l[2] for l in sh["lines"]) == amount, str(sh["lines"]))
    rec(T + "ورقمُ ترتيبها يمين الاسم 1، 2، 3…، والأسماء تبدأ من خطٍّ واحد",
        sh["nos"] == [str(i + 1) for i in range(len(sh["lines"]))] and sh["names"] < .6, f"{sh['nos']} · فرق {sh['names']}")
    rec(T + "وبعد الاسم عددُ خدماتها حبّةً أصغرَ من خطّه ملتصقةً بآخر كلمةٍ منه، وفوق الإجمالي «عدد الخدمات» مجموعُها",
        sh["trs"] == ["count", "money"] and all(l[3] >= 1 for l in sh["lines"]) and sh["pill"] < .9 and sh["glued"]
        and sh["count"] == ["عدد الخدمات", sum(l[3] for l in sh["lines"])], f"{sh['trs']} {sh['count']} حبّة {sh['pill']} ملتصقة {sh['glued']} · {[l[3] for l in sh['lines']]}")
    rec(T + f"وسطر الإجمالي بمدّة الشهر في وسطه «{span}»", sh["tot"] == ["الإجمالي", span, amount], str(sh["tot"]))
    rec(T + "والتاريخ في منتصف سطره، والمبالغ وعدد الخدمات على حافّةٍ واحدة", sh["mid"] < 1 and sh["edge"] < .6,
        f"منتصف {sh['mid']} · حافّة {sh['edge']}")
    rec(T + "وزرّ النسخ يمين العنوان، والإغلاق يساره", sh["head"])

async def copy_check(T, pg, sh, key):
    y, mo = map(int, key.split("-")); mn = MON[mo - 1]
    await pg.evaluate(CLIP)
    await pg.click("#incCopy"); await pg.wait_for_timeout(500)
    got, tst = await pg.evaluate("()=>[window.__COPIED, [...document.querySelectorAll('.toast-stack > *')].map(e=>e.textContent.trim()).join(' | ')]")
    want = "\n".join([f"*دخل {mn} {y}*", "",
                      *[f"{i + 1}. {n} · {svc_word(c)} · {d} — {v:,} ر.س" for i, (n, d, v, c) in enumerate(sh["lines"])],
                      "", f"*عدد الخدمات: {sh['count'][1]:,}*", f"*الإجمالي: {sh['tot'][2]:,} ر.س*"])
    rec(T + "والنسخ يضع القائمة بصيغة واتساب: العنوان وعدد الخدمات والإجمالي عريضة، وسطرٌ مرقّمٌ لكلّ عميلةٍ بعدد خدماتها",
        got == want and "نُسخت القائمة" in tst, repr(got) if got != want else tst)

# بياناتٌ أغنى لسياقٍ وحده: أربعُ مكتملاتٍ في أكتوبر ٢٠٢٥ وملغاةٌ معها، وما بينه وبين اليوم أشهرٌ بلا دخل.
# «هيا» مرّتين بالرقم نفسه (حجزٌ لمجموعةٍ من ثلاث وآخرُ لها وحدها)، و«هيا» أخرى برقمٍ آخر، و«لمى» بلا رقمٍ وحجزُها بلا
# سطر خدمة. آخر عمودٍ عددُ سطور الخدمات في الحجز.
RICH = """...[['x1','هيا','966500000001','2025-10-12','18:00:00','done',900,1],
    ['x2','هيا','966500000001','2025-10-05','17:00:00','done',1500,3],
    ['x3','هيا','966500000002','2025-10-20','16:00:00','done',400,1],
    ['x4','لمى',null,'2025-10-08','16:30:00','done',600,0],
    ['x5','دانة','966500000003','2025-10-15','19:00:00','cancelled',999,2]].map(([id,n,p,d,t,st,v,k],i)=>({
      id, ref:'EA-2025100'+i, public_token:'tok-'+id, client_name:n, client_phone:p, the_date:d, start_time:t,
      duration_min:45, status:st, price:v, deposit:200, deposit_due:200, items_total:v, price_override:null,
      loc_text:null, loc_map:null, client_notes:null, admin_notes:null, source:'admin', cancel_requested:false,
      created_at:d+'T10:00:00Z',
      booking_items:Array.from({length:k}, (_, j)=>({id:'i-'+id+'-'+j, service_name:'ميك اب سهرة', service_icon:'evening',
        person_name:null, price:Math.round(v/k), duration_min:45, sort:j+1}))}))"""
MOCK_RICH = MOCK.replace("\n  const RULES = [", "\n  BOOKINGS.push(" + RICH + ");\n  const RULES = [", 1)
assert MOCK_RICH != MOCK

async def page(b, vw, vh, mock=MOCK):
    ctx = await b.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route("**/assets/vendor/supabase.js", lambda r: asyncio.ensure_future(r.fulfill(content_type="application/javascript", body=mock)))
    pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script("window.__MOCK_SIGNED_IN__ = true;")
    await pg.goto(f"http://127.0.0.1:{PORT}/admin.html"); await pg.wait_for_timeout(1700)
    return ctx, pg, errs

async def fresh(pg):
    await pg.evaluate("()=>{window.__UPDATES=[];}")

async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(**_H.CHROME, args=["--no-sandbox"])
    for vw, vh in ((360, 740), (390, 844), (440, 900)):
      T = f"[{vw}] "
      ctx, pg, errs = await page(b, vw, vh)
      tabs = await pg.eval_on_selector_all("#tabs .tab", "e=>e.map(x=>x.dataset.tab)")
      await _H.open_settings(pg)
      await pg.wait_for_timeout(500)
      m = await pg.evaluate(LIST)
      rec(T + "التبويب يفتح على قائمة «الإعدادات» ولا شريط أقسام ولا زرّ حفظٍ عامّ", m["head"] == "الإعدادات" and m["old"] == 0, f"{m['head']} old={m['old']}")
      rec(T + "الشريط الرئيسي كما هو: خمسة تبويبات", tabs == ["home", "agenda", "browse", "dues", "settings"], str(tabs))
      rec(T + "خمس مجموعات بترتيبها", m["groups"] == GROUPS, str(m["groups"]))
      rec(T + "أربعة عشر صفًّا بترتيبها وأسمائها", m["rows"] == [list(r) for r in ROWS], str([r[1] for r in m["rows"]]))
      rec(T + "الأيقونات والعناوين والأسهم على خطٍّ واحد", m["badge"] < .5 and m["title"] < .5 and m["go"] < .5,
          f"أيقونة {m['badge']} · عنوان {m['title']} · سهم {m['go']}")
      rec(T + "الأيقونة في منتصف صفّها، والصفّ ≥ ٥٦، ولا سطر مقصوص", m["mid"] < .6 and m["minH"] >= 56 and m["clip"] == 0,
          f"منتصف {m['mid']:.2f} · أدنى {m['minH']:.1f} · قصّ {m['clip']}")
      rec(T + "السهم يشير إلى الداخل (يسارًا) ولا سحب أفقيّ", m["arrow"].startswith("matrix(-1") and m["over"] <= 0, f"{m['arrow']} over={m['over']}")
      if vw == 390:
        await pg.wait_for_timeout(600)
        sums = (await pg.evaluate(LIST))["sums"]
        bad = {k: sums.get(k) for k, v in SUMS.items() if sums.get(k) != v}
        rec(T + "السطر تحت كلّ صفٍّ من الإعدادات نفسها", not bad, str(bad) if bad else "")
        rec(T + "الإجازات: أقرب فترةٍ قادمة", sums["exceptions"].startswith("فترتان قادمتان · أقربها "), sums["exceptions"])
        bdi = await pg.evaluate("()=>{const e=document.querySelector('[data-setsum=numbers] bdi'); return e?e.getAttribute('dir'):null}")
        rec(T + "رقم الواتساب معزولٌ من اليسار لا ينقلب", bdi == "ltr", str(bdi))
        dz = await pg.evaluate("""()=>{const t=document.querySelector('.setrow.danger .t'); const p=document.createElement('i');
            p.style.color='var(--danger)'; document.body.appendChild(p); const c=getComputedStyle(p).color; p.remove();
            return [document.querySelector('.setrow.danger').dataset.setpage, getComputedStyle(t).color===c]}""")
        rec(T + "«حذف الحجوزات» آخر القائمة بلون الخطر", dz == ["delete", True], str(dz))
        await pg.screenshot(path=f"{_H.SHOTS}/22-settings-list.png", full_page=True)

        # ── المفتاح: يُحفظ لحظة الضغط، والإيقاف يسأل ─────────────────────
        mode = {"v": "dismiss", "n": 0}
        async def on_dialog(d):
            mode["n"] += 1
            await (d.accept() if mode["v"] == "accept" else d.dismiss())
        pg.on("dialog", lambda d: asyncio.ensure_future(on_dialog(d)))
        await fresh(pg)
        await pg.click("label.toggle:has(#set-open) .sw"); await pg.wait_for_timeout(600)
        st = await pg.evaluate("()=>[document.getElementById('set-open').checked]")
        up = await pg.evaluate(UPD)
        rec(T + "إيقاف الاستقبال يسأل، والتراجع لا يرسل شيئًا ويبقيه مشتعلًا", mode["n"] == 1 and st == [True] and not up, f"أسئلة={mode['n']} {st} {up}")
        mode["v"] = "accept"
        await pg.click("label.toggle:has(#set-open) .sw"); await pg.wait_for_timeout(700)
        up = await pg.evaluate(UPD)
        line = await pg.inner_text("#set-open-s")
        rec(T + "وبالموافقة يُحفظ وحده لحظتها: accepting_bookings=false", len(up) == 1 and set(up[0]) - {"updated_at"} == {"accepting_bookings"}
            and up[0]["accepting_bookings"] is False and line.startswith("موقوفة الآن"), f"{up} · {line}")
        n0 = mode["n"]; await fresh(pg)
        await pg.click("label.toggle:has(#set-open) .sw"); await pg.wait_for_timeout(700)
        up = await pg.evaluate(UPD)
        rec(T + "وإعادة التشغيل تُحفظ بلا سؤال", mode["n"] == n0 and len(up) == 1 and up[0]["accepting_bookings"] is True, f"{up}")
        mode["v"] = "accept"

        # ── كلّ صفٍّ يفتح صفحته، وزرّ الرجوع على خطّ عنوانها ─────────────
        bad, mis = [], []
        for k, t in ROWS:
          await _H.open_settings(pg, k, 700)
          s = await pg.evaluate(PAGE)
          want = "العميلات والزوّار" if k in ("clients", "visitors") else t
          if not (s["back"] and s["title"] == want): bad.append((k, s["title"]))
          elif abs(s["al"]) > .6: mis.append((k, s["al"]))
        rec(T + "كلّ صفٍّ يفتح صفحته بزرّ رجوعٍ وعنوانٍ باسمه", not bad, str(bad))
        rec(T + "زرّ «الإعدادات» للرجوع على خطّ عنوان الصفحة", not mis, str(mis) if mis else "فرق ≤ ٠٫٦")
        await pg.click("#setBack"); await pg.wait_for_timeout(600)
        rec(T + "والرجوع يعيد القائمة", await pg.evaluate("()=>document.querySelectorAll('.setrow').length") == 14)
        await _H.open_settings(pg, "rules", 700)
        await pg.click("[data-tab=settings]"); await pg.wait_for_timeout(700)
        rec(T + "و«الإعدادات» في الشريط وهي مفتوحة تعيد القائمة", await pg.evaluate("()=>!document.getElementById('setBack') && document.querySelectorAll('.setrow').length===14"))

        # ── الدخل (§٧ص): الحجوزات المكتملة كلُّها بشهر موعدها، رقمٌ واحد لكلّ شهر ──────────
        # في المحاكي اثنتان مكتملتان (٦٠٠ اليوم و٦٠٠ قبل ستّة أيام) وثلاثٌ مؤكَّدةٌ ومعلّقة (٥٧٠٠): لو جُمعت
        # الحالات كلُّها لظهر ٦٩٠٠.
        await _H.open_settings(pg, "income", 1200)
        inc = await pg.evaluate(INC)
        rec(T + "الدخل: الشهر الحاليّ أوّلًا، والأشهر من الأحدث", inc["n"] >= 1 and inc["months"][0] == inc["cur"], str(inc["months"]))
        rec(T + "والمجموع دخلُ المكتملة وحدها (٦٠٠ + ٦٠٠) — المؤكَّدة والمعلّقة لا تدخل", sum(inc["amts"]) == 1200, str(inc["amts"]))
        rec(T + "ولكلّ شهرٍ سنتُه بخطٍّ صغير، والشهر بلا دخلٍ أخفّ",
            all(inc["years"]) and inc["zeros"] == sum(1 for a in inc["amts"] if a == 0), f"{inc['years']} أصفار={inc['zeros']}")
        inc_totals(T, inc)
        await pg.screenshot(path=f"{_H.SHOTS}/23b-settings-income.png", full_page=True)
        # نافذة الشهر الحاليّ: فيه «ريم» المكتملة اليوم، فصفُّه يُضغط، ومدّته «1 {الشهر} – اليوم».
        rec(T + "والشهر الذي فيه دخلٌ يُضغط، والخالي لا", inc["keys"][0] != "" and
            all(bool(k) == (a > 0) for k, a in zip(inc["keys"], inc["amts"])), str(list(zip(inc["keys"], inc["amts"]))))
        await pg.click("#incList [data-incm]"); await pg.wait_for_timeout(700)
        sh = await pg.evaluate(SHEET)
        sheet_checks(T, sh, inc["keys"][0], inc["amts"][0], True)
        await pg.screenshot(path=f"{_H.SHOTS}/23c-income-month.png")
        await copy_check(T, pg, sh, inc["keys"][0])
        await pg.click("#sheetClose"); await pg.wait_for_timeout(600)
        rec(T + "و«×» يغلق النافذة", await pg.evaluate("()=>document.getElementById('sheet').hidden"))
        await pg.click("#setBack"); await pg.wait_for_timeout(600)
        line = await pg.evaluate("()=>(document.querySelector('[data-setsum=income]')||{}).textContent||''")
        rec(T + "وتحت صفّ «الدخل» في القائمة آخرُ شهرٍ بدخله",
            line.startswith(inc["cur"] + ":") and re.sub(r"[^0-9]", "", line) == str(inc["amts"][0]), line)

        # ── العميلات والزوّار: صفحةٌ بزرّين ───────────────────────────────
        await _H.open_settings(pg, "clients", 900)
        s = await pg.evaluate(PAGE)
        has = await pg.evaluate("()=>[!!document.getElementById('clQ'), !!document.getElementById('visRange')]")
        rec(T + "«العميلات» تفتح على زرّها، والعدد لا يزاحم العنوان", s["seg"] == [["clients", "true"], ["visitors", "false"]] and has == [True, False] and s["count"] is True, f"{s['seg']} {has} count_hidden={s['count']}")
        await pg.click(".setseg [data-setpage=visitors]"); await pg.wait_for_timeout(900)
        s = await pg.evaluate(PAGE)
        has = await pg.evaluate("()=>[!!document.getElementById('clQ'), !!document.getElementById('visRange')]")
        rec(T + "وزرّ «الزوّار» يبدّل إليها في الصفحة نفسها", s["seg"] == [["clients", "false"], ["visitors", "true"]] and has == [False, True] and s["title"] == "العميلات والزوّار", f"{s['seg']} {has}")

        # ── كلّ صفحةٍ تحفظ أعمدتها وحدها، وتردّ الخطأ قبل الإرسال ──────────
        # الخطأ يبقي الصفحة «غير محفوظة»، فلا تُغادَر بلا سؤال: تُصحَّح الخانة وتُحفظ في مكانها.
        async def fill_save(fill, button):
          await fresh(pg)
          for sel, val in fill:
            if isinstance(val, bool):
              await pg.evaluate("([s,v])=>{const e=document.querySelector(s); e.checked=v; e.dispatchEvent(new Event('change',{bubbles:true}));}", [sel, val])
            else:
              await pg.fill(sel, val)
          await pg.click(button); await pg.wait_for_timeout(700)
          up = await pg.evaluate(UPD)
          err = await pg.evaluate("()=>(document.getElementById('set-err')||{}).innerText||''")
          return up, err.strip()
        await _H.open_settings(pg, "rules", 800)
        up, err = await fill_save([("#set-lead", "6")], "#saveRules")
        rec(T + "«قواعد الحجز» تحفظ حقولها الستّة وحدها", len(up) == 1 and set(up[0]) - {"updated_at"} == KEYS["rules"] and up[0]["min_lead_hours"] == 6, str(up and sorted(up[0])))
        await _H.open_settings(pg, None, 700)
        rec(T + "والقائمة تقرأ ما حُفظ", (await pg.inner_text("[data-setsum=rules]")).startswith("مهلة 6 ساعات"), await pg.inner_text("[data-setsum=rules]"))
        await _H.open_settings(pg, "deposit", 800)
        up, err = await fill_save([("#set-iban", "SA12")], "#saveDeposit")
        rec(T + "آيبانٌ ناقص يُردّ هنا ولا يُرسل", not up and "الآيبان غير صحيح" in err, err)
        up, err = await fill_save([("#set-iban", "SA03 8000 0000 6080 1016 7519")], "#saveDeposit")
        rec(T + "وبعد تصحيحه تحفظ «العربون والتحويل» أعمدتها الأربعة والآيبان بلا مسافات", len(up) == 1 and set(up[0]) - {"updated_at"} == KEYS["deposit"] and up[0]["iban"] == "SA0380000000608010167519", str(up))
        await _H.open_settings(pg, "numbers", 800)
        up, err = await fill_save([("#set-wa", "123")], "#saveNumbers")
        rec(T + "رقمٌ ناقص يُردّ هنا ولا يُرسل", not up and "رقم واتساب غير صحيح" in err, err)
        up, err = await fill_save([("#set-wa", "0551234567")], "#saveNumbers")
        rec(T + "«أرقام التواصل» تحفظ الرقمين وحدهما بصيغتهما", len(up) == 1 and set(up[0]) - {"updated_at"} == KEYS["numbers"] and up[0]["whatsapp_phone"] == "966551234567", str(up))
        await _H.open_settings(pg, "page", 800)
        up, err = await fill_save([("#set-ig", "http://instagram.com/x")], "#savePage")
        rec(T + "رابطٌ بلا https يُردّ هنا ولا يُرسل", not up and "https://" in err, err)
        up, err = await fill_save([("#set-ig", "https://instagram.com/x"), ("#set-tag", "ميك اب وتسريحات")], "#savePage")
        rec(T + "«صفحة الحجز» تحفظ الاسم والوصف والروابط وحدها", len(up) == 1 and set(up[0]) - {"updated_at"} == KEYS["page"] and up[0]["tagline"] == "ميك اب وتسريحات", str(up and sorted(up[0])))
        await _H.open_settings(pg, "services", 800)
        up, err = await fill_save([("#set-grp", "-5")], "#saveGrp")
        rec(T + "خصمٌ سالب يُردّ هنا ولا يُرسل", not up and "غير صحيح" in err, err)
        up, err = await fill_save([("#set-grp", "150")], "#saveGrp")
        rec(T + "خصم المجموعة في صفحة الخدمات ويُحفظ وحده", len(up) == 1 and set(up[0]) - {"updated_at"} == KEYS["discount"] and up[0]["group_discount_amount"] == 150, str(up))
        await _H.open_settings(pg, "location", 800)
        up, err = await fill_save([("#set-reqmap", True)], "#saveLoc")
        rec(T + "«الموقع والأحياء» يحفظ رابط الموقع وحده", len(up) == 1 and set(up[0]) - {"updated_at"} == KEYS["location"] and up[0]["require_loc_map"] is True, str(up))

        # ── تغييرٌ لم يُحفظ لا يضيع صامتًا ─────────────────────────────────
        await _H.open_settings(pg, "rules", 800); await fresh(pg)
        await pg.fill("#set-adv", "90")
        await pg.click("#btnRefresh"); await pg.wait_for_timeout(1200)
        rec(T + "إعادة القراءة في الخلفية لا تمسح ما يُكتب", await pg.input_value("#set-adv") == "90", await pg.input_value("#set-adv"))
        await pg.click("#setBack"); await pg.wait_for_timeout(600)
        sh = await pg.evaluate("""()=>{const a=document.getElementById('sheetAct');
            return {open:!document.getElementById('sheet').hidden, t:document.getElementById('sheetTitle').textContent,
              b:['lvSave','lvDrop','lvStay'].map(i=>!!document.getElementById(i)), act:a.innerHTML, actd:getComputedStyle(a).display}}""")
        rec(T + "الرجوع بتغييرٍ لم يُحفظ يسأل «تحفظين التغييرات؟» بثلاثة أزرار", sh["open"] and sh["t"] == "تحفظين التغييرات؟" and all(sh["b"]), str(sh))
        rec(T + "ونافذةٌ تُفتح بعد نافذة الدخل لا يبقى في رأسها زرّ النسخ", sh["act"] == "" and sh["actd"] == "none", f"{sh['act'][:60]} · {sh['actd']}")
        await pg.click("#lvStay"); await pg.wait_for_timeout(500)
        rec(T + "«ابقي» يبقي الصفحة وما كُتب فيها", await pg.evaluate("()=>!!document.getElementById('saveRules')") and await pg.input_value("#set-adv") == "90")
        await pg.click("[data-tab=agenda]"); await pg.wait_for_timeout(600)
        await pg.click("#lvDrop"); await pg.wait_for_timeout(800)
        tab = await pg.evaluate("()=>document.querySelector('#tabs .tab[aria-current=page]').dataset.tab")
        rec(T + "وتبويبٌ آخر يسأل كذلك، و«اخرجي بلا حفظ» تخرج ولا ترسل", tab == "agenda" and not await pg.evaluate(UPD), f"{tab} {await pg.evaluate(UPD)}")
        await _H.open_settings(pg, "rules", 800); await fresh(pg)
        await pg.fill("#set-adv", "90")
        await pg.click("#setBack"); await pg.wait_for_timeout(600)
        await pg.click("#lvSave"); await pg.wait_for_timeout(1000)
        up = await pg.evaluate(UPD)
        rec(T + "و«احفظي واخرجي» تحفظ ثمّ تعود للقائمة", len(up) == 1 and up[0]["max_advance_days"] == 90
            and await pg.evaluate("()=>document.querySelectorAll('.setrow').length") == 14, str(up))

        # ── اشتراطات الأحياء تحت رابط الموقع (رُقّيت إلى الحيّ في ٢٦ نوفمبر ٢٠٢٦) ──
        await _H.open_settings(pg, "location", 1000)
        order = await pg.evaluate("""()=>{const r=document.getElementById('set-reqmap'), h=document.getElementById('h-on');
            return [!!r, !!h, r&&h ? !!(r.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING) : null]}""")
        rec(T + "اشتراطات الأحياء في صفحة الموقع بعد رابط الموقع", order == [True, True, True], str(order))
        await _H.open_settings(pg, "rules", 800)
        await pg.screenshot(path=f"{_H.SHOTS}/23-settings-rules.png", full_page=True)
      rec(T + "لا خطأ في الصفحة", not errs, "; ".join(errs[:2]))
      await ctx.close()

    # ── الدخل على بياناتٍ أغنى (§٧ص): العميلة تُعرف برقم جوالها، والأشهر الخالية تُعدّ في المتوسّط ──
    T = "[أكتوبر ٢٠٢٥] "
    ctx, pg, errs = await page(b, 390, 844, MOCK_RICH)
    await _H.open_settings(pg, "income", 1300)
    inc = await pg.evaluate(INC)
    now = datetime.date.today(); span = (now.year - 2025) * 12 + now.month - 10 + 1
    rec(T + "الأشهر من أكتوبر ٢٠٢٥ حتى اليوم لا يُطوى منها شهر، ودخلُ أكتوبر مكتملاتُه وحدها (الملغاة لا تدخل)",
        inc["n"] == span and inc["keys"][-1] == "2025-10" and inc["amts"][-1] == 3400 and inc["zeros"] >= 1,
        f"{inc['n']}/{span} · {inc['keys'][-1:]} {inc['amts'][-1:]} · أصفار {inc['zeros']}")
    inc_totals(T, inc)
    rec(T + "والشهر الذي فيه دخلٌ يُضغط، والخالي لا", all(bool(k) == (a > 0) for k, a in zip(inc["keys"], inc["amts"])),
        f"أصفار {inc['zeros']} · مضغوطة {sum(1 for k in inc['keys'] if k)}")
    await pg.click('[data-incm="2025-10"]'); await pg.wait_for_timeout(700)
    sh = await pg.evaluate(SHEET)
    rec(T + "«هيا» مرّتين برقمٍ واحد سطرٌ واحد بيومَيها وخدماتِهما (٣ + ١)، و«هيا» برقمٍ آخر سطرٌ وحدها، ومن لا رقم لها "
        "باسمها وحجزُها بلا سطر خدمةٍ خدمةٌ واحدة — بترتيب المواعيد",
        sh["lines"] == [["هيا", "5 و12 أكتوبر", 2400, 4], ["لمى", "8 أكتوبر", 600, 1], ["هيا", "20 أكتوبر", 400, 1]], str(sh["lines"]))
    sheet_checks(T, sh, "2025-10", 3400, False)
    await copy_check(T, pg, sh, "2025-10")
    # المحاكي يُرجع الحجز بخدماته كلّها مهما طُلب، فلو سقطت `booking_items` من استعلام الدخل لصار كلُّ حجزٍ خدمةً واحدة
    # على الحيّ والفحصُ أخضر — فيُقرأ سطرُ الاستعلام نفسه كما يخدمه الخادم.
    src = await pg.evaluate("()=>fetch('assets/db.js').then(r=>r.text())")
    sel = re.search(r"async doneIncome\(\)[\s\S]*?\.select\('([^']*)'\)", src)
    rec(T + "واستعلام الدخل يطلب سطور الخدمات مع الحجز (`booking_items`)", bool(sel) and "booking_items(" in sel.group(1),
        sel.group(1) if sel else "لا استعلام")
    rec(T + "لا خطأ في الصفحة", not errs, "; ".join(errs[:2]))
    await ctx.close()
    await b.close()
  ok = sum(1 for _, x in R if x)
  print(f"=== {ok}/{len(R)} passed ===")
  sys.exit(0 if ok == len(R) else 1)

asyncio.run(main())
