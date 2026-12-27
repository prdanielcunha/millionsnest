import { before, after, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc } from 'firebase/firestore';

const projectId = 'demo-millionsnest-musicscale-live-rules';
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8180').split(':');
let env: RulesTestEnvironment;

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host, port: Number(port), rules: await readFile('firestore.rules', 'utf8') }
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, 'users/ceo'), { systemRole: 'ceo' }),
      setDoc(doc(db, 'users/administrator'), { globalRole: 'global_admin', systemRole: 'user' }),
      setDoc(doc(db, 'users/support'), { systemRole: 'ecosystem_support' }),
      setDoc(doc(db, 'users/musician'), { systemRole: 'user' }),
      setDoc(doc(db, 'users/tenant-admin'), { systemRole:'user', organizationRole:'admin', organizationId:'org-a' }),
      setDoc(doc(db, 'organizations/org-a'), {ownerUid:'tenant-admin',status:'active'}),
      setDoc(doc(db, 'organizations/org-a/members/tenant-admin'), {uid:'tenant-admin',organizationId:'org-a',role:'admin',status:'active'}),
      setDoc(doc(db, 'subscriptions/org-a'), {status:'active',features:{globalLibrary:true}}),
      setDoc(doc(db, 'globalSongs/global-1'), {title:'Original fixture',status:'active'}),
      setDoc(doc(db, 'globalSongs/global-1/revisions/1'), {title:'Private history fixture'}),
      setDoc(doc(db, 'songs/local-1'), {organizationId:'org-a',title:'Local fixture',originGlobalSongId:'global-1',originGlobalRevision:1}),
      setDoc(doc(db, 'scales/scale-1'), {organizationId:'org-a',songIds:['local-1'],readerRevisionIds:{'local-1':'pin-1'},status:'published'}),
      setDoc(doc(db, 'scaleReaderRevisions/pin-1'), {organizationId:'org-a',songId:'local-1'}),
      setDoc(doc(db, 'globalLibraryRightsGrants/global-1'), {status:'authorized'}),
      setDoc(doc(db, 'globalLibraryRightsGrants/global-1/revisions/1'), {status:'authorized'}),
      setDoc(doc(db, 'globalLibraryContributionOrigins/global-1'), {organizationId:'org-a'}),
      setDoc(doc(db, 'globalLibrarySharingPreferences/org-a'), {organizationId:'org-a',enabled:true,noticeVersion:'library-sharing-v1',revision:1,updatedBy:'tenant-admin'}),
      setDoc(doc(db, 'globalLibraryCandidates/candidate-1'), { status: 'pending_review', title: 'Song' }),
      setDoc(doc(db, 'globalLibraryCandidates/candidate-1/occurrences/occ-1'), { source: { organizationId: 'org-b' } }),
      setDoc(doc(db, 'songDiscoveryInbox/org-b_song-1'), { sourceOrganizationId: 'org-b' }),
    ]);
  });
});

for (const role of ['ceo', 'administrator', 'support']) {
  test(role + ' can read cross-org pending candidates and inbox', async () => {
    const db = env.authenticatedContext(role).firestore();
    await assertSucceeds(getDoc(doc(db, 'globalLibraryCandidates/candidate-1')));
    await assertSucceeds(getDoc(doc(db, 'globalLibraryCandidates/candidate-1/occurrences/occ-1')));
    await assertSucceeds(getDocs(collection(db, 'globalLibraryCandidates')));
    await assertSucceeds(getDoc(doc(db, 'songDiscoveryInbox/org-b_song-1')));
  });
  test(role + ' cannot change pending reviews directly', async () => {
    const db = env.authenticatedContext(role).firestore();
    await assertFails(setDoc(doc(db, 'globalLibraryCandidates/candidate-2'), { status: 'approved' }));
  });
}
for (const role of ['tenant-admin', 'musician']) {
  test(role + ' never receives global curation access', async () => {
    const db = env.authenticatedContext(role).firestore();
    await assertFails(getDoc(doc(db, 'globalLibraryCandidates/candidate-1')));
    await assertFails(getDocs(collection(db, 'globalLibraryCandidates')));
    await assertFails(getDoc(doc(db, 'globalLibraryCandidates/candidate-1/occurrences/occ-1')));
    await assertFails(getDoc(doc(db, 'songDiscoveryInbox/org-b_song-1')));
    await assertFails(setDoc(doc(db, 'globalLibraryCandidates/candidate-2'), { status: 'pending_review' }));
  });
}


