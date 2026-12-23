import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import type { FormulationState } from '../types/perfume';
import { pickArEn } from '../لغات/localize';
import { isRTL } from '../لغات/localizedContent';
import { formatLocalizedNumber } from '../لغات/numerals';
import { LocalizedNumberInput } from './LocalizedNumberInput';
import {
  BEGINNER_LIMITS, BEGINNER_PRODUCTS, beginnerFormula, type BeginnerError, type BeginnerNotice, type BeginnerProduct,
} from '../utils/beginnerPath';

interface BeginnerPathProps {
  currentLang: SupportedLanguage;
  formulation: FormulationState;
  /** Hands the two numbers to the full calculator (same engine, so the same result). */
  onOpenCalculator: (formulation: FormulationState) => void;
  onNavigate: (tab: string) => void;
}

const choiceClass = (on: boolean) =>
  `min-h-12 rounded-xl border px-4 py-2.5 text-start text-sm font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
    on ? 'border-amber-300 bg-amber-300/15 text-amber-100' : 'border-[#3f3228] bg-[#0f0c09] text-[#e7ddd1] hover:border-amber-300/60'}`;

const fieldClass = (bad: boolean) =>
  `mt-2 block h-12 w-full rounded-xl border bg-[#0b0907] px-4 text-lg font-bold text-[#f4ece2] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${bad ? 'border-rose-400' : 'border-[#4a3b30]'}`;

