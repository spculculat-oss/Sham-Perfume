# تشغيل كل روبوتات شام على أوبونتو (الجهاز المحلي)

من دلوقتي **أوبونتو هو المكان الأساسي لكل الروبوتات** (الـ 33 روبوت على مواعيدهم، واحد ورا التاني).
Render و Hugging Face لسه موجودين كبديل احتياطي لو حبيت ترجع لهم، والـ GitHub Actions بس بيبني ويختبر وينشر الموقع (زي ما التزامنا مع GitHub).

الروبوتات بتشتغل على جهازك كخدمة نظام (`systemd`) من غير Docker، وبتحفظ نسخة الموقع والنتايج في `/var/lib/sham-robots`، وبتنزل نتيجتها على الموقع **في لقطة واحدة كل يوم الساعة 2:30 UTC** (4:30 فجر بتوقيت مصر تقريباً).

## قبل ما تبدأ

- أوبونتو 22.04 أو 24.04، وفيه إنترنت طول الوقت والجهاز شغّال.
- صلاحية `sudo` على الجهاز.
- الرام الموصى بها **8 جيجا** عشان الخطوات التقيلة (المعلم المحلي ومنقّح الصور)، و**4 جيجا** لو هتسيبها متسابة.
- مساحة حرة حوالي **20 جيجا** (نسخة المكتبات + نموذج المعلم المحلي حوالي 4.7 جيجا).

## ١) ثبّت السيرفر بأمر واحد

افتح Terminal على أوبونتو والصق السطر ده:

```bash
curl -fsSL -H "Accept: application/vnd.github.raw+json" https://api.github.com/repos/spculculat-oss/Sham-Perfume/contents/scripts/robots/ubuntu/setup.sh | sudo bash
```

أو لو عندك نسخة المشروع على الجهاز:

```bash
sudo bash scripts/robots/ubuntu/setup.sh
```

التثبيت بياخد دقايق: بيحط Node 22 و Bun و git و gh و Python، ويعمل مستخدم خاص اسمه `sham-robots`، ويحط ملف الخدمة ويشغّلها. **مفيش أي مفتاح اتكتب في الكود أو في الشات.**

لو عايز فحوصات المتصفح (صفحات المنتجات والمناورة) تشتغل من أول مرة، حط `SHAM_INSTALL_CHROME=1` قبل الأمر:

```bash
curl -fsSL -H "Accept: application/vnd.github.raw+json" https://api.github.com/repos/spculculat-oss/Sham-Perfume/contents/scripts/robots/ubuntu/setup.sh | sudo SHAM_INSTALL_CHROME=1 bash
```

## ٢) حط مفاتيحك بنفسك

**الطريقة الأسهل (مفتاح GitHub بس، من غير محرر):**

```bash
sudo sham-robots token
```
الصق مفتاح `ROBOTS_GITHUB_TOKEN` (من Render أو Hugging Face أو GitHub) واضغط Enter — المفتاح مش هيظهر على الشاشة، والسيرفر هيحفظه ويعيد تشغيل نفسه تلقائياً.

**لو عايز تضيف باقي المفاتيح أو تعدّل أي إعداد:**

```bash
sudo sham-robots keys
```

بيفتح ملف `/etc/sham-robots/env` (محمي بصلاحية `0640`، يقدر يقرأه بس الجذر ومستخدم الخدمة). انسخ القيم من عندك بنفس الاسم:

| المفتاح | منين تجيبه | لازم؟ |
|---|---|---|
| `ROBOTS_GITHUB_TOKEN` | GitHub ← Settings ← Personal access tokens ← `sham-robots` (صلاحيات Contents و Issues و Pull requests `Read and write`، و Actions `Read-only`، على مستودع `Sham-Perfume` بس) | **أهم مفتاح**؛ بدونّه النتايج تتجمع على جهازك وماتتنزلش على الموقع |
| `GEMINI_API_KEY` | من `aistudio.google.com/apikey` (أو نفس المفتاح في GitHub / Vercel / Render) | للروبوتات اللي بتستخدم الذكاء الاصطناعي |
| `SHAM_ADMIN_TOKEN` | نفس رمز الإدارة الموجود في Vercel | لبعض روبوتات المخزون والمالية والأخبار |
| باقي مفاتيح الذكاء (`OPENAI_API_KEY`، `ANTHROPIC_API_KEY`، ...) و `MANUS_API_KEY` / `BRAVE_SEARCH_API_KEY` / `BING_WEBMASTER_API_KEY` / `GSC_SERVICE_ACCOUNT_JSON` ... | من أسرار GitHub أو متغيرات Render / Hugging Face بنفس الاسم | اختيارية؛ سيب أي مفتاح مش عندك فاضي |

بعد ما تحفظ الملف واتقفل المحرر، الأمر بيعيد تشغيل السيرفر لوحده. لو فضّلت تعمل ده يدوياً: `sudo sham-robots restart`.

> **`GITHUB_TOKEN` و `GH_TOKEN` سيبهم فاضيين** — السيرفر بيولّدهم تلقائي من `ROBOTS_GITHUB_TOKEN` للروبوتات اللي محتاجاهم بس.
> **ماتبعتهوش مفاتيحك في الشات ولا تحطهم في ملف داخل المشروع.**

