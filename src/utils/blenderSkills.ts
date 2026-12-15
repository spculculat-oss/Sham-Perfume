/**
 * «مهارات بلندر 3D» — pure core logic for the Blender Skills Pack (v1.3.0, MIT) inside «مساحة شاهين».
 * Browser-safe and server-safe (zero DOM). Heavy full Markdown docs live separately in
 * `src/data/blender/skills-docs.json` and are loaded dynamically only when a visitor opens the reader.
 */
import indexData from '../data/blender/skills-index.json';
import { asksAboutBlender } from './blenderIntent';

export { asksAboutBlender };

export type BlenderCategoryId =
  | 'orchestration'
  | 'modeling'
  | 'production'
  | 'technical'
  | 'pipeline'
  | 'core_styles'
  | 'extended_styles'
  | 'horror'
  | 'worlds'
  | 'mood'
  | 'genre'
  | 'eras';

export type BlenderAssetPurpose = 'hero' | 'standard' | 'background' | 'small';
export type BlenderAssetType = 'prop' | 'hard_surface' | 'vehicle' | 'environment' | 'character' | 'creature' | 'vegetation' | 'archviz' | 'flacon';
export type BlenderTarget = 'game' | 'cinematic' | 'portfolio';
export type BlenderPlatform = 'pc' | 'console' | 'mobile';
export type BlenderEngine = 'generic' | 'gltf' | 'fbx' | 'usd' | 'unity' | 'unreal' | 'godot';
export type BlenderStyleId = 'auto' | 'realistic' | 'stylized' | 'lowpoly' | 'horror' | 'psx_horror' | 'anime' | 'voxel' | 'isometric' | 'noir' | 'minimalist' | 'hd2d';
export type BlenderAnimation = 'static' | 'rigged' | 'animated';

export interface BlenderRefEntry { file: string; title: string }
export interface BlenderSkillMeta {
  id: string;
  title: string;
  category: BlenderCategoryId;
  role: string;
  summary: string;
  triggers: string[];
  related: string[];
  refs: BlenderRefEntry[];
}

export interface BlenderPackMeta {
  version: string;
  date: string;
  source: string;
  license: string;
  skillCount: number;
  referenceCount: number;
}

export const BLENDER_PACK_META: BlenderPackMeta = {
  version: indexData.version,
  date: indexData.date,
  source: indexData.source,
  license: indexData.license,
  skillCount: indexData.skillCount,
  referenceCount: indexData.referenceCount,
};

export const BLENDER_CATEGORIES: BlenderCategoryId[] = [
  'orchestration',
  'modeling',
  'production',
  'technical',
  'pipeline',
  'core_styles',
  'extended_styles',
  'horror',
  'worlds',
  'mood',
  'genre',
  'eras',
];

export const BLENDER_SKILLS: BlenderSkillMeta[] = indexData.skills as BlenderSkillMeta[];
export const BLENDER_SHARED_REFS: BlenderRefEntry[] = indexData.sharedRefs as BlenderRefEntry[];

const SKILL_MAP = new Map<string, BlenderSkillMeta>(BLENDER_SKILLS.map((s) => [s.id, s]));
export const getBlenderSkill = (id: string): BlenderSkillMeta | undefined => SKILL_MAP.get(id);

export interface BlenderPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  assetName: string;
  promptAr: string;
  promptEn: string;
  purpose: BlenderAssetPurpose;
  assetType: BlenderAssetType;
  target: BlenderTarget;
  platform: BlenderPlatform;
  style: BlenderStyleId;
  engine: BlenderEngine;
  animation: BlenderAnimation;
  hasReference: boolean;
}

export const BLENDER_PRESETS: BlenderPreset[] = [
  {
    id: 'perfume_flacon',
    labelAr: 'زجاجة عطر كريستال 3D',
    labelEn: 'Crystal perfume flacon',
    assetName: 'PerfumeFlaconCrystal',
    promptAr: 'زجاجة عطر كريستال فاخرة 100 مل بخامة زجاج ثقيل وسائل عنبري وغطاء معدني مصقول وإضاءة استوديو واقعية للمنتج',
    promptEn: 'Luxury 100ml crystal perfume flacon with thick refractive glass, amber liquid, brushed brass cap, and studio PBR product lighting',
    purpose: 'hero', assetType: 'flacon', target: 'cinematic', platform: 'pc', style: 'realistic', engine: 'gltf', animation: 'static', hasReference: false,
  },
  {
    id: 'scifi_rifle',
    labelAr: 'سلاح خيال علمي Hard-Surface',
    labelEn: 'Sci-fi hard-surface rifle',
    assetName: 'SciFiRifle',
    promptAr: 'سلاح خيال علمي جاهز للعبة على Unreal مع تفاصيل ألواح وحواف Bevel ومواد PBR واقعية وUCX collision',
    promptEn: 'Build a game-ready sci-fi rifle for Unreal Engine, realistic PBR, panel breaks, crisp bevels, and UCX collision',
    purpose: 'hero', assetType: 'hard_surface', target: 'game', platform: 'pc', style: 'realistic', engine: 'unreal', animation: 'static', hasReference: false,
  },
  {
    id: 'cyberpunk_stall',
    labelAr: 'كشك شوارع Cyberpunk',
    labelEn: 'Cyberpunk street stall',
    assetName: 'CyberpunkVendorStall',
    promptAr: 'كشك بائع في شارع سايبربانك بإضاءة نيون ريترو وقطع معيارية وخامات مطرية للتصدير إلى Unreal',
    promptEn: 'Cyberpunk street vendor stall with neon retrofuturism lighting, wet decals, modular props, Unreal export with UCX',
    purpose: 'hero', assetType: 'environment', target: 'game', platform: 'pc', style: 'realistic', engine: 'unreal', animation: 'static', hasReference: false,
  },
  {
    id: 'game_vehicle',
    labelAr: 'مركبة ألعاب + LODs',
    labelEn: 'Game vehicle + LODs',
    assetName: 'DesertBuggy',
    promptAr: 'عربة صحراوية جاهزة للعبة على Unity مع LOD0-LOD3 وبروكسي تصادم وخامات معدن وغبار',
    promptEn: 'Drivable desert buggy vehicle for Unity with LOD0-LOD3, collision proxy, and weathered metal PBR materials',
    purpose: 'hero', assetType: 'vehicle', target: 'game', platform: 'console', style: 'realistic', engine: 'unity', animation: 'rigged', hasReference: false,
  },
  {
    id: 'soulslike_ruins',
    labelAr: 'أطلال Soulslike مظلمة',
    labelEn: 'Soulslike chapel ruins',
    assetName: 'SoulslikeChapel',
    promptAr: 'أطلال كنيسة قديمة بطابع dark fantasy وsoulslike مع ضباب وإضاءة درامية ومجموعات معيارية',
    promptEn: 'Soulslike chapel interior, dark gritty fantasy mood, modular stone pillars, fog gate landmark, dramatic rim lighting',
    purpose: 'hero', assetType: 'environment', target: 'game', platform: 'pc', style: 'realistic', engine: 'unreal', animation: 'static', hasReference: false,
  },
  {
    id: 'liminal_backrooms',
    labelAr: 'ممر Backrooms مرعب',
    labelEn: 'Liminal Backrooms lobby',
    assetName: 'LiminalLobby',
    promptAr: 'ممر Backrooms فارغ بإضاءة فلورسنت وأجواء رعب liminal وanalog VHS وتركيب سينمائي',
    promptEn: 'Build a liminal Backrooms lobby — fluorescent hum, stained carpet, endless doors, analog VHS found-footage grade',
    purpose: 'standard', assetType: 'environment', target: 'cinematic', platform: 'pc', style: 'horror', engine: 'godot', animation: 'static', hasReference: false,
  },
  {
    id: 'game_character',
    labelAr: 'شخصية ألعاب (Rig + Anim)',
    labelEn: 'Game character (rigged)',
    assetName: 'DesertScoutChar',
    promptAr: 'شخصية بطل stylized للألعاب تشمل Sculpt وRetopology وHair وCloth وUV وRigging وحركة مشي',
    promptEn: 'Stylized fantasy game character with sculpting, retopology, hair cards, cloth sim, UV workflow, rigging and walk cycle',
    purpose: 'hero', assetType: 'character', target: 'game', platform: 'pc', style: 'stylized', engine: 'unity', animation: 'animated', hasReference: true,
  },
  {
    id: 'archviz_interior',
    labelAr: 'تصميم معماري Archviz',
    labelEn: 'Archviz interior room',
    assetName: 'WarmMinimalSalon',
    promptAr: 'تصميم داخلي معماري Archviz لغرفة معيشة هادئة بإضاءة طبيعية وخامات خشب وحجر وريندر Cycles واقعي',
    promptEn: 'Minimalist warm archviz living room interior with natural window lighting, wood and stone PBR, and photoreal camera framing',
    purpose: 'hero', assetType: 'archviz', target: 'portfolio', platform: 'pc', style: 'minimalist', engine: 'usd', animation: 'static', hasReference: true,
  },
];

