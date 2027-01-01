/**
 * The in-app navigation stack behind the breadcrumbs back button (roadmap P0.4).
 *
 * Pure helpers so the sync rules stay testable and the component wiring stays thin:
 * - a fresh deep link starts as [home, tab] (a back button exists, labelled «home»);
 * - pushing the current tab again is a no-op (no duplicate entries);
 * - browser Back slices one entry; arriving on the current tab (Forward onto it, or a duplicate
 *   entry) changes nothing instead of appending forever;
 * - landing anywhere else (reload, edited hash, external link) rebuilds a sane [home, tab] stack
 *   instead of growing a stack that no longer matches the browser's own history.
 */

export function initialHistoryStack(tab: string): string[] {
  return tab && tab !== 'home' ? ['home', tab] : ['home'];
}

export function pushHistoryTab(prev: readonly string[], tab: string): string[] {
  if (!tab || prev[prev.length - 1] === tab) return [...prev];
  return [...prev, tab];
}

export function syncHistoryStackOnPop(prev: readonly string[], targetTab: string): string[] {
  if (!targetTab) return [...prev];
  if (prev[prev.length - 1] === targetTab) return [...prev];
  if (prev.length > 1 && prev[prev.length - 2] === targetTab) return prev.slice(0, -1);
  return initialHistoryStack(targetTab);
}
