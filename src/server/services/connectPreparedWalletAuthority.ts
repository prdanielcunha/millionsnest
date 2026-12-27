import { createHash } from 'node:crypto';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import type { UsageReadDependencies } from './connectUsageReadHandler.ts';
import { resolveConnectCommercialAuthority } from './connectOrganizationUsageRead.ts';
import type { ConnectWalletStorePorts } from './connectWalletFirestoreStore.ts';
import { amountFingerprint, validAmounts } from './connectWalletAllocation.ts';

export const CONNECT_PREPARED_TASK_ROOT='connect_commercial_prepared_tasks';
export const CONNECT_EVIDENCE_ROOT='connect_commercial_operation_evidence';
export const CONNECT_POLICY_ROOT='connect_commercial_policies';
type Request=Parameters<ConnectWalletStorePorts['admit']>[1];
type Stored=Parameters<ConnectWalletStorePorts['authorizeEvent']>[1];
type Event=Parameters<ConnectWalletStorePorts['authorizeEvent']>[2];
type Identity=Pick<Parameters<UsageReadDependencies['readAuthorizedLots']>[0],'uid'|'selection'|'authTimeSeconds'>;
type Policy={allowOrganization:boolean;allowNestBalance:boolean};
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const uint=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const preparedOperationId=(r:Request)=>hash([1,r.scope.walletId,r.scope.actorRef,r.scope.appId,r.idempotencyKey]);
const fingerprint=(r:Request)=>hash([r.requestFingerprint,r.correlationId,r.channel,...amountFingerprint(r.demand)]);
const sameScope=(a:any,b:Request['scope'])=>a?.walletId===b.walletId&&a?.actorRef===b.actorRef&&a?.appId===b.appId;
const sameSelection=(a:any,b:Identity['selection'])=>a?.appId===b.appId&&a?.holder?.kind===b.holder.kind&&a?.holder?.ref===b.holder.ref;
export function connectOperationEvidenceKey(operationId:string,eventId:string){return hash([1,operationId,eventId]);}
export function connectOperationEvidenceFingerprint(event:Event){
  if('kind' in event){
    if(event.kind==='settle'){if(!validAmounts(event.consumed))throw Error('INVALID_METERS');return hash([event.kind,event.eventId,event.expectedRevision,event.dispatchRef,...amountFingerprint(event.consumed)]);}
    if(event.kind==='dispatch'||event.kind==='unknown')return hash([event.kind,event.eventId,event.expectedRevision,event.dispatchRef]);
    return hash([event.kind,event.eventId,event.expectedRevision]);
  }
  return hash(['cost',event.eventId,event.outcome.known,event.outcome.known?event.outcome.incurred:null]);
}

/** Server-side adapter to the existing transactional wallet store.
 * Identity MUST come from a verified token/grant, never a request body.
 * Task and evidence records MUST be written by authenticated Hub/Connect
 * service ingestion; no writer or public route is installed here. Exact
 * task/policy/evidence reads replace synthetic authorization callbacks.
 * Default disabled; does not authorize a provider call on its own.
 */