export interface BlenderRouteOptions {
  assetName?: string;
  purpose?: BlenderAssetPurpose;
  assetType?: BlenderAssetType;
  target?: BlenderTarget;
  platform?: BlenderPlatform;
  style?: BlenderStyleId;
  engine?: BlenderEngine;
  animation?: BlenderAnimation;
  hasReference?: boolean;
  customTris?: number;
}

export interface PolyBudget {
  minTris: number;
  maxTris: number;
  recommendedTris: number;
  textureRes: string;
  modifierNote: string;
  lods: Array<{ level: 'LOD0' | 'LOD1' | 'LOD2' | 'LOD3'; pct: number; tris: number; distance: string }>;
}

export interface NamingPlan {
  cleanName: string;
  collection: string;
  mesh: string;
  material: string;
  textures: { baseColor: string; normal: string; orm: string; roughness: string };
  camera: string;
  cameraTarget: string;
  keyLight: string;
  rimLight: string;
  collision: string;
  armature?: string;
  animation?: string;
  geoNodes?: string;
}

export interface BlenderRoutePlan {
  assetName: string;
  purpose: BlenderAssetPurpose;
  assetType: BlenderAssetType;
  target: BlenderTarget;
  platform: BlenderPlatform;
  style: BlenderStyleId;
  engine: BlenderEngine;
  animation: BlenderAnimation;
  hasReference: boolean;
  activeSkills: Array<{ skill: BlenderSkillMeta; reason: 'orchestrator' | 'style' | 'world' | 'mood' | 'genre' | 'era' | 'modeling' | 'production' | 'technical' | 'pipeline' }>;
  pipelinePhases: string[];
  polyBudget: PolyBudget;
  naming: NamingPlan;
  sharedRefs: BlenderRefEntry[];
  skillRefs: Array<{ skillId: string; file: string; title: string }>;
}

/** Convert any Arabic/English asset label to safe PascalCase under 40 chars (keeps final engine names <64 chars). */
export function sanitizeAssetName(raw: string): string {
  const words = (raw || '')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s_-]+/gu, ' ')
    .replace(/[\u064B-\u065F]/g, '')
    .trim();
  const ascii = words
    .replace(/[^A-Za-z0-9\s_-]+/g, ' ')
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w) => (/[a-z]/.test(w) && /[A-Z]/.test(w.slice(1))
      ? w.charAt(0).toUpperCase() + w.slice(1)
      : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join('');
  const clean = ascii.slice(0, 36);
  return clean || 'HeroAsset';
}

export function buildNamingPlan(rawName: string, engine: BlenderEngine, animation: BlenderAnimation, useGeoNodes = false): NamingPlan {
  const cleanName = sanitizeAssetName(rawName);
  const collision = engine === 'unreal' ? `UCX_${cleanName}_01` : `SM_${cleanName}_COL`;
  return {
    cleanName,
    collection: `COL_${cleanName}`,
    mesh: `SM_${cleanName}_A`,
    material: `MAT_${cleanName}_Base`,
    textures: {
      baseColor: `T_${cleanName}_BC`,
      normal: `T_${cleanName}_N`,
      orm: `T_${cleanName}_ORM`,
      roughness: `T_${cleanName}_R`,
    },
    camera: 'CAM_Hero_Shot_01',
    cameraTarget: `EMPTY_CamTarget_${cleanName}`.slice(0, 60),
    keyLight: 'LGT_Key_Main',
    rimLight: 'LGT_Rim_01',
    collision,
    ...(animation !== 'static' ? { armature: `ARM_${cleanName}`.slice(0, 60) } : {}),
    ...(animation === 'animated' ? { animation: `AN_${cleanName}_Idle`.slice(0, 60) } : {}),
    ...(useGeoNodes ? { geoNodes: `GN_${cleanName}_Scatter`.slice(0, 60) } : {}),
  };
}

/** Triangle & texture budgets directly derived from `references/polycount-budgets.md`. */
export function calculatePolyBudget(opts: {
  assetType: BlenderAssetType;
  purpose: BlenderAssetPurpose;
  platform: BlenderPlatform;
  style: BlenderStyleId;
  customTris?: number;
}): PolyBudget {
  let minTris = 5_000;
  let maxTris = 15_000;
  let textureRes = '1024–2048';

  switch (opts.assetType) {
    case 'character':
      if (opts.platform === 'mobile') { minTris = 15_000; maxTris = 30_000; textureRes = '1024–2048'; }
      else if (opts.purpose === 'hero') { minTris = 50_000; maxTris = 100_000; textureRes = '2048–4096'; }
      else if (opts.purpose === 'standard') { minTris = 20_000; maxTris = 40_000; textureRes = '1024–2048'; }
      else { minTris = 5_000; maxTris = 10_000; textureRes = '512–1024'; }
      break;
    case 'creature':
      if (opts.purpose === 'hero') { minTris = 30_000; maxTris = 80_000; textureRes = '2048–4096'; }
      else { minTris = 10_000; maxTris = 30_000; textureRes = '1024–2048'; }
      break;
    case 'vehicle':
      if (opts.purpose === 'hero') { minTris = 80_000; maxTris = 200_000; textureRes = '2048–4096'; }
      else if (opts.purpose === 'standard') { minTris = 30_000; maxTris = 80_000; textureRes = '2048'; }
      else { minTris = 5_000; maxTris = 15_000; textureRes = '1024'; }
      break;
    case 'environment':
      if (opts.purpose === 'hero') { minTris = 5_000; maxTris = 20_000; textureRes = '2048–4096'; }
      else if (opts.purpose === 'standard') { minTris = 200; maxTris = 800; textureRes = '1024–2048'; }
      else { minTris = 100; maxTris = 400; textureRes = '512–1024'; }
      break;
    case 'vegetation':
      if (opts.style === 'lowpoly' || opts.style === 'stylized') { minTris = 200; maxTris = 2_000; textureRes = '512–1024'; }
      else { minTris = 5_000; maxTris = 15_000; textureRes = '1024–2048'; }
      break;
    case 'archviz':
      minTris = 40_000; maxTris = 250_000; textureRes = '2048–4096';
      break;
    case 'flacon':
      if (opts.purpose === 'hero') { minTris = 12_000; maxTris = 35_000; textureRes = '2048–4096'; }
      else { minTris = 3_000; maxTris = 12_000; textureRes = '1024–2048'; }
      break;
    case 'hard_surface':
      if (opts.purpose === 'hero') { minTris = 10_000; maxTris = 30_000; textureRes = '2048–4096'; }
      else if (opts.purpose === 'standard') { minTris = 5_000; maxTris = 15_000; textureRes = '1024–2048'; }
      else { minTris = 500; maxTris = 2_000; textureRes = '512–1024'; }
      break;
    case 'prop':
    default:
      if (opts.purpose === 'hero') { minTris = 15_000; maxTris = 50_000; textureRes = '2048–4096'; }
      else if (opts.purpose === 'standard') { minTris = 5_000; maxTris = 15_000; textureRes = '1024–2048'; }
      else if (opts.purpose === 'background') { minTris = 500; maxTris = 5_000; textureRes = '512–1024'; }
      else { minTris = 100; maxTris = 500; textureRes = '512'; }
      break;
  }

  let modifierNote = 'Standard AAA target';
  if (opts.style === 'lowpoly' || opts.style === 'psx_horror') {
    minTris = Math.max(80, Math.round(minTris * 0.25));
    maxTris = Math.max(200, Math.round(maxTris * 0.35));
    textureRes = '256–512';
    modifierNote = 'Lowpoly / PSX reduction (−50% to −90%)';
  } else if (opts.style === 'horror') {
    minTris = Math.max(100, Math.round(minTris * 0.6));
    maxTris = Math.max(300, Math.round(maxTris * 0.7));
    modifierNote = 'Horror sparse detail (−30% to −50%)';
  } else if (opts.style === 'voxel') {
    minTris = Math.max(100, Math.round(minTris * 0.3));
    maxTris = Math.max(400, Math.round(maxTris * 0.45));
    textureRes = '128–512';
    modifierNote = 'Voxel optimized shell';
  } else if (opts.style === 'stylized' || opts.style === 'anime') {
    modifierNote = 'Stylized: keep silhouette crisp; put detail in textures';
  } else if (opts.platform === 'mobile' && opts.assetType !== 'character') {
    minTris = Math.max(100, Math.round(minTris * 0.45));
    maxTris = Math.max(300, Math.round(maxTris * 0.55));
    textureRes = '512–1024';
    modifierNote = 'Mobile budget optimization';
  }

  const hasCustom = typeof opts.customTris === 'number' && Number.isFinite(opts.customTris) && opts.customTris >= 50;
  const recommendedTris = hasCustom ? Math.round(opts.customTris!) : Math.round((minTris + maxTris) / 2);

  return {
    minTris,
    maxTris,
    recommendedTris,
    textureRes,
    modifierNote,
    lods: [
      { level: 'LOD0', pct: 100, tris: recommendedTris, distance: '0–10m' },
      { level: 'LOD1', pct: 50, tris: Math.max(24, Math.round(recommendedTris * 0.5)), distance: '10–25m' },
      { level: 'LOD2', pct: 25, tris: Math.max(12, Math.round(recommendedTris * 0.25)), distance: '25–50m' },
      { level: 'LOD3', pct: 10, tris: Math.max(8, Math.round(recommendedTris * 0.1)), distance: '50m+' },
    ],
  };
}

