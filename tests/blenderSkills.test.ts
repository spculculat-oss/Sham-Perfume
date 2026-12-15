import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import indexData from '../src/data/blender/skills-index.json' with { type: 'json' };
import docsData from '../src/data/blender/skills-docs.json' with { type: 'json' };
import {
  BLENDER_CATEGORIES,
  BLENDER_PACK_META,
  BLENDER_PRESETS,
  BLENDER_SHARED_REFS,
  BLENDER_SKILLS,
  BLENDER_VALIDATION_GROUPS,
  asksAboutBlender,
  blenderDirectorContext,
  buildBpyScript,
  buildNamingPlan,
  buildProductionBrief,
  buildReferenceAnalysisMarkdown,
  calculatePolyBudget,
  routeBlenderRequest,
  sanitizeAssetName,
} from '../src/utils/blenderSkills';
import { BLENDER_CATEGORIES_TEXT, BLENDER_STRINGS } from '../src/workspace/blenderStrings';
import { WS_STRINGS } from '../src/workspace/strings';
import { workspaceInstruction } from '../server/workspace';
import { SUPPORTED_LANGUAGES } from '../src/types/i18n';

const PRIMARY_LANGS = ['ar', 'en', 'fr', 'es', 'it', 'de', 'ru', 'zh', 'tr', 'fa'] as const;
const VENDOR_RX = /\b(?:claude|anthropic|openai|chatgpt|gpt-\d|gemini|deepseek|perplexity|pollinations|kiro|codex|copilot)\b/i;

test('bundles all 95 skills across 12 categories and all 175 references with full Markdown bodies', () => {
  assert.equal(BLENDER_PACK_META.version, '1.3.0');
  assert.equal(BLENDER_PACK_META.license, 'MIT');
  assert.equal(BLENDER_SKILLS.length, 95);
  assert.equal(BLENDER_SHARED_REFS.length, 9);

  const skillRefsCount = BLENDER_SKILLS.reduce((n, s) => n + s.refs.length, 0);
  assert.equal(skillRefsCount + BLENDER_SHARED_REFS.length, 175);
  assert.equal(indexData.referenceCount, 175);

  const cats = new Set(BLENDER_SKILLS.map((s) => s.category));
  assert.equal(cats.size, BLENDER_CATEGORIES.length);

  for (const ref of BLENDER_SHARED_REFS) {
    const md = (docsData.sharedRefs as Record<string, string>)[ref.file];
    assert.equal(typeof md, 'string', `missing shared ref ${ref.file}`);
    assert.ok(md.trim().length > 50, `empty shared ref ${ref.file}`);
  }
  for (const skill of BLENDER_SKILLS) {
    const entry = (docsData.skills as Record<string, { body: string; refs: Record<string, string> }>)[skill.id];
    assert.ok(entry, `missing skill doc ${skill.id}`);
    assert.ok(entry.body.trim().length > 50, `empty body for ${skill.id}`);
    for (const ref of skill.refs) {
      const refMd = entry.refs[ref.file];
      assert.equal(typeof refMd, 'string', `missing ref ${skill.id}/${ref.file}`);
      assert.ok(refMd.trim().length > 20, `empty ref ${skill.id}/${ref.file}`);
    }
  }
});

test('contains zero third-party AI vendor or IDE names in bundled JSON and UI strings', () => {
  const rawIndex = JSON.stringify(indexData);
  const rawDocs = JSON.stringify(docsData);
  assert.equal(VENDOR_RX.test(rawIndex), false);
  assert.equal(VENDOR_RX.test(rawDocs), false);
  // Non-3D-cursor IDE mention must not remain
  assert.equal(/\bCursor\b/.test(rawIndex), false);
  assert.equal(/\b(?:use|with|in|for|or)\s+Cursor\b/i.test(rawDocs), false);

  for (const lang of PRIMARY_LANGS) {
    assert.ok(WS_STRINGS.tab_blender[lang]);
    assert.equal(VENDOR_RX.test(WS_STRINGS.tab_blender[lang]), false);
    for (const [k, row] of Object.entries(BLENDER_STRINGS)) {
      assert.ok(row[lang], `missing blender string ${k}.${lang}`);
      assert.equal(VENDOR_RX.test(row[lang]), false, `vendor name in ${k}.${lang}`);
    }
    for (const [c, row] of Object.entries(BLENDER_CATEGORIES_TEXT)) {
      assert.ok(row[lang], `missing category string ${c}.${lang}`);
      assert.equal(VENDOR_RX.test(row[lang]), false, `vendor name in category ${c}.${lang}`);
    }
  }
});

