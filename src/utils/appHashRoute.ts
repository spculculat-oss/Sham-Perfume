/** Extract the client-side route segment from a hash without its optional query string. */
export function appHashRoute(hash: string): string {
  return String(hash || '').replace(/^#/, '').split('?')[0];
}
