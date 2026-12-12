/**
 * The selected public SearXNG instance and its companion references, as supplied by the owner.
 * Only `endpoint` is queried for search. The remaining links are attribution/support/audit references;
 * their linked pages are not evidence that the service currently works or that its advertised ratings remain current.
 */
export const SEARXNG_INSTANCE = {
  endpoint: 'https://shrt.win',
  listingExcerpt: '2026.12.11+810901eb5 · A+ · A+ · V · Let’s Encrypt (US) · Yes · NL · Greencloud - Greencloud LLC, VN · 0.224',
  references: [
    { label: 'واجهة البحث', url: 'https://shrt.win/', role: 'search' },
    { label: 'مستودع SearXNG', url: 'https://github.com/searxng/searxng', role: 'code' },
    { label: 'مساعدة المشغّل', url: 'https://help.shrt.win/', role: 'support' },
    { label: 'تقرير CryptCheck', url: 'https://cryptcheck.fr/https/shrt.win', role: 'tls-audit' },
    { label: 'تقرير Mozilla Observatory', url: 'https://observatory.mozilla.org/analyze/shrt.win', role: 'security-audit' },
    { label: 'سجل شفافية الشهادات', url: 'https://crt.sh/?q=shrt.win', role: 'certificate-transparency' },
  ],
} as const;
