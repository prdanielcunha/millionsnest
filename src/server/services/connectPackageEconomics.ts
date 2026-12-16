/**
 * Isolated commercial release gate. Pure arithmetic, integer micro-BRL.
 * No rate defaults, published catalog, provider calls, Stripe mutations or runtime wiring.
 * Caller must supply independently verified server-owned cost assumptions.
 * Reports and overhead are explicit cost dimensions, NOT new wallet meters.
 */
import { CONNECT_QUOTE_METERS, type ConnectQuoteOffer } from './connectPackageQuote.ts';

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
