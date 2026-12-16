/**
 * Isolated commercial release gate. Pure arithmetic, integer micro-BRL.
 * No rate defaults, published catalog, provider calls, Stripe mutations or runtime wiring.
 * Caller must supply independently verified server-owned cost assumptions.
 * Reports and overhead are explicit cost dimensions, NOT new wallet meters.
 */
import { CONNECT_QUOTE_METERS, type ConnectQuoteOffer, type ConnectQuoteCatalog } from './connectPackageQuote.ts';

export const ECONOMICS_COST_KEYS = ['message', 'voiceReply', 'sttSecond', 'image', 'pdfPage', 'report', 'overhead'] as const;
export type EconomicsCostKey = typeof ECONOMICS_COST_KEYS[number];
export type EconomicsRateCard = Readonly<{
  revision: string;
  validUntilMs: number;
  unit: 'micro-BRL';
  costs: Readonly<Record<EconomicsCostKey, number>>;
}>;
export type EconomicsScenario = Readonly<{
  paymentBps: number; taxBps: number; lossBps: number; fixedPaymentMicroBrl: number;
  minimumMarginBps: number; variableCostMultiplierBps: number;
}>;
const uint = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function fail(code: string): never { throw new Error(code); }
const BPS = 10000n;
const max = BigInt(Number.MAX_SAFE_INTEGER);
const ceil = (n: bigint, d: bigint) => (n + d - 1n) / d;
function safe(n: bigint): number {
  if (n > max || n < -max) fail('CONNECT_ECONOMICS_OVERFLOW');
  return Number(n);
}
function validateScenario(s: EconomicsScenario) {
  if (!s || ![s.paymentBps,s.taxBps,s.lossBps,s.fixedPaymentMicroBrl,s.minimumMarginBps,s.variableCostMultiplierBps].every(uint) ||
      s.paymentBps + s.taxBps + s.lossBps >= 10000 || s.minimumMarginBps > 10000 ||
      s.variableCostMultiplierBps < 10000 || s.variableCostMultiplierBps > 100000) fail('CONNECT_ECONOMICS_INVALID_SCENARIO');
}
/** Evaluate 100% simultaneous consumption, including a separate report ceiling.
 * A missing rate is never zero. Each percentage expense rounds UP in micro-BRL.
 * The gate is a necessary condition only; it is not proof of actual rates or permission to publish.
 */
export function evaluateConnectPackageEconomics(input: {
  offer: ConnectQuoteOffer; reportLimit: number; rateCard: EconomicsRateCard;
  scenario: EconomicsScenario; nowMs: number;
}) {
  if (!input || !uint(input.nowMs) || !uint(input.reportLimit)) fail('CONNECT_ECONOMICS_INVALID_INPUT');
  const {offer, reportLimit, rateCard, scenario} = input;
  if (!offer || !uint(offer.priceInCents) || offer.priceInCents === 0 || !obj(offer.grants) ||
      Object.keys(offer.grants).length !== CONNECT_QUOTE_METERS.length ||
      CONNECT_QUOTE_METERS.some(k => !Object.hasOwn(offer.grants,k) || !uint(offer.grants[k])) ||
      offer.grants.messages < 1 || offer.grants.voiceReplies > offer.grants.messages ||
      reportLimit > offer.grants.messages) fail('CONNECT_ECONOMICS_INVALID_OFFER');
  if (!rateCard || typeof rateCard.revision !== 'string' || !rateCard.revision.trim() ||
      rateCard.unit !== 'micro-BRL' || !uint(rateCard.validUntilMs) || rateCard.validUntilMs <= input.nowMs ||
      !obj(rateCard.costs) || Object.keys(rateCard.costs).length !== ECONOMICS_COST_KEYS.length ||
      ECONOMICS_COST_KEYS.some(k => !Object.hasOwn(rateCard.costs,k) || !uint(rateCard.costs[k])))
    fail('CONNECT_ECONOMICS_RATE_UNKNOWN');
  validateScenario(scenario);
  const g = offer.grants, c = rateCard.costs;
  const variable = BigInt(g.messages)*BigInt(c.message) + BigInt(g.voiceReplies)*BigInt(c.voiceReply) +
    BigInt(g.sttSeconds)*BigInt(c.sttSecond) + BigInt(g.images)*BigInt(c.image) +
    BigInt(g.pdfPages)*BigInt(c.pdfPage) + BigInt(reportLimit)*BigInt(c.report);
  const revenue = BigInt(offer.priceInCents)*10000n;
  const variableStressed = ceil(variable*BigInt(scenario.variableCostMultiplierBps), BPS);
  const operating = variableStressed + BigInt(c.overhead);
  const payment = ceil(revenue*BigInt(scenario.paymentBps),BPS) + BigInt(scenario.fixedPaymentMicroBrl);
  const tax = ceil(revenue*BigInt(scenario.taxBps),BPS);
  const loss = ceil(revenue*BigInt(scenario.lossBps),BPS);
  const total = operating + payment + tax + loss;
  const contribution = revenue-total;
  const minimum = ceil(revenue*BigInt(scenario.minimumMarginBps),BPS);
  return {
    rateRevision: rateCard.revision, revenueMicroBrl:safe(revenue),
    operatingMicroBrl:safe(operating), paymentMicroBrl:safe(payment),
    taxMicroBrl:safe(tax), lossMicroBrl:safe(loss), totalCostMicroBrl:safe(total),
    contributionMicroBrl:safe(contribution), minimumContributionMicroBrl:safe(minimum),
    maxOperatingMicroBrl:safe(revenue-payment-tax-loss-minimum),
    meetsMargin: contribution >= minimum,
  };
}