export function createConnectPreparedWalletPorts(db:Firestore,options:{enabled:boolean;identity:Identity;policy:Policy;now:()=>number}):ConnectWalletStorePorts{
  const identity={...options.identity,selection:{...options.identity.selection,holder:{...options.identity.selection.holder}}};
  const domainPolicy={...options.policy};
  const validTime=(v:unknown,now:number)=>uint(v)&&v>now;
  const readTask=async(tx:Transaction,operationId:string)=> (await tx.get(db.collection(CONNECT_PREPARED_TASK_ROOT).doc(operationId))).data();
  const resolve=async(tx:Transaction,scope:Request['scope'],nowMs:number)=>{
    const authority=await resolveConnectCommercialAuthority(db,tx,{...identity,nowMs,maxLots:100},domainPolicy,'spend');
    return authority.kind==='authorized'&&sameScope(authority.scope,scope)?authority:null;
  };
  const activePolicy=async(tx:Transaction,version:unknown,nowMs:number)=>{
    if(!id(version))return null;
    const p=(await tx.get(db.collection(CONNECT_POLICY_ROOT).doc(version))).data();
    return p?.schemaVersion===1&&p.status==='active'&&p.version===version&&validTime(p.expiresAtMs,nowMs)?p:null;
  };
  const taskMatches=(task:any,operationId:string,scope:Request['scope'],correlationId:string,fp:string)=>task?.schemaVersion===1&&task.status==='prepared'&&
    task.operationId===operationId&&task.uid===identity.uid&&sameSelection(task.selection,identity.selection)&&sameScope(task.scope,scope)&&
    task.correlationId===correlationId&&task.fingerprint===fp;
  return {
    now:options.now,
    allowPositiveCost:false,
    async admit(tx,request,nowMs){
      if(options.enabled!==true||request.channel!=='whatsapp')return null;
      const authority=await resolve(tx,request.scope,nowMs);
      if(!authority)return null;
      const operationId=preparedOperationId(request),task=await readTask(tx,operationId);
      if(!taskMatches(task,operationId,request.scope,request.correlationId,fingerprint(request))||!validTime(task?.expiresAtMs,nowMs)||
        !Array.isArray(task?.budgetKeys)||task.budgetKeys.length!==6||new Set(task.budgetKeys).size!==6||
        task.budgetKeys.some((k:unknown)=>typeof k!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(k))||
        task.costKnown!==true||task.costCeiling!==0)return null;
      const p=await activePolicy(tx,task.policyVersion,nowMs);
      if(!p||p.allowZeroCost!==true)return null;
      return {scope:authority.scope,validUntilMs:Math.min(authority.validUntilMs,task.expiresAtMs,p.expiresAtMs),policyVersion:task.policyVersion,budgetKeys:task.budgetKeys,estimate:{known:true,ceiling:0}};
    },
    async authorizeEvent(tx,stored:Stored,event:Event,nowMs){
      if(options.enabled!==true)return false;
      const r=stored.reservation;
      if(!id(event.eventId)||!id(r.operationId))return false;
      // Only an independently authenticated ingestion worker may write the
      // evidence. Never infer final delivery from provider acceptance alone.
      const evidence=(await tx.get(db.collection(CONNECT_EVIDENCE_ROOT).doc(connectOperationEvidenceKey(r.operationId,event.eventId)))).data();
      if(!evidence||evidence.schemaVersion!==1||evidence.status!=='verified'||evidence.operationId!==r.operationId||
        evidence.eventId!==event.eventId||evidence.correlationId!==r.correlationId||!sameScope(evidence.scope,stored.scope)||
        evidence.fingerprint!==connectOperationEvidenceFingerprint(event))return false;
      if('kind' in event&&event.kind==='dispatch'){
        if(!await resolve(tx,stored.scope,nowMs))return false;
        const task=await readTask(tx,r.operationId);
        if(!taskMatches(task,r.operationId,stored.scope,r.correlationId,stored.fingerprint)||
          !validTime(task?.expiresAtMs,nowMs)||task?.policyVersion!==stored.policyVersion||task?.costKnown!==true||task?.costCeiling!==0||
          !Array.isArray(task.budgetKeys)||task.budgetKeys.length!==stored.holds.length||
          task.budgetKeys.some((k:unknown,i:number)=>k!==stored.holds[i].key))return false;
        const p=await activePolicy(tx,stored.policyVersion,nowMs);
        return p?.allowZeroCost===true;
      }
      // Historical verified receipts can be reconciled after grant revocation,
      // but remain bound to the original trusted task identity and selector.
      const historical=await readTask(tx,r.operationId);
      return historical?.schemaVersion===1&&historical.operationId===r.operationId&&historical.uid===identity.uid&&
        sameSelection(historical.selection,identity.selection)&&sameScope(historical.scope,stored.scope)&&
        historical.correlationId===r.correlationId&&historical.fingerprint===stored.fingerprint;
    },
  };
}
