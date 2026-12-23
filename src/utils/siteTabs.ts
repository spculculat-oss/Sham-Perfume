/** Every page the visitor can open by hash. A new tab in src/App.tsx is added here too (tests/homeStart.test.ts checks). */
export const SITE_TABS = [
  'home', 'perfumes', 'more', 'sources', 'cosmetics', 'studio', 'concentration', 'library', 'molecule_studio', 'alcohol',
  'costing', 'maceration_simulator', 'designer', 'perfumer_analytics', 'perfume_atlas', 'perfumer_game', 'studio_voice',
  'studio_3d', 'perfume_news', 'islamic_library', 'world_perfumes', 'pyramid', 'raw_materials', 'guide', 'academy',
  'developer_level', 'master_ai', 'workspace', 'community', 'store', 'productDetail', 'formula_intelligence',
  'perfume_designers', 'cosmetic_designers',
] as const;

const KNOWN = new Set<string>(SITE_TABS);

/** `#community/messenger/12` belongs to `community`; a hash that carries data (`formula=…`) is not a page name. */
export function isKnownTab(tab: string): boolean {
  return tab.includes('=') || KNOWN.has(tab.split('/')[0]);
}

/** Tools that produce amounts, percentages or limits: each one shows the guidance notice above its first field. */
export const FORMULATION_TABS = new Set<string>([
  'cosmetics', 'studio', 'concentration', 'molecule_studio', 'alcohol', 'costing', 'maceration_simulator', 'designer',
  'pyramid', 'raw_materials', 'guide', 'formula_intelligence', 'perfume_designers', 'cosmetic_designers', 'world_perfumes', 'library',
]);
