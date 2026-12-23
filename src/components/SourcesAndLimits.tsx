import React from 'react';
import type { SupportedLanguage } from '../types/i18n';
import { pickArEn } from '../لغات/localize';
import { formatLocalizedNumber } from '../لغات/numerals';
import { LEGACY_DENSITY_ESTIMATES } from '../utils/calculations';

/**
 * «مصادر المعلومات وحدود الأدوات» — says only what the code really does. The default densities are read from the
 * calculator itself, and no reference is listed unless the project uses it. Where a source is not recorded, we say so.
 */
export const SourcesAndLimits: React.FC<{ currentLang: SupportedLanguage; onOpenPrivacy: () => void }> = ({ currentLang, onOpenPrivacy }) => {
  const t = (ar: string, en: string) => pickArEn(currentLang, ar, en);
  const n = (value: number) => formatLocalizedNumber(currentLang, value, { maximumFractionDigits: 2 });
  const d = LEGACY_DENSITY_ESTIMATES;

  const blocks: Array<{ title: string; items: Array<[string, string]> }> = [
    {
      title: t('كيف تُحسب النتائج', 'How results are calculated'),
      items: [
        [t('التركيب والتركيز', 'Formula and strength'), t(
          `الكميات بالمل من النسب التي تكتبها. الوزن بالجرام يعتمد على الكثافة؛ والقيم الافتراضية (زيت ${n(d.oilGramsPerMl)}، كحول ${n(d.alcoholGramsPerMl)}، ماء ${n(d.waterGramsPerMl)}، مثبّت ${n(d.fixativeGramsPerMl)} جم/مل) تقديرات وليست قياسًا لخامتك. اكتب كثافة المورّد لنتيجة أدق.`,
          `Millilitres come from the percentages you enter. Grams depend on density, and the default values (oil ${n(d.oilGramsPerMl)}, alcohol ${n(d.alcoholGramsPerMl)}, water ${n(d.waterGramsPerMl)}, fixative ${n(d.fixativeGramsPerMl)} g/ml) are estimates, not a measurement of your material. Enter the supplier’s density for a better result.`)],
        [t('تخفيف الكحول', 'Alcohol dilution'), t(
          'المعادلة C₁V₁ = C₂V₂. لا تحسب انكماش الحجم الذي يحدث عند خلط الكحول بالماء، فقد يقل الحجم الفعلي قليلًا.',
          'Uses C₁V₁ = C₂V₂. It does not account for the shrinkage that happens when alcohol and water mix, so the real volume can be slightly lower.')],
        [t('التكلفة', 'Cost'), t('تعتمد على الأسعار التي تكتبها. القيم الظاهرة أول مرة أمثلة للتعديل، وليست أسعار سوق.', 'Based on the prices you enter. The values shown first are examples to edit, not market prices.')],
        [t('التعتيق والثبات والفوحان', 'Aging, longevity and projection'), t('مواعيد وتقديرات للتخطيط، وليست قياسًا معمليًا. الثبات الفعلي يختلف حسب الخامة والبشرة والجو.', 'Dates and estimates for planning, not a lab measurement. Real longevity varies with the material, skin and weather.')],
      ],
    },
    {
      title: t('من أين تأتي المعلومات', 'Where the information comes from'),
      items: [
        [t('موسوعة الخامات', 'Raw materials library'), t(
          'بيانات تعليمية محفوظة داخل المشروع، ولا يوجد مصدر مسجّل بجانب كل قيمة. لا تعتمد على حد الاستخدام المكتوب فيها قبل مطابقته بمستند المورّد ومعايير IFRA الحالية.',
          'Teaching data stored in the project, with no source recorded next to each value. Do not rely on a limit written there before matching it with the supplier’s document and the current IFRA standards.')],
        [t('معمل التجميل', 'Cosmetics workbench'), t(
          'النطاقات مبنية على الممارسة الشائعة في الكميات الصغيرة، وعلى حدود منشورة حيث توجد، مثل حد الفينوكسي إيثانول ١٪ في لائحة الاتحاد الأوروبي 1223/2009.',
          'Ranges follow common small-batch practice, and published limits where there is one, such as 1% phenoxyethanol in EU Regulation 1223/2009.')],
        [t('العطور العالمية', 'World perfumes'), t('أمثلة تعليمية مستوحاة من النوتات المعلنة. ليست تركيبات أصلية، ولا علاقة لنا بأصحاب العلامات.', 'Teaching examples inspired by published notes. They are not original formulas, and we are not affiliated with the brands.')],
        [t('إجابات شاهين', 'Shaheen’s answers'), t('مولّدة آليًا وقد تخطئ. راجعها قبل أي تنفيذ.', 'Generated automatically and can be wrong. Check them before acting.')],
        [t('الأخبار والطقس وأسعار العملات', 'News, weather and exchange rates'), t('من مواقع خارجية مذكورة بجانب كل معلومة، وقد تتأخر عن الواقع.', 'From outside services named beside each item. They can lag behind reality.')],
      ],
    },
    {
      title: t('ما لا تفعله الأدوات', 'What the tools do not do'),
      items: [
        [t('ليست شهادة', 'Not a certificate'), t('لا تصدر شهادة مطابقة IFRA ولا موافقة جهة رسمية ولا تقييم سلامة للمنتج.', 'They do not issue an IFRA certificate, an official approval or a product safety assessment.')],
        [t('ليست بديلًا للاختبار', 'Not a replacement for testing'), t('لا تختبر الثبات أو التلوّث الميكروبي أو تحسّس الجلد. عدم ظهور تنبيه لا يعني أن التركيبة آمنة.', 'They do not test stability, microbial contamination or skin sensitivity. No warning does not mean the formula is safe.')],
      ],
    },
  ];
  const checklist = [
    t('اطلب من المورّد صحيفة بيانات السلامة (SDS) وشهادة IFRA لكل خامة.', 'Ask the supplier for the safety data sheet (SDS) and IFRA certificate of every material.'),
    t('طابق النسبة النهائية لكل خامة مع حد الاستخدام المكتوب في مستند المورّد.', 'Match each material’s final percentage with the limit in the supplier’s document.'),
    t('زن بميزان معاير، وابدأ بكمية صغيرة.', 'Weigh on a calibrated scale and start with a small batch.'),
    t('ابعد الكحول عن اللهب والحرارة، واعمل في مكان جيد التهوية.', 'Keep alcohol away from flame and heat, and work in a ventilated place.'),
    t('قبل البيع، راجع مختصًا ومتطلبات الترخيص والملصق في بلدك.', 'Before selling, consult a specialist and check your country’s licensing and labelling rules.'),
  ];

  return (
    <article data-testid="sources-page" className="mx-auto max-w-4xl space-y-12 text-[#d6c9b8]">
      <header>
        <h1 className="text-3xl font-extrabold leading-snug text-[#f4ece2] sm:text-4xl">{t('مصادر المعلومات وحدود الأدوات', 'Information sources and tool limits')}</h1>
        <p className="mt-3 text-base leading-loose">{t('أدوات شام للتعلّم والتخطيط. هنا نوضّح كيف تحسب، ومن أين تأتي بياناتها، وما يجب أن تراجعه بنفسك.', 'Sham’s tools are for learning and planning. This page explains how they calculate, where their data comes from, and what you must check yourself.')}</p>
      </header>
      {blocks.map((block) => (
        <section key={block.title}>
          <h2 className="border-b-2 border-[#ff5a1f] pb-2 text-xl font-extrabold text-amber-100">{block.title}</h2>
          <dl className="divide-y divide-[#2a211b]">
            {block.items.map(([term, text]) => (
              <div key={term} className="py-4 sm:grid sm:grid-cols-[13rem_1fr] sm:gap-6">
                <dt className="font-bold text-[#f4ece2]">{term}</dt>
                <dd className="mt-1 text-[15px] leading-loose sm:mt-0">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <section>
        <h2 className="border-b-2 border-[#ff5a1f] pb-2 text-xl font-extrabold text-amber-100">{t('راجع هذا قبل التصنيع أو الاستخدام', 'Check this before making or using')}</h2>
        <ul className="mt-4 list-disc space-y-3 ps-6 text-[15px] leading-loose marker:text-[#ff5a1f]">
          {checklist.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </section>
      <section>
        <h2 className="border-b-2 border-[#ff5a1f] pb-2 text-xl font-extrabold text-amber-100">{t('المراجع الرسمية', 'Official references')}</h2>
        <ul className="mt-2 text-[15px]">
          <li><a className="inline-flex min-h-11 items-center text-amber-200 underline underline-offset-4 hover:text-amber-100" href="https://ifrafragrance.org" target="_blank" rel="noopener noreferrer">{t('معايير IFRA للمواد العطرية', 'IFRA standards for fragrance materials')}</a></li>
          <li><a className="inline-flex min-h-11 items-center text-amber-200 underline underline-offset-4 hover:text-amber-100" href="https://eur-lex.europa.eu/eli/reg/2009/1223/oj" target="_blank" rel="noopener noreferrer">{t('لائحة الاتحاد الأوروبي 1223/2009 لمستحضرات التجميل', 'EU Cosmetics Regulation 1223/2009')}</a></li>
        </ul>
        <p className="mt-2 text-sm leading-relaxed text-[#bcae9c]">{t('شام غير تابعة لهذه الجهات ولا معتمدة منها.', 'Sham is not affiliated with or endorsed by these bodies.')}</p>
      </section>
      <section>
        <h2 className="border-b-2 border-[#ff5a1f] pb-2 text-xl font-extrabold text-amber-100">{t('بياناتك', 'Your data')}</h2>
        <p className="mt-4 text-[15px] leading-loose">{t('الحاسبات الأساسية تعمل على جهازك، والوصفات المحفوظة تبقى في متصفحك بدون تشفير إضافي. مسح بيانات المتصفح يحذفها، فصدّر نسخة منها.', 'The main calculators run on your device, and saved formulas stay in your browser without extra encryption. Clearing browser data deletes them, so export a copy.')}</p>
        <button type="button" onClick={onOpenPrivacy} className="mt-1 inline-flex min-h-11 items-center text-[15px] font-bold text-amber-200 underline underline-offset-4 hover:text-amber-100 cursor-pointer">{t('خيارات الخصوصية والتصدير', 'Privacy and export options')}</button>
      </section>
    </article>
  );
};
