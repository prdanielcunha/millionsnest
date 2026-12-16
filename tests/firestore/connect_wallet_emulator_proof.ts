/** Isolated Firestore emulator proof, NOT the production wallet adapter/schema.
 * No provider, Stripe, cloud credential or real account is permitted.
 */
import assert from 'node:assert/strict';
import { createConnectSandboxCheckout,type SandboxCheckoutPort } from '../../src/server/services/connectSandboxCheckout.ts';
import { buildApprovedConnectPlanningDraft } from '../../src/server/services/connectApprovedDraft.ts';
import { createConnectCatalogDraftStore } from '../../src/server/services/connectCatalogDraftStore.ts';
import { createHash } from 'node:crypto';
import { createConnectPreparedWalletPorts, preparedOperationId, connectOperationEvidenceKey, connectOperationEvidenceFingerprint, CONNECT_PREPARED_TASK_ROOT, CONNECT_EVIDENCE_ROOT, CONNECT_POLICY_ROOT } from '../../src/server/services/connectPreparedWalletAuthority.ts';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { planWalletAllocation, type Amounts } from '../../src/server/services/connectWalletAllocation.ts';
import { transitionReservation, type Reservation, type Command } from '../../src/server/services/connectReservationLifecycle.ts';

import { reserveLotUnits, settleLotUnits, retireUnavailable, assertLotConservation, type AccountedLot } from '../../src/server/services/connectWalletAccounting.ts';

import { reserveCostBudget, settleCostBudget, type BudgetCounter, type BudgetScope, type BudgetHold } from '../../src/server/services/connectCostBudget.ts';

import { buildConnectUsageSnapshot } from '../../src/server/services/connectUsageSnapshot.ts';

import { createConnectUsageFirestoreRead } from '../../src/server/services/connectUsageFirestoreRead.ts';
import { handleConnectUsageRead } from '../../src/server/services/connectUsageReadHandler.ts';

import { createConnectOrganizationUsageRead, createConnectCommercialUsageRead, connectCommercialAccessKey, connectOrganizationAccessKey, CONNECT_ACCESS_ROOT, CONNECT_WALLET_ROOT } from '../../src/server/services/connectOrganizationUsageRead.ts';

import { createConnectWalletFirestoreStore, CONNECT_BUDGET_ROOT, type ConnectWalletStorePorts } from '../../src/server/services/connectWalletFirestoreStore.ts';

import { createConnectWalletIssuance, connectIssuanceKey, CONNECT_ISSUANCE_ROOT, CONNECT_ISSUANCE_RECEIPTS_ROOT } from '../../src/server/services/connectWalletIssuance.ts';

const projectId = 'demo-connect-wallet-proof';
if (process.env.GCLOUD_PROJECT !== projectId || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8180') {
  throw new Error('Isolated local demo Firestore emulator required');
}
const app = initializeApp({projectId}, 'connect-wallet-proof');
const db = getFirestore(app);
const root = db.collection('connectWalletEmulatorProof').doc('synthetic-wallet');
const amount = (messages=0,voiceReplies=0,sttSeconds=0,images=0,pdfPages=0): Amounts => ({messages,voiceReplies,sttSeconds,images,pdfPages});
const lot: AccountedLot = {id:'lot',walletId:'synthetic-wallet',eligibleAppIds:['nestbalance'],kind:'extra',startsAtMs:0,expiresAtMs:10000,available:amount(3,3,90),granted:amount(3,3,90),reserved:amount(),consumed:amount(),retired:amount(),revoked:false};
const op = (id:string) => root.collection('operations').doc(id);
const event = (id:string,ev:string) => op(id).collection('events').doc(ev);

