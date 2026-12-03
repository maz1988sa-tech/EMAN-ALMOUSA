-- ٠٠٤٦ — `receipt_state` لا يناديها المتصفّح (الفحص الشامل، ٤ ديسمبر ٢٠٢٦).
--
-- ٠٠١٩ منحها للمجهول، وهي تأخذ المبلغ المطلوب وسيطًا حرًّا: من رفع إيصالًا يناديها بمسار ملفّه
-- ومبالغ متدرّجة فيعرف أيَّ رقمٍ قرأه الفحص، وبمبلغٍ زهيد يعرف هل وُجد الآيبان — أي سببَ
-- الرفض الذي قرّرنا ألّا نقوله (§٦: «لا تُضِف سببًا إلى رسالة الرفض»)، ومِسطرةً يُضبط عليها
-- إيصالٌ مزوّر.
--
-- والصفحة لا تناديها قطّ: تنادي `check_receipt` (بعربون السلّة نفسه، لا بمبلغٍ تختاره)، وهي
-- و`create_booking` مالكتان فتناديان هذه بصلاحية المالك. ودالّة `verify-receipt` بمفتاح الخدمة.
-- فتبقى للمديرة ولمفتاح الخدمة، ويحرسها `security_grants.sql`.

revoke execute on function public.receipt_state(text, numeric) from anon, public;
grant execute on function public.receipt_state(text, numeric) to authenticated, service_role;
