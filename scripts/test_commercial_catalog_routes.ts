import assert from 'node:assert/strict';
import express from 'express';
import type {Firestore} from 'firebase-admin/firestore';
import {createStripeSandboxCheckoutPort,type SandboxCheckoutPort} from '../src/server/services/connectSandboxCheckout.ts';
import {registerConnectCatalogDraftRoutes} from '../src/server/services/ConnectCatalogDraftRoutes.ts';
import {registerCommercialCatalogRoutes} from '../src/server/services/CommercialCatalogRoutes.js';
import {isCanonicalGlobalRole} from '../src/lib/permissionService.js';

// Isolated test doubles: no Firebase credentials, network writes or real customer data.
const records=new Map<string,any>([['users/founder',{systemRole:'founder'}],['users/tenant',{systemRole:'owner'}],['users/legacy',{systemRole:'admin'}]]);
const snapshot=(path:string)=>({exists:records.has(path),data:()=>structuredClone(records.get(path))});
const doc=(path:string):any=>({path,get:async()=>snapshot(path),collection:(name:string)=>collection(path+'/'+name)});
const collection=(path:string):any=>({doc:(id:string)=>doc(path+'/'+id),orderBy:()=>({limit:(n:number)=>({get:async()=>({docs:[...records.entries()].filter(([k])=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1).map(([k])=>snapshot(k)).sort((a,b)=>b.data().revision-a.data().revision).slice(0,n)})})})});
const db={collection,runTransaction:async(fn:any)=>{const staged=new Map<string,any>();const result=await fn({get:async(r:any)=>snapshot(r.path),create:(r:any,v:any)=>{assert(!records.has(r.path)&&!staged.has(r.path));staged.set(r.path,structuredClone(v))},set:(r:any,v:any)=>staged.set(r.path,structuredClone(v))});for(const [k,v] of staged)records.set(k,v);return result}} as unknown as Firestore;
const app=express();
registerCommercialCatalogRoutes(app,{getDb:()=>db,verify:async(token)=>{if(!['founder','tenant','legacy','anonymous'].includes(token))throw Error('bad token');return {uid:token,firebase:{sign_in_provider:token==='anonymous'?'anonymous':'google.com'}}},canManage:isCanonicalGlobalRole});
let draftEnabled=false,sandboxEnabled=false,providerCreates=0,providerPaid=false,providerMismatch=false;
const providerSessions=new Map<string,Awaited<ReturnType<SandboxCheckoutPort['create']>>>();
const sandboxPort:SandboxCheckoutPort={
 async create(order){
  providerCreates++;
  const id='cs_test_'+order.orderId;
  const s={id,livemode:false,mode:'payment',currency:'brl',amount_total:order.quote.totalInCents,payment_status:'unpaid',status:'open',
   url:'https://checkout.stripe.com/c/pay/'+id,client_reference_id:order.orderId,metadata:{connect_sandbox:'1',order_id:order.orderId,fingerprint:order.fingerprint}};
  providerSessions.set(id,s);return s;
 },
 async retrieve(id){
  const s=providerSessions.get(id);if(!s)throw Error('missing');
  return {...s,amount_total:providerMismatch?1:s.amount_total,status:providerPaid?'complete':s.status,payment_status:providerPaid?'paid':s.payment_status};
 },
};
registerConnectCatalogDraftRoutes(app,{enabled:()=>draftEnabled,getDb:()=>db,verify:async token=>{
  if(!['founder','tenant','legacy','anonymous','other-founder'].includes(token))throw Error('invalid token');
  return {uid:token,firebase:{sign_in_provider:token==='anonymous'?'anonymous':'google.com'}};
},canManage:isCanonicalGlobalRole,now:()=>1000,sandboxPort:()=>sandboxEnabled?sandboxPort:null});
const server=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>server.once('listening',resolve));const address=server.address();assert(address&&typeof address!=='string');
const root='http://127.0.0.1:'+address.port,admin='/api/admin/commercial/catalogs/lumevia',pub='/api/v1/public/commercial/catalogs/lumevia';
const call=(path:string,token?:string,input?:any)=>fetch(root+path,{method:input===undefined?'GET':'PUT',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(input!==undefined?{'Content-Type':'application/json'}:{})},...(input!==undefined?{body:JSON.stringify(input)}:{})});
try{
 const response=await call(pub);assert.equal(response.status,200);const initial=await response.json();assert.equal(initial.products[2].priceInCents,5990);
 assert.equal((await call(admin)).status,401);assert.equal((await call(admin,'bad')).status,401);assert.equal((await call(admin,'tenant')).status,403);assert.equal((await call(admin,'legacy')).status,403);assert.equal((await call(admin,'anonymous')).status,403);
 assert.equal((await call('/api/v1/public/commercial/catalogs/unknown')).status,404);
 const current=await (await call(admin,'founder')).json();
 const input={expectedRevision:current.revision,products:current.products.map((p:any)=>({...p})),extras:current.extras,policy:current.policy};
 input.products[2].priceInCents=6990;input.products[1].active=false;input.products.push({id:'test-new-service',name:'Serviço de teste',description:'Descrição isolada',priceInCents:12345,active:true,featured:false});
 assert.equal((await call(admin,'tenant',input)).status,403);
 const written=await call(admin,'founder',input);assert.equal(written.status,200);const next=await written.json();assert.equal(next.revision,current.revision+1);
 const published=await (await call(pub)).json();assert.equal(published.products.find((p:any)=>p.id==='cinema').priceInCents,6990);assert(!published.products.some((p:any)=>p.id==='magic'));assert.equal(published.products.find((p:any)=>p.id==='test-new-service').priceInCents,12345);assert.equal(next.products.find((p:any)=>p.id==='magic').active,false);
 assert.equal((await call(admin,'founder',input)).status,409);
 const hist=await (await call(admin+'/history','founder')).json();assert.equal(hist.versions.length,2);assert.equal(hist.versions[0].actorUid,'founder');
 assert.equal(records.get('commercialCatalogs/lumevia/versions/1').catalog.products[2].priceInCents,5990);
 assert.equal((await call(admin,'founder',{...input,expectedRevision:next.revision,products:input.products.filter((p:any)=>p.id!=='magic')})).status,400);
 const draft='/api/admin/commercial/catalogs/connect/draft';
 assert.equal((await call(draft,'founder')).status,404);
 draftEnabled=true;
 assert.equal((await call(draft)).status,401);
 assert.equal((await call(draft,'bad')).status,401);
 for(const role of ['tenant','legacy','anonymous'])assert.equal((await call(draft,role)).status,403);
 assert.equal((await call(draft,'founder')).headers.get('cache-control'),'no-store');
 assert.equal((await (await call(draft,'founder')).json()).draft,null);
 const fee={normal:{paymentBps:469,taxBps:600,lossBps:200,fixedPaymentMicroBrl:0},conservative:{paymentBps:469,taxBps:1550,lossBps:200,fixedPaymentMicroBrl:0}};
 const proposal={expectedPreviousRevision:0,candidate:{
  catalog:{revision:1,version:'synthetic-v15',status:'draft',currency:'BRL',offers:[{id:'essential',active:true,priceInCents:1000,grants:{messages:80,voiceReplies:12,sttSeconds:900,images:20,pdfPages:10}}]},
  expectedRevision:1,expectedRateRevision:'synthetic',
  offers:[{packageId:'essential',reportLimit:8,modes:['consolidated'],rateCard:{revision:'synthetic',validUntilMs:9000,unit:'micro-BRL',costs:{message:45000,voiceReply:10000,sttSecond:334,image:12000,pdfPage:12000,report:25000,overhead:750000}}}],
  fees:{consolidated:fee,separate:{normal:{...fee.normal,fixedPaymentMicroBrl:390000},conservative:{...fee.conservative,fixedPaymentMicroBrl:390000}}}
 }};
 assert.equal((await call(draft,'tenant',proposal)).status,403);
 assert.equal((await call(draft,'founder',{...proposal,actorUid:'tenant'})).status,400);
 const staged=await call(draft,'founder',proposal);assert.equal(staged.status,201);
 assert.equal((await staged.json()).commercialActivationAllowed,false);
 const view=await (await call(draft,'founder')).json();assert.equal(view.draft.revision,1);assert.equal(view.draft.rateEvidenceVerified,false);
 assert.equal(view.draft.review.passesEconomicReview,true);
 assert.equal((await call(draft,'founder',proposal)).status,409);
 assert.equal((await call('/api/v1/public/commercial/catalogs/connect')).status,404);
 assert.equal(records.has('commercialCatalogs/connect'),false);
 const init=(token:string,body:unknown={})=>fetch(root+draft+'/initialize',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await init('founder')).status,409,'existing revision cannot be replaced');
 // Reset only the isolated test double, never a real catalog.
 for(const key of [...records.keys()])if(key.startsWith('commercialCatalogs/connect/'))records.delete(key);
 assert.equal((await init('tenant')).status,403);
 assert.equal((await init('founder',{priceInCents:1})).status,400);
 assert.equal((await init('founder')).status,201);
 const approved=await (await call(draft,'founder')).json();
 assert.deepEqual(approved.draft.candidate.catalog.offers.map((o:any)=>[o.id,o.priceInCents,o.grants.messages,o.grants.voiceReplies,o.grants.sttSeconds,o.grants.images,o.grants.pdfPages]),[
  ['mini',500,40,5,300,5,3],['essential',1000,80,12,900,20,10],['plus',1990,180,30,1800,40,20],['pro',4990,480,80,4500,100,60]
 ]);
 assert.deepEqual(approved.draft.candidate.offers.map((o:any)=>o.reportLimit),[3,8,15,40]);
 assert.deepEqual(approved.draft.candidate.offers[0].modes,['consolidated']);
 assert.equal(approved.draft.candidate.expectedRateRevision,'v15-unverified-planning');
 assert.equal(approved.draft.review.evaluations.length,7);
 assert.equal(approved.draft.review.passesEconomicReview,true);
 assert.equal(approved.draft.commercialActivationAllowed,false);
 assert.equal(approved.draft.rateEvidenceVerified,false);
 assert.equal(records.has('commercialCatalogs/connect'),false);
 assert.equal((await init('founder')).status,409);
 const sandboxPath='/api/admin/commercial/catalogs/connect/sandbox-orders';
 const buy=(token:string,body:unknown)=>fetch(root+sandboxPath,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const cart={requestId:'test-cart',expectedRevision:1,items:[{packageId:'essential',quantity:2},{packageId:'plus',quantity:1}]};
 assert.throws(()=>createStripeSandboxCheckoutPort('sk_live_fake','https://millionsnest.com'),/SANDBOX_DISABLED/);
 assert.equal((await buy('founder',cart)).status,404);
 sandboxEnabled=true;
 assert.equal((await buy('tenant',cart)).status,403);
 assert.equal((await buy('founder',{...cart,expectedRevision:9})).status,409);
 assert.equal((await buy('founder',{...cart,items:[{packageId:'mini',quantity:1}]})).status,400);
 assert.equal((await buy('founder',{...cart,totalInCents:1})).status,400);
 assert.equal(providerCreates,0);
 const checkout=await buy('founder',cart);assert.equal(checkout.status,201);
 const order=await checkout.json();
 assert.equal(order.totalInCents,3990);
 assert.equal(order.grants.messages,340);
 assert.equal(order.reportUnits,31);
 assert.equal(order.sandbox,true);
 assert.equal(order.realCreditsIssued,false);
 assert.equal(order.commercialActivationAllowed,false);
 assert.match(order.checkoutUrl,/^https:\/\/checkout\.stripe\.com\//);
 assert.equal(order.status,'pending');
 assert.equal((await buy('founder',{...cart,items:[...cart.items].reverse()})).status,201);
 assert.equal(providerCreates,1);
 assert.equal((await buy('founder',{...cart,items:[{packageId:'essential',quantity:1}]})).status,409);
 records.set('users/other-founder',{systemRole:'founder'});
 assert.equal((await call(sandboxPath+'/'+order.orderId,'tenant')).status,403);
 assert.equal((await call(sandboxPath+'/'+order.orderId,'other-founder')).status,404);
 const fulfill=(token:string,body:unknown={})=>fetch(root+sandboxPath+'/'+order.orderId+'/fulfill',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await fulfill('founder')).status,409,'no payment, no credit');
 assert.equal((await fulfill('other-founder')).status,404);
 assert.equal((await fulfill('tenant')).status,403);
 assert.equal((await fulfill('founder',{reports:999})).status,400);
 assert.ok(![...records.keys()].some(k=>k.includes('/sandboxFulfillment/')));
 providerPaid=true;
 const verified=await (await call(sandboxPath+'/'+order.orderId,'founder')).json();
 assert.equal(verified.status,'test_paid');
 assert.equal(verified.realCreditsIssued,false);
 assert.equal(verified.checkoutUrl,null);
 assert.equal(records.has('commercialCatalogs/connect'),false);
 assert.ok(![...records.keys()].some(k=>k.startsWith('connect_commercial_issuance')||k.startsWith('connect_commercial_wallets')));
 providerMismatch=true;
 assert.equal((await call(sandboxPath+'/'+order.orderId,'founder')).status,503);
 assert.equal((await fulfill('founder')).status,503,'provider mismatch cannot issue credits');
 assert.ok(![...records.keys()].some(k=>k.includes('/sandboxFulfillment/')));
 providerMismatch=false;
 const issued=await fulfill('founder');assert.equal(issued.status,201);
 const testCredit=await issued.json();
 assert.deepEqual(testCredit.fulfillment.grants,{messages:340,voiceReplies:54,sttSeconds:3600,images:80,pdfPages:40,reports:31});
 assert.deepEqual(testCredit.fulfillment.available,testCredit.fulfillment.grants);
 assert.equal(testCredit.realCreditsIssued,false);assert.equal(testCredit.commercialActivationAllowed,false);
 const replay=await fulfill('founder');assert.equal(replay.status,200);
 const replayCredit=await replay.json();assert.equal(replayCredit.fulfillment.created,false);
 assert.deepEqual(replayCredit.fulfillment.grants,testCredit.fulfillment.grants);
 assert.equal([...records.keys()].filter(k=>k.includes('/sandboxFulfillment/')).length,2);
 assert.ok(![...records.keys()].some(k=>k.startsWith('connect_commercial_issuance')||k.startsWith('connect_commercial_wallets')));
 sandboxEnabled=false;
 assert.equal((await fulfill('founder')).status,404);
 assert.equal((await call(sandboxPath+'/'+order.orderId,'founder')).status,404);
 records.set('users/founder',{systemRole:'founder',status:'suspended'});
 assert.equal((await call(draft,'founder')).status,403);
 assert.equal((await call(draft,'founder',proposal)).status,403);
 draftEnabled=false;
 assert.equal((await call(draft,'founder')).status,404);
 console.log('COMMERCIAL_AUTHENTICATED_ROUTE_TEST_OK');
}finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()))}
