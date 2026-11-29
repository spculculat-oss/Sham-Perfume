# وزن الصفحة الأولى — أول فتحة للموقع

> **القاعدة (2026‑11‑29):** الشاشة اللي بتتفتح من تاب أو زر أو مودال **مش** بتتحمّل مع أول فتحة.
> الصفحة الرئيسية بتحمّل الهيكل بس: الهيدر، الهيرو، بوابة الأقسام، الهوم هَب، الفوتر، شريط الكوكيز.

## المشكلة

كان كل الموقع في حزمة واحدة `index-*.js` = **8.58 MB** (2.64 MB مضغوط). و`index.html` كان
بيعمل `modulepreload` لـ**22 ملف** بإجمالي **5.69 MB** قبل أي تفاعل من الزائر — يعني الزائر على
موبايل كان بينزّل الحاسبات والمكتبات والمتجر والاستوديو كلهم عشان يشوف الصفحة الرئيسية.

السبب مش مكتبة واحدة: المصادر كانت **10.81 MB**، أكترها حزم الترجمة (31.9%) والمكوّنات (22%)
و`recharts` (7.6%) اللي كانت داخلة عن طريق `Header` → `AdminMerchantManagement` (مودال إدارة
التجار — زر واحد في الهيدر كان بيسحب ~800 KB في كل صفحة).

## الحل

### 1) المكوّنات اللي بتتفتح لوحدها بقت `lazyWithReload`

`src/App.tsx`: 26 مكوّن اتحوّل من `import` ثابت لـ
`lazyWithReload(() => import(...).then((m) => ({ default: m.X })))`، وكل واحد محاط بـ`Suspense`:

| المجموعة | المكوّنات |
|---|---|
| المتجر | `Storefront`, `ProductDetail` |
| الحاسبات | `ConcentrationCalculator`, `PyramidCalculator`, `AlcoholDilutionCalculator`, `CostCalculator` |
| المكتبات | `FormulaLibrary`, `ProjectStudio`, `MoleculeStudio`, `RawMaterialsEncyclopedia`, `AgingAndFixativesGuide`, `MacerationTimeSimulator`, `ManufacturingSpecSheet` |
| الاستوديو | `PerfumerMasterLabView`, `DesignersStudio`, `CosmeticsHub`, `EngineeringCalculator` |
| مودالات | `AuthModal`, `CountryAndAddressModal`, `DataPrivacyModal`, `LegalCenter`, `UserProfilePage` |
| أخرى | `CommunityShareBar`, `LocalizedNumberInput`, `ClockToolsProvider` (مزوّد سياق جوه الشرط) |

`lazyWithReload` مش `lazy` عادي: لو الحزمة اتغيّرت بعد نشر جديد، بيعيد المحاولة مرة ثم يعمل
`reload` مرة واحدة بدل شاشة بيضا (`src/utils/lazyRetry.tsx`).

### 2) الهيدر مش بيسحب لوحة التجار

`src/components/Header.tsx`: `AdminMerchantManagement` (و`recharts` اللي جواه) بقى `lazy`،
فبيتحمّل لما زر الإدارة يتفتح بس. نفس الشيء في `Storefront.tsx` لنافذة تحليل المبيعات.

### 3) استيراد ديناميكي كاذب اتشال

`src/hooks/useShaheenVoiceMode.ts`: كان بيعمل `import('../utils/liveStore')` رغم إن الملف
موجود في الحزمة أصلًا (المتجر بيستورده ثابت). بقى استيراد ثابت، فتحذير
`INEFFECTIVE_DYNAMIC_IMPORT` راح.

## القياس

| | قبل | بعد |
|---|---|---|
| المحمّل قبل أي تفاعل (`modulepreload`) | **5.69 MB** | **0.73 MB** (−87%) |
| حزمة `index-*.js` | 8,583 KB (2,640 KB مضغوط) | 6,524 KB (2,014 KB مضغوط) |
| مصادر الحزمة الأولى | 10.81 MB | 7.09 MB |
| عدد الحزم | 138 | 223 (الباقي بيتحمّل عند الطلب) |

الحزمة الأولى بعد التحسين فيها `index` (6.2 MB) + `storeL10n` (149 KB) + `worldCountries` (76 KB)
+ حزم صغيرة. **اللي فاضل هو حزم الترجمة** (~3.2 MB من 7.09): كل ملفات `i18nExt*` و`hubL10nExt*`
بتتحوّل عند البناء لكائن واحد `TRANSLATIONS`، وكلها بتتحمّل عشان `t()` متزامنة.

## اللي لسه مفتوح (الخطوة الجاية)

حزم الترجمة محتاجة تقسيم باللغة: `t()` تبقى غير متزامنة أو الرجوع للإنجليزي لحد ما حزمة اللغة
توصل. ده تغيير في واجهة `t()` نفسها وبيلمس كل مكوّن في الموقع — مش تغيير ميكانيكي زي اللي فوق،
فمحتاج جلسة مستقلة.

## قواعد المنع

1. أي شاشة جديدة بتتفتح من تاب أو مودال → `lazyWithReload` + `Suspense`، مش `import` ثابت في
   `src/App.tsx`.
2. أي حاجة بتظهر في أول شاشة (الهيدر، الهيرو، الفوتر، بوابة الأقسام) → استيراد ثابت. تأجيلها
   بيزوّد وقت أول رسم، مش بيقلله.
3. مكتبة تقيلة (`recharts`, `three`, `d3`, `leaflet`, `epubjs`, `unpdf`, `docx`, `pptxgenjs`)
   ممنوع تتحمّل من مكوّن ظاهر في كل صفحة — زي `Header`.
4. `import()` لملف مستورد ثابت في مكان تاني = تحذير `INEFFECTIVE_DYNAMIC_IMPORT` ومش بيفيد.
   استخدم `import` ثابت.
5. `tests/firstLoadWeight.test.ts` بيثبّت كل ده: بيفشل لو مكوّن مفتوح على تاب رجع ثابت، أو لو
   مكوّن أول شاشة بقى lazy، أو لو lazy اترسم بره `Suspense`.
