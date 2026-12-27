import {createHash} from 'node:crypto';
import {assertLotConservation,retireUnavailable,type AccountedLot} from './connectWalletAccounting.ts';
import {WALLET_METERS,meterValue,type Meter} from './connectWalletAllocation.ts';
import type {UsageScope,UsageCounts} from './connectUsageSnapshot.ts';

const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const uint=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
type Row={kind:AccountedLot['kind'];status:'active'|'scheduled'|'expired'|'revoked';startsAtMs:number;expiresAtMs:number;meters:Partial<Record<Meter,UsageCounts>>};
type Cursor={scopeHash:string;startsAtMs:number;key:string};
function parseCursor(raw:string|null,scopeHash:string):Cursor|null{
 if(raw===null)return null;
 if(!/^[A-Za-z0-9_-]{1,350}$/.test(raw))throw Error('USAGE_HISTORY_CURSOR');
 const value=JSON.parse(Buffer.from(raw,'base64url').toString('utf8')) as Cursor;
 if(!value||Object.keys(value).length!==3||value.scopeHash!==scopeHash||!uint(value.startsAtMs)||!/^[a-f0-9]{64}$/.test(value.key))throw Error('USAGE_HISTORY_CURSOR');
 return value;
}
/** History of canonical credit lots, not individual message events. No
 * provider text, phone, payment data, internal lot ID or technical cost.
 * All eligible lots are read in the same authorized bounded transaction.
 * Page order is stable; values reflect the current read, not a frozen ledger. */
export function buildConnectUsageHistory(input:{scope:UsageScope;lots:readonly AccountedLot[];complete:boolean;nowMs:number;validUntilMs:number;maxLots:number;limit:number;cursor:string|null}){
 if(!input.complete||!uint(input.nowMs)||!uint(input.validUntilMs)||input.validUntilMs<=input.nowMs||!uint(input.maxLots)||input.maxLots<1||input.maxLots>500||!Array.isArray(input.lots)||input.lots.length>input.maxLots||!uint(input.limit)||input.limit<1||input.limit>20)throw Error('USAGE_HISTORY_INVALID');
 const {scope,nowMs}=input;
 const scopeHash=digest([1,scope.walletId,scope.actorRef,scope.appId]);
 const cursor=parseCursor(input.cursor,scopeHash),seen=new Set<string>();
 const entries:{key:string;row:Row}[]=[];
 for(const stored of input.lots){
  assertLotConservation(stored);
  if(stored.walletId!==scope.walletId||seen.has(stored.id))throw Error('USAGE_HISTORY_SCOPE');
  seen.add(stored.id);
  if(!stored.eligibleAppIds.includes(scope.appId))continue;
  const lot=retireUnavailable(stored,nowMs);
  const status=lot.revoked?'revoked':lot.expiresAtMs<=nowMs?'expired':lot.startsAtMs>nowMs?'scheduled':'active';
  const meters:Row['meters']={};
  for(const m of WALLET_METERS){
   if(m==='reports'&&!Object.hasOwn(lot.granted,m))continue;
   meters[m]={granted:meterValue(lot.granted,m),available:meterValue(lot.available,m),reserved:meterValue(lot.reserved,m),consumed:meterValue(lot.consumed,m),retired:meterValue(lot.retired,m)};
  }
  entries.push({key:digest([scopeHash,lot.id]),row:{kind:lot.kind,status,startsAtMs:lot.startsAtMs,expiresAtMs:lot.expiresAtMs,meters}});
 }
 entries.sort((a,b)=>b.row.startsAtMs-a.row.startsAtMs||a.key.localeCompare(b.key));
 const remaining=cursor?entries.filter(e=>e.row.startsAtMs<cursor.startsAtMs||e.row.startsAtMs===cursor.startsAtMs&&e.key>cursor.key):entries;
 const page=remaining.slice(0,input.limit),last=page.at(-1);
 const nextCursor=remaining.length>page.length&&last?Buffer.from(JSON.stringify({scopeHash,startsAtMs:last.row.startsAtMs,key:last.key})).toString('base64url'):null;
 return {schemaVersion:1,scope:{...scope},asOfMs:nowMs,validUntilMs:input.validUntilMs,kind:'credit_lots' as const,rows:page.map(e=>e.row),nextCursor};
}