/** Detect asset type, style, engine, and special packs from Arabic or English prose. */
const KEYWORD_RULES: Array<{ skill: string; reason: BlenderRoutePlan['activeSkills'][number]['reason']; rx: RegExp }> = [
  // Modeling & core disciplines
  { skill: 'hard-surface', reason: 'modeling', rx: /\b(?:hard[- ]?surface|sci-?fi|weapon|rifle|gun|robot|mech|machinery|console|turret|industrial|bevel|boolean|greeble)\b|سلاح|بندقية|ميكانيك|صناعي|آلي|روبوت/iu },
  { skill: 'vehicle-artist', reason: 'modeling', rx: /\b(?:vehicle|car|ship|spaceship|aircraft|plane|tank|truck|bike|motorcycle|buggy|transit)\b|سيارة|عربية|سفينة|طائرة|مركبة|دبابة|موتوسيكل/iu },
  { skill: 'environment-artist', reason: 'modeling', rx: /\b(?:environment|level|corridor|modular|terrain|building|chapel|ruins|castle|dungeon|room|hall|street|alley|lobby|temple)\b|بيئة|ممر|مبنى|غرفة|قلعة|شارع|أطلال|قاعة|كهف|مدينة/iu },
  { skill: 'vegetation-artist', reason: 'modeling', rx: /\b(?:tree|plant|grass|foliage|forest|jungle|leaf|leaves|flora|bush|flower|vine)\b|شجر|أشجار|نبات|عشب|غابة|أوراق|زهور|ورد/iu },
  { skill: 'character-artist', reason: 'modeling', rx: /\b(?:character|human|hero\s+body|portrait|anatomy|face|warrior|knight|npc|avatar)\b|شخصية|إنسان|بطل|وجه|تشريح|فارس|محارب/iu },
  { skill: 'creature-artist', reason: 'modeling', rx: /\b(?:creature|monster|dragon|alien|beast|mutant|boss|demon)\b|وحش|مخلوق|تنين|فضائي|كائن/iu },
  { skill: 'character-archetypes', reason: 'modeling', rx: /\b(?:elf|dwarf|vampire|mecha|knight|wizard|mage|samurai|pirate|cyber\s+soldier|archetype)\b|قزم|مصاص دماء|ساموراي|ساحر|قرصان/iu },
  { skill: 'prop-artist', reason: 'modeling', rx: /\b(?:prop|furniture|chair|table|crate|bottle|flacon|perfume|lantern|chest|book|kitbash|stall|cup|lamp)\b|أداة|أثاث|كرسي|طاولة|زجاجة|عطر|فانوس|صندوق|كشك|مصباح/iu },
  { skill: 'archviz', reason: 'pipeline', rx: /\b(?:archviz|architecture|interior|exterior|living\s+room|kitchen|villa|apartment|salon|real\s+estate)\b|معماري|ديكور|تصميم داخلي|شقة|فيلا|غرفة معيشة/iu },
  { skill: 'meshy-3d', reason: 'modeling', rx: /\bmeshy\b/i },
  // Production
  { skill: 'sculpting', reason: 'production', rx: /\b(?:sculpt\w*|zbrush|organic\s+detail|wrinkle)\b|نحت|سكالبت/iu },
  { skill: 'retopology', reason: 'production', rx: /\b(?:retopo\w*|clean\s+topology|edge\s+loop|quad\s+mesh)\b|ريتوبولوجي|توبولوجي/iu },
  { skill: 'hair-groom', reason: 'production', rx: /\b(?:hair|fur|beard|eyebrow|groom|hair\s+card)\b|شعر|فرو|لحية/iu },
  { skill: 'cloth-sim', reason: 'production', rx: /\b(?:cloth|fabric|cape|dress|garment|coat|jacket|curtain)\b|قماش|ملابس|رداء|عباءة|ستارة/iu },
  // Technical
  { skill: 'geometry-nodes', reason: 'technical', rx: /\b(?:geometry\s*nodes?|geo\s*nodes?|scatter|instancing|procedural\s+system)\b|عقد الهندسة|توزيع إجرائي/iu },
  { skill: 'procedural-modeling', reason: 'pipeline', rx: /\b(?:procedural|rock\s+generator|road\s+generator|cable)\b|إجرائي|توليد تلقائي/iu },
  { skill: 'vfx-fx', reason: 'technical', rx: /\b(?:vfx|fx|smoke|fire|explosion|spark|fog|particle|magic|aura)\b|مؤثرات|دخان|نار|انفجار|شرار|ضباب|جزيئات/iu },
  { skill: 'physics-sim', reason: 'technical', rx: /\b(?:physics|destruction|rigid\s*body|soft\s*body|fluid|liquid|simulation)\b|فيزياء|تدمير|سائل|محاكاة/iu },
  { skill: 'scene-assembly', reason: 'pipeline', rx: /\b(?:scene\s+assembly|large\s+scene|library\s+override|world\s+layout)\b|تجميع مشهد/iu },
  { skill: 'set-dressing', reason: 'pipeline', rx: /\b(?:set\s+dressing|clutter|storytelling\s+props|decal)\b|ترتيب المشهد|تفاصيل البيئة/iu },
  // Core & Extended Styles
  { skill: 'psx-horror-style', reason: 'style', rx: /\b(?:psx|ps1\s+horror|retro\s+horror)\b/i },
  { skill: 'horror-style', reason: 'style', rx: /\b(?:horror|scary|creepy|silent\s+hill|nightmare|terror|spooky)\b|رعب|مخيف|مرعب|كابوس/iu },
  { skill: 'lowpoly-style', reason: 'style', rx: /\b(?:low[- ]?poly|lethal\s+company|flat\s+shaded)\b|منخفض المضلعات|لو\s*بولي/iu },
  { skill: 'anime-style', reason: 'style', rx: /\b(?:anime|cel[- ]?shad\w*|genshin|ghibli)\b|أنمي|انمي|سيل شيدنج/iu },
  { skill: 'voxel-style', reason: 'style', rx: /\b(?:voxel|minecraft|magica)\b|فوكسل|ماينكرافت/iu },
  { skill: 'isometric-style', reason: 'style', rx: /\b(?:isometric|diorama|iso\s+view)\b|أيزومتريك|مجسم مصغر|ديورام/iu },
  { skill: 'stylized-style', reason: 'style', rx: /\b(?:stylized|overwatch|fortnite|arcane)\b|ستايلايزد|منمق|كرتوني فاخر/iu },
  { skill: 'realistic-style', reason: 'style', rx: /\b(?:realistic|photoreal\w*|aaa\s+pbr|scan\s+cleanup|hyperreal)\b|واقعي|فوتوريال|حقيقي/iu },
  { skill: 'cartoon-style', reason: 'style', rx: /\b(?:cartoon|pixar|toon)\b|كرتون|كارتون/iu },
  { skill: 'comic-book-style', reason: 'style', rx: /\b(?:comic\s*book|halftone|spider-?verse)\b|كوميك|قصص مصورة/iu },
  { skill: 'manga-style', reason: 'style', rx: /\b(?:manga|screentone)\b|مانجا/iu },
  { skill: 'pixel-art-style', reason: 'style', rx: /\b(?:pixel[- ]?art|texel[- ]?locked)\b|بكسل آرت|بكسل/iu },
  { skill: 'hd-2d-style', reason: 'style', rx: /\b(?:hd[- ]?2d|octopath)\b/i },
  { skill: 'hand-painted-style', reason: 'style', rx: /\b(?:hand[- ]?painted|painted\s+texture)\b|مرسوم باليد|رسم يدوي/iu },
  { skill: 'painterly-style', reason: 'style', rx: /\b(?:painterly|watercolor|oil\s+painting|impasto)\b|ألوان مائية|لوحة زيتية/iu },
  { skill: 'stop-motion-craft-style', reason: 'style', rx: /\b(?:stop[- ]?motion|claymation|paper\s+craft|felt|diorama\s+craft)\b|صلصال|ستوب موشن/iu },
  { skill: 'chibi-style', reason: 'style', rx: /\b(?:chibi|super\s+deformed)\b|تشيبي/iu },
  { skill: 'noir-style', reason: 'style', rx: /\b(?:noir|neo[- ]?noir)\b|نوار|أبيض وأسود/iu },
  { skill: 'minimalist-style', reason: 'style', rx: /\b(?:minimalist|minimal|abstract)\b|بسيط|مينيمال|تجريدي/iu },
  { skill: 'vector-style', reason: 'style', rx: /\b(?:vector|flat\s+graphic)\b|فيكتور/iu },
  { skill: 'retro-8bit-style', reason: 'style', rx: /\b(?:8[- ]?bit|nes)\b/i },
  { skill: 'retro-16bit-style', reason: 'style', rx: /\b(?:16[- ]?bit|snes|genesis)\b/i },
  { skill: 'frutiger-aero-style', reason: 'style', rx: /\b(?:frutiger|aero|y2k\s+gloss)\b/i },
  // Horror packs
  { skill: 'cosmic-eldritch-horror', reason: 'style', rx: /\b(?:cosmic|eldritch|lovecraft\w*|cthulhu)\b|كوني|لافكرافت/iu },
  { skill: 'body-horror-style', reason: 'style', rx: /\b(?:body\s+horror|mutation|flesh)\b|تشوه جسدي/iu },
  { skill: 'analog-found-footage-horror', reason: 'style', rx: /\b(?:analog|vhs|found\s+footage|security\s+cam|camcorder)\b|فيديو قديم|كاميرا مراقبة/iu },
  { skill: 'liminal-space-style', reason: 'style', rx: /\b(?:liminal|backrooms|empty\s+mall|fluorescent|poolrooms)\b|ممر فارغ|باك رومز|ليمينال/iu },
  { skill: 'folk-horror-style', reason: 'style', rx: /\b(?:folk\s+horror|ritual|cult|rural\s+horror)\b|طقوس|رعب ريفي/iu },
  { skill: 'mascot-puppet-horror', reason: 'style', rx: /\b(?:mascot|puppet|animatronic|fnaf)\b|دمية مرعبة/iu },
  { skill: 'dream-weirdcore-style', reason: 'style', rx: /\b(?:weirdcore|dreamcore)\b/i },
  { skill: 'indie-horror-aesthetics', reason: 'style', rx: /\b(?:indie\s+horror|puppet\s+combo|fears\s+to\s+fathom)\b/i },
  // Worlds
  { skill: 'sci-fi-punk-worlds', reason: 'world', rx: /\b(?:cyberpunk|steampunk|solarpunk|dieselpunk|atompunk|clockpunk|biopunk|space\s+opera|spaceship\s+interior)\b|سايبربانك|ستيمبانك|فضاء/iu },
  { skill: 'fantasy-worlds', reason: 'world', rx: /\b(?:fantasy|medieval|dark\s+fantasy|urban\s+fantasy|kingdom|castle|tavern|gothic)\b|فانتازيا|عصور وسطى|خيال|قصر/iu },
  { skill: 'historical-worlds', reason: 'world', rx: /\b(?:historical|western|cowboy|samurai|egypt\w*|roman|viking|ww[12]|victorian|ancient)\b|تاريخي|فرعوني|مصر القديمة|فايكنج|روماني/iu },
  { skill: 'apocalypse-worlds', reason: 'world', rx: /\b(?:apocalyp\w*|wasteland|dystopi\w*|zombie|fallout|ruined\s+city)\b|نهاية العالم|زومبي|خراب/iu },
  { skill: 'biome-worlds', reason: 'world', rx: /\b(?:biome|desert|arctic|snow|underwater|tundra|swamp|volcan\w*|oasis|canyon)\b|صحراء|جليد|تحت الماء|بركان|واحة|ثلج/iu },
  // Mood
  { skill: 'cozy-wholesome-mood', reason: 'mood', rx: /\b(?:cozy|wholesome|cute|farming\s+sim|stardew|warm\s+cafe)\b|دافئ|لطيف|مريح/iu },
  { skill: 'dark-gritty-mood', reason: 'mood', rx: /\b(?:dark|gritty|decay\w*|rust|grunge|industrial\s+decay)\b|مظلم|قاس|صدئ|متهالك/iu },
  { skill: 'dream-surreal-mood', reason: 'mood', rx: /\b(?:dream\w*|surreal|mystic\w*|ethereal)\b|حلم|سريالي|غامض/iu },
  { skill: 'neon-retrofuturism', reason: 'mood', rx: /\b(?:neon|vaporwave|synthwave|retrowave|outrun)\b|نيون|ساينث ويف/iu },
  { skill: 'brutalist-mood', reason: 'mood', rx: /\b(?:brutalist|brutalism|monolith\s+concrete)\b|خرسانة|بروتالي/iu },
  // Genre
  { skill: 'genre-soulslike', reason: 'genre', rx: /\b(?:soulslike|souls[- ]?like|dark\s+souls|elden\s+ring|bloodborne|fog\s+gate)\b|سولز/iu },
  { skill: 'genre-shooter', reason: 'genre', rx: /\b(?:fps|tps|shooter|battle\s+royale|extraction)\b|تصويب|شوتر/iu },
  { skill: 'genre-rpg', reason: 'genre', rx: /\b(?:rpg|jrpg|crpg|arpg|mmorpg|mmo)\b/i },
  { skill: 'genre-survival', reason: 'genre', rx: /\b(?:survival)\b|بقاء/iu },
  { skill: 'genre-stealth', reason: 'genre', rx: /\b(?:stealth|assassination)\b|تسلل/iu },
  { skill: 'genre-puzzle-platformer', reason: 'genre', rx: /\b(?:puzzle|platformer)\b|ألغاز|منصات/iu },
  { skill: 'genre-metroidvania-roguelike', reason: 'genre', rx: /\b(?:metroidvania|roguelike|roguelite)\b/i },
  { skill: 'genre-strategy-sim', reason: 'genre', rx: /\b(?:strategy|rts|tbs|tower\s+defense|moba|city\s+builder|colony|farming)\b|استراتيجية|بناء مدن/iu },
  { skill: 'genre-racing-sports', reason: 'genre', rx: /\b(?:racing|sports|rally|drift|stadium)\b|سباق|رياضة/iu },
  { skill: 'genre-narrative-vn', reason: 'genre', rx: /\b(?:visual\s+novel|walking\s+sim|interactive\s+movie)\b/i },
  { skill: 'genre-card-party-idle', reason: 'genre', rx: /\b(?:card\s+game|party\s+game|idle\s+game|rhythm)\b/i },
  { skill: 'genre-open-world-sandbox', reason: 'genre', rx: /\b(?:open[- ]?world|sandbox)\b|عالم مفتوح/iu },
  { skill: 'genre-action-combat', reason: 'genre', rx: /\b(?:action\s+combat|brawler|fighting\s+game|hack[- ]?n[- ]?slash|arena)\b|قتال/iu },
  // Eras
  { skill: 'visual-console-eras', reason: 'era', rx: /\b(?:ps1|ps2|ps3|ps4|ps5|arcade|dos|crt|film\s+grain|console\s+era)\b/i },
];

