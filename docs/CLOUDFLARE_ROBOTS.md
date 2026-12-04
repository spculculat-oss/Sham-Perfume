# تشغيل الروبوتات الخفيفة على Cloudflare Workers (مجاني بدون فيزا ولا نوم)

الروبوتات الخفيفة (`scripts/light/jobs.ts`) هي فحوصات HTTP فقط للموقع الحيّ (الموقع نفسه، المتجر، طرق الدفع، مساحة شاهين، باب الإدارة، خريطة الموقع).
مش بتشغّل `bun` ولا بتنسخ المستودع، عشان كده بتشتغل بالكامل على **خطة Cloudflare المجانية**:
- **بدون فيزا نهائيًا.**
- **شغالة دايمًا من غير نوم** (100,000 طلب مجاني في اليوم + 5 Cron Triggers مجانية للحساب).
- **بتاخد 1 Cron Trigger فقط** (`*/10 * * * *` — كل 10 دقايق).

> **ملحوظة أمان وتوزيع:** باقي الروبوتات التقيلة (`scripts/robots/` — المستورد، الدورية، المجلس، المعلم…) لسه محتاجة سيرفر Linux / Docker لأنها بتثبّت مكتبات الموقع، وبوابة AI Studio وبناء الموقع بيفضلوا على GitHub.

---

## الخطوة ١ — ربط المستودع على Cloudflare (دقيقتين)

1. ادخل على لوحة Cloudflare بالحساب اللي عملته بـ GitHub: https://dash.cloudflare.com
2. من القائمة الشمال اختار **Workers & Pages** ← اضغط **Create**.
3. اختار **Continue with GitHub** (أو **Import a repository**) واختار مستودع **`Sham-Perfume`** (فرع **`main`**).
4. في إعدادات البناء (**Build configuration**) حط القيم دي بالظبط:
   - **Project / Worker name:** `sham-light-robots`
   - **Root directory:** `scripts/light/cloudflare` *(مهم: عشان ما يحمّلش مكتبات الموقع كلها في كل نشر)*
   - **Build command:** سيبه **فاضي**
   - **Deploy command:** `npx wrangler deploy`
   - **Build watch paths (اختياري):** `scripts/light/**` *(عشان ينشر بس لما ملفات الروبوتات الخفيفة تتغير)*
5. اضغط **Save and Deploy**.

بعد دقيقة هيديك عنوان زي:
`https://sham-light-robots.<اسمك>.workers.dev`

افتح العنوان ده في المتصفح:
- `/` ← صفحة الحالة بالعربي
- `/health` ← يرد `ok`
- `/status` ← بيانات JSON لخريطة التشغيل في لوحة التحكم

---

## الخطوة ٢ (اختيارية بس مفضّلة) — حفظ السجل في KV

من غير الخطوة دي الـWorker شغال تمام وبيحفظ آخر فحوصات في ذاكرته المؤقتة، ولو فضيت بيشتغل فحص تلقائي أول ما تفتح `/status`.
لو حبيت السجل يفضل محفوظ بين الدورات دايمًا (مجاني ضمن 1,000 كتابة و100,000 قراءة في اليوم):
1. من لوحة Cloudflare ← **Storage & databases** ← **Workers KV** ← **Create** ← سمّيه `sham-light-kv`.
2. افتح الـWorker `sham-light-robots` ← **Settings** ← **Bindings** ← **Add** ← **KV namespace**:
   - **Variable name:** `SHAM_LIGHT_KV` (بالظبط)
   - **KV namespace:** `sham-light-kv`
3. احفظ واضغط Deploy أو استنى الدورة الجاية.

---

## الخطوة ٣ — ربط العنوان بخريطة التشغيل في الموقع

1. افتح مشروع الموقع على **Vercel** ← **Settings** ← **Environment Variables**.
2. أضف متغير جديد:
   - **Name:** `VITE_LIGHT_ROBOTS_URL`
   - **Value:** عنوان الـWorker بتاعك (مثال: `https://sham-light-robots.<اسمك>.workers.dev`)
3. اعمل **Redeploy** في Vercel.
بعد كده خريطة التشغيل في «الهيكل الإداري» هتقرا الروبوتات الستة من Cloudflare وتلوّن حالتها تلقائيًا.

---

## إعدادات مفيدة (Worker → Settings → Variables and Secrets)

- `LIGHT_SITE_URL`: عنوان الموقع المراقَب (الافتراضي `https://sham-perfume-49bf.vercel.app`).
- `LIGHT_ENABLED`: `0` يوقف الفحص مؤقتًا والصفحة تفضل ترد.
- `LIGHT_OFF`: أسماء مهام متوقفة مفصولة بفاصلة، مثل `fence,sitemap`.
- `LIGHT_JOBS`: لتشغيل مهام محددة فقط.
