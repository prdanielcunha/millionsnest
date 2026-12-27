import { after, before, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { readFile } from 'node:fs/promises';

let env: RulesTestEnvironment;
const [firestoreHost, firestorePort] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8180').split(':');

const DONA = { uid: 'dona-uid', email: 'dona@exemplo.com' };
const OUTRA = { uid: 'outra-uid', email: 'outra@exemplo.com' };
const ADMIN = { uid: 'admin-uid', email: 'admin@exemplo.com' };

function leadDe(uid: string, email: string) {
  return {
    uid,
    email,
    displayName: null,
    igreja: 'Igreja Exemplo',
    cidade: 'Cambé',
    novidades: true,
    origem: 'domingo_pronto',
    contaEstado: 'pre_cadastro',
    produtoAtivo: 'domingo_pronto',
    cultosSalvos: 0,
    compartilhamentos: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  };
}

function cultoDe(ownerUid: string) {
  return {
    ownerUid,
    titulo: 'Culto de Santa Ceia',
    culto: 'Santa Ceia',
    cultoCodigo: 'santa-ceia',
    musicas: [
      { nome: 'A Mensagem da Cruz', momento: 'Ceia' },
      { nome: 'Porque Ele Vive', momento: 'Resposta' },
    ],
    dataCulto: '2027-01-04',
    compartilhavel: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-millionsnest-domingo-pronto-rules',
    firestore: {
      host: firestoreHost,
      port: Number(firestorePort),
      rules: await readFile('firestore.rules', 'utf8'),
    },
  });
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users', ADMIN.uid), { systemRole: 'global_admin' });
    await setDoc(doc(db, 'domingo_pronto_leads', DONA.uid), {
      ...leadDe(DONA.uid, DONA.email),
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginAt: new Date(),
    });
    await setDoc(doc(db, 'domingo_pronto_cultos', 'culto-da-dona'), {
      ...cultoDe(DONA.uid),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });
});

after(async () => env.cleanup());

test('dona cria e lê o próprio lead; outra pessoa e visitante não leem', async () => {
  const dbDona = env.authenticatedContext(DONA.uid, { email: DONA.email }).firestore();
  await assertSucceeds(getDoc(doc(dbDona, 'domingo_pronto_leads', DONA.uid)));

  const dbOutra = env.authenticatedContext(OUTRA.uid, { email: OUTRA.email }).firestore();
  await assertFails(getDoc(doc(dbOutra, 'domingo_pronto_leads', DONA.uid)));
  await assertSucceeds(setDoc(doc(dbOutra, 'domingo_pronto_leads', OUTRA.uid), leadDe(OUTRA.uid, OUTRA.email)));

  const dbVisitante = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(dbVisitante, 'domingo_pronto_leads', DONA.uid)));
  await assertFails(getDocs(collection(dbVisitante, 'domingo_pronto_leads')));
});

test('lead com e-mail diferente do token ou campo extra é recusado', async () => {
  const db = env.authenticatedContext('terceira-uid', { email: 'terceira@exemplo.com' }).firestore();
  await assertFails(setDoc(
    doc(db, 'domingo_pronto_leads', 'terceira-uid'),
    leadDe('terceira-uid', 'outro@exemplo.com'),
  ));
  await assertFails(setDoc(doc(db, 'domingo_pronto_leads', 'terceira-uid'), {
    ...leadDe('terceira-uid', 'terceira@exemplo.com'),
    organizationId: 'org-invasora',
  }));
});

test('administrador global lê leads; pessoa comum não lista leads alheios', async () => {
  const dbAdmin = env.authenticatedContext(ADMIN.uid, { email: ADMIN.email }).firestore();
  await assertSucceeds(getDocs(collection(dbAdmin, 'domingo_pronto_leads')));

  const dbOutra = env.authenticatedContext(OUTRA.uid, { email: OUTRA.email }).firestore();
  await assertFails(getDocs(collection(dbOutra, 'domingo_pronto_leads')));
  await assertSucceeds(getDocs(query(
    collection(dbOutra, 'domingo_pronto_leads'),
    where('uid', '==', OUTRA.uid),
  )));
});

