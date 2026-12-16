import {createHash} from 'node:crypto';
import Stripe from 'stripe';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {calculateConnectPackageQuote,type ConnectQuoteCatalog} from './connectPackageQuote.ts';
import {reviewConnectCatalogEconomics} from './connectPackageEconomics.ts';
import {validAmounts,amountFingerprint,zeroAmounts,type Amounts} from './connectWalletAllocation.ts';
import {assertLotConservation,type AccountedLot} from './connectWalletAccounting.ts';

type Quote=ReturnType<typeof calculateConnectPackageQuote>;
type Session={id:string;livemode:boolean;mode:string|null;currency:string|null;amount_total:number|null;payment_status:string;status:string|null;url:string|null;client_reference_id:string|null;metadata:Record<string,string>|null};
type CheckoutOrder={schemaVersion:1;mode:'sandbox';actorUid:string;orderId:string;fingerprint:string;createdAtMs:number;expiresAtMs:number;quote:Quote;reportUnits:number;providerSessionId?:string};
export type SandboxCheckoutPort={create(order:CheckoutOrder):Promise<Session>;retrieve(id:string):Promise<Session>};
const fail=(code:string):never=>{throw Error(code);};
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const uint=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const sessionId=(v:unknown):v is string=>typeof v==='string'&&/^cs_test_[A-Za-z0-9]{1,200}$/.test(v);
const uidAllowed=(u:any,canManage:(r:string)=>boolean)=>!!u&&u.disabled!==true&&
 !['inactive','suspended','disabled','removed','revoked','archived','deleted'].includes(String(u.status??'').toLowerCase())&&typeof u.systemRole==='string'&&canManage(u.systemRole);

/** Dedicated test-key adapter. Never fall back to the Hub's ordinary Stripe
 * credentials. No customer, subscription, live payment or production grant. */
export function createStripeSandboxCheckoutPort(testKey:string,returnOrigin:string):SandboxCheckoutPort{
 if(!/^sk_test_[A-Za-z0-9_]+$/.test(testKey))fail('CONNECT_SANDBOX_DISABLED');
 let origin:URL;try{origin=new URL(returnOrigin);}catch{return fail('CONNECT_SANDBOX_DISABLED');}
 if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)
  fail('CONNECT_SANDBOX_DISABLED');
 const stripe=new Stripe(testKey,{timeout:10000,maxNetworkRetries:1});
 return {
  async create(o){
   return stripe.checkout.sessions.create({mode:'payment',payment_method_types:['card'],
    line_items:o.quote.items.map(i=>({quantity:i.quantity,price_data:{currency:'brl',unit_amount:i.unitPriceInCents,product_data:{name:'TESTE Connect '+i.packageId}}})),
    client_reference_id:o.orderId,metadata:{connect_sandbox:'1',order_id:o.orderId,fingerprint:o.fingerprint},
    expires_at:Math.floor(o.expiresAtMs/1000),
    success_url:origin.origin+'/admin/ecosystem?connectSandbox='+o.orderId,
    cancel_url:origin.origin+'/admin/ecosystem?connectSandbox='+o.orderId,
   },{idempotencyKey:'connect-sandbox-'+o.orderId});
  },
  async retrieve(value){if(!sessionId(value))fail('CONNECT_SANDBOX_PROVIDER_MISMATCH');return stripe.checkout.sessions.retrieve(value);},
 };
}
function verifiedSession(o:CheckoutOrder,s:Session){
 if(!s||!sessionId(s.id)||s.livemode!==false||s.mode!=='payment'||s.currency!=='brl'||
  s.amount_total!==o.quote.totalInCents||s.client_reference_id!==o.orderId||s.metadata?.connect_sandbox!=='1'||
  s.metadata.order_id!==o.orderId||s.metadata.fingerprint!==o.fingerprint||
  (o.providerSessionId&&o.providerSessionId!==s.id))fail('CONNECT_SANDBOX_PROVIDER_MISMATCH');
 let checkoutUrl:string|null=null;
 if(s.status==='open'&&s.url){
  const u=new URL(s.url);
  if(u.protocol!=='https:'||u.hostname!=='checkout.stripe.com'||u.username||u.password||u.port||!u.pathname.includes(s.id))
   fail('CONNECT_SANDBOX_PROVIDER_MISMATCH');
  checkoutUrl=u.toString();
 }
 const paid=s.status==='complete'&&s.payment_status==='paid';
 return {orderId:o.orderId,sessionId:s.id,checkoutUrl,status:paid?'test_paid':s.status==='expired'?'expired':'pending',
  totalInCents:o.quote.totalInCents,reportUnits:o.reportUnits,grants:o.quote.grants,sandbox:true as const,
  realCreditsIssued:false as const,commercialActivationAllowed:false as const};
}

