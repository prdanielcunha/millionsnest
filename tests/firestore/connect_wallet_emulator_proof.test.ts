/** Isolated Firestore emulator proof, NOT the production wallet adapter/schema.
 * No provider, Stripe, cloud credential or real account is permitted.
 */
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { planWalletAllocation, type Amounts } from '../../src/server/services/connectWalletAllocation.ts';
import { transitionReservation, type Reservation, type Command } from '../../src/server/services/connectReservationLifecycle.ts';

import { reserveLotUnits, settleLotUnits, retireUnavailable, assertLotConservation, type AccountedLot } from '../../src/server/services/connectWalletAccounting.ts';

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
  console.log('PASS unknown delivery retention and atomic settlement/replay');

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
} finally {
  try { await env?.cleanup(); } finally { await deleteApp(app); }
}