test('detects Arabic and English 3D / Blender requests without false positives on ordinary perfume chat', () => {
  assert.equal(asksAboutBlender('Build a sci-fi rifle in Blender for Unreal'), true);
  assert.equal(asksAboutBlender('عايز اصمم زجاجة عطر 3D في بلندر بخامات زجاج'), true);
  assert.equal(asksAboutBlender('Help me retopology a character and UV unwrap it'), true);
  assert.equal(asksAboutBlender('محتاج سكريبت bpy لتصدير GLB'), true);

  assert.equal(asksAboutBlender('عايز عطر عود رجالي ثابت للشتاء'), false);
  assert.equal(asksAboutBlender('Recommend a fresh vanilla perfume for summer'), false);
  assert.equal(asksAboutBlender('What is the weather in Cairo today?'), false);
});

test('routes all 8 presets cleanly with blender-director first and qa-review last', () => {
  assert.equal(BLENDER_PRESETS.length, 8);
  for (const preset of BLENDER_PRESETS) {
    const plan = routeBlenderRequest(preset.promptEn, {
      assetName: preset.assetName,
      purpose: preset.purpose,
      assetType: preset.assetType,
      target: preset.target,
      platform: preset.platform,
      style: preset.style,
      engine: preset.engine,
      animation: preset.animation,
      hasReference: preset.hasReference,
    });
    assert.equal(plan.activeSkills[0]?.skill.id, 'blender-director');
    assert.equal(plan.activeSkills.at(-1)?.skill.id, 'qa-review');
    assert.equal(plan.polyBudget.lods.length, 4);
  }

  const rifle = routeBlenderRequest('Build a game-ready sci-fi rifle for Unreal Engine, realistic PBR, UCX collision');
  const rifleIds = rifle.activeSkills.map((s) => s.skill.id);
  assert.ok(rifleIds.includes('hard-surface'));
  assert.ok(rifleIds.includes('unreal-export'));
  assert.ok(rifleIds.includes('collision-proxy'));
  assert.match(rifle.naming.collision, /^UCX_/);

  const backrooms = routeBlenderRequest('Liminal Backrooms lobby with analog VHS found-footage horror');
  const backroomsIds = backrooms.activeSkills.map((s) => s.skill.id);
  assert.ok(backroomsIds.includes('liminal-space-style'));
  assert.ok(backroomsIds.includes('analog-found-footage-horror'));
  assert.ok(backroomsIds.includes('horror-style'));

  const arabicPlan = routeBlenderRequest('عربية صحراوية للألعاب على يونيتي مع LOD وحركة');
  const arabicIds = arabicPlan.activeSkills.map((s) => s.skill.id);
  assert.ok(arabicIds.includes('vehicle-artist'));
  assert.ok(arabicIds.includes('unity-export'));
  assert.ok(arabicIds.includes('lod-pipeline'));
  assert.ok(arabicIds.includes('animation'));
});

test('computes accurate polycount/LOD budgets and naming conventions', () => {
  const heroChar = calculatePolyBudget({ assetType: 'character', purpose: 'hero', platform: 'pc', style: 'realistic' });
  assert.equal(heroChar.minTris, 50_000);
  assert.equal(heroChar.maxTris, 100_000);
  assert.equal(heroChar.lods[0]?.tris, 75_000);
  assert.equal(heroChar.lods[1]?.tris, 37_500);
  assert.equal(heroChar.lods[2]?.tris, 18_750);
  assert.equal(heroChar.lods[3]?.tris, 7_500);

  const lowpoly = calculatePolyBudget({ assetType: 'hard_surface', purpose: 'hero', platform: 'pc', style: 'lowpoly' });
  assert.ok(lowpoly.maxTris < 15_000);
  assert.equal(lowpoly.textureRes, '256–512');

  const custom = calculatePolyBudget({ assetType: 'prop', purpose: 'standard', platform: 'pc', style: 'auto', customTris: 12000 });
  assert.equal(custom.recommendedTris, 12000);

  assert.equal(sanitizeAssetName('زجاجة عطر فاخرة'), 'HeroAsset');
  const naming = buildNamingPlan('desert buggy v2', 'unreal', 'animated', true);
  assert.equal(naming.collection, 'COL_DesertBuggyV2');
  assert.equal(naming.mesh, 'SM_DesertBuggyV2_A');
  assert.equal(naming.material, 'MAT_DesertBuggyV2_Base');
  assert.equal(naming.collision, 'UCX_DesertBuggyV2_01');
  assert.equal(naming.armature, 'ARM_DesertBuggyV2');
  assert.equal(naming.animation, 'AN_DesertBuggyV2_Idle');
  assert.equal(naming.geoNodes, 'GN_DesertBuggyV2_Scatter');
  assert.ok(naming.mesh.length < 64);
});