export const BeginnerPath: React.FC<BeginnerPathProps> = ({ currentLang, formulation, onOpenCalculator, onNavigate }) => {
  const t = (ar: string, en: string) => pickArEn(currentLang, ar, en);
  const n = (value: number, digits = 1) => formatLocalizedNumber(currentLang, value, { maximumFractionDigits: digits });
  const Arrow = isRTL(currentLang) ? ArrowLeft : ArrowRight;

  const [product, setProduct] = useState<BeginnerProduct | 'cosmetic'>(BEGINNER_PRODUCTS[0]);
  const [volume, setVolume] = useState(50);
  const [percent, setPercent] = useState(BEGINNER_PRODUCTS[0].start);

  const perfume = product === 'cosmetic' ? null : product;
  const result = perfume ? beginnerFormula(formulation, perfume, volume, percent) : null;

  const [vMin, vMax] = BEGINNER_LIMITS.volume;
  const [pMin, pMax] = BEGINNER_LIMITS.percent;
  const errorText: Record<BeginnerError, string> = {
    volume_missing: t('اكتب حجم الزجاجة بالأرقام.', 'Type the bottle size in numbers.'),
    volume_range: t(`الحجم لازم يكون بين ${n(vMin)} و${n(vMax)} مل.`, `The size must be between ${n(vMin)} and ${n(vMax)} ml.`),
    percent_missing: t('اكتب نسبة الزيت العطري بالأرقام.', 'Type the perfume oil share in numbers.'),
    percent_range: t(`النسبة لازم تكون بين ${n(pMin)}٪ و${n(pMax)}٪.`, `The share must be between ${n(pMin)}% and ${n(pMax)}%.`),
    not_calculable: t('لا يمكن حساب هذه القيم. افتح الحاسبة الكاملة وراجع نسبة الماء والمثبّت.', 'These values cannot be calculated. Open the full calculator and check the water and fixative shares.'),
  };
  const volumeError = result?.errors.find((e) => e.startsWith('volume'));
  const percentError = result?.errors.find((e) => e.startsWith('percent'));
  const usual = perfume ? t(`المعتاد لهذا النوع: ${n(perfume.min)}–${n(perfume.max)}٪`, `Usual for this type: ${n(perfume.min)}–${n(perfume.max)}%`) : '';
  const noticeText: Record<BeginnerNotice, string> = {
    above_usual: t('النسبة أعلى من المعتاد لهذا النوع. راجع حدود الاستخدام من مورّد الزيت.', 'Higher than usual for this type. Check the usage limits from your oil supplier.'),
    below_usual: t('النسبة أقل من المعتاد لهذا النوع، فقد تكون الرائحة أضعف.', 'Lower than usual for this type, so the scent may be weaker.'),
    high_concentration: t('تركيز عالٍ: قد يزيد احتمال تهيّج الجلد. لا تستخدمه قبل مراجعة حدود كل خامة.', 'High strength: skin irritation is more likely. Check the limit of every material before use.'),
    density_estimate: t('الأوزان بالجرام تقديرية لأن كثافة الزيت قيمة افتراضية. اكتب الكثافة من بيانات المورّد داخل الحاسبة الكاملة.', 'Weights in grams are estimates, because oil density is a default value. Enter the supplier’s density in the full calculator.'),
  };

  const steps = [
    t('اختر نوع المنتج', 'Choose the product'),
    t('أدخل الكمية والتركيز', 'Enter size and strength'),
    t('راجع النتيجة والتنبيهات', 'Review result and notices'),
  ];
  const stepTitle = (i: number) => (
    <h3 className="flex items-center gap-3 text-base font-bold text-[#f4ece2]">
      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-300 text-sm font-extrabold text-[#0b0907]">{n(i + 1)}</span>
      {steps[i]}
    </h3>
  );

  const rows = result?.amounts ? [
    { label: t('زيت عطري', 'Perfume oil'), ml: result.amounts.oilVolumeMl, g: result.amounts.oilWeightGrams },
    { label: t('كحول', 'Alcohol'), ml: result.amounts.alcoholVolumeMl, g: result.amounts.alcoholWeightGrams },
    { label: t('مثبّت', 'Fixative'), ml: result.amounts.fixativeVolumeMl, g: result.amounts.fixativeWeightGrams },
    { label: t('ماء مقطّر', 'Distilled water'), ml: result.amounts.waterVolumeMl, g: result.amounts.waterWeightGrams },
  ].filter((row) => row.ml > 0) : [];

  return (
    <div data-testid="beginner-path" className="grid gap-6 rounded-3xl border border-[#3a2e25] bg-[#15100c] p-5 sm:p-7 lg:grid-cols-3 lg:gap-8">
      <div>
        {stepTitle(0)}
        <div role="group" aria-label={steps[0]} className="mt-4 grid gap-2">
          {BEGINNER_PRODUCTS.map((item) => (
            <button key={item.id} type="button" aria-pressed={perfume?.id === item.id} className={choiceClass(perfume?.id === item.id)}
              onClick={() => { setProduct(item); setPercent(item.start); }}>
              {t(item.name.ar, item.name.en)}
            </button>
          ))}
          <button type="button" aria-pressed={product === 'cosmetic'} className={choiceClass(product === 'cosmetic')} onClick={() => setProduct('cosmetic')}>
            {t('كريم أو سيروم أو زيت للبشرة', 'Cream, serum or skin oil')}
          </button>
        </div>
      </div>

      {perfume && result ? (
        <>
          <div>
            {stepTitle(1)}
            <div className="mt-4 space-y-5">
              <div>
                <label htmlFor="beginner-volume" className="text-sm font-semibold text-[#e7ddd1]">{t('حجم الزجاجة (مل)', 'Bottle size (ml)')}</label>
                <LocalizedNumberInput id="beginner-volume" lang={currentLang} value={volume} onValue={setVolume} allowEmpty min={vMin} max={vMax}
                  ariaLabel={t('حجم الزجاجة (مل)', 'Bottle size (ml)')} className={fieldClass(Boolean(volumeError))} />
                <p role={volumeError ? 'alert' : undefined} className={`mt-1.5 text-sm ${volumeError ? 'text-rose-300' : 'text-[#bcae9c]'}`}>
                  {volumeError ? errorText[volumeError] : t(`من ${n(vMin)} إلى ${n(vMax)} مل`, `From ${n(vMin)} to ${n(vMax)} ml`)}
                </p>
              </div>
              <div>
                <label htmlFor="beginner-percent" className="text-sm font-semibold text-[#e7ddd1]">{t('نسبة الزيت العطري (٪)', 'Perfume oil share (%)')}</label>
                <LocalizedNumberInput id="beginner-percent" lang={currentLang} value={percent} onValue={setPercent} allowEmpty min={pMin} max={pMax}
                  ariaLabel={t('نسبة الزيت العطري (٪)', 'Perfume oil share (%)')} className={fieldClass(Boolean(percentError))} />
                <p role={percentError ? 'alert' : undefined} className={`mt-1.5 text-sm ${percentError ? 'text-rose-300' : 'text-[#bcae9c]'}`}>
                  {percentError ? errorText[percentError] : usual}
                </p>
              </div>
            </div>
          </div>

          <div>
            {stepTitle(2)}
            {result.amounts && result.formulation ? (
              <>
                <p role="status" className="mt-4 flex items-center gap-2 text-sm font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {t('تم الحساب. هذه الكميات لزجاجة واحدة:', 'Calculated. Amounts for one bottle:')}
                </p>
                <table className="mt-3 w-full text-sm">
                  <thead className="sr-only">
                    <tr><th scope="col">{t('المكوّن', 'Ingredient')}</th><th scope="col">{t('الحجم', 'Volume')}</th><th scope="col">{t('الوزن', 'Weight')}</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.label} className="border-b border-[#2e241d]">
                        <th scope="row" className="py-2.5 text-start font-medium text-[#d6c9b8]">{row.label}</th>
                        <td className="py-2.5 text-end font-bold text-[#f4ece2]">{n(row.ml)} {t('مل', 'ml')}</td>
                        <td className="py-2.5 ps-3 text-end text-[#bcae9c]">≈ {n(row.g)} {t('جم', 'g')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ul className="mt-4 space-y-2 text-sm leading-relaxed">
                  {result.notices.map((id) => (
                    <li key={id} className={`flex gap-2 ${id === 'density_estimate' || id === 'below_usual' ? 'text-[#d6c9b8]' : 'text-amber-200'}`}>
                      {id === 'density_estimate' || id === 'below_usual'
                        ? <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                        : <AlertTriangle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />}
                      <span>{noticeText[id]}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => onOpenCalculator(result.formulation!)}
                  className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-sm font-bold text-[#0b0907] transition hover:bg-[#ff7442] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
                  {t('كمّل في الحاسبة الكاملة', 'Continue in the full calculator')}
                  <Arrow className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <p className="mt-4 flex gap-2 text-sm leading-relaxed text-amber-200">
                <AlertTriangle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{result.errors.includes('not_calculable') ? errorText.not_calculable : t('صحّح الأرقام المطلوبة في الخطوة ٢ لتظهر النتيجة.', 'Fix the numbers in step 2 to see the result.')}</span>
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="lg:col-span-2">
          <h3 className="text-base font-bold text-[#f4ece2]">{t('التجميل له معمل خاص', 'Cosmetics have their own workbench')}</h3>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#d6c9b8]">
            {t('تركيبة الكريم أو السيروم تعتمد على نوع البشرة والمادة الحافظة ودرجة الحموضة، فلا تكفيها نسبة واحدة. في المعمل ستختار المنتج، ثم نوع البشرة والكمية بالجرام، ثم تراجع التركيبة والتنبيهات.',
              'A cream or serum depends on skin type, preservative and pH, so one percentage is not enough. In the workbench you choose the product, then skin type and batch size in grams, then review the formula and its notices.')}
          </p>
          <button type="button" onClick={() => onNavigate('cosmetics')}
            className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-6 text-sm font-bold text-[#0b0907] transition hover:bg-[#ff7442] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
            {t('افتح معمل التجميل', 'Open the cosmetics workbench')}
            <Arrow className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
