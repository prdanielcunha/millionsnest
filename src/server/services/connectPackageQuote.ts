/**
 * Connect package quote arithmetic, isolated candidate for Hub #522.
 * Only accept a catalog resolved by the Hub server. This does NOT authorize,
 * persist, sign or accept a quote, grant credits, or create checkout.
 * No runtime catalog, default prices, network calls or feature activation.
 */
export const CONNECT_QUOTE_METERS = ['messages', 'voiceReplies', 'sttSeconds', 'images', 'pdfPages'] as const;
export type ConnectQuoteMeter = typeof CONNECT_QUOTE_METERS[number];
export type ConnectQuoteGrants = Record<ConnectQuoteMeter, number>;
export type ConnectQuoteOffer = {
  id: string;
  active: boolean;
  priceInCents: number;
  grants: ConnectQuoteGrants;
};
export type ConnectQuoteCatalog = {
  revision: number;
  version: string;
  status: 'draft' | 'published';
  currency: 'BRL';
  offers: readonly ConnectQuoteOffer[];
};
type QuotePolicy = { maxPackages: number; nowMs: number; ttlMs: number };
const integer = (value: unknown, min = 0): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min;
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const validId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test(value);
function fail(code: string): never { throw new Error(code); }
function checked(value: number): number {
  if (!integer(value)) fail('CONNECT_QUOTE_OVERFLOW');
  return value;
}
function zeroGrants(): ConnectQuoteGrants {
  return { messages: 0, voiceReplies: 0, sttSeconds: 0, images: 0, pdfPages: 0 };
}
export function calculateConnectPackageQuote(
  catalog: ConnectQuoteCatalog, request: unknown, policy: QuotePolicy,
) {
  if (!catalog || catalog.status !== 'published' || catalog.currency !== 'BRL' ||
      !integer(catalog.revision, 1) || typeof catalog.version !== 'string' ||
      !catalog.version.trim() || !Array.isArray(catalog.offers) || !catalog.offers.length) {
    fail('CONNECT_CATALOG_UNAVAILABLE');
  }
  if (!policy || !integer(policy.maxPackages, 1) || !integer(policy.nowMs) ||
      !integer(policy.ttlMs, 1)) fail('CONNECT_QUOTE_POLICY_INVALID');
  if (!record(request) || Object.keys(request).some(k => k !== 'expectedRevision' && k !== 'items') ||
      !integer(request.expectedRevision, 1) || !Array.isArray(request.items) ||
      request.items.length === 0 || request.items.length > catalog.offers.length) {
    fail('CONNECT_QUOTE_INVALID');
  }
  if (request.expectedRevision !== catalog.revision) fail('CONNECT_QUOTE_STALE');
  const byId = new Map<string, ConnectQuoteOffer>();
  for (const offer of catalog.offers) {
    if (!offer || !validId(offer.id) || byId.has(offer.id) || typeof offer.active !== 'boolean' ||
        !integer(offer.priceInCents, 1) || !record(offer.grants) ||
        Object.keys(offer.grants).some(k => !(CONNECT_QUOTE_METERS as readonly string[]).includes(k)) ||
        CONNECT_QUOTE_METERS.some(m => !integer(offer.grants[m])) ||
        offer.grants.messages < 1 || offer.grants.voiceReplies > offer.grants.messages) {
      fail('CONNECT_CATALOG_INVALID');
    }
    byId.set(offer.id, offer);
  }
  const selected = new Set<string>();
  let quantity = 0;
  let totalInCents = 0;
  const grants = zeroGrants();
  const items: Array<{ packageId: string; quantity: number; unitPriceInCents: number; subtotalInCents: number; grants: ConnectQuoteGrants }> = [];
  for (const item of request.items) {
    if (!record(item) || Object.keys(item).some(k => k !== 'packageId' && k !== 'quantity') ||
        !validId(item.packageId) || !integer(item.quantity, 1) || selected.has(item.packageId)) {
      fail('CONNECT_QUOTE_INVALID');
    }
    const offer = byId.get(item.packageId);
    if (!offer?.active) fail('CONNECT_PACKAGE_UNAVAILABLE');
    selected.add(item.packageId);
    quantity = checked(quantity + item.quantity);
    if (quantity > policy.maxPackages) fail('CONNECT_QUOTE_LIMIT');
    const subtotalInCents = checked(offer.priceInCents * item.quantity);
    totalInCents = checked(totalInCents + subtotalInCents);
    const lineGrants = zeroGrants();
    for (const meter of CONNECT_QUOTE_METERS) {
      lineGrants[meter] = checked(offer.grants[meter] * item.quantity);
      grants[meter] = checked(grants[meter] + lineGrants[meter]);
    }
    items.push({ packageId: offer.id, quantity: item.quantity, unitPriceInCents: offer.priceInCents, subtotalInCents, grants: lineGrants });
  }
  return {
    catalogRevision: catalog.revision, catalogVersion: catalog.version,
    currency: catalog.currency, quantity, items, totalInCents, grants,
    expiresAtMs: checked(policy.nowMs + policy.ttlMs),
  };
}