const STYLE_OVERRIDE_MAP: Record<Exclude<BlenderStyleId, 'auto'>, string> = {
  realistic: 'realistic-style',
  stylized: 'stylized-style',
  lowpoly: 'lowpoly-style',
  horror: 'horror-style',
  psx_horror: 'psx-horror-style',
  anime: 'anime-style',
  voxel: 'voxel-style',
  isometric: 'isometric-style',
  noir: 'noir-style',
  minimalist: 'minimalist-style',
  hd2d: 'hd-2d-style',
};

const ASSET_TYPE_SKILL: Record<BlenderAssetType, string> = {
  prop: 'prop-artist',
  hard_surface: 'hard-surface',
  vehicle: 'vehicle-artist',
  environment: 'environment-artist',
  character: 'character-artist',
  creature: 'creature-artist',
  vegetation: 'vegetation-artist',
  archviz: 'archviz',
  flacon: 'prop-artist',
};

function inferAssetType(prompt: string): BlenderAssetType {
  if (/زجاجة\s*عطر|عطر|flacon|perfume\s+bottle|atomizer/iu.test(prompt)) return 'flacon';
  if (/archviz|interior|living\s+room|تصميم داخلي|معماري/iu.test(prompt)) return 'archviz';
  if (/vehicle|car|ship|spaceship|truck|buggy|aircraft|سيارة|مركبة|سفينة|طائرة/iu.test(prompt)) return 'vehicle';
  if (/character|human|hero\s+body|شخصية|إنسان|فارس|بطل/iu.test(prompt)) return 'character';
  if (/creature|monster|dragon|alien|وحش|مخلوق|تنين/iu.test(prompt)) return 'creature';
  if (/tree|plant|grass|foliage|forest|شجر|نبات|غابة/iu.test(prompt)) return 'vegetation';
  if (/environment|corridor|modular|ruins|chapel|street|lobby|بيئة|ممر|أطلال|كشك|شارع|قاعة/iu.test(prompt)) return 'environment';
  if (/hard[- ]?surface|rifle|weapon|gun|robot|mech|machinery|سلاح|ميكانيك|روبوت/iu.test(prompt)) return 'hard_surface';
  return 'prop';
}

