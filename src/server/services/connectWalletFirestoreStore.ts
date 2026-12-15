import { createHash } from 'node:crypto';
import type { Firestore, Transaction, DocumentSnapshot } from 'firebase-admin/firestore';
import { CONNECT_WALLET_ROOT } from './connectOrganizationUsageRead.ts';
import { WALLET_METERS, planWalletAllocation, type Amounts } from './connectWalletAllocation.ts';
import { assertLotConservation, reserveLotUnits, settleLotUnits, type AccountedLot } from './connectWalletAccounting.ts';
import { transitionReservation, type Reservation, type Command } from './connectReservationLifecycle.ts';
import { reserveCostBudget, settleCostBudget, type BudgetCounter, type BudgetHold, type CostEstimate, type CostOutcome } from './connectCostBudget.ts';

export const CONNECT_BUDGET_ROOT='connect_commercial_budgets';
type Scope={walletId:string;actorRef:string;appId:string};
type AdmissionRequest={idempotencyKey:string;correlationId:string;requestFingerprint:string;channel:'whatsapp'|'inapp';demand:Amounts;scope:Scope};
type Admission={scope:Scope;validUntilMs:number;policyVersion:string;budgetKeys:readonly string[];estimate:CostEstimate};
type Stored={schemaVersion:1;scope:Scope;fingerprint:string;channel:AdmissionRequest['channel'];policyVersion:string;reservation:Reservation;holds:BudgetHold[];costState:'pending'|'settled';actualCost?:number};
type EventCommand=Command extends infer C?C extends Command?Omit<C,'nowMs'>:never:never;
type ReconcileCommand={eventId:string;outcome:CostOutcome};
export type ConnectWalletStorePorts={
  // All ports are trusted server implementations; never accept admission
  // or evidence decisions from browser, model, or unsigned provider input.
  // Re-read canonical grants, spend capability and cost policy in this tx.
  admit(tx:Transaction,request:AdmissionRequest,nowMs:number):Promise<Admission|null>;
  // Dispatch MUST revalidate current domain/grant, reserved task and policy;
  // settlement/cancel must verify independent, correlated evidence. Historical
  // reconciliation must not require the original actor to remain a member.
  authorizeEvent(tx:Transaction,stored:Stored,command:EventCommand|ReconcileCommand,nowMs:number):Promise<boolean>;
  now():number;
  maxLots?:number;
  maxHoldMs?:number;
  // Omitted/false blocks every positive-cost reservation.
  allowPositiveCost?:boolean;
};
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const budgetId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(v);
const uint=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const same=(a:Scope,b:Scope)=>a.walletId===b.walletId&&a.actorRef===b.actorRef&&a.appId===b.appId;
const requireScope=(s:Scope)=>{if(!s||!id(s.walletId)||!id(s.actorRef)||!id(s.appId))throw Error('WALLET_SCOPE_INVALID');};
const eventLimit=32;

/** Server-only Firestore candidate. Actual canonical wallet lots, separate
 * budget docs, operation receipts and lot/budget writes share transactions.
 * WhatsApp package reservations only; in-app technical budgeting is separate.
 * Not a registered HTTP route. No provider, payment, grant or cost authorization
 * is implied by constructing this service. No callbacks perform external IO.
 */
