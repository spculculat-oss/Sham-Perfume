# تشغيل فحوصات الموقع الخفيفة على Cloudflare Workers

## ما الذي ينتقل؟

هذا الـWorker يشغّل **فحوصات قراءة فقط** للموقع، من `scripts/light/jobs.ts`:

- صحة الواجهة والصفحة الرئيسية
- وجود منتجات في المتجر
- استجابة إعدادات الدفع ومساحة شاهين
- التأكد أن باب الإدارة يرفض الزائر غير المصرح له
- وجود خريطة الموقع

كلها طلبات `GET` عامة إلى موقع شام نفسه؛ لا تقرأ بيانات عملاء، ولا تكتب أوامر، ولا تحمل مفاتيح AI أو مفاتيح صاحب الموقع. لذلك لا تغيّر صلاحيات الروبوتات الفعلية ولا تتجاوز مفتاح المالك.

**هذا ليس نقلًا لروبوتات التنفيذ السبعة في `src/utils/robotBudget.ts`** (مثل المالية والمخزون والمبيعات وخدمة العملاء وحارس المفاتيح وسلوك الزائر). الـWorker لا يشغّلها ولا يوقفها؛ لأنها تنفّذ مهامًا مسجلة في `BOTS` وتعمل تحت بوابة المالك على سيرفر الروبوتات. تظل في مكانها الحالي، ومفهرسة في الملجأ كالمعتاد.

لا نوقف `live-smoke.yml` ولا أي Workflow حالي قبل أن يُنشر الـWorker ويُفحص `/status` بنجاح. هذا النقل يضيف مراقبة خارج GitHub؛ لا يلغي بوابات المالك أو تشغيلات الطوارئ.

## النشر من GitHub Actions

إعداد Wrangler يستهدف الحساب الظاهر في رابط لوحة Cloudflare (`account_id` في `scripts/light/cloudflare/wrangler.jsonc`). رقم الحساب مُعرّف عام وليس سرًا. الـWorker لا يُنشأ يدويًا: `wrangler deploy` ينشئه باسم `sham-light-robots` على `workers.dev` ويضيف جدولة Cron من الإعداد.

جهّز سرًا واحدًا في المستودع:

1. أنشئ **Account API Token** بصلاحية `Account → Workers Scripts → Edit` على الحساب المقصود فقط.
2. خزّن قيمة التوكن في GitHub → **Settings → Secrets and variables → Actions** باسم `CLOUDFLARE_API_TOKEN`.
3. لا تضع التوكن في ملف أو في المحادثة. لا يلزم سر لمعرّف الحساب، فهو موجود في إعداد Wrangler.

يعمل `.github/workflows/cloudflare-light-robots.yml` بعد نجاح Workflow **Build, test and deploy Pages** على `main`، ثم ينشر الـWorker ويفحص `/health` و`/status`. ويمكن تشغيله يدويًا من `main` مع تأكيد النشر. لا ينشر من Pull Request أو فرع غير `main`، ولا يوقف أي Workflow أو بوابة مالك موجودة.

للنشر اليدوي من بيئة Wrangler موثّقة بدل GitHub Actions:

```sh
npx --yes wrangler@4 deploy --config scripts/light/cloudflare/wrangler.jsonc
```

لا تحفظ API token في المستودع؛ استخدم أسرار GitHub أو آلية أسرار Cloudflare المعتمدة.

## تحقق بعد النشر

استخدم عنوان `workers.dev` الذي يعرضه Cloudflare:

- `/health` — يتأكد أن الـWorker نفسه يرد.
- `/status` — يعرض نتيجة كل فحص وجدوله. الفشل في فحص الموقع يظهر داخل `runs` ولا يُخفى بمجرد أن الـWorker متاح.
- `/` — صفحة حالة عربية.

الـCron Trigger الوحيد هو `*/10 * * * *`، وكل فحص يحافظ على دورته الأطول من داخل الكود. يُفضّل إنشاء KV namespace وربطه من **Worker → Settings → Bindings** باسم `SHAM_LIGHT_KV` حتى يستمر سجل التشغيل والمواعيد بين عُزَل Cloudflare. من دون KV يعمل بديل الذاكرة، لكن استمرار حالته بين العُزَل غير مضمون.

## ربطه بلوحة تشغيل شام

بعد التأكد أن `/status` يرد JSON صحيحًا:

1. في إعدادات Vercel أضف متغير بيئة:
   - الاسم: `VITE_LIGHT_ROBOTS_URL`
   - القيمة: أصل Worker، مثل `https://sham-light-robots.<اسم-حساب-workers>.workers.dev` (من دون `/status`).
2. أعد نشر الموقع.

سيقرأ `useOpsLive` حالة الفحوص من `/status` من المتصفح، من غير أي مفتاح. اترك تشغيلات الروبوتات الفعلية وبوابات المالك كما هي؛ هذه الفحوص مستقلة عنها.

## إعدادات اختيارية

- `LIGHT_SITE_URL`: عنوان الموقع المراد فحصه؛ الافتراضي `https://sham-perfume-49bf.vercel.app`.
- `LIGHT_ENABLED=0`: يوقف الفحوص مع إبقاء صفحة الحالة متاحة.
- `LIGHT_OFF`: معرّفات فحوص مفصولة بفواصل، مثل `fence,sitemap`.
- `LIGHT_JOBS`: اختيار مجموعة محددة من معرّفات الفحوص.
