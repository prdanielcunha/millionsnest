/** Pure reservation transitions for Hub #522. No database, provider call or authorization.
 * Persist results and event receipts atomically with lot and budget projections.
 * An authenticated adapter must verify dispatch/settlement evidence first.
 */
import { WALLET_METERS, meterValue, validAmounts, amountFingerprint, zeroAmounts, type Amounts, type Allocation } from './connectWalletAllocation.ts';
export type Phase = 'RESERVED' | 'DISPATCHING' | 'UNKNOWN' | 'SETTLED' | 'RELEASED';
export type Reservation = Readonly<{
  operationId: string; walletId: string; appId: string; correlationId: string;
  expiresAtMs: number; demand: Readonly<Amounts>; allocations: readonly Allocation[];
  phase: Phase; revision: number; receipts: Readonly<Record<string, string>>;
  dispatchRef?: string; consumed?: Readonly<Amounts>;
}>;
export type Command = { eventId: string; expectedRevision: number; nowMs: number } & (
  | { kind: 'dispatch'; dispatchRef: string }
  | { kind: 'unknown'; dispatchRef: string }
  | { kind: 'settle'; dispatchRef: string; consumed: Amounts }
  | { kind: 'cancel' | 'expire' }
);
export type Movement = Allocation & { consumed: number; released: number };
const int = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const validId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
function fail(code: string): never { throw new Error(code); }
function counts(v: unknown): asserts v is Amounts {
  if (!validAmounts(v)) fail('INVALID_METERS');
  const a = v as Amounts;
  if (a.voiceReplies > a.messages) fail('INVALID_VOICE_COUNT');
}
function checkReservation(r: Reservation) {
  if (!r || !validId(r.operationId) || !validId(r.walletId) || !validId(r.appId) || !validId(r.correlationId) ||
      !int(r.expiresAtMs) || !int(r.revision) || !Array.isArray(r.allocations) || !r.receipts ||
      !['RESERVED','DISPATCHING','UNKNOWN','SETTLED','RELEASED'].includes(r.phase)) fail('INVALID_RESERVATION');
  counts(r.demand);
  const totals = zeroAmounts(r.demand); const seen = new Set<string>();
  for (const a of r.allocations as readonly Allocation[]) {
    if (!a || !validId(a.lotId) || !WALLET_METERS.includes(a.meter) || !int(a.quantity) || a.quantity === 0) fail('INVALID_ALLOCATION');
    const key = a.lotId + ':' + a.meter;
    if (seen.has(key)) fail('INVALID_ALLOCATION');
    seen.add(key); totals[a.meter] = meterValue(totals,a.meter)+a.quantity;
    if (!int(totals[a.meter])) fail('INVALID_ALLOCATION');
  }
  if (!WALLET_METERS.some(m => meterValue(totals,m)>0) || WALLET_METERS.some(m => meterValue(totals,m)!==meterValue(r.demand,m))) fail('INVALID_ALLOCATION');
}
function movement(r: Reservation, used: Amounts): Movement[] {
  const remaining = { ...used };
  return r.allocations.map(a => {
    const consumed = Math.min(a.quantity, meterValue(remaining,a.meter));
    remaining[a.meter] = meterValue(remaining,a.meter)-consumed;
    return { ...a, consumed, released: a.quantity - consumed };
  });
}
/** Duplicate events are no-ops, never reapply returned movements. Expiry only before dispatch. */
export function transitionReservation(r: Reservation, c: Command): { reservation: Reservation; movements: Movement[]; replay: boolean } {
  checkReservation(r);
  if (!c || !validId(c.eventId) || !int(c.expectedRevision) || !int(c.nowMs)) fail('INVALID_COMMAND');
  let payload: string;
  switch (c.kind) {
    case 'dispatch': case 'unknown':
      if (!validId(c.dispatchRef)) fail('INVALID_DISPATCH_REF');
      payload = JSON.stringify([c.kind, c.dispatchRef]); break;
    case 'settle':
      if (!validId(c.dispatchRef)) fail('INVALID_DISPATCH_REF');
      counts(c.consumed); if(Object.hasOwn(c.consumed,'reports')!==Object.hasOwn(r.demand,'reports'))fail('INVALID_METERS'); payload = JSON.stringify([c.kind, c.dispatchRef, ...amountFingerprint(c.consumed)]); break;
    case 'cancel': case 'expire': payload = JSON.stringify([c.kind]); break;
    default: fail('INVALID_COMMAND');
  }
  if (Object.hasOwn(r.receipts, c.eventId)) {
    if (r.receipts[c.eventId] !== payload) fail('EVENT_CONFLICT');
    return { reservation:r, movements:[], replay:true };
  }
  if (c.expectedRevision !== r.revision) fail('REVISION_CONFLICT');
  if (!int(r.revision + 1)) fail('REVISION_OVERFLOW');
  if (r.phase === 'SETTLED' || r.phase === 'RELEASED') fail('TERMINAL_RESERVATION');
  let next: Reservation = { ...r, revision:r.revision+1, receipts:{...r.receipts,[c.eventId]:payload} };
  let movements: Movement[] = [];
  switch (c.kind) {
    case 'dispatch':
      if (r.phase !== 'RESERVED' || c.nowMs >= r.expiresAtMs) fail('DISPATCH_NOT_ALLOWED');
      next = {...next, phase:'DISPATCHING', dispatchRef:c.dispatchRef}; break;
    case 'unknown':
      if (r.phase !== 'DISPATCHING' || r.dispatchRef !== c.dispatchRef) fail('UNKNOWN_NOT_ALLOWED');
      next = {...next, phase:'UNKNOWN'}; break;
    case 'settle':
      if (!['DISPATCHING','UNKNOWN'].includes(r.phase) || r.dispatchRef !== c.dispatchRef) fail('SETTLEMENT_NOT_ALLOWED');
      if (WALLET_METERS.some(m => meterValue(c.consumed,m) > meterValue(r.demand,m))) fail('SETTLEMENT_EXCEEDS_RESERVATION');
      movements = movement(r,c.consumed);
      next = {...next, phase:'SETTLED', consumed:{...c.consumed}}; break;
    case 'cancel': case 'expire':
      if (r.phase !== 'RESERVED' || (c.kind === 'expire' && c.nowMs < r.expiresAtMs)) fail('RELEASE_NOT_ALLOWED');
      movements = movement(r,zeroAmounts(r.demand)); next = {...next, phase:'RELEASED', consumed:zeroAmounts(r.demand)}; break;
  }
  return {reservation:next,movements,replay:false};
}