export function createConnectWalletFirestoreStore(db:Firestore,ports:ConnectWalletStorePorts){
  const maxLots=ports.maxLots??100,maxHoldMs=ports.maxHoldMs??120000;
  if(!uint(maxLots)||maxLots<1||maxLots>100||!uint(maxHoldMs)||maxHoldMs<1||maxHoldMs>300000)throw Error('WALLET_STORE_POLICY');
  const wallet=(scope:Scope)=>db.collection(CONNECT_WALLET_ROOT).doc(scope.walletId);
  const operation=(scope:Scope,opId:string)=>wallet(scope).collection('operations').doc(opId);
  const budget=(key:string)=>db.collection(CONNECT_BUDGET_ROOT).doc(key);
  const clock=()=>{const t=ports.now();if(!uint(t))throw Error('WALLET_CLOCK_INVALID');return t;};
  const loadLot=(s:DocumentSnapshot,walletId:string)=>{
    const lot=s.data() as AccountedLot;assertLotConservation(lot);
    if(s.id!==lot.id||lot.walletId!==walletId)throw Error('WALLET_LOT_SCOPE');return lot;
  };
  const readCounters=async(tx:Transaction,keys:readonly string[])=>{
    if(!Array.isArray(keys)||keys.length<1||keys.length>12||keys.some(k=>!budgetId(k))||new Set(keys).size!==keys.length)throw Error('WALLET_BUDGET_KEYS');
    return Promise.all(keys.map(async k=>{const s=await tx.get(budget(k));const c=s.data() as BudgetCounter;
      if(!c||c.key!==k)throw Error('WALLET_BUDGET_MISSING');return c;}));
  };
  const loadStored=(s:DocumentSnapshot,scope:Scope,opId:string)=>{
    const stored=s.data() as Stored;
    if(!stored||stored.schemaVersion!==1||!same(stored.scope,scope)||stored.reservation.operationId!==opId||
      stored.reservation.walletId!==scope.walletId||stored.reservation.appId!==scope.appId||
      !['pending','settled'].includes(stored.costState)||!Array.isArray(stored.holds)||stored.holds.length<1)
      throw Error('WALLET_OPERATION_SCOPE');
    return stored;
  };
  const readOperationLots=async(tx:Transaction,scope:Scope,r:Reservation)=>{
    const ids=[...new Set(r.allocations.map(a=>a.lotId))];
    if(ids.length>maxLots||ids.some(k=>!id(k)))throw Error('WALLET_LOT_BOUND');
    return Promise.all(ids.map(async k=>loadLot(await tx.get(wallet(scope).collection('lots').doc(k)),scope.walletId)));
  };
  async function reserve(request:AdmissionRequest){
    requireScope(request.scope);
    if(!id(request.idempotencyKey)||!id(request.correlationId)||!/^([a-f0-9]{64})$/.test(request.requestFingerprint)||
      request.channel!=='whatsapp'||!request.demand||
      Object.keys(request.demand).length!==WALLET_METERS.length||WALLET_METERS.some(k=>!uint(request.demand[k]))||
      request.demand.voiceReplies>request.demand.messages||!WALLET_METERS.some(k=>request.demand[k]>0))throw Error('WALLET_REQUEST_INVALID');
    const scope={...request.scope};
    const operationId=hash([1,scope.walletId,scope.actorRef,scope.appId,request.idempotencyKey]);
    const fingerprint=hash([request.requestFingerprint,request.correlationId,request.channel,...WALLET_METERS.map(m=>request.demand[m])]);
    return db.runTransaction(async tx=>{
      const nowMs=clock();
      const admission=await ports.admit(tx,request,nowMs);
      if(!admission||!same(admission.scope,scope)||!id(admission.policyVersion)||!uint(admission.validUntilMs)||admission.validUntilMs<=nowMs)
        throw Error('WALLET_ADMISSION_DENIED');
      const ref=operation(scope,operationId);
      const [previous,w]=await Promise.all([tx.get(ref),tx.get(wallet(scope))]);
      if(!w.exists||w.data()?.status!=='active'||!uint(w.data()?.expiresAtMs)||w.data()!.expiresAtMs<=nowMs||!Array.isArray(w.data()?.eligibleAppIds)||!w.data()?.eligibleAppIds.includes(scope.appId))throw Error('WALLET_INACTIVE');
      if(previous.exists){
        const stored=loadStored(previous,scope,operationId);
        if(stored.fingerprint!==fingerprint)throw Error('RESERVE_CONFLICT');
        return {created:false,reservation:stored.reservation};
      }
      const snap=await tx.get(wallet(scope).collection('lots').limit(maxLots+1));
      if(snap.size>maxLots)throw Error('WALLET_LOT_BOUND');
      const lots=snap.docs.map(s=>loadLot(s,scope.walletId));
      const allocations=planWalletAllocation({walletId:scope.walletId,appId:scope.appId,nowMs,lots,demand:request.demand});
      const next=reserveLotUnits(lots,scope.walletId,scope.appId,allocations,nowMs);
      const counters=await readCounters(tx,admission.budgetKeys);
      const cost=reserveCostBudget({channel:request.channel,counters,requiredKeys:admission.budgetKeys,estimate:admission.estimate,allowPositiveCost:ports.allowPositiveCost===true});
      const allocated=new Set(allocations.map(a=>a.lotId));
      const expiresAtMs=Math.min(admission.validUntilMs,w.data()!.expiresAtMs,nowMs+maxHoldMs,...lots.filter(l=>allocated.has(l.id)).map(l=>l.expiresAtMs));
      if(!uint(expiresAtMs)||expiresAtMs<=nowMs)throw Error('WALLET_HOLD_EXPIRED');
      const reservation:Reservation={operationId,walletId:scope.walletId,appId:scope.appId,correlationId:request.correlationId,expiresAtMs,demand:{...request.demand},allocations,phase:'RESERVED',revision:0,receipts:{}};
      const stored:Stored={schemaVersion:1,scope,fingerprint,channel:request.channel,policyVersion:admission.policyVersion,reservation,holds:cost.holds,costState:'pending'};
      for(const l of next)if(allocated.has(l.id))tx.set(wallet(scope).collection('lots').doc(l.id),l);
      for(const c of cost.counters)tx.set(budget(c.key),c);
      tx.create(ref,stored);
      tx.create(ref.collection('events').doc('reserve'),{kind:'reserve',atMs:nowMs,fingerprint,allocations});
      return {created:true,reservation};
    });
  }
  async function apply(scope:Scope,opId:string,command:EventCommand){
    requireScope(scope);if(!id(opId)||!id(command.eventId)||command.eventId==='reserve')throw Error('WALLET_EVENT_INVALID');
    return db.runTransaction(async tx=>{
      const nowMs=clock(),ref=operation(scope,opId),stored=loadStored(await tx.get(ref),scope,opId);
      if(!await ports.authorizeEvent(tx,stored,command,nowMs))throw Error('WALLET_EVENT_DENIED');
      const result=transitionReservation(stored.reservation,{...command,nowMs} as Command);
      if(result.replay)return {replay:true,reservation:result.reservation};
      if(Object.keys(result.reservation.receipts).length>eventLimit)throw Error('WALLET_EVENT_BOUND');
      const lots=await readOperationLots(tx,scope,stored.reservation);
      if(command.kind==='dispatch'){
        const w=await tx.get(wallet(scope));
        if(!w.exists||w.data()?.status!=='active'||!uint(w.data()?.expiresAtMs)||w.data()!.expiresAtMs<=nowMs||!Array.isArray(w.data()?.eligibleAppIds)||!w.data()?.eligibleAppIds.includes(scope.appId)||
          lots.some(l=>l.revoked||l.startsAtMs>nowMs||l.expiresAtMs<=nowMs||!l.eligibleAppIds.includes(scope.appId)))throw Error('WALLET_DISPATCH_REVOKED');
        if(ports.allowPositiveCost!==true&&stored.holds.some(h=>h.ceiling>0))throw Error('BUDGET_POSITIVE_COST_DISABLED');
        const counters=await readCounters(tx,stored.holds.map(h=>h.key));
        // Keep technical holds until separately authenticated cost evidence.
        settleCostBudget({counters,holds:stored.holds,outcome:{known:false}});
        if(counters.some(c=>c.reserved+c.incurred>c.limit))throw Error('WALLET_BUDGET_OVERRUN');
      }
      const next=settleLotUnits(lots,scope.walletId,result.movements,nowMs);
      const moved=new Set(result.movements.map(m=>m.lotId));
      for(const l of next)if(moved.has(l.id))tx.set(wallet(scope).collection('lots').doc(l.id),l);
      tx.update(ref,{reservation:result.reservation});
      tx.create(ref.collection('events').doc('state_'+command.eventId),{kind:command.kind,atMs:nowMs,revision:result.reservation.revision,movements:result.movements});
      return {replay:false,reservation:result.reservation};
    });
  }
  async function reconcileCost(scope:Scope,opId:string,command:ReconcileCommand){
    requireScope(scope);if(!id(opId)||!id(command.eventId))throw Error('WALLET_EVENT_INVALID');
    return db.runTransaction(async tx=>{
      const nowMs=clock(),ref=operation(scope,opId),stored=loadStored(await tx.get(ref),scope,opId);
      if(!await ports.authorizeEvent(tx,stored,command,nowMs))throw Error('WALLET_EVENT_DENIED');
      if(!['SETTLED','RELEASED'].includes(stored.reservation.phase))throw Error('WALLET_COST_NOT_FINAL');
      if(stored.costState==='settled'){
        if(!command.outcome.known||command.outcome.incurred!==stored.actualCost)throw Error('COST_EVENT_CONFLICT');
        return {pending:false,replay:true,overrunKeys:[] as string[]};
      }
      const counters=await readCounters(tx,stored.holds.map(h=>h.key));
      const cost=settleCostBudget({counters,holds:stored.holds,outcome:command.outcome});
      if(cost.pending)return {pending:true,replay:false,overrunKeys:[] as string[]};
      if(!command.outcome.known)throw Error('WALLET_COST_UNKNOWN');
      for(const c of cost.counters)tx.set(budget(c.key),c);
      tx.update(ref,{costState:'settled',actualCost:command.outcome.incurred});
      tx.create(ref.collection('events').doc('cost_'+command.eventId),{kind:'cost',atMs:nowMs,incurred:command.outcome.incurred,overrunKeys:cost.overrunKeys});
      return {pending:false,replay:false,overrunKeys:cost.overrunKeys};
    });
  }
  return {reserve,apply,reconcileCost};
}