function inferEngine(prompt: string): BlenderEngine {
  if (/\bunreal|ue5|ue4|ucx\b|أنريل/iu.test(prompt)) return 'unreal';
  if (/\bunity\b|يونيتي/iu.test(prompt)) return 'unity';
  if (/\bgodot\b|جودوت/iu.test(prompt)) return 'godot';
  if (/\busd|usd[az]?\b/i.test(prompt)) return 'usd';
  if (/\bfbx\b/i.test(prompt)) return 'fbx';
  if (/\bgltf|glb\b/i.test(prompt)) return 'gltf';
  return 'generic';
}

function inferStyle(prompt: string): BlenderStyleId {
  if (/psx|ps1\s+horror/i.test(prompt)) return 'psx_horror';
  if (/horror|backrooms|liminal|رعب|مخيف|باك رومز/iu.test(prompt)) return 'horror';
  if (/low[- ]?poly|لو\s*بولي/iu.test(prompt)) return 'lowpoly';
  if (/anime|أنمي|انمي/iu.test(prompt)) return 'anime';
  if (/voxel|فوكسل/iu.test(prompt)) return 'voxel';
  if (/isometric|أيزومتريك/iu.test(prompt)) return 'isometric';
  if (/hd[- ]?2d/i.test(prompt)) return 'hd2d';
  if (/noir|نوار/iu.test(prompt)) return 'noir';
  if (/minimalist|minimal|بسيط|مينيمال/iu.test(prompt)) return 'minimalist';
  if (/stylized|ستايلايزد/iu.test(prompt)) return 'stylized';
  if (/realistic|photoreal|pbr|واقعي/iu.test(prompt)) return 'realistic';
  return 'auto';
}

/** Deterministic `blender-director` router: orders skills in exact production pipeline order. */
export function routeBlenderRequest(prompt: string, opts: BlenderRouteOptions = {}): BlenderRoutePlan {
  const q = (prompt || '').trim();
  const assetType = opts.assetType || inferAssetType(q);
  const style = opts.style && opts.style !== 'auto' ? opts.style : inferStyle(q);
  const engine = opts.engine || inferEngine(q);
  const purpose: BlenderAssetPurpose = opts.purpose || (/\b(?:background|filler)\b|خلفية/iu.test(q) ? 'background' : /\b(?:small|bolt|coin)\b|صغير/iu.test(q) ? 'small' : 'hero');
  const target: BlenderTarget = opts.target || (assetType === 'archviz' ? 'portfolio' : /\b(?:cinematic|render|still|shot)\b|ريندر|سينمائي/iu.test(q) ? 'cinematic' : 'game');
  const platform: BlenderPlatform = opts.platform || (/\bmobile|android|ios|switch\b|موبايل/iu.test(q) ? 'mobile' : /\bconsole|ps5|xbox\b/i.test(q) ? 'console' : 'pc');
  const animation: BlenderAnimation = opts.animation || (/\b(?:walk\s+cycle|animat\w*)\b|حركة|أنيميشن/iu.test(q) ? 'animated' : /\b(?:rig\w*|armature|bones)\b|ريج/iu.test(q) ? 'rigged' : 'static');
  const hasReference = opts.hasReference ?? /\b(?:reference\s+photo|reference\s+image|match\s+this|concept\s+art)\b|صورة مرجعية|طابق الصورة/iu.test(q);
  const assetName = opts.assetName?.trim() || (q ? q.split(/\s+/).slice(0, 4).join(' ') : assetType);

  const selected = new Map<string, BlenderRoutePlan['activeSkills'][number]['reason']>();
  const add = (id: string, reason: BlenderRoutePlan['activeSkills'][number]['reason']) => {
    if (SKILL_MAP.has(id) && !selected.has(id)) selected.set(id, reason);
  };

  add('blender-director', 'orchestrator');

  if (style !== 'auto') add(STYLE_OVERRIDE_MAP[style], 'style');
  for (const rule of KEYWORD_RULES) {
    if (rule.rx.test(q)) add(rule.skill, rule.reason);
  }
  add(ASSET_TYPE_SKILL[assetType], assetType === 'archviz' ? 'pipeline' : 'modeling');

  // Core production workflow based on asset type & target
  if (assetType === 'character' || assetType === 'creature') {
    add('sculpting', 'production');
    add('retopology', 'production');
  }
  if (assetType === 'flacon') {
    add('blender-modeler', 'modeling');
  }
  add('uv-workflow', 'production');
  add('materials', 'production');
  if (target === 'game') add('texture-workflow', 'production');
  add('lookdev', 'production');

  if (target === 'cinematic' || target === 'portfolio' || assetType === 'archviz' || assetType === 'flacon' || hasReference) {
    add('camera-cinematography', 'technical');
    add('lighting', 'technical');
    add('rendering', 'technical');
    add('compositing', 'technical');
  } else {
    add('lighting', 'technical');
  }

  if (animation === 'rigged' || animation === 'animated') add('rigging', 'technical');
  if (animation === 'animated') add('animation', 'technical');

  // Pipeline & export gates
  if (target === 'game') {
    add('asset-optimization', 'pipeline');
    if (assetType === 'vehicle' || assetType === 'environment' || /\blod\b/i.test(q)) add('lod-pipeline', 'pipeline');
    if (engine === 'unreal' || engine === 'unity' || engine === 'godot' || /\bcollision|ucx|ubx\b|تصادم/iu.test(q)) add('collision-proxy', 'pipeline');
  }
  if (engine === 'unity') add('unity-export', 'pipeline');
  else if (engine === 'unreal') add('unreal-export', 'pipeline');
  else if (engine === 'godot') add('godot-export', 'pipeline');
  else add('export-pipeline', 'pipeline');

  add('qa-review', 'pipeline');

  const stageRank: Record<BlenderRoutePlan['activeSkills'][number]['reason'], number> = {
    orchestrator: 0, genre: 1, world: 2, mood: 3, style: 4, era: 5, modeling: 6, production: 7, technical: 8, pipeline: 9,
  };
  const activeSkills = [...selected.entries()]
    .map(([id, reason]) => ({ skill: SKILL_MAP.get(id)!, reason }))
    .sort((a, b) => stageRank[a.reason] - stageRank[b.reason]);

  const useGeoNodes = selected.has('geometry-nodes') || selected.has('procedural-modeling');
  const polyBudget = calculatePolyBudget({ assetType, purpose, platform, style, customTris: opts.customTris });
  const naming = buildNamingPlan(assetName, engine, animation, useGeoNodes);

  const pipelinePhases = hasReference
    ? [
        'Reference Analysis (palette hex, lens, light direction)',
        'Baseline Scene & Human Scale (1.8m)',
        'Camera Match (CAM_Hero_Shot_01 + EMPTY_CamTarget)',
        'Geometry Tier 1 → Silhouette Blockout',
        'Geometry Tier 2 → Panel Breaks / Secondary Forms',
        'Geometry Tier 3 → Instanced Details / Greebles',
        'UV Unwrap & Materials (from sampled palette)',
        'Lighting, World & AgX Exposure Grading',
        'Screenshot Compare Loop (×3 max) & Visual Match Checklist',
        'Optimization, Export & QA Validation',
      ]
    : [
        'Reference & Scale Planning (1 BU = 1m, 1.8m scale ref)',
        'Blockout & Primary Silhouette',
        'Secondary Forms & Surface Hierarchy',
        'Cleanup, Topology & Weighted Normals',
        'UV Unwrap & Texel Density',
        'Materials (MAT_ Principled BSDF) & Texture Maps',
        ...(animation !== 'static' ? ['Rigging (ARM_) & Weight Paint'] : []),
        ...(animation === 'animated' ? ['Animation (AN_) & Playback Check'] : []),
        target === 'game' ? 'Optimization, LODs & Collision Proxy' : 'Camera, Lighting, Rendering & AgX Grade',
        `Export (${engine.toUpperCase()}) & QA Validation`,
      ];

  const sharedRefFiles = new Set(['asset-pipeline.md', 'naming-conventions.md', 'polycount-budgets.md', 'validation-checklist.md']);
  if (hasReference) {
    sharedRefFiles.add('reference-image-match.md');
    sharedRefFiles.add('reference-analysis-template.md');
    sharedRefFiles.add('visual-match-checklist.md');
  }
  const sharedRefs = BLENDER_SHARED_REFS.filter((r) => sharedRefFiles.has(r.file));
  const skillRefs = activeSkills
    .filter((a) => a.skill.id !== 'blender-director')
    .flatMap((a) => a.skill.refs.slice(0, 1).map((r) => ({ skillId: a.skill.id, file: r.file, title: r.title })))
    .slice(0, 8);

  return {
    assetName: naming.cleanName,
    purpose,
    assetType,
    target,
    platform,
    style,
    engine,
    animation,
    hasReference,
    activeSkills,
    pipelinePhases,
    polyBudget,
    naming,
    sharedRefs,
    skillRefs,
  };
}

