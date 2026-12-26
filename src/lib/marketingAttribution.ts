// Public marketing only. Unknown queries are rejected, not silently forwarded to SDKs.
export const MARKETING_PRODUCTS = {
  musicscale: { path: '/musicscale', dataset: '1145149864797117' },
  lumevia: { path: '/', dataset: '1145149864797117' },
} as const;
export type MarketingProduct = keyof typeof MARKETING_PRODUCTS;
const sources = new Set(['facebook','instagram','meta','google','youtube','whatsapp','direct','newsletter']);
const mediums = new Set(['cpc','ppc','paid_social','organic','social','referral','email','display']);
const numeric = /^\d{1,24}$/;
const clickId = /^[A-Za-z0-9_-]{1,250}$/;
export function publicAttribution(url: URL, product: MarketingProduct): Record<string,string> | null {
  const config = MARKETING_PRODUCTS[product];
  if (url.pathname.replace(/\/$/, '') !== config.path.replace(/\/$/, '') || url.hash && !['#pricing-section','#musicscale-demo','#comece-com-ajuda'].includes(url.hash)) return null;
  const data: Record<string,string> = { product, content_category: product };
  const seen = new Set<string>();
  for (const [key, value] of url.searchParams) {
    if (seen.has(key)) return null;
    seen.add(key);
    if (key === 'utm_source' && sources.has(value)) data[key] = value;
    else if (key === 'utm_medium' && mediums.has(value)) data[key] = value;
    else if (['utm_campaign','utm_content','utm_term','utm_id'].includes(key) && numeric.test(value)) data[key] = value;
    else if (key === 'fbclid' && clickId.test(value)) { /* SDK handles click ID; never copy to custom data */ }
    else return null;
  }
  return data;
}
export function safeReferrer(referrer: string, origin: string): boolean {
  if (!referrer) return true;
  try {
    const ref = new URL(referrer);
    // Cross-origin referrers may contain sensitive path segments. Accept only origins.
    return !ref.search && !ref.hash && (ref.pathname === '/' || (ref.origin === origin && ref.pathname === '/musicscale'));
  } catch { return false; }
}
