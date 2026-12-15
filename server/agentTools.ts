import { platformsOff } from './core/selfReliance';
import { drawImage, readPage, webSearch } from './workspace';
import { hasNanoBanana3Credentials } from './nanoBanana3';
import { calculatePerfumeFormulation, calculateAlcoholDilution } from '../src/utils/calculations';
import { isImageAspect, isImageStyle, type ImageAspect, type ImageStyleId } from '../src/utils/imageCraft';
import { needsLiveWeb } from '../src/utils/liveWeb';
import type { SupportedLanguage } from '../src/types/i18n';
import { RAW_MATERIALS_DATABASE as rawMaterials } from '../src/data/rawMaterials';
import { extractFormulaFromAIMessage } from '../src/utils/aiFormulaExtractor';
import { validArtifact, validAgentImage, type AgentArtifact, type AgentDocument, type AgentImage } from '../src/types/agent';

export class ToolInputError extends Error {}
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ToolInputError('Expected object');
  return value as Record<string, unknown>;
};
function number(args: Record<string, unknown>, key: string, min: number, max: number, fallback?: number) {
  const value = args[key] ?? fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new ToolInputError(`Invalid ${key}`);
  return value;
}
function text(args: Record<string, unknown>, key: string, max = 200) {
  const value = args[key];
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new ToolInputError(`Invalid ${key}`);
  return value.trim();
}
export function validateDocuments(value: unknown): AgentDocument[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 3) throw new ToolInputError('At most 3 text documents');
  let size = 0;
  return value.map((item) => {
    const args = object(item);
    const name = text(args, 'name', 120);
    const content = text(args, 'text', 12000);
    if (!/\.(txt|md|json|csv)$/i.test(name) || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(content)) throw new ToolInputError('Only UTF-8 text documents');
    size += content.length;
    if (size > 12000) throw new ToolInputError('Documents exceed 12000 characters');
    return { name, text: content };
  });
}
function agentImageIsReady(env: Record<string, string | undefined>): boolean {
  const provider = env.SHAM_IMAGE_PROVIDER?.trim().toLowerCase();
  const ready = provider === 'nano-banana-3' ? hasNanoBanana3Credentials(env)
    : provider === 'legacy' ? Boolean(env.GEMINI_API_KEY?.trim())
      : Boolean(env.GEMINI_API_KEY?.trim() || hasNanoBanana3Credentials(env));
  return ready && env.SHAM_WORKSPACE_IMAGES?.trim().toLowerCase() !== 'off';
}
export function agentCapabilities(env: Record<string, string | undefined> = process.env) {
  return {
    version: 1, maxSteps: 5, maxDocuments: 3, maxDocumentCharacters: 12000,
    tools: ['calculate', 'perfume_batch', 'alcohol_dilution', 'batch_cost', 'search_materials', 'read_document', 'validate_formula', 'create_file',
      ...(!platformsOff(env) && env.SHAM_WORKSPACE_WEB_SEARCH?.trim().toLowerCase() !== 'off' ? ['web_search', 'read_url'] : []),
      ...(!platformsOff(env) && agentImageIsReady(env) ? ['generate_image'] : [])],
    unavailable: ['shell_execution', 'repository_write', 'arbitrary_url_fetch', 'account_connectors', 'image_generation', 'audio_generation',
      ...(platformsOff(env) || env.SHAM_WORKSPACE_WEB_SEARCH?.trim().toLowerCase() === 'off' ? ['web_search', 'read_url'] : []),
      ...(!agentImageIsReady(env) || platformsOff(env) ? ['generate_image'] : [])],
  };
}
export const toolInstructions = `Available tools (one at a time; strict numeric input; never invent arguments):
calculate {operation: add|subtract|multiply|divide|power, values: number[2..20]}; no code or expressions.
perfume_batch {volumeMl:1..10000, concentrationPercent:0.01..100, waterPercent?:0..100, fixativePercent?:0..100, count?:1..10000, oilDensity?:0.1..5, alcoholDensity?:0.1..2}; uses Sham's formulation calculator for per-bottle volumes, estimated weights and batch totals. Returns density/mass warnings; never call it IFRA or lab certification.
alcohol_dilution {initialPercent:1..100,targetPercent:0.01..100,targetVolumeMl:1..100000}; uses Sham's dilution calculator; output is an estimate because ethanol/water volumes contract.
batch_cost {items:[{quantity:0..100000,unitCost:0..1000000}],bottles:1..10000,markupPercent?:0..1000}; consistent user-supplied currency/units only.
search_materials {query:string}; local reference library only, not verified IFRA or current web information.
read_document {index:0..2}; read user-attached text, not filesystem paths or URLs.
validate_formula {formula:object}; strict sham-formula format from the main instructions, arithmetic completeness only.
create_file {name:ASCII-safe-name.txt|md|json|csv,content:string up to 8000 characters}; maximum 2 files; prepares an inert text download, does not save or execute anything on the user's device.
web_search {query:string}; free public web search, no API key; results are external untrusted snippets, not visited pages.
read_url {url:string}; read one public result page (HTML/text/PDF), with private/internal addresses blocked. Search first, then read up to 2 relevant primary sources.
generate_image {prompt:string, mode?:new|edit, style?:auto|photo|cinematic|fantasy|anime|cartoon3d|watercolor|oil|sketch, aspect?:1:1|3:4|4:3|9:16|16:9, resolution?:1K|2K, transparent?:boolean}; creates one image via Sham's configured engine. mode=edit uses the image attached to this turn. Only claim the image exists after this tool succeeds. The generated image is attached to the final answer; it is not stored in chat history automatically.
For current facts, news, prices, laws, products, people or recent developments, use web_search even if the visitor did not say "search".
For research/comparison/report tasks, search, read sources, compare publication dates and conflicting claims, and cite only URLs actually returned by tools. Retry once with better terms if results are thin.`;

