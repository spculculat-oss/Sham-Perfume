/** Prepare a transient review packet. Nothing is committed or fed into training by this script. */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareOmniReviewFile, type OmniCandidate } from './omniAugment';

const outDir = process.env.BRAIN_OUT?.trim() || join(process.env.RUNNER_TEMP || tmpdir(), 'shaheen-omniroute-augmentation');
const candidatePath = join(outDir, 'shaheen-omniroute-candidates.jsonl');
if (!existsSync(candidatePath)) throw new Error('The temporary OmniRoute candidate file is missing');
const candidates = readFileSync(candidatePath, 'utf8').split(/\r?\n/).filter(Boolean).flatMap((line) => {
  try { return [JSON.parse(line) as OmniCandidate]; } catch { return []; }
});
const approvedPath = new URL('../../src/data/live/shaheen-brain-omni-approved.json', import.meta.url);
const existing: unknown = existsSync(approvedPath)
  ? JSON.parse(readFileSync(approvedPath, 'utf8'))
  : { version: 1, entries: [] };
const prepared = prepareOmniReviewFile(existing, candidates);
mkdirSync(outDir, { recursive: true });

if (prepared.added > 0) {
  writeFileSync(join(outDir, 'shaheen-omni-review.json'), `${JSON.stringify({ version: 1, entries: prepared.addedEntries }, null, 1)}\n`);
  const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = prepared.addedEntries.map((entry, index) => [
    `<details><summary>مرشح ${index + 1} — ${entry.lang === 'ar' ? 'عربي' : 'إنجليزي'} — ${entry.source === 'lessons' ? 'درس' : 'المعمل'}</summary>`,
    `<p><b>السؤال الأصلي:</b> ${escapeHtml(entry.originalQuestion)}</p>`,
    `<p><b>الصياغة المقترحة:</b> ${escapeHtml(entry.question)}</p>`,
    `<p><b>الإجابة المعتمدة (لم يعدّلها النموذج):</b></p><pre>${escapeHtml(entry.answer)}</pre>`,
    '</details>',
  ].join('\n')).join('\n\n');
  const machineJson = escapeHtml(JSON.stringify({ version: 1, entries: prepared.addedEntries }, null, 1));
  const body = [
    '# مراجعة مرشحات تدريب عقل شاهين',
    '',
    `عدد المرشحات الجديدة: **${prepared.added}**. خرجت من موديل محلي على مشغل مؤقت، عبر شبكة Docker داخلية بلا إنترنت.`,
    '',
    'المصدر دروس/معمل شاهين المعتمدة فقط. لم تُرسل الإجابات للنموذج، والإجابات هنا نُسخت من المادة المعتمدة. لا توجد محادثات زوار أو ذاكرة أو أسئلة امتحان.',
    '',
    '**هذه مجرد اقتراحات؛ لم تدخل التدريب ولم تغيّر عقل شاهين.** راجعها، ثم قل للمساعد هنا أي مرشحات توافق عليها. لن يضيفها أحد إلى التدريب إلا بعد موافقتك الصريحة وتغيير الكود بمراجعة المالك.',
    '',
    rows,
    '',
    '<details><summary>بيانات منظمة للمراجعة</summary><pre>',
    machineJson,
    '</pre></details>',
  ].join('\n');
  writeFileSync(join(outDir, 'shaheen-omni-review.md'), `${body}\n`);
}

console.log(`مرشحات جديدة للمراجعة: ${prepared.added}. لم تدخل بيانات التدريب؛ لا يوجد أي commit أو تعديل تلقائي.`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `added=${prepared.added}\nreview_json=${join(outDir, 'shaheen-omni-review.json')}\nreview_body=${join(outDir, 'shaheen-omni-review.md')}\n`);
