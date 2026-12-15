/** Pure planning for Hub #522. Not a wallet store, permission check or spend grant.
 * Call only inside a future transaction with server-resolved scope and fresh lots.
 */
export const WALLET_METERS = ['messages', 'voiceReplies', 'sttSeconds', 'images', 'pdfPages'] as const;
export type Meter = typeof WALLET_METERS[number];
export type Amounts = Record<Meter, number>;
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
function validateAmounts(v: unknown): asserts v is Amounts {
  if (!record(v) || Object.keys(v).length !== WALLET_METERS.length ||
      WALLET_METERS.some(m => !Object.hasOwn(v, m) || !integer(v[m]))) fail('INVALID_METERS');
}
const rank = (kind: Lot['kind']) => kind === 'recurring' ? 0 : kind === 'trial' ? 1 : 2;
const compareId = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function planWalletAllocation(input: {
  walletId: string; appId: string; nowMs: number; lots: readonly Lot[]; demand: Amounts;
}): Allocation[] {
  if (!input || !id(input.walletId) || !id(input.appId) || !integer(input.nowMs) || !Array.isArray(input.lots)) fail('INVALID_SCOPE');
  validateAmounts(input.demand);
  if (input.demand.voiceReplies > input.demand.messages || !WALLET_METERS.some(m => input.demand[m] > 0)) fail('INVALID_DEMAND');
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
    let remaining = input.demand[meter];
    for (const lot of eligible) {
      if (!remaining) break;
      const quantity = Math.min(remaining, lot.available[meter]);
      if (quantity) allocations.push({ lotId: lot.id, meter, quantity });
      remaining -= quantity;
    }
    // All-or-nothing plan: no partial return, no mutation or IO.
    if (remaining) fail('INSUFFICIENT_' + meter);
  }
  return allocations;
}