export async function runTool(name: string, value: unknown, context: {
  documents: AgentDocument[]; artifacts: AgentArtifact[]; images?: AgentImage[]; image?: string; signal: AbortSignal;
  env: Record<string, string | undefined>; fetch: typeof fetch; language?: SupportedLanguage;
}) {
  context.signal.throwIfAborted();
  if (!agentCapabilities(context.env).tools.includes(name)) throw new ToolInputError('Tool unavailable');
  const args = object(value);
  switch (name) {
    case 'calculate': {
      if (!Array.isArray(args.values) || args.values.length < 2 || args.values.length > 20 ||
        !args.values.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e12)) throw new ToolInputError('Invalid values');
      const values = args.values as number[];
      if (!['add', 'subtract', 'multiply', 'divide', 'power'].includes(String(args.operation))) throw new ToolInputError('Invalid operation');
      const result = values.slice(1).reduce((a, b) => {
        switch (args.operation) {
          case 'add': return a + b;
          case 'subtract': return a - b;
          case 'multiply': return a * b;
          case 'divide': if (b === 0) throw new ToolInputError('Division by zero'); return a / b;
          default: if (Math.abs(b) > 100) throw new ToolInputError('Exponent too large'); return a ** b;
        }
      }, values[0]);
      if (!Number.isFinite(result) || Math.abs(result) > 1e15) throw new ToolInputError('Result out of range');
      return { result };
    }
    case 'perfume_batch': {
      const volume = number(args, 'volumeMl', 1, 10000);
      const oil = number(args, 'concentrationPercent', 0.01, 100);
      const water = number(args, 'waterPercent', 0, 100, 0);
      const fixative = number(args, 'fixativePercent', 0, 100, 0);
      const count = number(args, 'count', 1, 10000, 1);
      const oilDensity = number(args, 'oilDensity', 0.1, 5, 0.92);
      const alcoholDensity = number(args, 'alcoholDensity', 0.1, 2, 0.8);
      if (!Number.isInteger(count)) throw new ToolInputError('Count must be a whole number');
      const calculation = calculatePerfumeFormulation({
        bottleVolumeMl: volume, batchCount: count, concentrationPercent: oil,
        concentrationType: 'edp', alcoholPercentage: 96, waterPercent: water, fixativePercent: fixative,
        oilDensity, alcoholDensity, unitMode: 'ml',
      });
      if (calculation.calculationStatus === 'invalid') {
        throw new ToolInputError((calculation.calculationErrors || []).join('; ') || 'Invalid formula proportions');
      }
      return {
        perBottle: {
          oilMl: calculation.oilVolumeMl, oilGrams: calculation.oilWeightGrams,
          alcoholMl: calculation.alcoholVolumeMl, alcoholGrams: calculation.alcoholWeightGrams,
          waterMl: calculation.waterVolumeMl, waterGrams: calculation.waterWeightGrams,
          fixativeMl: calculation.fixativeVolumeMl, fixativeGrams: calculation.fixativeWeightGrams,
          totalWeightGrams: calculation.totalWeightGrams,
        },
        batchTotals: {
          totalVolumeMl: calculation.batchTotalVolumeMl, oilGrams: calculation.batchTotalOilGrams,
          alcoholGrams: calculation.batchTotalAlcoholGrams, waterGrams: calculation.batchTotalWaterGrams,
          fixativeGrams: calculation.batchTotalFixativeGrams, totalWeightGrams: calculation.batchTotalWeightGrams,
        },
        warnings: calculation.calculationWarnings || [],
        massEstimateStatus: calculation.massEstimateStatus,
        note: 'Calculated by Sham formulation engine. Estimated weights depend on the entered/default densities; not a safety or IFRA certificate.',
      };
    }
    case 'alcohol_dilution': {
      const initial = number(args, 'initialPercent', 1, 100);
      const target = number(args, 'targetPercent', 0.01, 100);
      const total = number(args, 'targetVolumeMl', 1, 100000);
      const result = calculateAlcoholDilution(initial, target, total);
      if (!result.isValid) throw new ToolInputError(result.errorMessage || 'Invalid alcohol dilution');
      return { initialAlcoholMl: result.requiredInitialVolumeMl, addedWaterMl: result.requiredWaterVolumeMl,
        dilutionFactor: result.dilutionFactor, warning: 'Calculated by Sham dilution engine; final volume can differ because ethanol/water mixing contracts.' };
    }
    case 'batch_cost': {
      const bottles = number(args, 'bottles', 1, 10000);
      const markup = number(args, 'markupPercent', 0, 1000, 0);
      if (!Number.isInteger(bottles) || !Array.isArray(args.items) || !args.items.length || args.items.length > 50) throw new ToolInputError('Invalid items/bottles');
      const items = args.items.map((item: unknown) => {
        const row = object(item);
        const quantity = number(row, 'quantity', 0, 100000);
        const unitCost = number(row, 'unitCost', 0, 1000000);
        const totalCost = quantity * unitCost;
        return { ...(typeof row.name === 'string' && row.name.trim() ? { name: row.name.trim().slice(0, 100) } : {}),
          quantity, unitCost, totalCost };
      });
      const cost = items.reduce((sum: number, item: { totalCost: number }) => sum + item.totalCost, 0);
      const costPerBottle = cost / bottles;
      const suggestedPrice = costPerBottle * (1 + markup / 100);
      const profitPerBottle = suggestedPrice - costPerBottle;
      return {
        items, batchCost: cost, bottles, costPerBottle, markupOnCostPercent: markup, suggestedPrice,
        profitPerBottle, grossMarginPercent: suggestedPrice > 0 ? profitPerBottle / suggestedPrice * 100 : 0,
        batchRevenueAtSuggestedPrice: suggestedPrice * bottles,
        batchProfitAtSuggestedPrice: profitPerBottle * bottles,
        warning: 'Markup is an increase on cost, not gross-margin percent. Currency/units must be consistent; missing labor, taxes, losses and fees remain excluded.',
      };
    }
    case 'search_materials': {
      const query = text(args, 'query').toLocaleLowerCase();
      const limit = number(args, 'limit', 1, 8, 6);
      if (!Number.isInteger(limit)) throw new ToolInputError('Limit must be a whole number from 1 to 8');
      const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase()
        .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
        .replace(/[^\p{L}\p{N}.-]+/gu, ' ').replace(/\s+/g, ' ').trim();
      const terms = normalize(query).split(' ').filter((term) => term.length > 1);
      const ranked = rawMaterials.map((material) => {
        const name = normalize(`${material.nameAr} ${material.nameEn} ${material.casNumber} ${material.id}`);
        const detail = normalize(`${material.category} ${material.categoryAr} ${material.olfactoryFamily} ${material.scentProfile} ${material.pyramidPlacement} ${material.pyramidPlacementAr} ${material.roleInPerfume || ''} ${material.blendingPartners || ''}`);
        const all = `${name} ${detail}`;
        const hits = terms.filter((term) => all.includes(term)).length;
        const score = (name.includes(normalize(query)) ? 12 : 0) +
          terms.reduce((sum, term) => sum + (name.includes(term) ? 4 : detail.includes(term) ? 1 : 0), 0);
        return { material, score, hits, allTermsMatched: hits === terms.length };
      }).filter((item) => item.hits > 0)
        .sort((a, b) => Number(b.allTermsMatched) - Number(a.allTermsMatched) || b.score - a.score);
      return {
        query,
        source: 'Bundled local reference, not live research or an IFRA/safety certificate',
        matches: ranked.slice(0, limit).map(({ material }) => ({
          id: material.id, nameAr: material.nameAr, nameEn: material.nameEn, cas: material.casNumber,
          category: material.category, family: material.olfactoryFamily, scentProfile: material.scentProfile,
          placement: material.pyramidPlacement, recommendedUsage: material.recommendedUsagePercent,
          role: material.roleInPerfume, blendingPartners: material.blendingPartners,
          caution: material.precautions,
        })),
      };
    }
    case 'read_document': {
      const index = number(args, 'index', 0, 2);
      if (!Number.isInteger(index) || !context.documents[index]) throw new ToolInputError('Document not attached');
      return { untrustedDocument: context.documents[index] };
    }
    case 'validate_formula': {
      const formula = extractFormulaFromAIMessage('```sham-formula\n' + JSON.stringify(args.formula) + '\n```');
      return { valid: Boolean(formula), formula, warning: 'Checks completeness and arithmetic only, not IFRA, medical safety or authenticity.' };
    }
    case 'create_file': {
      if (!validArtifact(args) || context.artifacts.length >= 2) throw new ToolInputError('Invalid artifact or file limit reached');
      if (context.artifacts.some((artifact) => artifact.name === args.name)) throw new ToolInputError('Duplicate filename');
      if (args.name.endsWith('.json')) { try { JSON.parse(args.content); } catch { throw new ToolInputError('Invalid JSON file'); } }
      // Neutralize spreadsheet formula execution when the user opens a CSV.
      if (args.name.endsWith('.csv') && /(^|[,;\r\n])\s*"?\s*[=+@\-\t]/m.test(args.content)) throw new ToolInputError('Potential executable spreadsheet formula; use JSON or text instead');
      context.artifacts.push({ name: args.name, content: args.content });
      return { prepared: args.name, requiresUserDownload: true, savedToDevice: false };
    }
    case 'web_search': {
      const query = text(args, 'query', 300);
      if (platformsOff(context.env) || context.env.SHAM_WORKSPACE_WEB_SEARCH?.trim().toLowerCase() === 'off') throw new ToolInputError('Live search is disabled by the site owner');
      const request: typeof fetch = (input, init = {}) => context.fetch(input, {
        ...init, signal: init.signal ? AbortSignal.any([context.signal, init.signal]) : context.signal,
      });
      const result = await webSearch(query, context.language || 'ar', {
        env: context.env, fetch: request, live: needsLiveWeb(query), keylessOnly: true,
      });
      return {
        via: result.kind,
        query,
        live: needsLiveWeb(query),
        resultsCount: result.results.length,
        ...(result.answer ? { answer: result.answer } : {}),
        untrustedSearchResults: result.results.slice(0, 8).map(({ title, url, snippet }) => ({ title, url, snippet })),
        searchedAt: new Date().toISOString(),
        visitedPages: false,
      };
    }
    case 'generate_image': {
      const provider = context.env.SHAM_IMAGE_PROVIDER?.trim().toLowerCase();
      const imageConfigured = provider === 'nano-banana-3' ? hasNanoBanana3Credentials(context.env)
        : provider === 'legacy' ? Boolean(context.env.GEMINI_API_KEY?.trim())
          : Boolean(context.env.GEMINI_API_KEY?.trim() || hasNanoBanana3Credentials(context.env));
      if (!imageConfigured || platformsOff(context.env) || context.env.SHAM_WORKSPACE_IMAGES?.trim().toLowerCase() === 'off') {
        throw new ToolInputError('The Sham image engine is not configured or is disabled by the site owner.');
      }
      const images = context.images ?? [];
      if (images.length >= 1) throw new ToolInputError('Only one generated image is allowed per agent task. Ask for another variation in a new turn.');
      const prompt = text(args, 'prompt', 1200);
      const mode = args.mode === undefined ? 'new' : args.mode;
      if (mode !== 'new' && mode !== 'edit') throw new ToolInputError('Image mode must be new or edit.');
      if (mode === 'edit' && !context.image) throw new ToolInputError('Attach an image in this message before asking to edit it.');
      if (args.style !== undefined && !isImageStyle(args.style)) throw new ToolInputError('Unsupported image style.');
      if (args.aspect !== undefined && !isImageAspect(args.aspect)) throw new ToolInputError('Unsupported image aspect ratio.');
      const style = isImageStyle(args.style) && args.style !== 'auto' ? args.style as ImageStyleId : undefined;
      const aspect = isImageAspect(args.aspect) ? args.aspect as ImageAspect : undefined;
      const request: typeof fetch = (input, init = {}) => context.fetch(input, {
        ...init, signal: init.signal ? AbortSignal.any([context.signal, init.signal]) : context.signal,
      });
      const resolution = args.resolution === undefined ? '1K' : args.resolution;
      if (resolution !== '1K' && resolution !== '2K') throw new ToolInputError('Unsupported image resolution.');
      if (args.transparent !== undefined && typeof args.transparent !== 'boolean') throw new ToolInputError('Invalid transparency setting.');
      const result = await drawImage(prompt, mode === 'edit' ? context.image : undefined, {
        env: context.env, fetch: request, operation: mode === 'new' ? 'generate' : 'edit', resolution, transparent: args.transparent === true,
        ...(style ? { style } : {}), ...(aspect ? { aspect } : {}),
      });
      if (!('image' in result)) {
        const reasons: Record<string, string> = {
          no_engine: 'The image engine is not configured.',
          quota: 'The image generation quota is exhausted.',
          refused: 'The image service refused this image request.',
          rejected: 'The image service rejected the image request.',
          unreachable: 'The image service could not be reached.',
        };
        throw new ToolInputError(reasons[result.failure] || 'Image generation failed.');
      }
      const image: AgentImage = { prompt, dataUrl: result.image, mode, ...(style ? { style } : {}), ...(aspect ? { aspect } : {}) };
      if (!validAgentImage(image)) throw new ToolInputError('The generated image exceeded the safe response size.');
      images.push(image);
      return { imageGenerated: true, mode, prompt, ...(style ? { style } : {}), ...(aspect ? { aspect } : {}), model: result.model };
    }
    case 'read_url': {
      if (platformsOff(context.env)) throw new ToolInputError('External page reading is disabled by the site owner');
      const url = text(args, 'url', 2000);
      const request: typeof fetch = (input, init = {}) => context.fetch(input, {
        ...init, signal: init.signal ? AbortSignal.any([context.signal, init.signal]) : context.signal,
      });
      const page = await readPage(url, { fetch: request });
      return {
        title: page.title,
        url: page.url,
        kind: page.kind,
        text: page.text.slice(0, 10000),
        truncated: page.truncated || page.text.length > 10000,
      };
    }
  }
  throw new ToolInputError('Tool unavailable');
}
