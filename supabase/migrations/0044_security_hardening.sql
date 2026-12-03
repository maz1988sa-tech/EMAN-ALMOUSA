-- ٠٠٤٤ — إقفال ما كان مفتوحًا للكتابة (الفحص الشامل، ٤ ديسمبر ٢٠٢٦).
--
-- ١) العرض `public_settings` كان يقبل الكتابة من الزائر المجهول — **عطبٌ أمنيّ حرج.**
--    ٠٠٠٣ و٠٠٠٤ أسقطاه (`drop view`) وأنشآه من جديد، فأخذ صلاحيات المشروع الافتراضية:
--    كلَّ شيء لـ`anon` و`authenticated`. والسطر الذي تلاه `grant select` يمنح ولا يسحب.
--    والعرض بسيط على جدولٍ واحد فهو قابلٌ للتحديث تلقائيًّا، ومالكه `postgres` يتخطّى
--    RLS — فكان PATCH على `/rest/v1/public_settings` بالمفتاح العامّ المكتوب في الصفحة
--    يغيّر الآيبان واسم المستفيد ورقم واتساب ويوقف استقبال الحجوزات، وDELETE يمحو صفَّ
--    الإعدادات كلَّه. سجلّات الأيام السبعة الأخيرة (أقصى ما تحفظه) لا تُظهر محاولة.
--    القراءة تبقى: `getPublicSettings` يقرأ العرض احتياطًا إن تعذّرت الدالّة.
--
-- ٢) صور الإيصالات: القراءة والحذف كانا لأيّ مستخدمٍ مسجَّل، لا للمديرة وحدها.
--    التسجيل مقفل اليوم والمستخدم واحد، لكنّ المشروع يشاركه تطبيقٌ آخر (`handover`)،
--    وفتحُ التسجيل يومًا يكشف إيصالات العميلات البنكيّة كلَّها لمن سجّل. فصار الشرط
--    `is_admin()` كما في دلو النسخ ودلو الوسائط. والرفع من صفحة العميلة لا يتأثّر
--    (سياسة الإدراج منفصلة)، ودالّة القراءة تعمل بمفتاح الخدمة.
--
-- ٣) خمس دوالّ لا يناديها الزائر المجهول قطّ كانت مفتوحةً له. `render_template` و
--    `wa_params` تُخرجان بيانات حجزٍ (الاسم والموعد والموقع) لمن يعرف معرّفه، والأولى
--    حارسُها `auth.uid() is not null and not is_admin()` يمرّر المجهول عن قصدٍ ليعمل
--    الإرسال المجدول. و`schedule_auto_messages` تعيد جدولة رسائل حجز. والاثنتان باسم
--    admin تحرسان نفسيهما بـ`is_admin()` لكنّ ٠٠٠٨ أراد ألّا يراها المجهول أصلًا.
--    تبقى للمديرة (`authenticated`) ولمفتاح الخدمة؛ ونداءات الصفحة كلّها تمرّ بدوالّ
--    مالكة (`create_booking` و`request_cancel`) فتُنادى هذه بصلاحية المالك لا الزائر.
--
-- والحارس: `supabase/tests/security_grants.sql` — لا عرضَ يُكتب من الخارج، ولا جدولَ
-- بلا RLS، ولا دالّةَ مالكة مفتوحةً للمجهول خارج قائمةٍ معدودة، ولا إيصالَ بلا is_admin().

revoke insert, update, delete, truncate, references, trigger
  on public.public_settings from anon, authenticated, public;
grant select on public.public_settings to anon, authenticated;

alter policy "receipt read by owner only" on storage.objects
  using (bucket_id = 'receipts' and public.is_admin());
alter policy "receipt cleanup by owner" on storage.objects
  using (bucket_id = 'receipts' and public.is_admin());

revoke execute on function public.schedule_auto_messages(uuid)          from anon, public;
revoke execute on function public.wa_params(text, uuid)                 from anon, public;
revoke execute on function public.render_template(text, uuid)           from anon, public;
revoke execute on function public.admin_create_group(jsonb, text, uuid) from anon, public;
revoke execute on function public.admin_reschedule_auto()               from anon, public;

-- صراحةً، فلا تتوقّف المديرة ولا الإرسال على منحٍ عامٍّ سُحب للتوّ.
grant execute on function public.schedule_auto_messages(uuid)          to authenticated, service_role;
grant execute on function public.wa_params(text, uuid)                 to authenticated, service_role;
grant execute on function public.render_template(text, uuid)           to authenticated, service_role;
grant execute on function public.admin_create_group(jsonb, text, uuid) to authenticated, service_role;
grant execute on function public.admin_reschedule_auto()               to authenticated, service_role;