test('paid access is preserved; direct catalog writes and unentitled access remain denied', async()=>{
  const paid=env.authenticatedContext('tenant-admin').firestore();
  const global=env.authenticatedContext('ceo').firestore();
  const free=env.authenticatedContext('musician').firestore();
  await assertSucceeds(getDoc(doc(paid,'globalSongs/global-1')));
  await assertSucceeds(getDoc(doc(global,'globalSongs/global-1')));
  await assertFails(getDoc(doc(free,'globalSongs/global-1')));
  await assertFails(updateDoc(doc(global,'globalSongs/global-1'),{title:'Not authorized through SDK'}));
  await assertFails(setDoc(doc(global,'globalSongs/global-2'),{title:'Not authorized through SDK'}));
});

test('even global staff cannot read private rights, history, pins or provenance directly',async()=>{
  for(const uid of ['ceo','support','tenant-admin','musician']){
    const db=env.authenticatedContext(uid).firestore();
    for(const path of ['globalSongs/global-1/revisions/1','globalLibraryRightsGrants/global-1',
      'globalLibraryRightsGrants/global-1/revisions/1','globalLibraryContributionOrigins/global-1',
      'globalLibrarySharingPreferences/org-a','scaleReaderRevisions/pin-1']){
      await assertFails(getDoc(doc(db,path)));
      await assertFails(setDoc(doc(db,path),{attempt:true}));
    }
  }
});

test('tenant managers retain ordinary song and scale edits but cannot forge links or pins',async()=>{
  const db=env.authenticatedContext('tenant-admin').firestore();
  await assertSucceeds(updateDoc(doc(db,'songs/local-1'),{title:'Edited local fixture'}));
  await assertFails(updateDoc(doc(db,'songs/local-1'),{originGlobalRevision:99}));
  await assertFails(setDoc(doc(db,'songs/fake-link'),{organizationId:'org-a',originGlobalSongId:'global-1'}));
  await assertSucceeds(setDoc(doc(db,'songs/private-new'),{organizationId:'org-a',title:'Private new fixture'}));
  await assertSucceeds(updateDoc(doc(db,'scales/scale-1'),{name:'Renamed scale'}));
  await assertFails(updateDoc(doc(db,'scales/scale-1'),{readerRevisionIds:{'local-1':'forged'}}));
  await assertFails(updateDoc(doc(db,'scales/scale-1'),{songIds:['local-1','private-new']}));
  await assertFails(setDoc(doc(db,'scales/fake-pin'),{organizationId:'org-a',readerRevisionIds:{'local-1':'pin-1'}}));
});

test('legacy submission requires active sharing preference and real submitter',async()=>{
  const db=env.authenticatedContext('tenant-admin').firestore();
  await assertSucceeds(setDoc(doc(db,'songSubmissions/sub-1'),{organizationId:'org-a',submittedBy:'tenant-admin'}));
  await assertFails(setDoc(doc(db,'songSubmissions/sub-2'),{organizationId:'org-a',submittedBy:'ceo'}));
  await env.withSecurityRulesDisabled(async context=>{
    await updateDoc(doc(context.firestore(),'globalLibrarySharingPreferences/org-a'),{enabled:false});
  });
  await assertFails(setDoc(doc(db,'songSubmissions/sub-3'),{organizationId:'org-a',submittedBy:'tenant-admin'}));
});
