/** Hub #522: pure lot accounting, NOT authorization or persistence.
 * All changes must be applied atomically with reservation/event receipts.
 * Retired units cannot become spendable again after expiration or revocation.
 */
import { WALLET_METERS, amountMeters, meterValue, validAmounts, zeroAmounts, type Lot, type Amounts, type Allocation } from './connectWalletAllocation.ts';
import type { Movement } from './connectReservationLifecycle.ts';
export type AccountedLot = Lot & Readonly<{
  granted: Readonly<Amounts>; reserved: Readonly<Amounts>;
  consumed: Readonly<Amounts>; retired: Readonly<Amounts>; revoked: boolean;
}>;
const valid = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const id = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(s);
function fail(code: string): never { throw new Error(code); }
function sum(a: number,b: number) { const n=a+b; if (!valid(n)) fail('LOT_OVERFLOW'); return n; }
function counts(a: unknown): asserts a is Amounts {
  if (!validAmounts(a)) fail('LOT_INVALID_COUNTS');
}
export function assertLotConservation(lot: AccountedLot): void {
  if (!lot || !id(lot.id) || !id(lot.walletId) || typeof lot.revoked !== 'boolean' ||
      !valid(lot.startsAtMs) || !valid(lot.expiresAtMs) || lot.startsAtMs >= lot.expiresAtMs ||
      !['recurring','trial','extra'].includes(lot.kind) || !Array.isArray(lot.eligibleAppIds) ||
      !lot.eligibleAppIds.length || !lot.eligibleAppIds.every(id)) fail('LOT_INVALID');
  for (const a of [lot.granted,lot.available,lot.reserved,lot.consumed,lot.retired]) {counts(a);if(Object.hasOwn(a,'reports')!==Object.hasOwn(lot.granted,'reports'))fail('LOT_INVALID_COUNTS');}
  for (const m of WALLET_METERS) {
    const total=sum(sum(meterValue(lot.available,m),meterValue(lot.reserved,m)),sum(meterValue(lot.consumed,m),meterValue(lot.retired,m)));
    if (total!==meterValue(lot.granted,m) || (lot.revoked && meterValue(lot.available,m)!==0)) fail('LOT_CONSERVATION');
  }
}
/** Scope/eligibility is a separate server decision. This validates the lot boundary only. */
export function retireUnavailable(lot: AccountedLot, nowMs: number, revoke = false): AccountedLot {
  assertLotConservation(lot);
  if (!valid(nowMs) || typeof revoke !== 'boolean') fail('LOT_INVALID_TIME');
  if (!revoke && !lot.revoked && nowMs < lot.expiresAtMs) return lot;
  const retired={...lot.retired};
  for (const m of amountMeters(lot.granted)) retired[m]=sum(meterValue(retired,m),meterValue(lot.available,m));
  const next={...lot,revoked:lot.revoked||revoke,available:zeroAmounts(lot.granted),retired};
  assertLotConservation(next); return next;
}
function batch<T extends Allocation>(input: readonly AccountedLot[],walletId:string,items:readonly T[],nowMs:number,
  apply:(lot:AccountedLot,a:T)=>AccountedLot): AccountedLot[] {
  if (!id(walletId) || !valid(nowMs) || !Array.isArray(input) || !Array.isArray(items)) fail('LOT_INVALID_BATCH');
  const lots = new Map<string,AccountedLot>(); const seen = new Set<string>();
  for (const lot of input) {
    assertLotConservation(lot);
    if (lot.walletId!==walletId || lots.has(lot.id)) fail('LOT_SCOPE_CONFLICT');
    lots.set(lot.id,lot);
  }
  for (const a of items) {
    if (!a || !id(a.lotId) || !WALLET_METERS.includes(a.meter) || !valid(a.quantity) || a.quantity===0) fail('LOT_INVALID_MOVEMENT');
    const key=a.lotId+':'+a.meter;
    if (seen.has(key)) fail('LOT_DUPLICATE_MOVEMENT'); seen.add(key);
    const lot=lots.get(a.lotId); if (!lot) fail('LOT_MISSING');
    const next=apply(retireUnavailable(lot,nowMs),a); assertLotConservation(next); lots.set(a.lotId,next);
  }
  return [...lots.values()];
}
export function reserveLotUnits(input: readonly AccountedLot[], walletId:string, appId:string, allocations:readonly Allocation[], nowMs:number) {
  if (!id(appId) || !allocations.length) fail('LOT_INVALID_BATCH');
  return batch(input,walletId,allocations,nowMs,(lot,a)=>{
    if (lot.revoked || nowMs < lot.startsAtMs || nowMs >= lot.expiresAtMs || !lot.eligibleAppIds.includes(appId)) fail('LOT_NOT_ELIGIBLE');
    const m=a.meter;
    if (meterValue(lot.available,m)<a.quantity) fail('LOT_INSUFFICIENT');
    return {...lot,available:{...lot.available,[m]:meterValue(lot.available,m)-a.quantity},reserved:{...lot.reserved,[m]:sum(meterValue(lot.reserved,m),a.quantity)}};
  });
}
/** Only call with movements from transitionReservation, once per accepted event. */
export function settleLotUnits(input: readonly AccountedLot[],walletId:string,movements:readonly Movement[],nowMs:number) {
  return batch(input,walletId,movements,nowMs,(lot,a)=>{
    const m=a.meter;
    if (!valid(a.consumed) || !valid(a.released) || sum(a.consumed,a.released)!==a.quantity || meterValue(lot.reserved,m)<a.quantity) fail('LOT_INVALID_SETTLEMENT');
    const retire=lot.revoked || nowMs>=lot.expiresAtMs;
    return {...lot,reserved:{...lot.reserved,[m]:meterValue(lot.reserved,m)-a.quantity},consumed:{...lot.consumed,[m]:sum(meterValue(lot.consumed,m),a.consumed)},
      available:{...lot.available,[m]:sum(meterValue(lot.available,m),retire?0:a.released)},retired:{...lot.retired,[m]:sum(meterValue(lot.retired,m),retire?a.released:0)}};
  });
}