test('visitante com link lê o culto compartilhado, mas não lista a coleção', async () => {
  const dbVisitante = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(dbVisitante, 'domingo_pronto_cultos', 'culto-da-dona')));
  await assertFails(getDocs(collection(dbVisitante, 'domingo_pronto_cultos')));
  await assertFails(updateDoc(doc(dbVisitante, 'domingo_pronto_cultos', 'culto-da-dona'), {
    titulo: 'Invadido',
    updatedAt: serverTimestamp(),
  }));
});

test('dona cria, lista, edita e exclui os próprios cultos', async () => {
  const dbDona = env.authenticatedContext(DONA.uid, { email: DONA.email }).firestore();
  await assertSucceeds(setDoc(doc(dbDona, 'domingo_pronto_cultos', 'culto-novo'), cultoDe(DONA.uid)));
  await assertSucceeds(getDocs(query(
    collection(dbDona, 'domingo_pronto_cultos'),
    where('ownerUid', '==', DONA.uid),
  )));
  await assertSucceeds(updateDoc(doc(dbDona, 'domingo_pronto_cultos', 'culto-novo'), {
    titulo: 'Culto de Santa Ceia',
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(deleteDoc(doc(dbDona, 'domingo_pronto_cultos', 'culto-novo')));
});

test('outra pessoa não edita, não exclui e não lista cultos da dona', async () => {
  const dbOutra = env.authenticatedContext(OUTRA.uid, { email: OUTRA.email }).firestore();
  await assertFails(updateDoc(doc(dbOutra, 'domingo_pronto_cultos', 'culto-da-dona'), {
    titulo: 'Invadido',
    updatedAt: serverTimestamp(),
  }));
  await assertFails(deleteDoc(doc(dbOutra, 'domingo_pronto_cultos', 'culto-da-dona')));
  await assertFails(getDocs(query(
    collection(dbOutra, 'domingo_pronto_cultos'),
    where('ownerUid', '==', DONA.uid),
  )));
  await assertFails(setDoc(doc(dbOutra, 'domingo_pronto_cultos', 'culto-falso'), cultoDe(DONA.uid)));
});

test('culto inválido é recusado: música longa, momento errado, campo do app', async () => {
  const dbDona = env.authenticatedContext(DONA.uid, { email: DONA.email }).firestore();
  await assertFails(setDoc(doc(dbDona, 'domingo_pronto_cultos', 'culto-longo'), {
    ...cultoDe(DONA.uid),
    musicas: [{ nome: 'x'.repeat(81), momento: 'Ceia' }],
  }));
  await assertFails(setDoc(doc(dbDona, 'domingo_pronto_cultos', 'culto-momento'), {
    ...cultoDe(DONA.uid),
    musicas: [{ nome: 'Música', momento: 'Palco' }],
  }));
  await assertFails(setDoc(doc(dbDona, 'domingo_pronto_cultos', 'culto-app'), {
    ...cultoDe(DONA.uid),
    organizationId: 'org-da-igreja',
  }));
  await assertFails(setDoc(doc(dbDona, 'domingo_pronto_cultos', 'culto-muitas'), {
    ...cultoDe(DONA.uid),
    musicas: Array.from({ length: 13 }, (_, i) => ({ nome: `Música ${i}`, momento: 'Ceia' })),
  }));
});

test('cliente não nasce assinante nem muda o estado comercial', async () => {
  const db = env.authenticatedContext('quarta-uid', { email: 'quarta@exemplo.com' }).firestore();
  await assertFails(setDoc(doc(db, 'domingo_pronto_leads', 'quarta-uid'), {
    ...leadDe('quarta-uid', 'quarta@exemplo.com'),
    contaEstado: 'assinante',
    produtoAtivo: 'musicscale',
  }));
  const dbDona = env.authenticatedContext(DONA.uid, { email: DONA.email }).firestore();
  await assertFails(updateDoc(doc(dbDona, 'domingo_pronto_leads', DONA.uid), {
    contaEstado: 'assinante',
    updatedAt: serverTimestamp(),
  }));
});
