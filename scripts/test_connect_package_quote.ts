import assert from 'node:assert/strict';
import { calculateConnectPackageQuote, type ConnectQuoteCatalog } from '../src/server/services/connectPackageQuote.ts';
// Synthetic catalog ONLY: proposals from PDF page 4, not an operational catalog.
const catalog: ConnectQuoteCatalog = {
  revision: 1, version: 'synthetic-v1', status: 'published', currency: 'BRL',
  offers: [
    { id: 'essential', active: true, priceInCents: 990, grants: { messages: 100, voiceReplies: 20, sttSeconds: 1200, images: 30, pdfPages: 20 } },
    { id: 'plus', active: true, priceInCents: 1990, grants: { messages: 300, voiceReplies: 60, sttSeconds: 3600, images: 90, pdfPages: 60 } },
    { id: 'pro', active: true, priceInCents: 5990, grants: { messages: 1000, voiceReplies: 200, sttSeconds: 9000, images: 300, pdfPages: 200 } },
  ],
};
const policy = { maxPackages: 100, nowMs: 1000, ttlMs: 60000 };
const cart = { expectedRevision: 1, items: [{ packageId: 'essential', quantity: 1 }, { packageId: 'plus', quantity: 2 }, { packageId: 'pro', quantity: 1 }] };
const snapshot = JSON.stringify(catalog);
let checks = 0;
function check(name: string, fn: () => void) { fn(); checks++; console.log('PASS ' + name); }
check('PDF page 11 mixed basket', () => {
  const q = calculateConnectPackageQuote(catalog, cart, policy);
  assert.equal(q.totalInCents, 10960);
  assert.equal(q.quantity, 4);
  assert.equal(q.catalogRevision, 1);
  assert.equal(q.expiresAtMs, 61000);
  assert.equal(q.currency, 'BRL');
  assert.deepEqual(q.grants, { messages: 1700, voiceReplies: 340, sttSeconds: 17400, images: 510, pdfPages: 340 });
  assert.equal(q.items[1].subtotalInCents, 3980);
  assert.equal(JSON.stringify(catalog), snapshot);
});
check('integer quantities only', () => {
  for (const quantity of [0, -1, 1.5, NaN, Infinity, '2', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => calculateConnectPackageQuote(catalog, { expectedRevision: 1, items: [{ packageId: 'plus', quantity }] }, policy), /CONNECT_QUOTE_INVALID/);
  }
});
check('client price and unexpected fields rejected', () => {
  assert.throws(() => calculateConnectPackageQuote(catalog, { ...cart, totalInCents: 1 }, policy), /CONNECT_QUOTE_INVALID/);
  assert.throws(() => calculateConnectPackageQuote(catalog, { expectedRevision: 1, items: [{ packageId: 'plus', quantity: 1, priceInCents: 1 }] }, policy), /CONNECT_QUOTE_INVALID/);
});
check('stale revision rejected', () => {
  assert.throws(() => calculateConnectPackageQuote(catalog, { ...cart, expectedRevision: 2 }, policy), /CONNECT_QUOTE_STALE/);
});
check('draft and absent catalog fail closed', () => {
  assert.throws(() => calculateConnectPackageQuote({ ...catalog, status: 'draft' }, cart, policy), /CONNECT_CATALOG_UNAVAILABLE/);
  assert.throws(() => calculateConnectPackageQuote(null as unknown as ConnectQuoteCatalog, cart, policy), /CONNECT_CATALOG_UNAVAILABLE/);
});
check('inactive and unknown package denied', () => {
  assert.throws(() => calculateConnectPackageQuote({ ...catalog, offers: catalog.offers.map(o => ({ ...o, active: false })) }, cart, policy), /CONNECT_PACKAGE_UNAVAILABLE/);
  assert.throws(() => calculateConnectPackageQuote(catalog, { expectedRevision: 1, items: [{ packageId: 'other', quantity: 1 }] }, policy), /CONNECT_PACKAGE_UNAVAILABLE/);
});
check('duplicate selection and empty cart denied', () => {
  assert.throws(() => calculateConnectPackageQuote(catalog, { ...cart, items: [cart.items[0], cart.items[0]] }, policy), /CONNECT_QUOTE_INVALID/);
  assert.throws(() => calculateConnectPackageQuote(catalog, { ...cart, items: [] }, policy), /CONNECT_QUOTE_INVALID/);
});
check('order cap is server policy', () => {
  assert.throws(() => calculateConnectPackageQuote(catalog, cart, { ...policy, maxPackages: 3 }), /CONNECT_QUOTE_LIMIT/);
});
check('invalid grants and duplicate catalog IDs denied', () => {
  const bad = { ...catalog.offers[0], grants: { ...catalog.offers[0].grants, voiceReplies: 101 } };
  assert.throws(() => calculateConnectPackageQuote({ ...catalog, offers: [bad, ...catalog.offers.slice(1)] }, cart, policy), /CONNECT_CATALOG_INVALID/);
  assert.throws(() => calculateConnectPackageQuote({ ...catalog, offers: [catalog.offers[0], catalog.offers[0], catalog.offers[2]] }, cart, policy), /CONNECT_CATALOG_INVALID/);
});
check('integer overflow and invalid policy denied', () => {
  const large = { ...catalog, offers: catalog.offers.map(o => ({ ...o, priceInCents: Number.MAX_SAFE_INTEGER })) };
  assert.throws(() => calculateConnectPackageQuote(large, cart, policy), /CONNECT_QUOTE_OVERFLOW/);
  assert.throws(() => calculateConnectPackageQuote(catalog, cart, { ...policy, ttlMs: 0 }), /CONNECT_QUOTE_POLICY_INVALID/);
  assert.throws(() => calculateConnectPackageQuote(catalog, cart, { ...policy, nowMs: Number.MAX_SAFE_INTEGER }), /CONNECT_QUOTE_OVERFLOW/);
});
console.log('Connect quote synthetic contract: ' + checks + '/10 scenarios passed');