/** Build a clean Markdown Production Brief matching `blender-director`. */
export function buildProductionBrief(plan: BlenderRoutePlan, lang: 'ar' | 'en' = 'ar'): string {
  const ar = lang === 'ar';
  const lines = [
    ar ? `## خطة الإنتاج (Production Brief): ${plan.assetName}` : `## Production Brief: ${plan.assetName}`,
    '',
    `- **${ar ? 'النوع' : 'Type'}:** ${plan.assetType} (${plan.purpose})`,
    `- **${ar ? 'الهدف / المنصة' : 'Target / Platform'}:** ${plan.target} / ${plan.platform}`,
    `- **${ar ? 'الأسلوب' : 'Style'}:** ${plan.style}`,
    `- **${ar ? 'ميزانية المثلثات' : 'Poly Budget'}:** ${plan.polyBudget.recommendedTris.toLocaleString('en-US')} tris (${plan.polyBudget.minTris.toLocaleString('en-US')}–${plan.polyBudget.maxTris.toLocaleString('en-US')}) — ${plan.polyBudget.modifierNote}`,
    `- **${ar ? 'دقة الخامات' : 'Texture Budget'}:** ${plan.polyBudget.textureRes}px`,
    `- **${ar ? 'التصدير' : 'Export'}:** ${plan.engine.toUpperCase()}`,
    `- **${ar ? 'الحركة' : 'Animation'}:** ${plan.animation}`,
    `- **${ar ? 'مطابقة صورة مرجعية' : 'Reference Match'}:** ${plan.hasReference ? (ar ? 'نعم (أكمل قالب التحليل قبل النمذجة)' : 'Yes (complete Reference Analysis before modeling)') : (ar ? 'لا' : 'No')}`,
    '',
    `### ${ar ? 'المهارات المفعّلة (بالترتيب)' : 'Active Skills (Pipeline Order)'}`,
    ...plan.activeSkills.map((s, i) => `${i + 1}. \`${s.skill.id}\` — ${s.skill.title}`),
    '',
    `### ${ar ? 'التسميات القياسية (Naming Conventions)' : 'Naming Conventions'}`,
    `- Collection: \`${plan.naming.collection}\``,
    `- Mesh: \`${plan.naming.mesh}\``,
    `- Material: \`${plan.naming.material}\``,
    `- Textures: \`${plan.naming.textures.baseColor}\`, \`${plan.naming.textures.normal}\`, \`${plan.naming.textures.orm}\``,
    `- Camera / Lights: \`${plan.naming.camera}\`, \`${plan.naming.keyLight}\`, \`${plan.naming.rimLight}\``,
    ...(plan.target === 'game' ? [`- Collision: \`${plan.naming.collision}\``] : []),
    ...(plan.naming.armature ? [`- Armature: \`${plan.naming.armature}\``] : []),
    ...(plan.naming.animation ? [`- Animation: \`${plan.naming.animation}\``] : []),
    ...(plan.naming.geoNodes ? [`- Geometry Nodes: \`${plan.naming.geoNodes}\``] : []),
    '',
    `### ${ar ? 'سلسلة LOD المقترحة' : 'LOD Triangle Targets'}`,
    '| LOD | % | Triangles | Distance |',
    '|-----|---|-----------|----------|',
    ...plan.polyBudget.lods.map((l) => `| ${l.level} | ${l.pct}% | ${l.tris.toLocaleString('en-US')} | ${l.distance} |`),
    '',
    `### ${ar ? 'مراحل التنفيذ' : 'Pipeline Phases'}`,
    ...plan.pipelinePhases.map((p) => `- [ ] ${p}`),
    '',
    ar
      ? '> ملاحظة صادقة: هذه الخطة مبنية محلياً في المتصفح من مكتبة مهارات بلندر. لتنفيذها داخل Blender نفسه، افتح تبويب سكريبت `bpy` وشغّله في Scripting داخل Blender، أو اربط جسر Blender MCP محلياً.'
      : '> Honest note: This brief is planned locally in your browser from the bundled Blender skills pack. To execute it inside Blender, run the generated `bpy` Python script in Blender’s Scripting workspace or connect a local Blender MCP bridge.',
  ];
  return lines.join('\n');
}

/** Generate a runnable Blender 3.x / 4.x Python (`bpy`) scene setup, audit & export helper script. */
export function buildBpyScript(plan: BlenderRoutePlan, opts: { includeExport?: boolean; includeAudit?: boolean } = {}): string {
  const { includeExport = true, includeAudit = true } = opts;
  const n = plan.naming;
  const isFlacon = plan.assetType === 'flacon';
  const pyStr = (s: string) => JSON.stringify(s);

  const exportSnippet = includeExport
    ? plan.engine === 'gltf' || plan.engine === 'godot' || plan.engine === 'generic'
      ? `
def export_asset(filepath=${pyStr(`//${n.mesh}.glb`)}):
    bpy.ops.object.select_all(action='DESELECT')
    obj = bpy.data.objects.get(${pyStr(n.mesh)})
    if not obj:
        raise RuntimeError("Mesh not found: ${n.mesh}")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=bpy.path.abspath(filepath),
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    print("Exported GLB ->", filepath)`
      : plan.engine === 'usd'
        ? `
def export_asset(filepath=${pyStr(`//${n.mesh}.usdc`)}):
    bpy.ops.object.select_all(action='DESELECT')
    obj = bpy.data.objects.get(${pyStr(n.mesh)})
    if not obj:
        raise RuntimeError("Mesh not found: ${n.mesh}")
    obj.select_set(True)
    bpy.ops.wm.usd_export(
        filepath=bpy.path.abspath(filepath),
        selected_objects_only=True,
        export_materials=True,
    )
    print("Exported USD ->", filepath)`
        : `
def export_asset(filepath=${pyStr(`//${n.mesh}.fbx`)}):
    bpy.ops.object.select_all(action='DESELECT')
    obj = bpy.data.objects.get(${pyStr(n.mesh)})
    if not obj:
        raise RuntimeError("Mesh not found: ${n.mesh}")
    obj.select_set(True)
    col = bpy.data.objects.get(${pyStr(n.collision)})
    if col:
        col.select_set(True)
    bpy.ops.export_scene.fbx(
        filepath=bpy.path.abspath(filepath),
        use_selection=True,
        apply_scale_options='FBX_SCALE_ALL',
        axis_forward='${plan.engine === 'unreal' ? 'X' : '-Z'}',
        axis_up='${plan.engine === 'unreal' ? 'Z' : 'Y'}',
        use_mesh_modifiers=True,
        mesh_smooth_type='FACE',
    )
    print("Exported FBX (${plan.engine.toUpperCase()}) ->", filepath)`
    : '';

  const auditSnippet = includeAudit
    ? `
def audit_scene(target_tris=${plan.polyBudget.recommendedTris}):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    total_tris = 0
    for obj in bpy.data.objects:
        if obj.type != 'MESH' or obj.name.startswith('REF_'):
            continue
        eval_obj = obj.evaluated_get(depsgraph)
        mesh = eval_obj.to_mesh()
        mesh.calc_loop_triangles()
        tris = len(mesh.loop_triangles)
        total_tris += tris
        scale_ok = all(abs(c - 1.0) < 1e-4 for c in obj.scale)
        print(f"  {obj.name}: {tris} tris | materials={len(obj.data.materials)} | scale_applied={scale_ok}")
        eval_obj.to_mesh_clear()
    status = "PASS" if total_tris <= target_tris else "OVER_BUDGET"
    print(f"AUDIT [{status}]: total={total_tris} tris (budget={target_tris})")`
    : '';

  const blockoutSnippet = isFlacon
    ? `# Perfume Flacon placeholder silhouette (100ml luxury bottle scale ~0.13m tall)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.032, depth=0.09, location=(0, 0, 0.045))
body = bpy.context.active_object
body.name = ${pyStr(n.mesh)}
move_to(body, col_hero)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.014, depth=0.035, location=(0, 0, 0.107))
cap = bpy.context.active_object
cap.name = ${pyStr(`SM_${n.cleanName}_Cap`)}
move_to(cap, col_hero)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# Master glass + brushed metal materials (Principled BSDF safe for Blender 3.x / 4.x)
mat_glass = make_material(${pyStr(`MAT_${n.cleanName}_Glass`)}, (0.98, 0.94, 0.88, 1.0), metallic=0.0, roughness=0.04, transmission=0.95)
mat_metal = make_material(${pyStr(`MAT_${n.cleanName}_BrassCap`)}, (0.85, 0.67, 0.30, 1.0), metallic=1.0, roughness=0.22)
body.data.materials.append(mat_glass)
cap.data.materials.append(mat_metal)`
    : `# Placeholder blockout mesh (replace with sculpted / modeled geometry)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.5))
