import { buildConnectUsageHistory } from './connectUsageHistory.ts';
import { buildConnectUsageSnapshot, type UsageScope } from './connectUsageSnapshot.ts';
import type { AccountedLot } from './connectWalletAccounting.ts';

type HolderSelector = {kind:'organization'|'household'|'personal';ref:string};
type Selection = {appId:string;holder:HolderSelector};
type RequestLike = {headers:{authorization?:string|string[]};body?:unknown};
type ResponseLike = {setHeader(name:string,value:string):void;status(code:number):ResponseLike;json(body:unknown):unknown};
type ReadResult = {kind:'denied'} | {kind:'authorized';scope:UsageScope;lots:readonly AccountedLot[];complete:boolean;validUntilMs:number};
export type UsageReadDependencies = {
  // Production adapter must verify revocation and token audience; not decode-only.
  verifyIdToken(token:string):Promise<{uid:string;auth_time?:number}>;
  // Single canonical, consistent server-side read: revalidate actor, holder,
  // commercial read capability, contract/app eligibility and domain membership.
  // Resolve wallet and opaque actor reference inside that boundary. Selection is
  // only a hint. Never grant based on organization membership alone.
  readAuthorizedLots(input:{uid:string;authTimeSeconds?:number;selection:Selection;nowMs:number;maxLots:number}):Promise<ReadResult>;
  now():number;
  maxLots:number;
  maxSnapshotAgeMs:number;
};
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function parseSelection(value:unknown):Selection|null {
  if(!record(value)||Object.keys(value).length!==2||!id(value.appId)||!record(value.holder)||
    Object.keys(value.holder).length!==2||!id(value.holder.ref)||
    typeof value.holder.kind!=='string'||!['organization','household','personal'].includes(value.holder.kind))return null;
  if(value.appId==='nestbalance'&&value.holder.kind==='organization')return null;
  if(value.appId==='nestfinance'&&value.holder.kind!=='organization')return null;
  return {appId:value.appId,holder:{kind:value.holder.kind as HolderSelector['kind'],ref:value.holder.ref}};
}
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
/** Disabled-by-composition handler candidate. No route registration, credentials,
 * database schema or fallback identity. No data reads until token verified.
 * Does not implement the mandatory canonical read port or grant permission.
 */
export async function handleConnectUsageRead(req:RequestLike,res:ResponseLike,deps:UsageReadDependencies,mode:'snapshot'|'scope'|'history'='snapshot'):Promise<unknown>{
  for(const [k,v] of [['Cache-Control','no-store, private'],['Pragma','no-cache'],['Expires','0'],['Surrogate-Control','no-store']])res.setHeader(k,v);
  const error=(status:number,code:string)=>res.status(status).json({success:false,code});
  const auth=req.headers.authorization;
  if(typeof auth!=='string'||auth.length>16384||!/^Bearer [^\s]+$/i.test(auth))return error(401,'UNAUTHORIZED');
  const page=mode==='history'&&record(req.body)?req.body:null;
  if(mode==='history'&&(!page||Object.keys(page).length!==3||!Object.hasOwn(page,'selection')||!Object.hasOwn(page,'cursor')||!Object.hasOwn(page,'limit')||typeof page.limit!=='number'||!Number.isSafeInteger(page.limit)||page.limit<1||page.limit>20||(page.cursor!==null&&(typeof page.cursor!=='string'||!/^[A-Za-z0-9_-]{1,350}$/.test(page.cursor)))))return error(400,'INVALID_USAGE_HISTORY_PAGE');
  const selection=parseSelection(mode==='history'?page?.selection:req.body);
  if(!selection)return error(400,'INVALID_USAGE_SELECTION');
  let uid:string;let authTimeSeconds:number|undefined;
  try{const verified=await deps.verifyIdToken(auth.slice(7));uid=verified.uid;authTimeSeconds=verified.auth_time;if(typeof uid!=='string'||!uid.trim()||uid.length>256)throw Error('identity');}
  catch{return error(401,'UNAUTHORIZED');}
  try{
    if(!positive(deps.maxLots)||!positive(deps.maxSnapshotAgeMs))throw Error('policy');
    const nowMs=deps.now();
    const read=await deps.readAuthorizedLots({uid,selection,nowMs,maxLots:deps.maxLots,...(authTimeSeconds===undefined?{}:{authTimeSeconds})});
    if(read.kind==='denied')return error(403,'USAGE_ACCESS_DENIED');
    if(read.kind!=='authorized'||read.scope.appId!==selection.appId)throw Error('scope');
    const finishedMs=deps.now();
    if(!Number.isSafeInteger(finishedMs)||finishedMs<nowMs)throw Error('time');
    const snapshot=buildConnectUsageSnapshot({scope:read.scope,lots:read.lots,complete:read.complete,nowMs,
      validUntilMs:Math.min(read.validUntilMs,nowMs+deps.maxSnapshotAgeMs),maxLots:deps.maxLots});
    if(finishedMs>=snapshot.validUntilMs)throw Error('expired');
    if(mode==='history'&&page){
      const history=buildConnectUsageHistory({scope:read.scope,lots:read.lots,complete:read.complete,nowMs,validUntilMs:snapshot.validUntilMs,maxLots:deps.maxLots,limit:page.limit as number,cursor:page.cursor as string|null});
      if(deps.now()>=history.validUntilMs)return error(503,'USAGE_UNAVAILABLE');
      return res.status(200).json({success:true,history});
    }
    if(mode==='scope')return res.status(200).json({success:true,selection,scope:snapshot.scope,validUntilMs:snapshot.validUntilMs});
    return res.status(200).json({success:true,snapshot});
  }catch{return error(503,'USAGE_UNAVAILABLE');}
}
