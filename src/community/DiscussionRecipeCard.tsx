import { FlaskConical } from 'lucide-react';
import { openFormulaInLab } from './sync';
import { tx, type Lang } from './ui';

export default function DiscussionRecipeCard({ lang, recipe, toast }: {
  lang: Lang;
  recipe: { id: string; title: string; data: Record<string, unknown> };
  toast: (message: string) => void;
}) {
  const t = tx(lang);
  const data = recipe.data as {
    formulation?: { concentrationPercent?: number; bottleVolumeMl?: number; concentrationType?: string };
    pyramidNotes?: { nameAr?: string; nameEn?: string; percentageOfOil?: number }[];
  };
  const notes = Array.isArray(data.pyramidNotes) ? data.pyramidNotes.slice(0, 8) : [];
  return (
    <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/80 via-white to-amber-50/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-black text-amber-950">
          <FlaskConical className="h-4 w-4 text-amber-700" />
          {recipe.title}
        </div>
        {typeof data.formulation?.concentrationPercent === 'number' && (
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-950">
            {t('تركيز', 'Concentration')} {data.formulation.concentrationPercent}% · {data.formulation.bottleVolumeMl ?? '—'} ml
          </span>
        )}
      </div>
      {notes.length > 0 && (
        <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {notes.map((note, index) => (
            <div key={index} className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-white/90 px-3 py-2 text-xs">
              <span className="font-semibold text-stone-800">{(lang === 'ar' ? note.nameAr : note.nameEn) || note.nameAr || note.nameEn}</span>
              <span className="font-mono font-bold text-amber-800">{typeof note.percentageOfOil === 'number' ? `${note.percentageOfOil}%` : ''}</span>
            </div>
          ))}
        </div>
      )}
      <button type="button" onClick={() => {
        if (!openFormulaInLab(recipe.title, recipe.data)) toast(t('التركيبة لا تحتوي بيانات قابلة للفتح في الحاسبة', 'This formula has no calculator-compatible data'));
        else toast(t('تم فتح التركيبة في معمل شام', 'Formula opened in the Sham lab'));
      }} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-800 px-3 py-2 text-xs font-bold text-white transition hover:bg-amber-900">
        <FlaskConical className="h-3.5 w-3.5" />
        {t('افتح التركيبة في المعمل', 'Open formula in lab')}
      </button>
    </section>
  );
}
