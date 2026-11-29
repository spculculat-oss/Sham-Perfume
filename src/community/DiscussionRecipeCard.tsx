import { FlaskConical } from 'lucide-react';
import { openFormulaInLab } from './sync';
import { tx, type Lang } from './ui';

type Note = { nameAr?: unknown; nameEn?: unknown; percentageOfOil?: unknown };

export default function DiscussionRecipeCard({ lang, recipe, toast }: {
  lang: Lang;
  recipe: { id: string; title: string; data: Record<string, unknown> };
  toast: (message: string) => void;
}) {
  const t = tx(lang);
  const raw = recipe.data && typeof recipe.data === 'object' && !Array.isArray(recipe.data)
    ? recipe.data as Record<string, unknown>
    : {};
  const formulation = raw.formulation && typeof raw.formulation === 'object' && !Array.isArray(raw.formulation)
    ? raw.formulation as Record<string, unknown>
    : {};
  const notes: Note[] = Array.isArray(raw.pyramidNotes)
    ? raw.pyramidNotes.filter((note): note is Note => Boolean(note) && typeof note === 'object' && !Array.isArray(note)).slice(0, 8)
    : [];
  const concentration = typeof formulation.concentrationPercent === 'number' && Number.isFinite(formulation.concentrationPercent) && formulation.concentrationPercent >= 0 && formulation.concentrationPercent <= 100
    ? formulation.concentrationPercent : undefined;
  const volume = typeof formulation.bottleVolumeMl === 'number' && Number.isFinite(formulation.bottleVolumeMl) && formulation.bottleVolumeMl > 0 && formulation.bottleVolumeMl <= 100000
    ? formulation.bottleVolumeMl : undefined;

  return (
    <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/80 via-white to-amber-50/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-black text-amber-950">
          <FlaskConical className="h-4 w-4 text-amber-700" />
          {recipe.title}
        </div>
        {concentration !== undefined && (
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-950">
            {t('تركيز', 'Concentration')} {concentration}% · {volume ?? '—'} ml
          </span>
        )}
      </div>
      {notes.length > 0 && (
        <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {notes.map((note, index) => {
            const ar = typeof note.nameAr === 'string' ? note.nameAr : '';
            const en = typeof note.nameEn === 'string' ? note.nameEn : '';
            const label = (lang === 'ar' ? ar : en) || ar || en;
            const percentage = typeof note.percentageOfOil === 'number' && Number.isFinite(note.percentageOfOil) && note.percentageOfOil >= 0 && note.percentageOfOil <= 100
              ? note.percentageOfOil : undefined;
            if (!label) return null;
            return (
              <div key={index} className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-white/90 px-3 py-2 text-xs">
                <span className="font-semibold text-stone-800">{label}</span>
                <span className="font-mono font-bold text-amber-800">{percentage !== undefined ? `${percentage}%` : ''}</span>
              </div>
            );
          })}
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
