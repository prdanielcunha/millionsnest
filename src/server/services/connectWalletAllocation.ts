/** Pure planning for Hub #522. Not a wallet store, permission check or spend grant.
 * Call only inside a future transaction with server-resolved scope and fresh lots.
 */
export const LEGACY_WALLET_METERS = ['messages', 'voiceReplies', 'sttSeconds', 'images', 'pdfPages'] as const;
export const WALLET_METERS = [...LEGACY_WALLET_METERS,'reports'] as const;
export type Meter = typeof WALLET_METERS[number];
export type Amounts = Record<typeof LEGACY_WALLET_METERS[number], number> & {reports?:number};
export const amountMeters=(a:Readonly<Amounts>)=>Object.hasOwn(a,'reports')?WALLET_METERS:LEGACY_WALLET_METERS;
export const meterValue=(a:Readonly<Amounts>,m:Meter):number=>m==='reports'?(a.reports??0):a[m];
// Preserve exact historical five-meter fingerprints; new report-aware records bind all six.
export const amountFingerprint=(a:Readonly<Amounts>)=>amountMeters(a).map(m=>meterValue(a,m));
export const zeroAmounts=(a:Readonly<Amounts>):Amounts=>({messages:0,voiceReplies:0,sttSeconds:0,images:0,pdfPages:0,...(Object.hasOwn(a,'reports')?{reports:0}:{})});
export type Lot = Readonly<{
  id: string; walletId: string; eligibleAppIds: readonly string[];
  kind: 'recurring' | 'trial' | 'extra'; startsAtMs: number; expiresAtMs: number;
  available: Readonly<Amounts>;
}>;
export type Allocation = { lotId: string; meter: Meter; quantity: number };
const integer = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const id = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
function fail(code: string): never { throw new Error(code); }
export function validAmounts(v:unknown):v is Amounts {
  if(!record(v))return false;
  const meters=Object.hasOwn(v,'reports')?WALLET_METERS:LEGACY_WALLET_METERS;
  return Object.keys(v).length===meters.length&&meters.every(m=>Object.hasOwn(v,m)&&integer(v[m]));
}
function validateAmounts(v: unknown): asserts v is Amounts {if(!validAmounts(v))fail('INVALID_METERS');}
const rank = (kind: Lot['kind']) => kind === 'recurring' ? 0 : kind === 'trial' ? 1 : 2;
const compareId = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function planWalletAllocation(input: {
  walletId: string; appId: string; nowMs: number; lots: readonly Lot[]; demand: Amounts;
}): Allocation[] {
  if (!input || !id(input.walletId) || !id(input.appId) || !integer(input.nowMs) || !Array.isArray(input.lots)) fail('INVALID_SCOPE');
  validateAmounts(input.demand);
  if (input.demand.voiceReplies > input.demand.messages || !WALLET_METERS.some(m => meterValue(input.demand,m)>0)) fail('INVALID_DEMAND');
  const seen = new Set<string>();
  const eligible: Lot[] = [];
  for (const lot of input.lots) {
    if (!lot || !id(lot.id) || seen.has(lot.id) || lot.walletId !== input.walletId ||
        !['recurring', 'trial', 'extra'].includes(lot.kind) || !integer(lot.startsAtMs) ||
        !integer(lot.expiresAtMs) || lot.startsAtMs >= lot.expiresAtMs ||
        !Array.isArray(lot.eligibleAppIds) || !lot.eligibleAppIds.length || !lot.eligibleAppIds.every(id)) fail('INVALID_LOT');
    validateAmounts(lot.available);
    seen.add(lot.id);
    if (lot.startsAtMs <= input.nowMs && input.nowMs < lot.expiresAtMs && lot.eligibleAppIds.includes(input.appId)) eligible.push(lot);
  }
  eligible.sort((a,b) => rank(a.kind) - rank(b.kind) || a.expiresAtMs - b.expiresAtMs || compareId(a.id,b.id));
  const allocations: Allocation[] = [];
  for (const meter of WALLET_METERS) {
    let remaining = meterValue(input.demand,meter);
    for (const lot of eligible) {
      if (!remaining) break;
      const quantity = Math.min(remaining, meterValue(lot.available,meter));
      if (quantity) allocations.push({ lotId: lot.id, meter, quantity });
      remaining -= quantity;
    }
    // All-or-nothing plan: no partial return, no mutation or IO.
    if (remaining) fail('INSUFFICIENT_' + meter);
  }
  return allocations;
}