hero = bpy.context.active_object
hero.name = ${pyStr(n.mesh)}
move_to(hero, col_hero)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

mat_base = make_material(${pyStr(n.material)}, (0.45, 0.45, 0.47, 1.0), metallic=${plan.assetType === 'hard_surface' || plan.assetType === 'vehicle' ? '0.85' : '0.0'}, roughness=0.45)
hero.data.materials.append(mat_base)`;

  return `"""
Blender Production Setup Script — ${plan.assetName}
Generated from Shaheen Workspace · Blender Skills v${BLENDER_PACK_META.version} (MIT)
Active Skills: ${plan.activeSkills.map((s) => s.skill.id).join(', ')}
Poly Budget: ${plan.polyBudget.recommendedTris} tris (${plan.polyBudget.minTris}-${plan.polyBudget.maxTris}) | Textures: ${plan.polyBudget.textureRes}px
Target: ${plan.target} / ${plan.platform} | Export: ${plan.engine.toUpperCase()}

Run inside Blender: Scripting tab -> New -> Paste -> Run Script
"""
import bpy

# 1. Metric scale (1 Blender unit = 1 meter)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

# 2. Safe collection hierarchy (naming-conventions.md)
def ensure_collection(name, parent=None):
    col = bpy.data.collections.get(name)
    if not col:
        col = bpy.data.collections.new(name)
        target = parent if parent else scene.collection
        target.children.link(col)
    return col

def move_to(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

def make_material(name, rgba, metallic=0.0, roughness=0.5, transmission=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf:
        bsdf.inputs['Base Color'].default_value = rgba
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness
        for t_key in ('Transmission Weight', 'Transmission'):
            if t_key in bsdf.inputs:
                bsdf.inputs[t_key].default_value = transmission
                break
    return mat

col_root = ensure_collection(${pyStr(n.collection)})
col_ref = ensure_collection("COL_Reference", col_root)
col_block = ensure_collection("COL_Blockout", col_root)
col_geo = ensure_collection("COL_Geo", col_root)
col_hero = ensure_collection("COL_Geo_Hero", col_geo)
col_lod = ensure_collection("COL_Geo_LOD", col_geo)
col_col = ensure_collection("COL_Collision", col_root)
col_lights = ensure_collection("COL_Lights", col_root)
col_cams = ensure_collection("COL_Cameras", col_root)
col_export = ensure_collection("COL_Export", col_root)

# 3. 1.8m human scale reference (hidden from render)
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.22, depth=1.8, location=(${isFlacon ? '0.25' : '1.4'}, 0, 0.9))
ref = bpy.context.active_object
ref.name = "REF_HumanScale_1m8"
ref.hide_render = True
ref.display_type = 'WIRE'
move_to(ref, col_ref)

# 4. Asset blockout & master materials
${blockoutSnippet}

# 5. Hero camera + target empty
bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, ${isFlacon ? '0.06' : '0.6'}))
cam_target = bpy.context.active_object
cam_target.name = ${pyStr(n.cameraTarget)}
move_to(cam_target, col_cams)

bpy.ops.object.camera_add(location=(${isFlacon ? '0.32, -0.36, 0.16' : '2.8, -3.2, 1.8'}))
cam = bpy.context.active_object
cam.name = ${pyStr(n.camera)}
cam.data.lens = ${plan.assetType === 'archviz' ? '24' : isFlacon ? '85' : '50'}
track = cam.constraints.new(type='TRACK_TO')
track.target = cam_target
track.track_axis = 'TRACK_NEGATIVE_Z'
track.up_axis = 'UP_Y'
scene.camera = cam
move_to(cam, col_cams)

# 6. Key & rim lights
bpy.ops.object.light_add(type='AREA', location=(${isFlacon ? '0.45, -0.3, 0.45' : '3.5, -2.5, 4.0'}))
key_light = bpy.context.active_object
key_light.name = ${pyStr(n.keyLight)}
key_light.data.energy = ${isFlacon ? '30' : '450'}
move_to(key_light, col_lights)

bpy.ops.object.light_add(type='AREA', location=(${isFlacon ? '-0.4, 0.35, 0.3' : '-3.0, 2.8, 2.6'}))
rim_light = bpy.context.active_object
rim_light.name = ${pyStr(n.rimLight)}
rim_light.data.energy = ${isFlacon ? '22' : '250'}
move_to(rim_light, col_lights)

# 7. Color management (AgX with safe fallback for older Blender versions)
try:
    scene.view_settings.view_transform = 'AgX'
except TypeError:
    scene.view_settings.view_transform = 'Filmic'
scene.view_settings.exposure = 0.0
${auditSnippet}
${exportSnippet}

print("Scene ready:", ${pyStr(n.collection)})
${includeAudit ? 'audit_scene()\n' : ''}# Uncomment when ready to export:
# export_asset()
`;
}

export interface ReferenceAnalysisInput {
  assetName: string;
  referenceDesc: string;
  target: string;
  matchGoal: string;
  style: string;
  forwardAxis: string;
  dimensions: string;
  primaryMasses: string;
  proportions: string;
  cameraAngle: string;
  lensMm: number;
  subjectFillPct: number;
  keyLight: string;
  fillLevel: string;
  rimLight: string;
  environment: string;
  palette: Record<string, string>;
  surfaces: string;
  roughness: string;
  weathering: string;
  heroFeatures: string;
}

export function buildReferenceAnalysisMarkdown(input: ReferenceAnalysisInput, lang: 'ar' | 'en' = 'ar'): string {
  const ar = lang === 'ar';
  const paletteRows = Object.entries(input.palette)
    .map(([role, hex]) => `| ${role} | \`${hex}\` | |`)
    .join('\n');
  const features = input.heroFeatures
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean)
    .map((f) => `- [ ] ${f}`)
    .join('\n') || '- [ ] _Add hero features_';
  const plan = routeBlenderRequest(`${input.assetName} ${input.referenceDesc} ${input.style}`, { hasReference: true });
  return [
    `## ${ar ? 'تحليل الصورة المرجعية (Reference Analysis)' : 'Reference Analysis'}: ${input.assetName || 'Asset'}`,
    '',
    `**Reference:** ${input.referenceDesc || '—'}`,
    `**Target:** ${input.target} | **Match goal:** ${input.matchGoal}`,
    '',
    '### 1. Subject Identification',
    `- **Style:** ${input.style}`,
    `- **Forward axis:** ${input.forwardAxis}`,
    `- **Scale estimate:** ${input.dimensions || 'TBD (meters)'}`,
    '',
    '### 2. Silhouette & Proportions',
    `- **Primary masses:** ${input.primaryMasses || '—'}`,
    `- **Proportions:** ${input.proportions || '—'}`,
    '',
    '### 3. Camera (Match First)',
    `- **Angle:** ${input.cameraAngle}`,
    `- **Lens feel:** ~${input.lensMm}mm`,
    `- **Subject fill:** ~${input.subjectFillPct}% of frame`,
    `- **Planned setup:** \`${plan.naming.camera}\` + \`${plan.naming.cameraTarget}\``,
    '',
    '### 4. Lighting',
    `- **Key light:** ${input.keyLight}`,
    `- **Fill:** ${input.fillLevel}`,
    `- **Rim/back:** ${input.rimLight}`,
    `- **Environment:** ${input.environment}`,
    '',
    '### 5. Color Palette (hex)',
    '| Role | Hex | Notes |',
    '|------|-----|-------|',
    paletteRows,
    '',
    '### 6. Materials',
    `- **Surface types:** ${input.surfaces || '—'}`,
    `- **Roughness range:** ${input.roughness || '—'}`,
    `- **Weathering:** ${input.weathering || '—'}`,
    '',
    '### 7. Hero Features',
    features,
    '',
    '### 8. Active Skills',
    ...plan.activeSkills.map((s, i) => `${i + 1}. \`${s.skill.id}\``),
    '',
    '### 9. Visual Match Compare Loop (×3 Max)',
    '- [ ] Baseline viewport render captured',
    '- [ ] Camera angle matches reference before micro-detail',
    '- [ ] Silhouette & tier-2 panel breaks verified',
    '- [ ] Palette & key light direction matched',
    '- [ ] AgX exposure readable (no blown highlights)',
    '- [ ] Visual Match Report scored (pass ≥ 8/10 Match or Close)',
  ].join('\n');
}

