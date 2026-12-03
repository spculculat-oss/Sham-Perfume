/** Choose the already-approved local teacher for the isolated, manual OmniRoute augmentation job. */
import { appendFileSync, readFileSync } from 'node:fs';
import { currentTeacher, readReport, validModel } from './report';

const path = new URL('../../src/data/live/shaheen-brain.json', import.meta.url);
const report = readReport(JSON.parse(readFileSync(path, 'utf8')));
const model = currentTeacher(report);
if (!validModel(model)) throw new Error('The approved local teacher model is not valid; no augmentation will run');
const output = `model_url=${model.url}\nmodel_sha=${model.sha256}\nmodel_name=${model.name}\n`;
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, output);
else process.stdout.write(output);
