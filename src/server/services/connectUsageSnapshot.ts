import { LEGACY_WALLET_METERS, meterValue, type Meter } from './connectWalletAllocation.ts';
import { assertLotConservation, type AccountedLot } from './connectWalletAccounting.ts';

/** Candidate v1 read projection shared with Connect PR #469.
 * Caller must resolve and authorize wallet/actor/app and read a complete,
 * consistent bounded lot set from Hub storage; no auth or persistence here.
 * The projection is informational, never a reservation or permission to send.
 */
export type UsageScope = Readonly<{walletId:string;actorRef:string;appId:string}>;
export type UsageCounts = {granted:number;available:number;reserved:number;consumed:number;retired:number};
export type UsageSnapshot = {
  schemaVersion:1;scope:UsageScope;asOfMs:number;validUntilMs:number;
  meters:Record<Exclude<Meter,'reports'>,UsageCounts>;
  // Additive field: old clients still validate the exact five legacy meters.
  reportUsage?:UsageCounts;
};
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const timestamp=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=8_640_000_000_000_000;
const counts=['granted','available','reserved','consumed','retired'] as const;
const empty=():UsageCounts=>({granted:0,available:0,reserved:0,consumed:0,retired:0});
function fail(code:string):never {throw new Error(code);}
export function buildConnectUsageSnapshot(input:{
  scope:UsageScope;lots:readonly AccountedLot[];complete:boolean;
  nowMs:number;validUntilMs:number;maxLots:number;
}):UsageSnapshot {
  if(!input||!input.scope||!id(input.scope.walletId)||!id(input.scope.actorRef)||!id(input.scope.appId)||
    input.complete!==true||!timestamp(input.nowMs)||!timestamp(input.validUntilMs)||
    input.validUntilMs<=input.nowMs||!Number.isSafeInteger(input.maxLots)||input.maxLots<1||
    !Array.isArray(input.lots)||input.lots.length>input.maxLots)fail('USAGE_SNAPSHOT_UNAVAILABLE');
  const {scope,nowMs}=input;
  let validUntilMs=input.validUntilMs;
  const meters=Object.fromEntries(LEGACY_WALLET_METERS.map(m=>[m,empty()])) as UsageSnapshot['meters'];
  const reportUsage=empty();let hasReports=false;
  const seen=new Set<string>();
  for(const lot of input.lots){
    assertLotConservation(lot);
    if(lot.walletId!==scope.walletId||seen.has(lot.id))fail('USAGE_SNAPSHOT_SCOPE_CONFLICT');
    seen.add(lot.id);
    if(!timestamp(lot.startsAtMs)||!timestamp(lot.expiresAtMs))fail('USAGE_SNAPSHOT_INVALID_LOT_TIME');
    if(!lot.eligibleAppIds.includes(scope.appId)||lot.expiresAtMs<=nowMs)continue;
    // Current eligible lot window only. Historical/expired lots belong in history.
    // A future grant becomes visible at its start; never cache across that boundary.
    if(lot.startsAtMs>nowMs){validUntilMs=Math.min(validUntilMs,lot.startsAtMs);continue;}
    validUntilMs=Math.min(validUntilMs,lot.expiresAtMs);
    // Active revoked lots remain visible as retired/pending, never spendable.
    if(Object.hasOwn(lot.granted,'reports')){hasReports=true;for(const k of counts){const n=reportUsage[k]+meterValue(lot[k],'reports');if(!Number.isSafeInteger(n))fail('USAGE_SNAPSHOT_OVERFLOW');reportUsage[k]=n;}}
    for(const m of LEGACY_WALLET_METERS)for(const k of counts){
      const n=meters[m][k]+lot[k][m];
      if(!Number.isSafeInteger(n))fail('USAGE_SNAPSHOT_OVERFLOW');
      meters[m][k]=n;
    }
  }
  return {schemaVersion:1,scope:{walletId:scope.walletId,actorRef:scope.actorRef,appId:scope.appId},asOfMs:nowMs,validUntilMs,meters,...(hasReports?{reportUsage}:{})};
}