export type ConnectSaleMode = 'consolidated' | 'separate';
type ScenarioFees = Omit<EconomicsScenario, 'minimumMarginBps' | 'variableCostMultiplierBps'>;
export type CatalogOfferEconomics = Readonly<{
  packageId: string;
  reportLimit: number;
  rateCard: EconomicsRateCard;
  modes: readonly ConnectSaleMode[];
}>;
/**
 * Review every active offer in a draft, in each server-selected sale mode.
 * No catalog is published here. The caller must separately certify rate
 * provenance, entitlement, persisted report enforcement and release gates.
 * Stress below 15% is reported; zero or negative stress contribution blocks review.
 */
export function reviewConnectCatalogEconomics(input: {
  catalog: ConnectQuoteCatalog;
  expectedRevision: number;
  expectedRateRevision: string;
  offers: readonly CatalogOfferEconomics[];
  fees: Readonly<Record<ConnectSaleMode, {normal: ScenarioFees; conservative: ScenarioFees}>>;
  nowMs: number;
}) {
  if (!input || !uint(input.nowMs) || !uint(input.expectedRevision) || input.expectedRevision === 0 ||
      typeof input.expectedRateRevision !== 'string' || !input.expectedRateRevision.trim() ||
      !input.catalog || input.catalog.status !== 'draft' || input.catalog.currency !== 'BRL' ||
      typeof input.catalog.version !== 'string' || !input.catalog.version.trim() ||
      input.catalog.revision !== input.expectedRevision || !Array.isArray(input.catalog.offers) ||
      !input.catalog.offers.length || !Array.isArray(input.offers) || !obj(input.fees))
    fail('CONNECT_CATALOG_REVIEW_INVALID');
  const allIds = new Set<string>();
  const active = new Map<string, ConnectQuoteOffer>();
  for (const offer of input.catalog.offers) {
    if (!offer || typeof offer.id !== 'string' || !/^[a-z][a-z0-9_-]{0,63}$/.test(offer.id) ||
        allIds.has(offer.id) || typeof offer.active !== 'boolean') fail('CONNECT_CATALOG_REVIEW_INVALID');
    allIds.add(offer.id);
    if (offer.active) active.set(offer.id,offer);
  }
  if (!active.size || input.offers.length !== active.size) fail('CONNECT_CATALOG_REVIEW_INCOMPLETE');
  const seen = new Set<string>();
  const evaluations = [];
  for (const details of input.offers) {
    if (!details || seen.has(details.packageId)) fail('CONNECT_CATALOG_REVIEW_INCOMPLETE');
    const offer = active.get(details.packageId);
    if (!offer) fail('CONNECT_CATALOG_REVIEW_INCOMPLETE');
    seen.add(details.packageId);
    if (details.rateCard?.revision !== input.expectedRateRevision) fail('CONNECT_CATALOG_REVIEW_RATE_REVISION');
    if (!Array.isArray(details.modes) || !details.modes.includes('consolidated') ||
        new Set(details.modes).size !== details.modes.length ||
        details.modes.some(m => m !== 'consolidated' && m !== 'separate'))
      fail('CONNECT_CATALOG_REVIEW_INVALID_MODE');
    for (const mode of details.modes) {
      const fee = input.fees[mode];
      if (!fee || !fee.normal || !fee.conservative ||
          !uint(fee.normal.fixedPaymentMicroBrl) || !uint(fee.conservative.fixedPaymentMicroBrl) ||
          (mode === 'separate' && (fee.normal.fixedPaymentMicroBrl < 1 || fee.conservative.fixedPaymentMicroBrl < 1)) ||
          fee.conservative.taxBps < fee.normal.taxBps ||
          fee.conservative.paymentBps < fee.normal.paymentBps ||
          fee.conservative.lossBps < fee.normal.lossBps ||
          fee.conservative.fixedPaymentMicroBrl < fee.normal.fixedPaymentMicroBrl)
        fail('CONNECT_CATALOG_REVIEW_INVALID_FEES');
      const base = {offer,reportLimit:details.reportLimit,rateCard:details.rateCard,nowMs:input.nowMs};
      const normal = evaluateConnectPackageEconomics({...base,scenario:{...fee.normal,minimumMarginBps:2500,variableCostMultiplierBps:10000}});
      const conservative = evaluateConnectPackageEconomics({...base,scenario:{...fee.conservative,minimumMarginBps:1500,variableCostMultiplierBps:10000}});
      const stress = evaluateConnectPackageEconomics({...base,scenario:{...fee.conservative,minimumMarginBps:1500,variableCostMultiplierBps:12000}});
      evaluations.push({packageId:offer.id,mode,normal,conservative,stress,
        passes:normal.meetsMargin && conservative.meetsMargin && stress.contributionMicroBrl > 0,
        stressWarning:!stress.meetsMargin});
    }
  }
  return {catalogRevision:input.catalog.revision,catalogVersion:input.catalog.version,
    rateRevision:input.expectedRateRevision,evaluations,
    passesEconomicReview:evaluations.every(e=>e.passes),
    stressWarnings:evaluations.filter(e=>e.stressWarning).map(e=>({packageId:e.packageId,mode:e.mode})),
  };
}
