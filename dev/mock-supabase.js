// Stand-in for the Supabase client, used only by dev/shots.js so the two
// surfaces can be rendered and screenshotted without a live project.
// It answers the same call shapes assets/db.js uses.
(function () {
  const svc = (id, name, icon, price, dur, desc, grp = true) =>
    ({ id, name, icon, price, duration_min: dur, description: desc, sort: 0, active: true,
       bookable_by_client: true, group_discount: grp, deposit_amount: 0 });
  const dep = (s, amount) => ({ ...s, deposit_amount: amount });

  const SERVICES = [
    dep(svc('s1', 'ميك اب عروس', 'bride', 1500, 60, 'مكياج زفاف كامل مع التثبيت', false), 375),
    dep(svc('s2', 'ميك اب سهرة', 'evening', 600, 45, 'مكياج مناسبات وسهرات'), 150),
    dep(svc('s3', 'تسريحة شعر', 'mirror', 400, 40, 'تسريحة مناسبات'), 100),
  ];

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

  const SLOTS = ['16:00:00','16:30:00','17:00:00','17:30:00','18:00:00','19:30:00','20:00:00','20:30:00'];

  /* أوقات الوصول متفاوتة كما في الواقع — طلبٌ قبل دقائق وآخر قبل أيام —
     فيُقاس سطر «وصل الطلب» وترتيب «الأحدث وصولًا» على شيءٍ يفرّق بينها. */
  const BOOKINGS = [
    { id:'b1', ref:'EA-20260800', public_token:'tok-1', client_name:'نورة العتيبي', client_phone:'966501234567',
      the_date: day(0), start_time:'16:00:00', duration_min:60, status:'confirmed', price:1500, deposit:500, deposit_due:500,
      items_total:1500, price_override:null, loc_text:'حي النخيل، الرياض', loc_map:'https://maps.app.goo.gl/x',
      client_notes:'بشرة حساسة', admin_notes:null, source:'client', cancel_requested:false,
      created_at:new Date(Date.now() - 4415*60000).toISOString(), confirmed_at:new Date(Date.now() - 4375*60000).toISOString(),
      booking_items:[{id:'i1',service_name:'ميك اب عروس',service_icon:'bride',person_name:null,price:1500,duration_min:60,sort:1}] },
    { id:'b2', ref:'EA-20260801', public_token:'tok-2', client_name:'ريم القحطاني', client_phone:'966555554444',
      the_date: day(0), start_time:'19:30:00', duration_min:45, status:'done', price:600, deposit:600, deposit_due:200,
      items_total:600, price_override:null, loc_text:'الملقا', loc_map:null, client_notes:null,
      admin_notes:null, source:'admin', cancel_requested:false, created_at:new Date(Date.now() - 7500*60000).toISOString(),
      booking_items:[{id:'i2',service_name:'ميك اب سهرة',service_icon:'evening',person_name:null,price:600,duration_min:45,sort:1}] },
    { id:'b3', ref:'EA-20260802', public_token:'tok-3', client_name:'سارة الدوسري', client_phone:'966533221100',
      the_date: day(2), start_time:'17:00:00', duration_min:150, status:'pending', price:2700, deposit:0, deposit_due:700,
      items_total:2700, price_override:null, loc_text:'حي الياسمين', loc_map:'https://maps.app.goo.gl/y',
      client_notes:'مجموعة صديقات', admin_notes:null, source:'client', cancel_requested:false,
      created_at:new Date(Date.now() - 25*60000).toISOString(),
      booking_items:[
        {id:'i3',service_name:'ميك اب عروس',service_icon:'bride',person_name:'سارة',price:1500,duration_min:60,sort:1},
        {id:'i4',service_name:'ميك اب سهرة',service_icon:'evening',person_name:'لمى',price:600,duration_min:45,sort:2},
        {id:'i5',service_name:'ميك اب سهرة',service_icon:'evening',person_name:'هند',price:600,duration_min:45,sort:3}] },
    { id:'b4', ref:'EA-20260803', public_token:'tok-4', client_name:'مها الشمري', client_phone:'966544332211',
      the_date: day(4), start_time:'18:00:00', duration_min:60, status:'confirmed', price:1500, deposit:400, deposit_due:400,
      items_total:1500, price_override:null, loc_text:'حي الورود', loc_map:null, client_notes:null,
      admin_notes:null, source:'client', cancel_requested:true, created_at:new Date(Date.now() - 1235*60000).toISOString(), confirmed_at:new Date(Date.now() - 1170*60000).toISOString(),
      booking_items:[{id:'i6',service_name:'ميك اب عروس',service_icon:'bride',person_name:null,price:1500,duration_min:60,sort:1}] },
    { id:'b5', ref:'EA-20260804', public_token:'tok-5', client_name:'أمل الغامدي', client_phone:'966512340000',
      the_date: day(-6), start_time:'17:30:00', duration_min:45, status:'done', price:600, deposit:600, deposit_due:200,
      items_total:600, price_override:null, loc_text:null, loc_map:null, client_notes:null,
      admin_notes:null, source:'admin', cancel_requested:false, created_at:new Date(Date.now() - 14400*60000).toISOString(),
      booking_items:[{id:'i7',service_name:'ميك اب سهرة',service_icon:'evening',person_name:null,price:600,duration_min:45,sort:1}] },
  ];

  const RULES = [
    { id:'r1', label:'أيام الأسبوع', weekday:6, start_time:'16:00:00', end_time:'22:00:00', active:true, valid_from:null, valid_to:null },
    { id:'r2', label:'أيام الأسبوع', weekday:0, start_time:'16:00:00', end_time:'22:00:00', active:true, valid_from:null, valid_to:null },
    { id:'r3', label:'أيام الأسبوع', weekday:1, start_time:'16:00:00', end_time:'22:00:00', active:true, valid_from:null, valid_to:null },
    { id:'r4', label:'الخميس صباحًا', weekday:4, start_time:'09:00:00', end_time:'13:00:00', active:true, valid_from:null, valid_to:null },
  ];

  const OVERRIDES = [
    { id:'o1', the_date: day(9), end_date: day(9), kind:'closed',
      start_time:null, end_time:null, note:'إجازة' },
    // فترةٌ ممتدّة: سفرٌ أربعة أيام — تُقرأ صفًّا واحدًا لا أربعة.
    { id:'o2', the_date: day(14), end_date: day(17), kind:'closed',
      start_time:null, end_time:null, note:'سفر' },
  ];

  /* فتراتٌ مخصّصة لخدمة (٠٠٤١): الفحصُ يُملي الصفوف في window.__RESERVED__ (الأيام ISO ومعرّفات الخدمات s1…)،
     والكتابةُ من اللوحة تبقى وتُسجَّل في window.__RESERVED_WRITES. بلا إملاءٍ لا فترات، فلا تتأثّر بقيّة الطُّقُم. */
  const RESERVED = (window.__RESERVED__ || []).map((r, i) => ({
    id: r.id || `rp${i + 1}`, mode: r.mode || 'days', dates: [...r.dates].sort(),
    service_ids: [...r.service_ids], message: r.message, active: r.active !== false,
    created_at: r.created_at || new Date(Date.now() - (50 - i) * 60000).toISOString() }));
  let rpSeq = RESERVED.length;
  /* نسخةٌ حرفيّة من reserved_block: رسالةُ المنع إن كان اليوم مخصّصًا لخدماتٍ ليس في السلّة منها شيء. */
  const reservedBlock = (d, ids) => {
    const r = RESERVED.find((p) => p.active && p.dates.includes(d)
      && p.service_ids.some((id) => SERVICES.some((s) => s.id === id))
      && !(ids || []).some((id) => p.service_ids.includes(id)));
    return r ? r.message : null;
  };
  /* نسخةٌ حرفيّة من reserved_open (٠٠٤٢): فترةٌ مفعّلة فيها اليوم وفيها خدمةٌ موجودة، تشترك مع السلّة في خدمة —
     فتفتح اليوم بعد أقصى المدى. والسلّة الغائبة لا تفتح شيئًا. */
  const reservedOpen = (d, ids) => !!(ids && ids.length) && RESERVED.some((p) => p.active && p.dates.includes(d)
    && p.service_ids.some((id) => SERVICES.some((s) => s.id === id))
    && ids.some((id) => p.service_ids.includes(id)));
  /* مشغّل الجدول: تطبيعٌ ثمّ قيود ثمّ تعارض (حكمٌ واحد لكلّ يوم) — بنصّ الأخطاء نفسه. */
  function reservedTable() {
    const norm = (v) => {
      const o = { ...v };
      if (o.dates) o.dates = [...new Set(o.dates)].filter(Boolean).sort();
      if (o.service_ids) o.service_ids = [...new Set(o.service_ids)].filter(Boolean);
      if (o.message != null) o.message = String(o.message).trim();
      return o;
    };
    const verdict = (o, selfId) => {
      if (!o.dates || o.dates.length < 1 || o.dates.length > 400) return 'new row violates check constraint "reserved_dates_ck"';
      if (!o.service_ids || o.service_ids.length < 1 || o.service_ids.length > 12) return 'new row violates check constraint "reserved_services_ck"';
      if (!o.message || o.message.length > 200) return 'new row violates check constraint "reserved_message_ck"';
      if (RESERVED.some((p) => p.id !== selfId && p.dates.some((d) => o.dates.includes(d)))) return 'أيامٌ من هذه الفترة داخل فترةٍ مخصّصة أخرى';
      return null;
    };
    const log = (e) => (window.__RESERVED_WRITES = window.__RESERVED_WRITES || []).push(e);
    const st = { op: 'select', payload: null, id: null };
    const fail = (message) => ({ data: null, error: { message, code: 'P0001' } });
    function exec(single) {
      if (st.op === 'select') return { data: RESERVED.map((r) => ({ ...r })), error: null };
      if (st.op === 'insert') {
        rpSeq += 1;
        const row = norm({ id: `rp${rpSeq}`, mode: 'days', active: true, created_at: new Date().toISOString(), ...st.payload });
        const err = verdict(row, row.id);
        if (err) return fail(err);
        RESERVED.push(row); log({ op: 'insert', row: { ...row } });
        return { data: single ? { ...row } : [{ ...row }], error: null };
      }
      if (st.op === 'update') {
        const i = RESERVED.findIndex((r) => r.id === st.id);
        if (i < 0) return { data: null, error: null };
        const row = norm({ ...RESERVED[i], ...st.payload });
        const err = verdict(row, row.id);
        if (err) return fail(err);
        RESERVED[i] = row; log({ op: 'update', row: { ...row } });
        return { data: single ? { ...row } : [{ ...row }], error: null };
      }
      const i = RESERVED.findIndex((r) => r.id === st.id);
      if (i >= 0) RESERVED.splice(i, 1);
      log({ op: 'delete', id: st.id });
      return { data: null, error: null };
    }
    const q = {
      select() { return q; }, order() { return q; },
      eq(col, val) { if (col === 'id') st.id = val; return q; },
      insert(v) { st.op = 'insert'; st.payload = v; return q; },
      update(v) { st.op = 'update'; st.payload = v; return q; },
      delete() { st.op = 'delete'; return q; },
      maybeSingle() { return Promise.resolve(exec(true)); },
      single() { return Promise.resolve(exec(true)); },
      then(res, rej) { return Promise.resolve(exec(false)).then(res, rej); },
    };
    return q;
  }

  const TEMPLATES = [
    { id:'t1', title:'تأكيد الموعد', pinned:true, sort:1, active:true, builtin:true,
      auto_enabled:false, auto_trigger:null, auto_offset_min:0, auto_at_hour:null,
      wa_template_name:null, wa_template_lang:'ar', wa_template_ok:false,
      body:'أهلاً {الاسم} 🌸\nتم تأكيد موعدك مع {الاسم التجاري}:\n\n📅 {التاريخ}\n🕐 {الوقت}\n💄 {الخدمة}\n💰 الإجمالي: {الإجمالي}\n\nلمتابعة حجزك:\n{رابط الحجز}\n\nبانتظارك 💗',
      created_at:new Date().toISOString() },
    { id:'t2', title:'تذكير قبل الموعد', pinned:false, sort:2, active:true, builtin:true,
      auto_enabled:true, auto_trigger:'before_appt', auto_offset_min:1440, auto_at_hour:18,
      wa_template_name:'appt_reminder', wa_template_lang:'ar', wa_template_ok:true,
      body:'تذكير بموعدك غدًا مع {الاسم التجاري} 🌸\n\n📅 {التاريخ}\n🕐 {الوقت}\n📍 {الموقع}\n\nالمتبقي: {المتبقي}\n\nنراكِ غدًا 💗',
      created_at:new Date().toISOString() },
    { id:'t3', title:'طلب العربون', pinned:false, sort:3, active:true, builtin:false,
      auto_enabled:false, auto_trigger:null, auto_offset_min:0, auto_at_hour:null,
      wa_template_name:null, wa_template_lang:'ar', wa_template_ok:false,
      body:'أهلاً {الاسم} 🌸\nلتثبيت موعد {التاريخ} الساعة {الوقت} يلزم عربون {العربون} من إجمالي {الإجمالي}.\n\nشاكرين لكِ 💗',
      created_at:new Date().toISOString() },
  ];

  // الطابور الوهميّ: يمتلئ من schedule المحاكى، وتقرؤه اللوحة كما تقرأ الحقيقيّ.
  const OUTBOX = [];

  const SETTINGS = {
    id:1, business_name:'إيمان آل موسى', tagline:'ميك اب عرائس ومناسبات', timezone:'Asia/Riyadh',
    travel_buffer_min:40, slot_step_min:30, min_lead_hours:4, max_advance_days:120,
    driver_phone:'966500000000', whatsapp_phone:'966501112222', accepting_bookings:true,
    closed_message:'الحجز مغلق مؤقتًا، تواصلي معنا عبر واتساب.',
    require_loc_map:false, group_discount:true, group_discount_amount:100,
    deposit_rate:0.25, iban:'SA0380000000608010167519', bank_name:'الراجحي',
    beneficiary_name:'إيمان آل موسى', receipt_ocr_required:false, loc_check_enabled:false,
    outside_reject:true, outside_min:0, outside_fee:0,
    outside_message:'هذا الموقع خارج نطاق خدمتنا.',
    instagram_url:'https://instagram.com/example',
    tiktok_url:'https://tiktok.com/@example',
    show_closed_months:true, closed_month_word:'غير مفتوحة',
    wa_auto_enabled:false, wa_phone_id:null, wa_quiet_from:22, wa_quiet_to:9,
    wa_test_phone:null, receipt_iban_digits:6,
  };

  /* ما تُرجعه `get_public_settings` فعلًا — لا كلَّ عمودٍ في الجدول.
     الدالّة تُعدِّد أعمدتها بالاسم، فعمودٌ يُضاف إلى الإعدادات ولا يُضاف
     إليها لا يصل الصفحة. وكان المحاكي يردّ الجدول كلَّه فيُخفي هذا:
     عاش فحص الموقع في الطُّقُم ولم يعمل عند عميلةٍ قطّ. */
  const PUBLIC_SETTING_KEYS = [
    'business_name', 'tagline', 'timezone', 'slot_step_min', 'min_lead_hours',
    'max_advance_days', 'whatsapp_phone', 'accepting_bookings', 'closed_message',
    'deposit_rate', 'bank_name', 'iban', 'beneficiary_name', 'instagram_url',
    'tiktok_url', 'group_discount_amount', 'receipt_ocr_required', 'require_loc_map',
    'show_closed_months', 'closed_month_word', 'loc_check_enabled',
  ];
  window.__PUBLIC_SETTING_KEYS = PUBLIC_SETTING_KEYS;
  /* والفحص يبدّل إعدادًا بـ`__SETTINGS_PATCH__`، فيمرّ بالإسقاط نفسه —
     لا يُحقن في `state` بعد التحميل. وإلّا اختُبرت الصفحةُ في عالمٍ
     تصلها فيه إعداداتٌ لا تصلها في الواقع. */
  const publicSettings = () => {
    const src = Object.assign({}, SETTINGS, window.__SETTINGS_PATCH__ || {});
    return Object.fromEntries(PUBLIC_SETTING_KEYS.map((k) => [k, src[k]]));
  };

  const ok = (data) => Promise.resolve({ data, error: null });

  function table(name) {
    if (name === 'reserved_periods') return reservedTable();
    const rows = { services: SERVICES, bookings: BOOKINGS, availability_rules: RULES,
                   date_overrides: OVERRIDES, settings: [SETTINGS], public_settings: [SETTINGS],
                   booking_items: [], activity_log: [],
                   message_templates: TEMPLATES }[name] || [];
    const q = {
      _rows: rows.slice(),
      select() { return q; },
      /* كان `eq` لا يرشّح شيئًا، فيرى المتصفّح في الفحص صفوفًا لا تصله في
         الحقيقة — ومنها خدمةٌ مخفيّة. محاكٍ يكذب يُعطّل التغطية بصمت. */
      eq(col, val) { q._rows = q._rows.filter((r) => r && r[col] === val); return q; },
      in() { return q; }, gte() { return q; },
      lte() { return q; }, ilike() { return q; }, order() { return q; }, limit() { return q; },
      range(a, z) { q._rows = q._rows.slice(a, z + 1); return q; },
      insert(v) { return { select: () => ({ maybeSingle: () => ok(Array.isArray(v) ? v[0] : v) }) , then:(r)=>r({data:v,error:null}) }; },
      /* الكتابة تُسجَّل (فيرى الفحص ما أرسلته كلّ صفحة بعينه) وتبقى في الإعدادات كما
         في القاعدة: صفحةٌ تحفظ ثمّ تعيد القراءة ترى ما حفظته. */
      update(v) { (window.__UPDATES = window.__UPDATES || []).push({ table: name, v });
                  if (name === 'settings') Object.assign(SETTINGS, v);
                  return { eq: () => ({ select: () => ({ maybeSingle: () => ok({ ...rows[0], ...v }) }), then:(r)=>r({data:v,error:null}) }), then:(r)=>r({data:v,error:null}) }; },
      upsert(v) { (window.__UPSERT = window.__UPSERT || []).push(v);
                  return { select: () => ({ maybeSingle: () => ok(v) }) }; },
      delete() { return { eq: () => ok(null) }; },
      maybeSingle() { return ok(q._rows[0] || null); },
      single() { return ok(q._rows[0] || null); },
      then(res) { return res({ data: q._rows, error: null }); },
    };
    return q;
  }

  window.supabase = {
    createClient() {
      return {
        from: table,
        rpc(name, args) {
          const fn = name;
          (window.__RPC = window.__RPC || []).push({ name, args });
          if (fn === 'admin_create_group') {
            const gid = 'grp-' + Math.random().toString(36).slice(2, 8);
            return ok((args.p_people || []).map((p, i) => ({
              id: 'gb' + i, ref: 'EA-20260' + String(810 + i), public_token: 'tok-g' + i,
              group_id: gid, group_label: args.p_label || null,
              status: 'confirmed', source: 'admin',
              price: (p.items || []).reduce((n, it) => n + Number(it.price || 0), 0),
              booking_items: p.items || [], ...p,
            })));
          }
          if (fn === 'admin_create_booking' || fn === 'admin_replace_items') {
            if (fn === 'admin_create_booking') {
              const bk = args.p_booking || {};
              return ok([{ id:'b-new', ref:'EA-20260806', public_token:'tok-new',
                           ...bk, booking_items: args.p_items || [] }]);
            }
            return ok([{ id: args.p_booking_id, booking_items: args.p_items || [] }]);
          }
          if (fn === 'admin_purge_bookings') {
            const from = args.p_from, to = args.p_to;
            const hit = BOOKINGS.filter(b => (!from || b.the_date >= from) && (!to || b.the_date <= to));
            const files = hit.slice(0, 2).map((b, i) => `pending/r${i + 1}.jpg`);
            if (args.p_dry === false) hit.forEach(b => {
              const i = BOOKINGS.indexOf(b); if (i >= 0) BOOKINGS.splice(i, 1);
            });
            return ok([{ affected: hit.length, receipts: files }]);
          }
          if (fn === 'orphan_receipts') return ok([]);
          if (fn === 'admin_snapshot') {
            /* شكل اللقطة الحقيقيّة (النسخة ٢): كلّ جدولٍ يُحفَظ له مفتاح،
               وكلُّ مفتاحٍ له عدّاده. محاكٍ أفقرُ من القاعدة يُخفي نقصًا. */
            const OUTBOX = [{ id: 'ob-1', booking_id: 'b1', template_id: 't1',
                              trigger_kind: 'on_confirmed', to_phone: '966501234567',
                              status: 'preview', body: 'نصّ', created_at: new Date().toISOString() }];
            const REFC   = [{ period: '202608', n: 5 }, { period: '202609', n: 2 }];
            const VISITS = [{ id: 'v1', vid: 'abcd1234', max_step: 3, booked: false },
                            { id: 'v2', vid: 'efgh5678', max_step: 0, booked: true }];
            const LOG    = [{ id: 'l1', booking_id: 'b1', actor: 'admin', action: 'confirm' }];
            const SCANS  = [{ path: 'pending/r1.jpg', iban_hit: true, numbers: [500], engine: 'ocrspace' }];
            /* الأحياء ومجموعاتها في اللقطة أيضًا: سقطت من القاعدة مرّةً
               لأنّ المحاكي كان أفقرَ منها فلم يُقَس النقص. */
            const DISTS  = [{ id: 1, ar: 'حي الشفا', lat: 24.57, lng: 46.71, rings: [] }];
            const HG     = [{ id: 'g1', name: 'أطراف الرياض', sort: 0, active: true,
                              reject: false, min_people: 2, fee_amount: 150,
                              message: 'يتطلّب شخصين فأكثر.', no_group_discount: false }];
            const HGD    = [{ district_id: 1, group_id: 'g1' }];
            const HGP    = [{ group_id: 'g1', service_id: 's2', price: 800,
                              solo_ok: false, svc_fee: 0 }];
            const CH     = BOOKINGS.map((b) => ({ booking_id: b.id, phone: b.client_phone,
                              name: b.client_name, the_date: b.the_date, booked_at: b.created_at,
                              price: b.price, status: b.status, source: b.source }));
            /* خدمةٌ بفيديو وغلاف: وسائط الخدمات في البيان كالإيصالات (٠٠٤٥)، فإن غابت
               من المحاكي لم يُقَس أنّ زرّ النسخ ينسخها ويستعيدها ويحذفها. */
            const SVCS   = SERVICES.map((s, i) => (i === 0
              ? { ...s, media_kind: 'video', media_path: 'svc/m1.mp4', poster_path: 'svc/p1.jpg' } : s));
            const snap = {
              version: 2, taken_at: new Date().toISOString(),
              settings: SETTINGS,
              bookings: BOOKINGS.map((b, i) => ({ ...b,
                receipt_path: i < 2 ? `pending/r${i + 1}.jpg` : null })),
              booking_items: BOOKINGS.flatMap((b) => b.booking_items || []),
              services: SVCS, availability_rules: RULES, date_overrides: OVERRIDES,
              message_templates: TEMPLATES, message_outbox: OUTBOX,
              ref_counters: REFC, visits: VISITS, activity_log: LOG, receipt_scans: SCANS,
              districts: DISTS, hood_groups: HG,
              hood_group_districts: HGD, hood_group_prices: HGP, client_history: CH,
              reserved_periods: RESERVED.map((r) => ({ ...r })),
            };
            snap.files = {
              receipts: snap.bookings.map((b) => b.receipt_path).filter(Boolean),
              'service-media': SVCS.flatMap((s) => [s.media_path, s.poster_path]).filter(Boolean),
            };
            snap.counts = {
              bookings: snap.bookings.length, booking_items: snap.booking_items.length,
              services: SERVICES.length, rules: RULES.length, overrides: OVERRIDES.length,
              message_templates: TEMPLATES.length, message_outbox: OUTBOX.length,
              ref_counters: REFC.length, visits: VISITS.length,
              activity_log: LOG.length, receipt_scans: SCANS.length,
              districts: DISTS.length, hood_groups: HG.length,
              hood_group_districts: HGD.length, hood_group_prices: HGP.length,
              client_history: CH.length, reserved_periods: RESERVED.length,
              receipts: 2, media: snap.files['service-media'].length,
            };
            return ok(snap);
          }
          if (fn === 'available_slots') {
            /* كما القاعدة: ما بعد المدى مقفلٌ إلّا يومًا فُتح «عمل خاص» باسمه أو في فترةٍ مخصّصة تضمّ خدمةً من
               السلّة (٠٠٤٢). كان المحاكي يفتح كلَّ يومٍ مهما بعُد — ومحاكٍ أسخى من القاعدة يُخفي عطبًا. */
            const edge = day(Number(publicSettings().max_advance_days) || 120);
            if (args.p_date > edge && !(window.__OPEN_AHEAD__ || []).includes(args.p_date)
                && !reservedOpen(args.p_date, args.p_service_ids)) return ok([]);
            /* اليوم لا يُفتح لسلّةٍ لا تناسب الفترة؛ وبلا خدماتٍ (null) لا حكم كما في القاعدة. */
            if (args.p_service_ids && reservedBlock(args.p_date, args.p_service_ids)) return ok([]);
            const dur = args.p_duration_min || 45;
            return ok(SLOTS.filter((_, i) => dur <= 60 || i % 2 === 0).map(slot => ({ slot })));
          }
          if (fn === 'days_with_availability') {
            /* كما القاعدة: من p_from لا من اليوم، وما بعد المدى صفرٌ إلّا يومًا
               فُتح «عمل خاص» باسمه. كان المحاكي يعدّ من اليوم دائمًا فلا
               يُقاس شهرٌ بعيد — ومحاكٍ أسخى من القاعدة يُخفي عطبًا. */
            const out = [];
            const openAhead = new Set(window.__OPEN_AHEAD__ || []);
            const horizon = day(Number(publicSettings().max_advance_days) || 120);
            const start = args.p_from
              ? new Date(...String(args.p_from).split('-').map((x, k) => Number(x) - (k === 1 ? 1 : 0)))
              : new Date();
            for (let i = 0; i < (args.p_days || 14); i++) {
              const dt = new Date(start); dt.setDate(dt.getDate() + i);
              const d = iso(dt);
              const dow = dt.getDay();
              const idx = Math.round((dt - new Date(day(0))) / 86400000);
              let n = (dow === 5 || idx === 9) ? 0 : (args.p_duration_min > 120 ? 4 : 8);
              if (d > horizon && !openAhead.has(d) && !reservedOpen(d, args.p_service_ids)) n = 0;
              /* «مخصّص» لا «مقفل»: يُعلَّم اليومُ الذي كان سيُفتح لولا الفترة، والمقفل في الأساس يبقى مقفلًا. */
              let reserved = false, reserved_msg = null;
              if (args.p_service_ids) {
                const m = reservedBlock(d, args.p_service_ids);
                if (m) { if (n > 0) { reserved = true; reserved_msg = m; } n = 0; }
              }
              out.push({ the_date: d, slot_count: n, reserved, reserved_msg });
            }
            return ok(out);
          }
          if (fn === 'open_days_ahead') {
            /* «عمل خاص» للجميع كما كانت، ومعها أيامُ الفترات بعد المدى التي تفتحها هذه السلّة (٠٠٤٢). */
            const edge = day(Number(publicSettings().max_advance_days) || 120);
            const ids = args && args.p_service_ids;
            const rsv = RESERVED.flatMap((p) => p.dates).filter((d) => d > edge && reservedOpen(d, ids));
            return ok([...new Set([...(window.__OPEN_AHEAD__ || []), ...rsv])].sort().map((d) => ({ the_date: d })));
          }
          if (fn === 'create_booking') {
            /* الحارس الأخير: لا يردّ بالفترة إلّا من قال إنّه يعرفها (بتّ ١ في p_features). */
            if (((args.p_features || 0) & 1) === 1) {
              const m = reservedBlock(args.p_date, args.p_service_ids);
              if (m) { (window.__REFUSED = window.__REFUSED || []).push(args); return Promise.resolve({ data: null, error: { message: m, code: 'P0001' } }); }
            }
            (window.__BOOKED = window.__BOOKED || []).push(args);
            return ok([{ ref:'EA-20260805', public_token:'tok-demo', the_date:args.p_date,
                         start_time:args.p_time, price:1500 }]);
          }
          if (fn === 'get_booking_by_token') {
            const b = BOOKINGS.find(x => x.public_token === args.p_token) || BOOKINGS[2];
            return ok([{ ...b, items: b.booking_items }]);
          }
          if (fn === 'get_public_settings') return ok([publicSettings()]);

          /* ــ عدّ الزوّار ــــــــــــــــــــــــــــــــــــــــــــــــ */
          if (fn === 'track_visit') {
            (window.__TRACK = window.__TRACK || []).push(['visit', args]);
            return ok('vis-1');
          }
          if (fn === 'track_ping' || fn === 'track_booked') {
            (window.__TRACK = window.__TRACK || []).push([fn.replace('track_', ''), args]);
            return ok(null);
          }

          /* ــ ترحيب العميلة العائدة: نعم أو لا وحسب (§٧ن) ــــــــــــــــــــ
             الأرقام العائدة يمليها الفحص في window.__RETURNING__ بصيغة 9665…،
             و__RETURNING_DELAY__ يجعل لحظة السؤال قابلةً للقياس، و__RETURNING_FAIL__
             يجرّب العطب. */
          if (fn === 'is_returning_client') {
            const res = window.__RETURNING_FAIL__
              ? { data: null, error: { message: 'mock failure' } }
              : { data: (window.__RETURNING__ || []).includes(String(args.p_phone)), error: null };
            const d = Number(window.__RETURNING_DELAY__) || 0;
            return d ? new Promise((r) => setTimeout(() => r(res), d)) : Promise.resolve(res);
          }
          if (fn === 'admin_visits') {
            return ok(window.__VISITS === null ? [{ visitors:0, sessions:0, new_visitors:0,
              bounced:0, reached_form:0, booked:0, avg_seconds:0, med_seconds:0 }]
              : [window.__VISITS || { visitors:40, sessions:52, new_visitors:31,
                  bounced:18, reached_form:16, booked:12,
                  avg_seconds:154, med_seconds:96 }]);
          }
          if (fn === 'admin_visits_monthly') {
            return ok(window.__VISITS_M || [
              { ym:'2026-09', visitors:40, sessions:52, booked:12, avg_seconds:154 },
              { ym:'2026-08', visitors:63, sessions:88, booked:19, avg_seconds:131 },
              { ym:'2026-07', visitors:22, sessions:26, booked:4,  avg_seconds:97 },
            ]);
          }

          /* الاستعادة: تردّ ما «عاد» من كل جدول، كما تفعل القاعدة. */
          if (fn === 'admin_restore_snapshot') {
            (window.__RESTORE = window.__RESTORE || []).push(args);
            return ok(window.__RESTORE_RESULT || {
              services: 0, rules: 0, overrides: 0, bookings: 3, booking_items: 5,
              message_templates: 2, message_outbox: 4, ref_counters: 2, visits: 6,
              activity_log: 3, receipt_scans: 1, settings_restored: false,
            });
          }

          /* ــ اشتراطات الأحياء: مجموعات ــــــــــــــــــــــــــــــ */
          if (fn === 'admin_districts') {
            return ok(window.__HOODS || [
              { id: 1, ar: 'حي الشفا',  lat: 24.57427, lng: 46.71014, group_id: 'g1' },
              { id: 2, ar: 'حي عكاظ',   lat: 24.49787, lng: 46.67131, group_id: 'g2' },
              { id: 3, ar: 'حي العليا', lat: 24.68687, lng: 46.68733, group_id: null },
              { id: 4, ar: 'حي النخيل', lat: 24.74000, lng: 46.63000, group_id: null },
            ]);
          }
          /* قاعدة العميلات كما تحسبها القاعدة: من سطور الحجوزات (وما يُحقن في
             __CLIENT_HISTORY__ لحجوزاتٍ حُذفت جماعيًّا)، صفٌّ لكلّ جوال، الاسمُ
             والموقعُ من الأحدث، والملغى لا يُعدّ ولا يُجمع. محاكٍ يردّ صفوفًا
             جاهزة كان سيُمرّر شاشةً لا تعرف شكل الحساب. */
          if (fn === 'admin_clients') {
            const hist = BOOKINGS.map((b) => ({
              phone: b.client_phone || null, name: b.client_name || null,
              loc_text: b.loc_text || null, loc_district: b.loc_district || null, loc_map: b.loc_map || null,
              the_date: b.the_date, booked_at: b.created_at, price: Number(b.price) || 0, status: b.status,
            })).concat(window.__CLIENT_HISTORY__ || []);
            const by = new Map();
            for (const h of hist) {
              const k = h.phone || `name:${h.name || ''}`;
              if (!by.has(k)) by.set(k, []);
              by.get(k).push(h);
            }
            const out = [...by.values()].map((hs) => {
              const s = [...hs].sort((a, b) => String(b.booked_at).localeCompare(String(a.booked_at)));
              const live = hs.filter((h) => !['cancelled', 'rejected'].includes(h.status));
              const place = s.find((h) => h.loc_text || h.loc_district || h.loc_map);
              return {
                phone: s[0].phone, name: s[0].name,
                loc: place ? (place.loc_text || place.loc_district || null) : null,
                loc_map: place ? place.loc_map : null,
                bookings: live.length, total: live.reduce((n, h) => n + Number(h.price || 0), 0),
                first_at: hs.map((h) => h.booked_at).sort()[0],
                last_date: live.map((h) => h.the_date).sort().slice(-1)[0] || null,
              };
            }).sort((a, b) => String(b.first_at).localeCompare(String(a.first_at)));
            return ok(out);
          }
          if (fn === 'admin_hood_groups') {
            return ok(window.__HGROUPS || [
              { id: 'g1', name: 'أطراف الرياض', sort: 0, active: true, reject: false,
                min_people: 2, fee_amount: 150, message: 'يتطلّب شخصين فأكثر.',
                districts: [1], prices: [{ service_id: 's2', price: 800, solo_ok: false, svc_fee: 0 }] },
              { id: 'g2', name: 'لا نخدم هنا', sort: 1, active: false, reject: true,
                min_people: 0, fee_amount: 0, message: 'لا نستقبل حجوزات هنا.',
                districts: [2], prices: [] },
            ]);
          }
          if (fn === 'admin_save_hood_group') {
            (window.__HSAVE = window.__HSAVE || []).push(args.p_group);
            return ok('g-new');
          }
          if (fn === 'admin_delete_hood_group') {
            (window.__HDEL = window.__HDEL || []).push(args.p_id);
            return ok(null);
          }
          if (fn === 'check_location') {
            (window.__LOCCHK = window.__LOCCHK || []).push(args);
            return ok(window.__LOC__ || { state: 'ok', checked: true, district: 'حي العليا' });
          }

          /* حكم الإيصال: يُملى من الفحص عبر window.__RECEIPT__ ليُجرَّب
             القبولُ والرفض والانتظار بلا قراءةٍ حقيقية للصورة. */
          if (fn === 'check_receipt') {
            (window.__CHECKS = window.__CHECKS || []).push(args);
            const v = window.__RECEIPT__ || 'ok';
            const d = Number(window.__RECEIPT_DELAY__) || 0;
            // الفحص الحقيقي يستغرق ثوانيَ؛ التأخير يجعل حال الانتظار قابلةً للقياس.
            return d ? new Promise((r) => setTimeout(() => r({ data: v, error: null }), d))
                     : ok(v);
          }

          /* ــ الرسائل التلقائية: جدولةٌ مبسّطة تكفي لفحص اللوحة ــــــــــ */
          if (fn === 'render_template') {
            const b = BOOKINGS.find(x => x.id === args.p_booking) || BOOKINGS[0] || {};
            const items = b.booking_items || [];
            const M = new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 0 });
            const rs = (v) => `${M.format(Math.round(Number(v) || 0))} ر.س`;
            const DOW = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
            const MON = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس',
                         'سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
            const [Y,Mo,D] = String(b.the_date || '').split('-').map(Number);
            const dt = new Date(Y, (Mo||1)-1, D||1);
            const [hh,mm] = String(b.start_time || '00:00').split(':');
            const h24 = Number(hh);
            const map = {
              '{الاسم}': b.client_name || '',
              '{التاريخ}': `${DOW[dt.getDay()]} ${dt.getDate()} ${MON[dt.getMonth()]} ${dt.getFullYear()}`,
              '{الوقت}': `${h24 % 12 === 0 ? 12 : h24 % 12}:${String(mm).padStart(2,'0')} ${h24 < 12 ? 'ص' : 'م'}`,
              '{الخدمة}': items.map(i => i.service_name).filter(Boolean).join(' + '),
              '{الإجمالي}': rs(b.price), '{العربون}': rs(b.deposit),
              '{المتبقي}': rs(Math.max(Number(b.price||0) - Number(b.deposit||0), 0)),
              '{الموقع}': b.loc_text || '',
              '{رابط الحجز}': `https://eman-aalmousa.com/?t=${b.public_token || ''}`,
              '{الاسم التجاري}': SETTINGS.business_name,
            };
            return ok(String(args.p_body || '').replace(/\{[^}]{1,24}\}/g,
              (m) => (m in map ? map[m] : m)));
          }
          if (fn === 'admin_reschedule_auto') {
            OUTBOX.length = 0;
            const live = !!SETTINGS.wa_auto_enabled && !!SETTINGS.wa_phone_id;
            TEMPLATES.filter(t => t.auto_enabled && t.auto_trigger).forEach((t) => {
              BOOKINGS.slice(0, 3).forEach((b, i) => {
                const due = new Date(Date.now() + (i - 1) * 86400000);
                OUTBOX.push({ id: `ob-${t.id}-${b.id}`, booking_id: b.id, ref: b.ref,
                  client_name: b.client_name, to_phone: b.client_phone, title: t.title,
                  trigger_kind: t.auto_trigger, due_at: due.toISOString(),
                  status: due <= new Date() ? (live ? 'failed' : 'preview') : 'queued',
                  body: due <= new Date() ? t.body : null,
                  error: due <= new Date() && !live ? 'وضع المعاينة — لم يُربط حساب واتساب بعد' : null,
                  sent_at: null });
              });
            });
            return ok(OUTBOX.length);
          }
          if (fn === 'admin_outbox') return ok(OUTBOX.slice(0, args?.p_limit || 100));
          if (fn === 'admin_send_test') {
            OUTBOX.unshift({ id:'ob-test', booking_id:null, ref:'—', client_name:'رسالة تجربة',
              to_phone:args.p_phone, title:'تجربة الإرسال', trigger_kind:'test',
              due_at:new Date().toISOString(), status:'sending',
              body:'رسالة تجربة من إيمان آل موسى — إن وصلتك هذه فالإرسال التلقائي يعمل.',
              error:null, sent_at:null });
            return ok('ob-test');
          }
          if (fn === 'admin_reconcile') {
            OUTBOX.filter(o => o.status === 'sending').forEach((o) => {
              o.status = 'sent'; o.sent_at = new Date().toISOString(); o.error = null;
            });
            return ok(1);
          }
          if (fn === 'request_cancel') return ok(true);
          return ok([]);
        },
        auth: {
          getSession: () => Promise.resolve({ data: { session: window.__MOCK_SIGNED_IN__ ? { user: { email:'eman@example.com' } } : null } }),
          signInWithPassword: () => Promise.resolve({ data: { session: {} }, error: null }),
          signOut: () => Promise.resolve({}),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
        },
        // تخزينٌ صوريّ: يقبل الرفع ويعيد مسارًا، فيمشي مسار الإيصال والنسخ
        // الاحتياطيّة في التطوير كما يمشي على القاعدة الحقيقيّة.
        storage: {
          from(bucket) {
            const files = (window.__FILES = window.__FILES || {});
            files[bucket] = files[bucket] || {};
            return {
              upload(path, body) {
                // عطبٌ يُطلب صراحةً: يسقط الرفع كما يسقط على شبكةٍ رديئة.
                if (window.__UPLOAD_FAILS__) {
                  return Promise.resolve({ data: null, error: { message: 'upload failed' } });
                }
                files[bucket][path] = body;
                (window.__UP = window.__UP || []).push({ bucket, path });
                if (bucket === 'receipts') (window.__UPLOADED__ = window.__UPLOADED__ || []).push(path);
                return Promise.resolve({ data: { path }, error: null });
              },
              copy(from, to, opts) {
                const dest = (opts && opts.destinationBucket) || bucket;
                files[dest] = files[dest] || {};
                files[dest][to] = files[bucket][from] || new Blob(['x']);
                (window.__COPIES = window.__COPIES || []).push({ bucket: dest, from, to });
                return Promise.resolve({ data: { path: to }, error: null });
              },
              remove(paths) {
                [].concat(paths).forEach((p) => delete files[bucket][p]);
                return Promise.resolve({ data: null, error: null });
              },
              /* كالتخزين الحقيقيّ: مستوًى واحد تحت المجلّد، والمجلّد الفرعيّ صفٌّ بلا id.
                 كان يعيد كلَّ ما تحته مسطّحًا، فلا يُقاس حذفٌ يمشي الشجرة. */
              list(dir) {
                const pre = dir ? `${dir.replace(/\/+$/, '')}/` : '';
                const seen = new Set();
                const data = [];
                Object.keys(files[bucket]).filter((k) => k.startsWith(pre)).forEach((k) => {
                  const rest = k.slice(pre.length);
                  const cut = rest.indexOf('/');
                  if (cut < 0) {
                    data.push({ name: rest, id: k, created_at: new Date().toISOString(),
                                metadata: { size: 1024 } });
                  } else if (!seen.has(rest.slice(0, cut))) {
                    seen.add(rest.slice(0, cut));
                    data.push({ name: rest.slice(0, cut), id: null, metadata: null });
                  }
                });
                return Promise.resolve({ data, error: null });
              },
              download(path) {
                return Promise.resolve({ data: files[bucket][path] || new Blob(['{}']), error: null });
              },
              getPublicUrl(path) {
                return { data: { publicUrl: `https://mock.local/${bucket}/${path}` } };
              },
              createSignedUrl(path) {
                return Promise.resolve({ data: { signedUrl: `https://mock.local/${bucket}/${path}?s=1` },
                                         error: null });
              },
            };
          },
        },
        functions: {
          // قراءة الإيصال: يردّ ما يضعه الاختبار في window.__ocrReply، وإلّا
          // تعذّرت القراءة — وهو ما لا يمنع الحجز على القاعدة الحقيقيّة.
          invoke(name, opts) {
            (window.__FN = window.__FN || []).push({ name, opts });
            /* فكُّ الرابط المختصر: يُملى من الفحص عبر window.__RESOLVE__.
               ومحاكٍ يكذب يُعطّل التغطية بصمت، فالافتراض هو الفشل — وهو
               الحال التي كانت تُرى قبل بناء الفاكّ. */
            if (name === 'resolve-map') {
              return Promise.resolve({
                data: window.__RESOLVE__ || { ok: false, reason: 'no_coords' },
                error: null });
            }
            const r = window.__ocrReply;
            if (r) return Promise.resolve({ data: r, error: null });
            return Promise.resolve({ data: null, error: { message: 'no function in mock' } });
          },
        },
        channel() { return { on() { return this; }, subscribe() { return this; } }; },
        removeChannel() {},
      };
    },
  };
})();