## ٣) اتأكد إنه شغال

```bash
sudo sham-robots status  # حالة الخدمة + هل مفتاح GitHub متحطّ + آخر لقطة يومية
sham-robots logs         # شغل الروبوتات لحظة بلحظة (Ctrl+C للخروج)
sham-robots health       # يرد "ok"
```

وافتح في المتصفح على نفس الجهاز: **http://127.0.0.1:10000**
هتلاقي صفحة «سيرفر روبوتات شام 🤖» فيها كل روبوت اشتغل إمتى ونتيجته، و`/status` فيها نفس البيانات بصيغة JSON.

الصفحة دي **مفتوحة على جهازك بس** (`ROBOTS_BIND=127.0.0.1`) — ماتظهرش على الإنترنت، ومفيهاش أي سر.

## الأوامر الجاهزة

| الأمر | بيعمل إيه |
|---|---|
| `sudo sham-robots token` | حط مفتاح GitHub بس بسرعة (من غير محرر) |
| `sudo sham-robots keys` | تعديل المفاتيح والإعدادات وإعادة التشغيل |
| `sudo sham-robots status` | حالة الخدمة، هل مفتاح GitHub متحطّ، وآخر لقطة يومية |
| `sham-robots logs` | متابعة السجل المباشر |
| `sudo sham-robots restart` | إعادة تشغيل السيرفر (ينشر نتايج اليوم قبل ما يقف) |
| `sudo sham-robots update` | يجيب آخر ملفات تشغيل من GitHub ويعمل restart |
| `sudo sham-robots off` | يوقف ويعطّل الخدمة (عشان ترجع لـ Render / Hugging Face) |
| `sudo sham-robots on` | يرجّعها شغّالة ومع الإقلاع |

## إزاي بيشتغل بعد كده

- كل روبوت بيشتغل في ميعاده بنفس الجداول الموجودة في الموقع، واحد ورا التاني، وبعد كل تشغيل بيقرأ **مفاتيحك** (فرامل الطوارئ والإيقاف) وأوامر **دولة المنصة** من `main` قبل ما يبدأ — زي ما كان بيحصل على Render بالظبط.
- إيقاف روبوت بعينه أو فرامل الطوارئ (`freeze` / `unfreeze`، `pause` / `resume`) لسه من «مكتب صاحب الموقع» في الموقع.
- إيقاف الاستيراد المؤقت (L-03) لسه شغال زي ما هو؛ السيرفر مابيفتحهوش لوحده.
- النتايج بتتجمع على الجهاز، وبتتنزل على GitHub في **لقطة واحدة يومياً** (الساعة 2:30 UTC)، وبعدها السيرفر بياخد آخر كود من `main` لوحده. لو اتغير كود السيرفر نفسه، بيعيد تشغيل نفسه تلقائياً.
- خريطة التشغيل في لوحة الإدارة بتشوف نتايج اللقطة من GitHub. الروبوتات اللي شغالة على جهازك بتظهر فيها «على أوبونتو المحلي» (مش «موقوفة بأمر» — مفيش أي إيقاف)، لأن الخريطة ما تقدرش تشوف سيرفر محلي من برّه. لو بعدين عملت دومين أو نفق (tunnel) للجهاز وعايز الخريطة تقرأ حالته مباشرة، حط العنوان في `VITE_ROBOTS_SERVER_URL` في Vercel ثم أعد النشر، وحط `ROBOTS_PUBLIC_URL` بنفس العنوان في `/etc/sham-robots/env`.

## الخطوات التقيلة على أوبونتو

الإعداد الافتراضي `ROBOTS_HEAVY=1`، يعني كل الخطوات شغّالة:

- **المعلم المحلي** بيحمّل `llama.cpp` (نسخة أوبونتو الرسمية) ونموذج مفتوح حوالي 4.7 جيجا، ويحفظه في `/var/lib/sham-robots/cache/teacher` عشان ما يتحمّلش كل مرة.
- **منقّح الصور** بيثبّت حزم Python عند أول تشغيل.
- **فحص صفحات المنتجات والمناورة** محتاج Chrome أو Chromium على الجهاز (`CHROME_PATH` في الملف؛ لو مش موجود، ثبّته بـ `SHAM_INSTALL_CHROME=1` كما فوق).
- لو جهازك الرام أقل من 8 جيجا، افتح `sudo sham-robots keys` وغيّر `ROBOTS_HEAVY` لـ `0`، أو قلّل `ROBOTS_NODE_OPTIONS` إلى `--max-old-space-size=1024`.

## الرجوع للبديل (Render أو Hugging Face)

أي وقت تحب توقف أوبونتو وترجع للسيرفر المجاني:

```bash
sudo sham-robots off
```

هيثبّت النتايج اللي عنده أولاً، وبعدين خريطة التشغيل هتقرأ تلقائياً من Hugging Face ثم Render (لسه شغّالين). والعودة بأمر `sudo sham-robots on`.

دليل السيرفرات التانية: [`docs/RENDER_ROBOTS.md`](RENDER_ROBOTS.md) و[`docs/HUGGINGFACE_ROBOTS.md`](HUGGINGFACE_ROBOTS.md)، والصورة الكاملة في [`docs/ROBOT_DISTRIBUTION.md`](ROBOT_DISTRIBUTION.md).