/** Admin-only isolated proof of the checkout -> server verification path.
 * Draft is used as a sandbox-only price snapshot, never published. No holder,
 * wallet, payment approval, or real credits are created by this service.
 * Idempotent order identity is scoped to verified administrator and request.
 */
export function createConnectSandboxCheckout(db:Firestore,opts:{enabled:boolean;now:()=>number;canManage:(r:string)=>boolean;port:SandboxCheckoutPort}){
 const root=db.collection('commercialCatalogs').doc('connect'),orders=root.collection('sandboxOrders');
 const authorize=async(tx:Transaction,uid:string)=>{
  if(!opts.enabled||!id(uid))fail('CONNECT_SANDBOX_DISABLED');
  if(!uidAllowed((await tx.get(db.collection('users').doc(uid))).data(),opts.canManage))fail('CONNECT_SANDBOX_DENIED');
 };
 const load=(value:unknown,uid:string,orderId:string):CheckoutOrder=>{
  const o=value as CheckoutOrder;
  if(!o||o.schemaVersion!==1||o.mode!=='sandbox'||o.actorUid!==uid||o.orderId!==orderId||!o.quote||
    !uint(o.expiresAtMs)||!uint(o.createdAtMs)||!uint(o.reportUnits)||!/^[a-f0-9]{64}$/.test(o.fingerprint))fail('CONNECT_SANDBOX_NOT_FOUND');
  return o;
 };
 async function create(uid:string,input:unknown){
  if(!opts.enabled)fail('CONNECT_SANDBOX_DISABLED');
  if(!record(input)||Object.keys(input).length!==3||!id(input.requestId)||!uint(input.expectedRevision)||input.expectedRevision<1||!Array.isArray(input.items)||input.items.length<1||input.items.length>4)
   return fail('CONNECT_SANDBOX_INVALID');
  const items=input.items;
  if(items.some(i=>!record(i)||Object.keys(i).length!==2||!id(i.packageId)||!uint(i.quantity)||i.quantity<1))fail('CONNECT_SANDBOX_INVALID');
  const orderId=hash([1,uid,input.requestId]),fingerprint=hash([input.expectedRevision,items.map(i=>[i.packageId,i.quantity]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
  const ref=orders.doc(orderId);
  const order=await db.runTransaction(async tx=>{
   await authorize(tx,uid);
   const now=opts.now();if(!uint(now))fail('CONNECT_SANDBOX_INVALID');
   const existing=await tx.get(ref);
   if(existing.exists){
    const o=load(existing.data(),uid,orderId);
    if(o.fingerprint!==fingerprint)fail('CONNECT_SANDBOX_CONFLICT');
    if(now>=o.expiresAtMs&&!o.providerSessionId)fail('CONNECT_SANDBOX_EXPIRED');
    return o;
   }
   const head=(await tx.get(root.collection('draftState').doc('current'))).data();
   if(!head||head.schemaVersion!==1||head.status!=='draft'||head.revision!==input.expectedRevision||
    head.commercialActivationAllowed!==false||head.rateEvidenceVerified!==false)fail('CONNECT_SANDBOX_STALE');
   const draft=(await tx.get(root.collection('draftRevisions').doc(String(head.revision)))).data();
   if(!draft||draft.schemaVersion!==1||draft.status!=='draft'||draft.revision!==head.revision||
    draft.commercialActivationAllowed!==false||draft.rateEvidenceVerified!==false||draft.candidate?.catalog?.status!=='draft')
    fail('CONNECT_SANDBOX_STALE');
   const candidate=draft.candidate;
   const review=reviewConnectCatalogEconomics({...candidate,nowMs:now});
   if(!review.passesEconomicReview)fail('CONNECT_SANDBOX_MARGIN');
   for(const item of items){
    const row=candidate.offers.find((x:any)=>x.packageId===item.packageId);
    if(!row?.modes.includes('separate')||!review.evaluations.some(x=>x.packageId===item.packageId&&x.mode==='separate'&&x.passes)||
       row.rateCard.validUntilMs<=now+3600000)fail('CONNECT_SANDBOX_PACKAGE_UNAVAILABLE');
   }
   // Only a transient arithmetic input; never store or expose it as published.
   const quote=calculateConnectPackageQuote({...candidate.catalog,status:'published'} as ConnectQuoteCatalog,
    {expectedRevision:input.expectedRevision,items},{maxPackages:5,nowMs:now,ttlMs:3600000});
   const reportUnits=quote.items.reduce((sum,i)=>sum+i.quantity*candidate.offers.find((o:any)=>o.packageId===i.packageId).reportLimit,0);
   if(!uint(reportUnits))fail('CONNECT_SANDBOX_INVALID');
   const order:CheckoutOrder={schemaVersion:1,mode:'sandbox',actorUid:uid,orderId,fingerprint,createdAtMs:now,
    expiresAtMs:quote.expiresAtMs,quote,reportUnits};
   tx.create(ref,order);
   return order;
  });
  if(!order.providerSessionId&&opts.now()>=order.expiresAtMs-1800000)fail('CONNECT_SANDBOX_EXPIRED');
  const session=order.providerSessionId?await opts.port.retrieve(order.providerSessionId):await opts.port.create(order);
  const result=verifiedSession(order,session);
  await db.runTransaction(async tx=>{
   await authorize(tx,uid);
   const o=load((await tx.get(ref)).data(),uid,orderId);
   if(o.fingerprint!==fingerprint||(o.providerSessionId&&o.providerSessionId!==session.id))fail('CONNECT_SANDBOX_CONFLICT');
   if(!o.providerSessionId)tx.set(ref,{...o,providerSessionId:session.id});
  });
  return result;
 }
 async function status(uid:string,orderId:string){
  if(!opts.enabled)fail('CONNECT_SANDBOX_DISABLED');
  if(!/^[a-f0-9]{64}$/.test(orderId))fail('CONNECT_SANDBOX_NOT_FOUND');
  const o=await db.runTransaction(async tx=>{await authorize(tx,uid);return load((await tx.get(orders.doc(orderId))).data(),uid,orderId);});
  if(!o.providerSessionId||!sessionId(o.providerSessionId))fail('CONNECT_SANDBOX_NOT_FOUND');
  const result=verifiedSession(o,await opts.port.retrieve(o.providerSessionId));
  await db.runTransaction(async tx=>{await authorize(tx,uid);const fresh=load((await tx.get(orders.doc(orderId))).data(),uid,orderId);
   if(fresh.fingerprint!==o.fingerprint||fresh.providerSessionId!==o.providerSessionId)fail('CONNECT_SANDBOX_CONFLICT');});
  return result;
 }
 /**
  * Explicit, idempotent fulfillment into the order's isolated sandbox lot.
  * A verified Stripe test payment is required on every call. Never write the
  * canonical wallet, grants, issuance approvals or subscriptions. No user-
  * supplied amounts, holder, app, lot ID or provider payment assertions.
  */
 async function fulfill(uid:string,orderId:string){
  if(!opts.enabled)fail('CONNECT_SANDBOX_DISABLED');
  if(!/^[a-f0-9]{64}$/.test(orderId))fail('CONNECT_SANDBOX_NOT_FOUND');
  const ref=orders.doc(orderId),receiptRef=ref.collection('sandboxFulfillment').doc('receipt'),lotRef=ref.collection('sandboxFulfillment').doc('lot');
  const order=await db.runTransaction(async tx=>{await authorize(tx,uid);return load((await tx.get(ref)).data(),uid,orderId);});
  if(!order.providerSessionId||!sessionId(order.providerSessionId))fail('CONNECT_SANDBOX_NOT_FOUND');
  const result=verifiedSession(order,await opts.port.retrieve(order.providerSessionId));
  if(result.status!=='test_paid')fail('CONNECT_SANDBOX_UNPAID');
  const grants:Amounts={...order.quote.grants,reports:order.reportUnits};
  if(!validAmounts(grants)||grants.messages<1||grants.voiceReplies>grants.messages)fail('CONNECT_SANDBOX_INVALID');
  const fingerprint=hash([1,orderId,order.providerSessionId,order.fingerprint,order.quote.catalogRevision,order.quote.totalInCents,...amountFingerprint(grants)]);
  return db.runTransaction(async tx=>{
   await authorize(tx,uid);
   const [freshSnap,receiptSnap,lotSnap]=await Promise.all([tx.get(ref),tx.get(receiptRef),tx.get(lotRef)]);
   const fresh=load(freshSnap.data(),uid,orderId);
   if(fresh.fingerprint!==order.fingerprint||fresh.providerSessionId!==order.providerSessionId||
      fresh.quote.totalInCents!==order.quote.totalInCents||fresh.quote.catalogRevision!==order.quote.catalogRevision||
      !validAmounts({...fresh.quote.grants,reports:fresh.reportUnits})||
      hash(amountFingerprint({...fresh.quote.grants,reports:fresh.reportUnits}))!==hash(amountFingerprint(grants)))
     fail('CONNECT_SANDBOX_CONFLICT');
   let lot:AccountedLot;
   let created=false;
   if(receiptSnap.exists||lotSnap.exists){
    const receipt=receiptSnap.data(),stored=lotSnap.data() as AccountedLot;
    if(!receiptSnap.exists||!lotSnap.exists||receipt?.schemaVersion!==1||receipt?.mode!=='sandbox'||
       receipt?.fingerprint!==fingerprint||receipt?.orderId!==orderId||receipt?.sessionId!==order.providerSessionId)
      fail('CONNECT_SANDBOX_CONFLICT');
    assertLotConservation(stored);
    if(stored.id!==orderId||stored.walletId!==orderId||!Object.hasOwn(stored.granted,'reports')||
       hash(amountFingerprint(stored.granted))!==hash(amountFingerprint(grants)))fail('CONNECT_SANDBOX_CONFLICT');
    lot=stored;
   }else{
    const now=opts.now();
    if(!uint(now)||!uint(now+86400000))fail('CONNECT_SANDBOX_INVALID');
    // A short-lived synthetic lot in the sandbox order only; never spendable
    // by the canonical commercial wallet resolver.
    lot={id:orderId,walletId:orderId,eligibleAppIds:['sandbox'],kind:'extra',
     startsAtMs:now,expiresAtMs:now+86400000,granted:{...grants},available:{...grants},
     reserved:zeroAmounts(grants),consumed:zeroAmounts(grants),retired:zeroAmounts(grants),revoked:false};
    assertLotConservation(lot);
    tx.create(lotRef,lot);
    tx.create(receiptRef,{schemaVersion:1,mode:'sandbox',orderId,sessionId:order.providerSessionId,fingerprint,issuedAtMs:now});
    created=true;
   }
   return {...result,fulfillment:{created,grants:lot.granted,available:lot.available,expiresAtMs:lot.expiresAtMs},
    realCreditsIssued:false as const,commercialActivationAllowed:false as const};
  });
 }
 return {create,status,fulfill};
}
