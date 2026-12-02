/**
 * Optional, manual OmniRoute augmentation for Shaheen's brain lab.
 * Uses only reviewed lessons/lab material; never visitor chats, memory or held-out exam examples.
 * Emits an owner-review artifact only — it never edits the training set, report, or release.
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDataset, fromLab, fromLessons } from './dataset';
import { generateOmniCandidates, omniAugmentConfig } from './omniAugment';

const root = new URL('../../', import.meta.url);
const json = (path: string) => {
  try { return JSON.parse(readFileSync(new URL(path, root), 'utf8')); }
  catch { return undefined; }
};

const config = omniAugmentConfig(process.env);
const reviewedPairs = [
  ...fromLessons(json('src/data/live/sham-training.json')),
  ...fromLab(json('src/data/live/shaheen-lab.json')),
];
const dataset = buildDataset(reviewedPairs, []);
const result = await generateOmniCandidates(dataset.train, config);
const outDir = process.env.BRAIN_OUT?.trim() || join(process.env.RUNNER_TEMP || tmpdir(), 'shaheen-omniroute-augmentation');
mkdirSync(outDir, { recursive: true });
const candidateFile = join(outDir, 'shaheen-omniroute-candidates.jsonl');
const body = result.candidates.map((row) => JSON.stringify(row)).join('\n');
writeFileSync(candidateFile, body ? `${body}\n` : '');

console.log(`مرشحات تدريب للمراجعة: ${result.candidates.length} صياغة من ${result.considered} سؤالًا معتمدًا.`);
console.log('لم تُضف المرشحات تلقائيًا إلى بيانات التدريب؛ يلزم اعتماد المالك بعد المراجعة.');
console.log(`ملف المراجعة: ${candidateFile}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `candidate_file=${candidateFile}\ncandidates=${result.candidates.length}\n`);