export interface ValidationGroup {
  id: string;
  titleAr: string;
  titleEn: string;
  items: Array<{ id: string; ar: string; en: string }>;
}

/** Interactive QA gates derived from `references/validation-checklist.md`. */
export const BLENDER_VALIDATION_GROUPS: ValidationGroup[] = [
  {
    id: 'scale',
    titleAr: 'المقياس والتحويلات',
    titleEn: 'Scale & Transform',
    items: [
      { id: 'sc_metric', ar: 'المقياس حقيقي (1 وحدة بلندر = 1 متر)', en: 'Correct real-world scale (1 unit = 1 meter)' },
      { id: 'sc_pivot', ar: 'نقطة الأصل (Pivot) منطقية (الأرضية / المقبض / المفصلة)', en: 'Origin at logical pivot (floor, grip, hinge)' },
      { id: 'sc_applied', ar: 'تطبيق كل التحويلات (Scale 1,1,1 / Rotation 0,0,0)', en: 'All transforms applied (scale 1,1,1 / rotation 0,0,0)' },
      { id: 'sc_axis', ar: 'اتجاه الأمام مناسب للمحرك المستهدف (-Y أو +X)', en: 'Forward axis matches target engine' },
    ],
  },
  {
    id: 'topology',
    titleAr: 'الطوبولوجيا والهندسة',
    titleEn: 'Topology',
    items: [
      { id: 'tp_quads', ar: 'شبكة Quads نظيفة بدون N-gons في مناطق الحركة', en: 'Quad-dominant mesh; no n-gons on deforming areas' },
      { id: 'tp_dups', ar: 'لا توجد نقاط مكررة أو عناصر طافية', en: 'No duplicate or loose vertices/edges/faces' },
      { id: 'tp_manifold', ar: 'لا توجد أوجه داخلية أو Non-manifold geometry', en: 'No internal faces or non-manifold geometry' },
      { id: 'tp_normals', ar: 'اتجاه الـ Normals صحيح مع Weighted Normals للحواف الحادة', en: 'Normals verified; weighted normals / sharp edges set' },
    ],
  },
  {
    id: 'uv',
    titleAr: 'الـ UV وتوزيع الدقة',
    titleEn: 'UVs',
    items: [
      { id: 'uv_pack', ar: 'توزيع UV فعال مع أقل مساحة مهدورة', en: 'Efficient UV layout with minimal wasted space' },
      { id: 'uv_texel', ar: 'Texel density متسق على الأسطح المرئية', en: 'Consistent texel density across visible surfaces' },
      { id: 'uv_seams', ar: 'الـ Seams مخفية عند الحواف أو الفواصل', en: 'Seams placed at hidden/construction edges' },
      { id: 'uv_overlap', ar: 'لا توجد UVs متداخلة إلا لو mirroring مقصود', en: 'No unintended overlapping UVs' },
    ],
  },
  {
    id: 'materials',
    titleAr: 'الخامات والملمس',
    titleEn: 'Materials & Textures',
    items: [
      { id: 'mt_count', ar: 'عدد خامات قليل (1–3 للأدوات القياسية)', en: 'Minimal material count (1–3 for props)' },
      { id: 'mt_pbr', ar: 'قيم PBR واقعية أو متسقة مع الأسلوب المختار', en: 'Physically plausible or intentionally stylized PBR values' },
      { id: 'mt_res', ar: 'دقة الخامات مطابقة للميزانية (512–4096)', en: 'Texture resolution matches budget' },
      { id: 'mt_prefix', ar: 'أسماء الخامات تبدأ بـ MAT_ وبدون خانات غير مستخدمة', en: 'Materials follow MAT_ prefix; no unused slots' },
    ],
  },
  {
    id: 'org',
    titleAr: 'التنظيم والتسمية',
    titleEn: 'Organization & Naming',
    items: [
      { id: 'og_col', ar: 'المجموعات منظمة بـ COL_ و COL_Collision منفصلة', en: 'Collections follow COL_ hierarchy; collision separated' },
      { id: 'og_sm', ar: 'أسماء المجسمات واضحة وتبدأ بـ SM_', en: 'Meaningful mesh names with SM_ prefix' },
      { id: 'og_mods', ar: 'توثيق أو تطبيق الـ Modifiers قبل التصدير', en: 'Modifier stack documented or collapsed for export' },
    ],
  },
  {
    id: 'perf',
    titleAr: 'الأداء والتصدير',
    titleEn: 'Performance & Export',
    items: [
      { id: 'pf_budget', ar: 'عدد المثلثات داخل الميزانية المحددة', en: 'Triangle count verified within budget' },
      { id: 'pf_lods', ar: 'تجهيز LODs وبروكسي التصادم عند الحاجة', en: 'LODs and collision proxies prepared if needed' },
      { id: 'pf_export', ar: 'تأكيد صيغة التصدير (GLB/FBX/USD) واختبار الاستيراد', en: 'Export format confirmed and import tested' },
      { id: 'pf_silhouette', ar: 'الـ Silhouette واضح من مسافة الاستخدام', en: 'Readable silhouette at gameplay/view distance' },
    ],
  },
];

/** Compact server-side instruction block appended only when a user asks about Blender or uses `task: 'blender'`. */
export function blenderDirectorContext(prompt: string): string {
  const plan = routeBlenderRequest(prompt);
  return [
    'BLENDER DIRECTOR CONTEXT (bundled skills v' + BLENDER_PACK_META.version + ', MIT):',
    `Active skills in pipeline order: ${plan.activeSkills.map((s) => s.skill.id).join(' → ')}.`,
    `Asset class: ${plan.assetType} (${plan.purpose}) | Target: ${plan.target}/${plan.platform} | Style: ${plan.style} | Export: ${plan.engine.toUpperCase()} | Animation: ${plan.animation}.`,
    `Budgets: ${plan.polyBudget.minTris}–${plan.polyBudget.maxTris} tris (target ~${plan.polyBudget.recommendedTris}), textures ${plan.polyBudget.textureRes}px.`,
    `Naming: ${plan.naming.collection}, ${plan.naming.mesh}, ${plan.naming.material}, ${plan.naming.textures.baseColor}, ${plan.naming.camera}, ${plan.naming.keyLight}${plan.target === 'game' ? `, ${plan.naming.collision}` : ''}.`,
    plan.hasReference ? 'Reference photo workflow: produce Reference Analysis (palette hex, camera angle/lens, light direction, silhouette masses) BEFORE modeling steps, and end with the visual-match checklist.' : '',
    'Honesty rule: You are NOT directly connected to Blender in this web workspace. Never pretend you executed operations in Blender or rendered a viewport screenshot. Instead, deliver a crisp structured Production Brief and, when helpful, a ready-to-run Blender 3.x/4.x Python (`bpy`) script inside a ```python block (using COL_/SM_/MAT_ prefixes, safe Principled BSDF lookup, AgX with Filmic fallback) and note the «مهارات بلندر 3D» tab in «مساحة شاهين». Never mention any external AI vendor or app names.',
  ].filter(Boolean).join('\n');
}