test('generates production briefs, reference analyses, and Blender 3.x/4.x bpy scripts', () => {
  const flacon = routeBlenderRequest(BLENDER_PRESETS[0]!.promptAr, {
    assetName: 'PerfumeFlaconCrystal',
    assetType: 'flacon',
    target: 'cinematic',
    engine: 'gltf',
  });
  const briefAr = buildProductionBrief(flacon, 'ar');
  assert.ok(briefAr.includes('COL_PerfumeFlaconCrystal'));
  assert.ok(briefAr.includes('LOD0'));
  assert.ok(briefAr.includes('ملاحظة صادقة'));

  const py = buildBpyScript(flacon, { includeAudit: true, includeExport: true });
  assert.ok(py.includes('import bpy'));
  assert.ok(py.includes("scene.unit_settings.system = 'METRIC'"));
  assert.ok(py.includes("'Transmission Weight', 'Transmission'"));
  assert.ok(py.includes("view_transform = 'AgX'"));
  assert.ok(py.includes('def audit_scene('));
  assert.ok(py.includes('bpy.ops.export_scene.gltf('));

  const ue = routeBlenderRequest('Sci-fi rifle for Unreal', { assetName: 'Rifle', assetType: 'hard_surface', target: 'game', engine: 'unreal' });
  const uePy = buildBpyScript(ue);
  assert.ok(uePy.includes('bpy.ops.export_scene.fbx('));
  assert.ok(uePy.includes("axis_forward='X'"));

  const refMd = buildReferenceAnalysisMarkdown({
    assetName: 'ShamBottle',
    referenceDesc: 'Studio amber flacon',
    target: 'portfolio',
    matchGoal: 'close match',
    style: 'realistic AAA',
    forwardAxis: '+Y',
    dimensions: '0.07 x 0.07 x 0.13',
    primaryMasses: 'rounded cylinder + brass cap',
    proportions: '1:1.9',
    cameraAngle: '3/4 hero',
    lensMm: 85,
    subjectFillPct: 70,
    keyLight: 'warm upper-right',
    fillLevel: 'soft bounce',
    rimLight: 'cool crisp rim',
    environment: 'dark studio',
    palette: { Glass: '#f4efe6', Brass: '#d8ab4c' },
    surfaces: 'glass, brushed brass',
    roughness: '0.04–0.22',
    weathering: 'clean product shot',
    heroFeatures: 'faceted shoulders\nheavy glass base',
  }, 'en');
  assert.ok(refMd.includes('### 3. Camera (Match First)'));
  assert.ok(refMd.includes('`#d8ab4c`'));
  assert.ok(refMd.includes('- [ ] faceted shoulders'));
  assert.ok(BLENDER_VALIDATION_GROUPS.length >= 5);
});

test('wires server blender task instructions honestly and keeps panel inputs localized', () => {
  for (const lang of SUPPORTED_LANGUAGES.slice(0, 10)) {
    const sys = workspaceInstruction(lang.code, 'blender');
    assert.ok(sys.includes('Blender Director'));
    assert.ok(sys.includes(lang.nativeName));
    assert.equal(VENDOR_RX.test(sys), false);
  }
  const ctx = blenderDirectorContext('Cyberpunk street stall for Unreal Engine');
  assert.ok(ctx.includes('sci-fi-punk-worlds'));
  assert.ok(ctx.includes('unreal-export'));
  assert.ok(ctx.includes('NOT directly connected to Blender'));

  const panelSrc = readFileSync(resolve(process.cwd(), 'src/workspace/BlenderSkillsPanel.tsx'), 'utf8');
  assert.ok(panelSrc.includes('LocalizedNumberInput'));
  assert.equal(/type=["']number["']/.test(panelSrc), false);
  assert.ok(panelSrc.includes("import('../data/blender/skills-docs.json')"));
});