async function reserve(id:string, demand:Amounts) {
  return db.runTransaction(async tx => {
    const [old,snapshot] = await Promise.all([tx.get(op(id)),tx.get(root)]);
    if (old.exists) {
      const r = old.data() as Reservation;
      if (JSON.stringify(Object.entries(r.demand).sort()) !== JSON.stringify(Object.entries(demand).sort())) throw new Error('RESERVE_CONFLICT');
      return {created:false};
    }
    const current = snapshot.data() as {lot:AccountedLot};
    const allocations = planWalletAllocation({walletId:lot.walletId,appId:'nestbalance',nowMs:10,lots:[current.lot],demand});
    const nextLot = reserveLotUnits([current.lot],lot.walletId,'nestbalance',allocations,10)[0];
    const r: Reservation = {operationId:id,walletId:lot.walletId,appId:'nestbalance',correlationId:id,expiresAtMs:100,demand,allocations,phase:'RESERVED',revision:0,receipts:{}};
    tx.update(root,{lot:nextLot});
    tx.create(op(id),r);
    tx.create(event(id,'reserved'),{kind:'reserve',allocations});
    return {created:true};
  });
}
async function apply(id:string,c:Command) {
  return db.runTransaction(async tx => {
    const [snapshot,old] = await Promise.all([tx.get(root),tx.get(op(id))]);
    if (!old.exists) throw new Error('MISSING_RESERVATION');
    const current = snapshot.data() as {lot:AccountedLot};
    const result = transitionReservation(old.data() as Reservation,c);
    if (result.replay) return {replay:true};
    const nextLot = settleLotUnits([current.lot],lot.walletId,result.movements,c.nowMs)[0];
    tx.update(root,{lot:nextLot});
    tx.set(op(id),result.reservation);
    tx.create(event(id,c.eventId),{kind:c.kind,movements:result.movements});
    return {replay:false};
  });
}
let env: Awaited<ReturnType<typeof initializeTestEnvironment>> | undefined;
try {
  env = await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8180,rules:readFileSync('firestore.rules','utf8')}});
  await env.clearFirestore();
  await root.set({lot});
  const duplicate = await Promise.all([reserve('same',amount(1,1,30)),reserve('same',amount(1,1,30))]);
  assert.equal(duplicate.filter(r=>r.created).length,1);
  await assert.rejects(reserve('same',amount(2,1,30)),/RESERVE_CONFLICT/);
  const race = await Promise.allSettled(Array.from({length:4},(_,i)=>reserve('race_'+i,amount(1,1,30))));
  assert.equal(race.filter(r=>r.status==='fulfilled').length,2);
  for (const r of race) if(r.status==='rejected') assert.match(String(r.reason),/INSUFFICIENT_messages/);
  const exhausted = (await root.get()).data()!;
  assert.deepEqual(exhausted.lot.available,amount());
  assert.deepEqual(exhausted.lot.reserved,amount(3,3,90));
  console.log('PASS atomic concurrent reservations and idempotency');

  const send:Command = {kind:'dispatch',eventId:'send',expectedRevision:0,nowMs:20,dispatchRef:'outbox'};
  await apply('same',send);
  await apply('same',{kind:'unknown',eventId:'unknown',expectedRevision:1,nowMs:110,dispatchRef:'outbox'});
  await assert.rejects(apply('same',{kind:'expire',eventId:'expire',expectedRevision:2,nowMs:200}),/RELEASE_NOT_ALLOWED/);
  const final:Command = {kind:'settle',eventId:'settle',expectedRevision:2,nowMs:210,dispatchRef:'outbox',consumed:amount(0,0,30)};
  const replays = await Promise.all([apply('same',final),apply('same',final)]);
  assert.equal(replays.filter(r=>r.replay).length,1);
  const after = (await root.get()).data()!;
  assert.deepEqual(after.lot.available,amount(1,1,0));
  assert.deepEqual(after.lot.consumed,amount(0,0,30));
  assert.deepEqual(after.lot.reserved,amount(2,2,60));
  assert.equal((await op('same').collection('events').get()).size,4);
  const readView=buildConnectUsageSnapshot({scope:{walletId:lot.walletId,actorRef:'synthetic-member',appId:'nestbalance'},lots:[after.lot as AccountedLot],complete:true,nowMs:210,validUntilMs:500,maxLots:10});
  assert.deepEqual(readView.meters.messages,{granted:3,available:1,reserved:2,consumed:0,retired:0});
  assert.deepEqual(readView.meters.sttSeconds,{granted:90,available:0,reserved:60,consumed:30,retired:0});
  console.log('PASS unknown delivery retention, atomic settlement/replay and authoritative read projection');

  // Exercise the actual transaction adapter + HTTP handler with synthetic
  // authority only. These are emulator-only paths, not production schema.
  const authDoc=root.collection('testAuthority').doc('grant');
  const readLots=root.collection('testReadLots');
  await authDoc.set({active:true,uid:'synthetic-member',holderRef:'synthetic-lar'});
  await readLots.doc(lot.id).set(after.lot);
  const readPort=createConnectUsageFirestoreRead(db,async(tx,input)=>{
    const authority=await tx.get(authDoc);
    const a=authority.data();
    if(!a?.active||a.uid!==input.uid||input.selection.appId!=='nestbalance'||
      input.selection.holder.kind!=='household'||input.selection.holder.ref!==a.holderRef)return {kind:'denied'};
    return {kind:'authorized',uid:input.uid,selection:input.selection,
      scope:{walletId:lot.walletId,actorRef:'synthetic-member',appId:'nestbalance'},
      validUntilMs:500,lotsQuery:readLots};
  });
  const selection={appId:'nestbalance',holder:{kind:'household' as const,ref:'synthetic-lar'}};
  async function readHttp(uid='synthetic-member',holder=selection.holder,maxLots=10){
    let status=0;let body:any;
    const response={setHeader(_k:string,_v:string){},status(c:number){status=c;return this;},json(v:unknown){body=v;return v;}};
    await handleConnectUsageRead({headers:{authorization:'Bearer fixture-token'},body:{...selection,holder}},response,{
      verifyIdToken:async token=>{assert.equal(token,'fixture-token');return {uid};},
      readAuthorizedLots:readPort,now:()=>210,maxLots,maxSnapshotAgeMs:290,
    });
    return {status,body};
  }
  const readOk=await readHttp();
  assert.equal(readOk.status,200);
  assert.deepEqual(readOk.body.snapshot,readView);
  assert.equal((await readHttp('synthetic-other')).status,403);
  assert.equal((await readHttp('synthetic-member',{kind:'household',ref:'other-lar'})).status,403);
  await readLots.doc('extra').set({...after.lot,id:'extra'});
  assert.equal((await readHttp('synthetic-member',selection.holder,1)).status,503);
  await readLots.doc('extra').delete();
  await readLots.doc('wrong').set({...after.lot,id:'wrong',walletId:'other-wallet'});
  assert.equal((await readHttp()).status,503);
  await readLots.doc('wrong').delete();
  await authDoc.update({active:false});
  assert.equal((await readHttp()).status,403);
  console.log('PASS transactional balance read, HTTP projection, cross-holder denial, lot bound, and revocation');
  
  // Exercise the production candidate resolver against real canonical app-access
  // documents and server-only commercial records, exclusively in the demo emulator.
  const orgId='synthetic-commercial-org',actor='synthetic-commercial-user',walletId='synthetic-commercial-wallet',appId='nestjourney';
  const orgRef=db.collection('organizations').doc(orgId);
  const memberRef=orgRef.collection('members').doc(actor);
  const walletRef=db.collection(CONNECT_WALLET_ROOT).doc(walletId);
  const grantRef=db.collection(CONNECT_ACCESS_ROOT).doc(connectOrganizationAccessKey(actor,appId,orgId));
  await db.collection('users').doc(actor).set({status:'active',systemRole:'user'});
  await orgRef.set({status:'active',apps:{nestjourney:{status:'active'}}});
  await memberRef.set({status:'active',enabled:true,role:'member'});
  const canonicalRead=createConnectOrganizationUsageRead(db);
  const request={uid:actor,selection:{appId,holder:{kind:'organization' as const,ref:orgId}},nowMs:210,maxLots:10};
  assert.equal((await canonicalRead(request)).kind,'denied','app membership alone is not commercial access');
  await walletRef.set({schemaVersion:1,status:'active',holderKind:'organization',holderRef:orgId,eligibleAppIds:[appId],expiresAtMs:900});
  await grantRef.set({schemaVersion:1,status:'active',uid:actor,appId,holderKind:'organization',holderRef:orgId,readUsage:true,walletId,actorRef:'synthetic-actor',expiresAtMs:800});
  await walletRef.collection('lots').doc(lot.id).set({...after.lot,walletId,eligibleAppIds:[appId]});
  const commercial=await canonicalRead(request);
  assert.equal(commercial.kind,'authorized');
  if(commercial.kind!=='authorized')throw Error('expected authorized');
  assert.equal(commercial.scope.walletId,walletId);
  assert.equal(commercial.validUntilMs,800);
  assert.deepEqual(commercial.lots[0].available,amount(1,1,0));
  assert.equal((await canonicalRead({...request,uid:'synthetic-other'})).kind,'denied');
  assert.equal((await canonicalRead({...request,selection:{appId:'nestbalance',holder:{kind:'household',ref:orgId}}})).kind,'denied');
  await memberRef.update({enabled:false});
  assert.equal((await canonicalRead(request)).kind,'denied','canonical membership revocation');
  await memberRef.update({enabled:true});
  await orgRef.update({'apps.nestjourney.status':'inactive'});
  assert.equal((await canonicalRead(request)).kind,'denied','canonical app entitlement revocation');
  await orgRef.update({'apps.nestjourney.status':'active'});
  await grantRef.update({status:'revoked'});
  assert.equal((await canonicalRead(request)).kind,'denied','commercial grant revocation');
  await grantRef.update({status:'active'});
  await walletRef.update({holderRef:'other-org'});
  assert.equal((await canonicalRead(request)).kind,'denied','foreign wallet');
  await walletRef.update({holderRef:orgId});
  assert.equal((await canonicalRead({...request,nowMs:800})).kind,'denied','expired grant');
  for(const uid of [actor,'synthetic-other']){
    const client=env.authenticatedContext(uid).firestore();
    for(const ref of [grantRef,walletRef,walletRef.collection('lots').doc(lot.id)]){
      await assertFails(getDoc(doc(client,ref.path)));
      await assertFails(setDoc(doc(client,ref.path),{status:'active'}));
    }
  }
  console.log('PASS canonical app resolver, explicit commercial grant, wallet binding, revocation and client-deny');

  // NestBalance canonical user/Lar membership and session revocation.
  const homeId='synthetic-lar-a',homeRef=db.collection('households').doc(homeId);
  const homeMember=homeRef.collection('members').doc(actor);
  await homeRef.set({ownerUid:actor});
  await homeMember.set({role:'member'});
  const combinedRead=createConnectCommercialUsageRead(db,{allowOrganization:true,allowNestBalance:true});
  const personalOnly=createConnectCommercialUsageRead(db,{allowOrganization:false,allowNestBalance:true});
  for(const holder of [{kind:'personal' as const,ref:actor},{kind:'household' as const,ref:homeId}]){
    const wid='synthetic-wallet-'+holder.kind;
    const wallet=db.collection(CONNECT_WALLET_ROOT).doc(wid);
    const grant=db.collection(CONNECT_ACCESS_ROOT).doc(connectCommercialAccessKey(actor,'nestbalance',holder.kind,holder.ref));
    const req={uid:actor,authTimeSeconds:100,selection:{appId:'nestbalance',holder},nowMs:210,maxLots:10};
    assert.equal((await combinedRead(req)).kind,'denied','domain membership alone is not commercial access');
    await wallet.set({schemaVersion:1,status:'active',holderKind:holder.kind,holderRef:holder.ref,eligibleAppIds:['nestbalance'],expiresAtMs:900});
    await grant.set({schemaVersion:1,status:'active',uid:actor,appId:'nestbalance',holderKind:holder.kind,holderRef:holder.ref,readUsage:true,walletId:wid,actorRef:'synthetic-actor',expiresAtMs:800});
    await wallet.collection('lots').doc(lot.id).set({...after.lot,walletId:wid,eligibleAppIds:['nestbalance']});
    const read=await combinedRead(req);
    assert.equal(read.kind,'authorized');
    if(read.kind!=='authorized')throw Error('expected NestBalance authorized');
    assert.equal(read.scope.walletId,wid);
    assert.equal((await canonicalRead(req)).kind,'denied','organization flag cannot activate NestBalance');
    assert.equal((await personalOnly(req)).kind,'authorized');
    assert.equal((await combinedRead({...req,uid:'synthetic-other'})).kind,'denied');
    assert.equal((await combinedRead({...req,authTimeSeconds:undefined})).kind,'denied');
    await db.collection('users').doc(actor).update({nestBalanceRevokedBeforeSeconds:100});
    const actorClient=env.authenticatedContext(actor).firestore();
    await assertFails(setDoc(doc(actorClient,'users',actor),{nestBalanceRevokedBeforeSeconds:0},{merge:true}));
    assert.equal((await combinedRead(req)).kind,'denied','app-specific session revoked');
    await db.collection('users').doc(actor).update({nestBalanceRevokedBeforeSeconds:0});
    await grant.update({status:'revoked'});
    assert.equal((await combinedRead(req)).kind,'denied');
    await grant.update({status:'active'});
    if(holder.kind==='household'){
      await homeMember.delete();
      assert.equal((await combinedRead(req)).kind,'denied','removed Lar member');
    }else{
      assert.equal((await combinedRead({...req,selection:{appId:'nestbalance',holder:{kind:'personal',ref:'other-user'}}})).kind,'denied');
    }
  }
  assert.equal((await personalOnly(request)).kind,'denied','NestBalance flag does not activate organizations');
  console.log('PASS NestBalance personal/Lar isolation, session revocation, domain membership and independent flags');


  // Existing reservations must remain reconcilable after the lot is revoked.
  await reserve('late',amount(1,1,0));
  await apply('late',{kind:'dispatch',eventId:'late_send',expectedRevision:0,nowMs:30,dispatchRef:'late_outbox'});
  await db.runTransaction(async tx=>{
    const snapshot=await tx.get(root);
    const current=snapshot.data() as {lot:AccountedLot};
    tx.update(root,{lot:retireUnavailable(current.lot,40,true)});
  });
  await assert.rejects(reserve('after_revoke',amount(1)),/INSUFFICIENT_messages|LOT_NOT_ELIGIBLE/);
  await apply('late',{kind:'settle',eventId:'late_settle',expectedRevision:1,nowMs:10001,dispatchRef:'late_outbox',consumed:amount()});
  const revoked=(await root.get()).data()!.lot as AccountedLot;
  assert.equal(revoked.revoked,true);
  assert.deepEqual(revoked.available,amount());
  assert.deepEqual(revoked.retired,amount(1,1,0));
  assert.deepEqual(revoked.reserved,amount(2,2,60));
  assertLotConservation(revoked);
  console.log('PASS revoked and expired releases do not restore spendable balance');

  for(const uid of ['synthetic-member','synthetic-other']) {
    const client = env.authenticatedContext(uid).firestore();
    for(const path of [root.path,op('same').path,event('same','settle').path]) {
      await assertFails(getDoc(doc(client,path)));
      await assertFails(setDoc(doc(client,path),{forged:true}));
    }
  }
  console.log('PASS client rules deny synthetic wallet, operations and events');

  // Synthetic aggregate only. Real adapter still needs canonical authorization,
  // separate scoped budget docs, bounded queries and authenticated cost evidence.
  const budgetRoot=db.collection('connectWalletEmulatorProof').doc('budget-wallet');
  const budgetScopes:BudgetScope[]=['platform','number','app','contract','user','resource'];
  const budgetCounters:BudgetCounter[]=budgetScopes.map(scope=>({key:scope+'_demo',scope,periodId:'demo_period',currency:'BRL',unit:'micro-BRL',limit:scope==='user'?100:500,reserved:0,incurred:0}));
  const budgetLot:AccountedLot={...lot,walletId:'budget-wallet',granted:amount(5),available:amount(5)};
  await budgetRoot.set({lot:budgetLot,counters:budgetCounters});
  const budgetOp=(id:string)=>budgetRoot.collection('operations').doc(id);
  async function reserveBoth(id:string,ceiling:number){
    return db.runTransaction(async tx=>{
      const [state,previous]=await Promise.all([tx.get(budgetRoot),tx.get(budgetOp(id))]);
      if(previous.exists){if(previous.data()?.ceiling!==ceiling)throw new Error('RESERVE_CONFLICT');return false;}
      const current=state.data() as {lot:AccountedLot;counters:BudgetCounter[]};
      const demand=amount(1);
      const allocations=planWalletAllocation({walletId:budgetLot.walletId,appId:'nestbalance',nowMs:10,lots:[current.lot],demand});
      const nextLot=reserveLotUnits([current.lot],budgetLot.walletId,'nestbalance',allocations,10)[0];
      const budget=reserveCostBudget({channel:'whatsapp',counters:current.counters,requiredKeys:budgetCounters.map(c=>c.key),estimate:{known:true,ceiling},allowPositiveCost:true});
      // Synthetic positive ceilings exercise arithmetic, not provider access.
      const reservation:Reservation={operationId:id,walletId:budgetLot.walletId,appId:'nestbalance',correlationId:id,expiresAtMs:100,demand,allocations,phase:'RESERVED',revision:0,receipts:{}};
      tx.update(budgetRoot,{lot:nextLot,counters:budget.counters});
      tx.create(budgetOp(id),{reservation,ceiling,holds:budget.holds,budgetSettled:false});
      return true;
    });
  }
  await assert.rejects(reserveBoth('too_expensive',101),/BUDGET_LIMIT_EXCEEDED/);
  assert.deepEqual((await budgetRoot.get()).data()?.lot.available,amount(5));
  assert.equal((await budgetOp('too_expensive').get()).exists,false);
  const sameBudget=await Promise.all([reserveBoth('budget_same',60),reserveBoth('budget_same',60)]);
  assert.equal(sameBudget.filter(Boolean).length,1);
  await assert.rejects(reserveBoth('budget_same',61),/RESERVE_CONFLICT/);
  const budgetRace=await Promise.allSettled([reserveBoth('budget_race_a',40),reserveBoth('budget_race_b',40)]);
  assert.equal(budgetRace.filter(r=>r.status==='fulfilled').length,1);
  for(const r of budgetRace)if(r.status==='rejected')assert.match(String(r.reason),/BUDGET_LIMIT_EXCEEDED/);
  const held=(await budgetRoot.get()).data()!;
  assert.deepEqual(held.lot.available,amount(3));
  assert.ok((held.counters as BudgetCounter[]).every(c=>c.reserved===100));
  // Keep technical holds even if the delivered-message result is already known.
  // Actual cost reconciliation has its own idempotent receipt.
  async function reconcileBoth(id:string,known:boolean,incurred=0){
    return db.runTransaction(async tx=>{
      const [state,entry]=await Promise.all([tx.get(budgetRoot),tx.get(budgetOp(id))]);
      const current=state.data() as {lot:AccountedLot;counters:BudgetCounter[]};
      const stored=entry.data() as {reservation:Reservation;holds:BudgetHold[];budgetSettled:boolean;actualCost?:number};
      if(stored.budgetSettled){if(!known||stored.actualCost!==incurred)throw new Error('COST_EVENT_CONFLICT');return false;}
      const outcome=known?{known:true as const,incurred}:{known:false as const};
      const budget=settleCostBudget({counters:current.counters,holds:stored.holds,outcome});
      if(budget.pending)return false;
      tx.update(budgetRoot,{counters:budget.counters});
      tx.update(budgetOp(id),{budgetSettled:true,actualCost:incurred});
      return true;
    });
  }
  assert.equal(await reconcileBoth('budget_same',false),false);
  assert.ok(((await budgetRoot.get()).data()?.counters as BudgetCounter[]).every(c=>c.reserved===100));
  const settled=await Promise.all([reconcileBoth('budget_same',true,20),reconcileBoth('budget_same',true,20)]);
  assert.equal(settled.filter(Boolean).length,1);
  await assert.rejects(reconcileBoth('budget_same',true,21),/COST_EVENT_CONFLICT/);
  const costAfter=(await budgetRoot.get()).data()!;
  assert.ok((costAfter.counters as BudgetCounter[]).every(c=>c.reserved===40&&c.incurred===20));
  assert.deepEqual(costAfter.lot.available,amount(3));
  assertLotConservation(costAfter.lot as AccountedLot);
  await assertFails(getDoc(doc(env.authenticatedContext('synthetic-member').firestore(),budgetRoot.path)));
  console.log('PASS atomic credits plus technical budget, concurrent cap and cost replay');

  // Actual repository adapter, using only synthetic trusted authority/evidence.
  const storeScope={walletId:'store-wallet',actorRef:'store-actor',appId:'nestbalance'};
  const storeWallet=db.collection(CONNECT_WALLET_ROOT).doc(storeScope.walletId);
  const storeLot:AccountedLot={...lot,id:'store-lot',walletId:storeScope.walletId,eligibleAppIds:['nestbalance'],available:amount(5,5,150),granted:amount(5,5,150)};
  await storeWallet.set({schemaVersion:1,status:'active',holderKind:'personal',holderRef:'store-user',eligibleAppIds:['nestbalance'],expiresAtMs:9000});
  const storeLotRef=storeWallet.collection('lots').doc(storeLot.id);
  await storeLotRef.set(storeLot);
  const storeKeys=budgetScopes.map(scope=>'store_'+scope);
  for(const [i,key] of storeKeys.entries())await db.collection(CONNECT_BUDGET_ROOT).doc(key).set({key,scope:budgetScopes[i],periodId:'store_period',currency:'BRL',unit:'micro-BRL',limit:100,reserved:0,incurred:0});
  const control=root.collection('testAuthority').doc('store-control');
  await control.set({active:true,costKnown:true,ceiling:50,evidence:true});
  let nowMs=100;
  const ports:ConnectWalletStorePorts={
    now:()=>nowMs,maxHoldMs:1000,
    admit:async(tx,request)=>{
      const a=(await tx.get(control)).data();
      if(!a?.active||JSON.stringify(request.scope)!==JSON.stringify(storeScope))return null;
      return {scope:storeScope,validUntilMs:5000,policyVersion:'fixture-v1',budgetKeys:storeKeys,
        estimate:a.costKnown?{known:true,ceiling:a.ceiling}:{known:false}};
    },
    authorizeEvent:async(tx,stored,command)=>{
      const a=(await tx.get(control)).data();
      return a?.evidence===true&&stored.scope.actorRef===storeScope.actorRef&&(!('kind' in command)||command.kind!=='dispatch'||a.active===true);
    }
  };
  const defaultOff=createConnectWalletFirestoreStore(db,ports);
  const store=createConnectWalletFirestoreStore(db,{...ports,allowPositiveCost:true});
  const requestFor=(key:string,demand=amount(1,1,30))=>({scope:storeScope,idempotencyKey:key,correlationId:'corr-'+key,requestFingerprint:'a'.repeat(64),channel:'whatsapp' as const,demand});
  await assert.rejects(defaultOff.reserve(requestFor('off')),/BUDGET_POSITIVE_COST_DISABLED/);
  await control.update({costKnown:false});
  await assert.rejects(store.reserve(requestFor('unknown')),/BUDGET_COST_UNKNOWN/);
  await control.update({costKnown:true});
  await assert.rejects(store.reserve({...requestFor('inapp'),channel:'inapp'}),/WALLET_REQUEST_INVALID/);
  assert.deepEqual((await storeLotRef.get()).data()?.available,amount(5,5,150));
  assert.equal((await storeWallet.collection('operations').get()).size,0);
  const doubles=await Promise.all([store.reserve(requestFor('same')),store.reserve(requestFor('same'))]);
  assert.equal(doubles.filter(r=>r.created).length,1);
  const firstOp=doubles[0].reservation.operationId;
  await assert.rejects(store.reserve(requestFor('same',amount(2,1,30))),/RESERVE_CONFLICT/);
  const competitors=await Promise.allSettled([store.reserve(requestFor('race-a')),store.reserve(requestFor('race-b'))]);
  const winners=competitors.filter(r=>r.status==='fulfilled');
  assert.equal(winners.length,1);
  const winner=winners[0];
  if(winner.status!=='fulfilled')throw Error('expected winner');
  const secondOp=winner.value.reservation.operationId;
  assert.deepEqual((await storeLotRef.get()).data()?.available,amount(3,3,90));
  const dispatch={kind:'dispatch' as const,eventId:'dispatch',expectedRevision:0,dispatchRef:'verified-dispatch'};
  await assert.rejects(store.apply({...storeScope,actorRef:'other-actor'},firstOp,dispatch),/WALLET_OPERATION_SCOPE/);
  await assert.rejects(defaultOff.apply(storeScope,firstOp,dispatch),/BUDGET_POSITIVE_COST_DISABLED/);
  nowMs=110;
  const dispatches=await Promise.all([store.apply(storeScope,firstOp,dispatch),store.apply(storeScope,firstOp,dispatch)]);
  assert.equal(dispatches.filter(r=>!r.replay).length,1);
  await store.apply(storeScope,firstOp,{kind:'unknown',eventId:'unknown',expectedRevision:1,dispatchRef:'verified-dispatch'});
  await assert.rejects(store.apply(storeScope,firstOp,{kind:'cancel',eventId:'cancel',expectedRevision:2}),/RELEASE_NOT_ALLOWED/);
  await assert.rejects(store.reconcileCost(storeScope,firstOp,{eventId:'premature',outcome:{known:true,incurred:0}}),/WALLET_COST_NOT_FINAL/);
  await control.update({evidence:false});
  const finish={kind:'settle' as const,eventId:'settle',expectedRevision:2,dispatchRef:'verified-dispatch',consumed:amount(0,0,30)};
  await assert.rejects(store.apply(storeScope,firstOp,finish),/WALLET_EVENT_DENIED/);
  await control.update({evidence:true});
  nowMs=130;
  const finished=await Promise.all([store.apply(storeScope,firstOp,finish),store.apply(storeScope,firstOp,finish)]);
  assert.equal(finished.filter(r=>!r.replay).length,1);
  assert.deepEqual((await storeLotRef.get()).data()?.available,amount(4,4,90));
  assert.deepEqual((await storeLotRef.get()).data()?.consumed,amount(0,0,30));
  assert.equal((await store.reconcileCost(storeScope,firstOp,{eventId:'cost-unknown',outcome:{known:false}})).pending,true);
  const reconciles=await Promise.all([store.reconcileCost(storeScope,firstOp,{eventId:'cost-final',outcome:{known:true,incurred:80}}),store.reconcileCost(storeScope,firstOp,{eventId:'cost-final',outcome:{known:true,incurred:80}})]);
  assert.equal(reconciles.filter(r=>!r.replay).length,1);
  assert.equal(reconciles.find(r=>!r.replay)?.overrunKeys.length,6);
  await assert.rejects(store.reconcileCost(storeScope,firstOp,{eventId:'cost-conflict',outcome:{known:true,incurred:81}}),/COST_EVENT_CONFLICT/);
  await assert.rejects(store.apply(storeScope,secondOp,dispatch),/WALLET_BUDGET_OVERRUN/);
  await control.update({active:false});
  await assert.rejects(store.reserve(requestFor('revoked')),/WALLET_ADMISSION_DENIED/);
  await assert.rejects(store.apply(storeScope,secondOp,dispatch),/WALLET_EVENT_DENIED/);
  // Historical reconciliation and unused release stay available after revocation.
  await store.apply(storeScope,secondOp,{kind:'cancel',eventId:'cancel',expectedRevision:0});
  await store.reconcileCost(storeScope,secondOp,{eventId:'cost-zero',outcome:{known:true,incurred:0}});
  assert.deepEqual((await storeLotRef.get()).data()?.available,amount(5,5,120));
  for(const key of storeKeys){
    const value=(await db.collection(CONNECT_BUDGET_ROOT).doc(key).get()).data();
    assert.equal(value?.reserved,0);assert.equal(value?.incurred,80);
  }
  assert.equal((await storeWallet.collection('operations').doc(firstOp).collection('events').get()).size,5);
  const untrusted=env.authenticatedContext('store-user').firestore();
  for(const path of [storeWallet.path,storeLotRef.path,storeWallet.collection('operations').doc(firstOp).path,db.collection(CONNECT_BUDGET_ROOT).doc(storeKeys[0]).path]){
    await assertFails(getDoc(doc(untrusted,path)));
    await assertFails(setDoc(doc(untrusted,path),{forged:true}));
  }
  console.log('PASS actual Firestore wallet store, concurrent credit/cost holds, replay, revocation, unknown cost and overrun');

  // Approval documents are synthetic trusted upstream fixtures, never payment calls.
  const issueWallet=db.collection(CONNECT_WALLET_ROOT).doc('issuance-wallet');
  await issueWallet.set({schemaVersion:1,status:'active',holderKind:'personal',holderRef:'issuer-user',eligibleAppIds:['nestbalance'],expiresAtMs:10000});
  const approval={schemaVersion:1,status:'approved',sourceKind:'verified_payment' as const,sourceRef:'synthetic-checkout-1',walletId:issueWallet.id,
    holderKind:'personal',holderRef:'issuer-user',eligibleAppIds:['nestbalance'],lotKind:'extra',startsAtMs:100,expiresAtMs:5000,approvalExpiresAtMs:1000,policyVersion:'synthetic-v1',grants:amount(20,5,60,2,3)};
  const key=connectIssuanceKey(approval.sourceKind,approval.sourceRef);
  const approvalRef=db.collection(CONNECT_ISSUANCE_ROOT).doc(key);
  const receiptRef=db.collection(CONNECT_ISSUANCE_RECEIPTS_ROOT).doc(key);
  const issuance=createConnectWalletIssuance(db,{enabled:true,now:()=>200,maxLots:2});
  await assert.rejects(createConnectWalletIssuance(db,{enabled:false,now:()=>200})(key),/ISSUANCE_DISABLED/);
  await assert.rejects(issuance(key),/ISSUANCE_APPROVAL_INVALID/);
  await approvalRef.set({...approval,holderRef:'other-person'});
  await assert.rejects(issuance(key),/ISSUANCE_WALLET_SCOPE/);
  await approvalRef.set(approval);
  const issued=await Promise.all([issuance(key),issuance(key)]);
  assert.equal(issued.filter(r=>r.created).length,1);
  assert.equal((await issueWallet.collection('lots').get()).size,1);
  assert.equal((await receiptRef.get()).exists,true);
  const issuedLotRef=issueWallet.collection('lots').doc(key);
  const issuedLot=(await issuedLotRef.get()).data() as AccountedLot;
  assertLotConservation(issuedLot);
  assert.deepEqual(issuedLot.available,approval.grants);
  const spent=reserveLotUnits([issuedLot],issueWallet.id,'nestbalance',[{lotId:key,meter:'messages',quantity:1}],250)[0];
  await issuedLotRef.set(spent);
  assert.equal((await issuance(key)).created,false);
  assert.equal((await issuedLotRef.get()).data()?.available.messages,19,'replay never replenishes spent units');
  await approvalRef.update({grants:amount(21,5,60,2,3)});
  await assert.rejects(issuance(key),/ISSUANCE_REPLAY_CONFLICT/);
  await approvalRef.set(approval);
  assert.equal((await createConnectWalletIssuance(db,{enabled:true,now:()=>6000})(key)).created,false,'historical receipt replay does not reissue');
  const expired={...approval,sourceRef:'expired-approval',approvalExpiresAtMs:200};
  const expiredKey=connectIssuanceKey(expired.sourceKind,expired.sourceRef);
  await db.collection(CONNECT_ISSUANCE_ROOT).doc(expiredKey).set(expired);
  await assert.rejects(issuance(expiredKey),/ISSUANCE_EXPIRED/);
  const renewal={...approval,sourceKind:'verified_renewal' as const,sourceRef:'synthetic-renewal-1',lotKind:'recurring'};
  const renewalKey=connectIssuanceKey(renewal.sourceKind,renewal.sourceRef);
  await db.collection(CONNECT_ISSUANCE_ROOT).doc(renewalKey).set(renewal);
  assert.equal((await issuance(renewalKey)).created,true);
  const trial={...approval,sourceKind:'approved_trial' as const,sourceRef:'synthetic-trial-1',lotKind:'trial'};
  const trialKey=connectIssuanceKey(trial.sourceKind,trial.sourceRef);
  await db.collection(CONNECT_ISSUANCE_ROOT).doc(trialKey).set(trial);
  await assert.rejects(issuance(trialKey),/ISSUANCE_LOT_BOUND/);
  assert.equal((await db.collection(CONNECT_ISSUANCE_RECEIPTS_ROOT).doc(trialKey).get()).exists,false);
  const issuanceClient=env.authenticatedContext('issuer-user').firestore();
  for(const ref of [approvalRef,receiptRef,issuedLotRef]){
    await assertFails(getDoc(doc(issuanceClient,ref.path)));
    await assertFails(setDoc(doc(issuanceClient,ref.path),{status:'approved'}));
  }
  console.log('PASS actual transactional approved issuance, replay, conflict, expiry, lot limit and client isolation');

  // End-to-end in the emulator: issued lot -> canonical grant -> prepared
  // operation -> exact verified evidence -> settlement -> fresh Hub balance.
  // The evidence writer is a synthetic fixture, not a real provider.
  const issuedScope={walletId:issueWallet.id,actorRef:'issuer-actor',appId:'nestbalance'};
  const issuedSelection={appId:'nestbalance',holder:{kind:'personal' as const,ref:'issuer-user'}};
  const issuedIdentity={uid:'issuer-user',authTimeSeconds:100,selection:issuedSelection};
  await db.collection('users').doc('issuer-user').set({status:'active',nestBalanceRevokedBeforeSeconds:0});
  const issuedGrant=db.collection(CONNECT_ACCESS_ROOT).doc(connectCommercialAccessKey('issuer-user','nestbalance','personal','issuer-user'));
  await issuedGrant.set({schemaVersion:1,status:'active',uid:'issuer-user',appId:'nestbalance',holderKind:'personal',holderRef:'issuer-user',walletId:issueWallet.id,actorRef:issuedScope.actorRef,readUsage:true,spendUsage:false,expiresAtMs:8000});
  const preparedPolicy={allowOrganization:false,allowNestBalance:true};
  const readIssued=createConnectCommercialUsageRead(db,preparedPolicy);
  const balance=async()=>{
    const r=await readIssued({...issuedIdentity,nowMs:300,maxLots:10});
    if(r.kind!=='authorized')throw Error('expected authorized read');
    return buildConnectUsageSnapshot({scope:r.scope,lots:r.lots,complete:true,nowMs:300,validUntilMs:400,maxLots:10});
  };
  const beforeIssued=await balance();
  const preparedKeys=budgetScopes.map(scope=>'prepared_'+scope);
  for(const [i,k] of preparedKeys.entries())await db.collection(CONNECT_BUDGET_ROOT).doc(k).set({key:k,scope:budgetScopes[i],periodId:'prepared_period',currency:'BRL',unit:'micro-BRL',limit:0,reserved:0,incurred:0});
  const policyRef=db.collection(CONNECT_POLICY_ROOT).doc('prepared-v1');
  await policyRef.set({schemaVersion:1,status:'active',version:'prepared-v1',allowZeroCost:true,expiresAtMs:900});
  const preparedRequest={scope:issuedScope,idempotencyKey:'prepared-1',correlationId:'prepared-correlation',requestFingerprint:'b'.repeat(64),channel:'whatsapp' as const,demand:amount(1,0,0)};
  const preparedId=preparedOperationId(preparedRequest);
  const preparedRef=db.collection(CONNECT_PREPARED_TASK_ROOT).doc(preparedId);
  const preparedFingerprint=createHash('sha256').update(JSON.stringify([preparedRequest.requestFingerprint,preparedRequest.correlationId,preparedRequest.channel,...Object.values(preparedRequest.demand)])).digest('hex');
  const preparedDoc={schemaVersion:1,status:'prepared',operationId:preparedId,uid:'issuer-user',selection:issuedSelection,scope:issuedScope,correlationId:preparedRequest.correlationId,fingerprint:preparedFingerprint,expiresAtMs:800,policyVersion:'prepared-v1',budgetKeys:preparedKeys,costKnown:true,costCeiling:0};
  await preparedRef.set(preparedDoc);
  const preparedPorts=createConnectPreparedWalletPorts(db,{enabled:true,identity:issuedIdentity,policy:preparedPolicy,now:()=>300});
  const preparedStore=createConnectWalletFirestoreStore(db,preparedPorts);
  await assert.rejects(preparedStore.reserve(preparedRequest),/WALLET_ADMISSION_DENIED/);
  await issuedGrant.update({spendUsage:true});
  await assert.rejects(createConnectWalletFirestoreStore(db,createConnectPreparedWalletPorts(db,{enabled:false,identity:issuedIdentity,policy:preparedPolicy,now:()=>300})).reserve(preparedRequest),/WALLET_ADMISSION_DENIED/);
  await preparedRef.update({costKnown:false});
  await assert.rejects(preparedStore.reserve(preparedRequest),/WALLET_ADMISSION_DENIED/);
  await preparedRef.set(preparedDoc);
  await assert.rejects(preparedStore.reserve({...preparedRequest,demand:amount(2)}),/WALLET_ADMISSION_DENIED/);
  const preparedReservation=await preparedStore.reserve(preparedRequest);
  assert.equal(preparedReservation.created,true);
  assert.equal((await balance()).meters.messages.available,beforeIssued.meters.messages.available-1);
  const evidenceFor=async(event:Parameters<typeof connectOperationEvidenceFingerprint>[0])=>{
    const ref=db.collection(CONNECT_EVIDENCE_ROOT).doc(connectOperationEvidenceKey(preparedId,event.eventId));
    await ref.set({schemaVersion:1,status:'verified',operationId:preparedId,eventId:event.eventId,correlationId:preparedRequest.correlationId,scope:issuedScope,fingerprint:connectOperationEvidenceFingerprint(event)});
    return ref;
  };
  const preparedDispatch={kind:'dispatch' as const,eventId:'prepared-dispatch',expectedRevision:0,dispatchRef:'prepared-provider-reference'};
  await assert.rejects(preparedStore.apply(issuedScope,preparedId,preparedDispatch),/WALLET_EVENT_DENIED/);
  const dispatchEvidence=await evidenceFor(preparedDispatch);
  await issuedGrant.update({spendUsage:false});
  await assert.rejects(preparedStore.apply(issuedScope,preparedId,preparedDispatch),/WALLET_EVENT_DENIED/);
  await issuedGrant.update({spendUsage:true});
  await policyRef.update({status:'revoked'});
  await assert.rejects(preparedStore.apply(issuedScope,preparedId,preparedDispatch),/WALLET_EVENT_DENIED/);
  await policyRef.update({status:'active'});
  await preparedStore.apply(issuedScope,preparedId,preparedDispatch);
  await issuedGrant.update({spendUsage:false});
  const preparedSettlement={kind:'settle' as const,eventId:'prepared-settle',expectedRevision:1,dispatchRef:preparedDispatch.dispatchRef,consumed:amount(1)};
  await evidenceFor(preparedSettlement);
  await assert.rejects(preparedStore.apply(issuedScope,preparedId,{...preparedSettlement,consumed:amount()}),/WALLET_EVENT_DENIED/);
  await preparedStore.apply(issuedScope,preparedId,preparedSettlement);
  const preparedCost={eventId:'prepared-cost',outcome:{known:true as const,incurred:0}};
  await evidenceFor(preparedCost);
  await preparedStore.reconcileCost(issuedScope,preparedId,preparedCost);
  assert.equal((await balance()).meters.messages.consumed,beforeIssued.meters.messages.consumed+1);
  for(const ref of [preparedRef,policyRef,dispatchEvidence]){
    await assertFails(getDoc(doc(issuanceClient,ref.path)));
    await assertFails(setDoc(doc(issuanceClient,ref.path),{status:'active'}));
  }
  console.log('PASS canonical grant and prepared task admission, verified evidence, issued-lot spend and fresh read');

  // Report-aware issuance and consumption coexist with pre-existing five-meter
  // lots. Legacy balances must not mint a report entitlement implicitly.
  const reportApproval={...approval,sourceRef:'synthetic-report-order',grants:{...amount(20),reports:3}};
  const reportKey=connectIssuanceKey(reportApproval.sourceKind,reportApproval.sourceRef);
  await db.collection(CONNECT_ISSUANCE_ROOT).doc(reportKey).set(reportApproval);
  const reportIssuance=createConnectWalletIssuance(db,{enabled:true,now:()=>300,maxLots:10});
  assert.equal((await reportIssuance(reportKey)).created,true);
  assert.equal((await reportIssuance(reportKey)).created,false);
  const reportLotRef=issueWallet.collection('lots').doc(reportKey);
  assert.equal((await reportLotRef.get()).data()?.available.reports,3);
  assert.deepEqual((await balance()).reportUsage,{granted:3,available:3,reserved:0,consumed:0,retired:0});
  await issuedGrant.update({spendUsage:true});
  const reportRequest={...preparedRequest,idempotencyKey:'report-op',correlationId:'report-corr',demand:{...amount(1),reports:2}};
  const reportOp=preparedOperationId(reportRequest);
  const reportFp=createHash('sha256').update(JSON.stringify([reportRequest.requestFingerprint,reportRequest.correlationId,reportRequest.channel,...Object.values(reportRequest.demand)])).digest('hex');
  await db.collection(CONNECT_PREPARED_TASK_ROOT).doc(reportOp).set({...preparedDoc,operationId:reportOp,correlationId:reportRequest.correlationId,fingerprint:reportFp});
  const reportHold=await Promise.all([preparedStore.reserve(reportRequest),preparedStore.reserve(reportRequest)]);
  assert.equal(reportHold.filter(x=>x.created).length,1);
  assert.deepEqual((await balance()).reportUsage,{granted:3,available:1,reserved:2,consumed:0,retired:0});
  const reportEvidence=async(event:Parameters<typeof connectOperationEvidenceFingerprint>[0])=>{
    await db.collection(CONNECT_EVIDENCE_ROOT).doc(connectOperationEvidenceKey(reportOp,event.eventId)).set({
      schemaVersion:1,status:'verified',operationId:reportOp,eventId:event.eventId,correlationId:reportRequest.correlationId,scope:issuedScope,fingerprint:connectOperationEvidenceFingerprint(event)});
  };
  const reportDispatch={kind:'dispatch' as const,eventId:'report-dispatch',expectedRevision:0,dispatchRef:'report-outbox'};
  await reportEvidence(reportDispatch);await preparedStore.apply(issuedScope,reportOp,reportDispatch);
  const reportSettle={kind:'settle' as const,eventId:'report-settle',expectedRevision:1,dispatchRef:'report-outbox',consumed:{...amount(1),reports:1}};
  await reportEvidence(reportSettle);
  await assert.rejects(preparedStore.apply(issuedScope,reportOp,{...reportSettle,consumed:amount(1)}),/WALLET_EVENT_DENIED/);
  const reportFinal=await Promise.all([preparedStore.apply(issuedScope,reportOp,reportSettle),preparedStore.apply(issuedScope,reportOp,reportSettle)]);
  assert.equal(reportFinal.filter(x=>!x.replay).length,1);
  assert.deepEqual((await balance()).reportUsage,{granted:3,available:2,reserved:0,consumed:1,retired:0});
  assert.equal(Object.hasOwn((await issuedLotRef.get()).data()!.granted,'reports'),false);
  assertLotConservation((await reportLotRef.get()).data() as AccountedLot);
  await assertFails(setDoc(doc(issuanceClient,reportLotRef.path),{available:{reports:100}}));
  console.log('PASS report quota issuance, reservation, verified settlement, replay and legacy coexistence');


  // Hub-owned immutable staging: synthetic prices/rates only; no public root
  // or activation. A rejected economic review is retained as a draft.
  const adminUid='catalog-draft-admin', memberUid='catalog-draft-member';
  await db.collection('users').doc(adminUid).set({systemRole:'super_admin',status:'active'});
  await db.collection('users').doc(memberUid).set({systemRole:'member',status:'active'});
  const storeOptions={enabled:true,now:()=>300,canManage:(role:string)=>role==='super_admin'};
  const stage=createConnectCatalogDraftStore(db,storeOptions);
  const fee={normal:{paymentBps:469,taxBps:600,lossBps:200,fixedPaymentMicroBrl:0},conservative:{paymentBps:469,taxBps:1550,lossBps:200,fixedPaymentMicroBrl:0}};
  const candidate=(revision:number,messageCost=45000)=>({
    catalog:{revision,version:'synthetic-'+revision,status:'draft' as const,currency:'BRL' as const,offers:[
      {id:'essential',active:true,priceInCents:1000,grants:amount(80,12,900,20,10)},
    ]},
    expectedRevision:revision,expectedRateRevision:'synthetic-rates',
    offers:[{packageId:'essential',reportLimit:8,modes:['consolidated'] as const,
      rateCard:{revision:'synthetic-rates',validUntilMs:900,unit:'micro-BRL' as const,
        costs:{message:messageCost,voiceReply:10000,sttSecond:334,image:12000,pdfPage:12000,report:25000,overhead:750000}}}],
    fees:{consolidated:fee,separate:{normal:{...fee.normal,fixedPaymentMicroBrl:390000},conservative:{...fee.conservative,fixedPaymentMicroBrl:390000}}},
  });
  const stageInput={actorUid:adminUid,expectedPreviousRevision:0,candidate:candidate(1)};
  const catalogRoot=db.collection('commercialCatalogs').doc('connect');
  const draftHead=catalogRoot.collection('draftState').doc('current');
  const firstRevision=catalogRoot.collection('draftRevisions').doc('1');
  await assert.rejects(createConnectCatalogDraftStore(db,{...storeOptions,enabled:false})(stageInput),/DRAFT_DISABLED/);
  await assert.rejects(stage({...stageInput,actorUid:memberUid}),/DRAFT_DENIED/);
  await assert.rejects(stage({...stageInput,candidate:{...candidate(1),catalog:{...candidate(1).catalog,status:'published'}}}),/REVIEW_INVALID/);
  assert.equal((await draftHead.get()).exists,false);
  const writes=await Promise.allSettled([stage(stageInput),stage(stageInput)]);
  assert.equal(writes.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(writes.filter(r=>r.status==='rejected').length,1);
  const first=(await firstRevision.get()).data()!;
  assert.equal(first.status,'draft');
  assert.equal(first.review.passesEconomicReview,true);
  assert.equal(first.rateEvidenceVerified,false);
  assert.equal(first.commercialActivationAllowed,false);
  assert.equal((await catalogRoot.get()).exists,false);
  const badDraft=await stage({actorUid:adminUid,expectedPreviousRevision:1,candidate:candidate(2,200000)});
  assert.equal(badDraft.review.passesEconomicReview,false);
  assert.equal((await draftHead.get()).data()?.revision,2);
  assert.deepEqual((await firstRevision.get()).data(),first);
  await assert.rejects(stage(stageInput),/DRAFT_REVISION_CONFLICT/);
  await db.collection('users').doc(adminUid).update({status:'suspended'});
  await assert.rejects(stage({actorUid:adminUid,expectedPreviousRevision:2,candidate:candidate(3)}),/DRAFT_DENIED/);
  assert.equal((await draftHead.get()).data()?.revision,2);
  const draftClient=env!.authenticatedContext(adminUid).firestore();
  for(const ref of [draftHead,firstRevision]){
    await assertFails(getDoc(doc(draftClient,ref.path)));
    await assertFails(setDoc(doc(draftClient,ref.path),{status:'published'}));
  }
  console.log('PASS immutable Connect draft revisions, concurrent staging, economics review and client isolation');

  // Real Firestore emulator transactions, fake Stripe only. Competing paid
  // fulfillment requests must create exactly one isolated lot and receipt.
  await db.collection('users').doc(adminUid).update({status:'active'});
  const approvedDraft=buildApprovedConnectPlanningDraft(300);
  await stage({actorUid:adminUid,expectedPreviousRevision:2,candidate:{...approvedDraft,expectedRevision:3,catalog:{...approvedDraft.catalog,revision:3}}});
  let paid=false;
  const sessions=new Map<string,Awaited<ReturnType<SandboxCheckoutPort['create']>>>();
  const port:SandboxCheckoutPort={
    async create(order){
      const id='cs_test_'+order.orderId;
      const value={id,livemode:false,mode:'payment',currency:'brl',amount_total:order.quote.totalInCents,payment_status:'unpaid',status:'open',
        url:'https://checkout.stripe.com/c/pay/'+id,client_reference_id:order.orderId,metadata:{connect_sandbox:'1',order_id:order.orderId,fingerprint:order.fingerprint}};
      sessions.set(id,value);return value;
    },
    async retrieve(id){const value=sessions.get(id);if(!value)throw Error('missing test session');return {...value,status:paid?'complete':'open',payment_status:paid?'paid':'unpaid'};}
  };
  const sandbox=createConnectSandboxCheckout(db,{...storeOptions,port});
  const testOrder=await sandbox.create(adminUid,{requestId:'concurrent-fulfillment',expectedRevision:3,items:[{packageId:'essential',quantity:1}]});
  await assert.rejects(sandbox.fulfill(adminUid,testOrder.orderId),/SANDBOX_UNPAID/);
  paid=true;
  const fulfillment=await Promise.all([sandbox.fulfill(adminUid,testOrder.orderId),sandbox.fulfill(adminUid,testOrder.orderId)]);
  assert.equal(fulfillment.filter(x=>x.fulfillment.created).length,1);
  assert.deepEqual(fulfillment[0].fulfillment.grants,{...amount(80,12,900,20,10),reports:8});
  const syntheticLot=catalogRoot.collection('sandboxOrders').doc(testOrder.orderId).collection('sandboxFulfillment').doc('lot');
  assertLotConservation((await syntheticLot.get()).data() as AccountedLot);
  assert.equal((await db.collection(CONNECT_WALLET_ROOT).doc(testOrder.orderId).get()).exists,false);
  await assertFails(getDoc(doc(draftClient,syntheticLot.path)));
  await assertFails(setDoc(doc(draftClient,syntheticLot.path),{forged:true}));
  console.log('PASS Stripe test fulfillment with concurrent requests, six meters and isolated Firestore lot');






} finally {
  try { await env?.cleanup(); } finally { await deleteApp(app); }
}
