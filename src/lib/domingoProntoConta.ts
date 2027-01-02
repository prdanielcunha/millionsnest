// Domingo Escalado — conta gratuita e cultos salvos.
//
// Modelo de conta (decisão de Daniel, 27/12/2026): é a MESMA conta
// MillionsNest (mesmo Firebase Auth/uid do hub), em estado de
// pré-cadastro: só o produto gratuito Domingo Escalado ativo, sem
// organização de igreja e sem tocar escalas/repertório do MusicScale.
// Se a pessoa assinar MusicScale/Nest Affiliate/outro produto depois,
// o mesmo uid/e-mail ganha o produto pago pelo fluxo normal do hub
// (bootstrap/trial/checkout existentes) — sem segundo cadastro.
// Importar o culto para o MusicScale continua fase 2, com prévia.

import {
  fetchSignInMethodsForEmail,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase.js';
import {
  CULTOS,
  CULTOS_CODIGO,
  MAX_MUSICAS,
  MOMENTOS,
  limparNome,
  ordenarPorMomento,
  type Culto,
  type Momento,
  dataValida,
  proximoDomingo,
  type MusicaDomingoPronto,
} from './domingoPronto.js';

export const COLECAO_LEADS = 'domingo_pronto_leads';
export const COLECAO_CULTOS = 'domingo_pronto_cultos';
export const MAX_CULTOS_SALVOS = 60;

/** Marca que a conta nasceu no Domingo Escalado: o hub não deve criar organização. */
export const CHAVE_CONTA_GRATIS = 'mn_domingo_pronto_conta_gratis';
const CHAVE_EMAIL = 'mn_domingo_pronto_email';
const CHAVE_PENDENTE = 'mn_domingo_pronto_pendente';

export interface CultoSalvo {
  id: string;
  ownerUid: string;
  titulo: string;
  culto: Culto;
  musicas: MusicaDomingoPronto[];
  dataCulto: string;
  atualizadoEm: Date | null;
  criadoEm: Date | null;
}

export interface PerfilDomingoPronto {
  email: string;
  displayName: string | null;
  igreja: string;
  cidade: string;
  novidades: boolean;
}

export interface CultoPendente {
  culto: Culto;
  dataCulto: string;
  musicas: MusicaDomingoPronto[];
  igreja: string;
  cidade: string;
  novidades: boolean;
}

function musicasValidas(valor: unknown): MusicaDomingoPronto[] | null {
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > MAX_MUSICAS) return null;
  const musicas: MusicaDomingoPronto[] = [];
  for (const item of valor) {
    if (!item || typeof item !== 'object') return null;
    const nome = limparNome(String((item as { nome?: unknown }).nome ?? ''));
    const momento = (item as { momento?: unknown }).momento;
    if (!nome || !MOMENTOS.includes(momento as Momento)) return null;
    musicas.push({ nome, momento: momento as Momento });
  }
  return musicas;
}

export function guardarPendente(pendente: CultoPendente) {
  try {
    localStorage.setItem(CHAVE_CONTA_GRATIS, '1');
    localStorage.setItem(CHAVE_PENDENTE, JSON.stringify(pendente));
  } catch {
    // Sem armazenamento local o fluxo de link mágico pede o e-mail de novo.
  }
}

export function lerPendente(): CultoPendente | null {
  try {
    const bruto = localStorage.getItem(CHAVE_PENDENTE);
    if (!bruto) return null;
    const dados = JSON.parse(bruto) as Partial<CultoPendente>;
    if (!CULTOS.includes(dados.culto as Culto)) return null;
    const musicas = musicasValidas(dados.musicas);
    if (!musicas) return null;
    return {
      culto: dados.culto as Culto,
      dataCulto: dataValida(dados.dataCulto) ? dados.dataCulto : proximoDomingo(),
      musicas,
      igreja: String(dados.igreja ?? '').slice(0, 120),
      cidade: String(dados.cidade ?? '').slice(0, 120),
      novidades: dados.novidades === true,
    };
  } catch {
    return null;
  }
}

export function limparPendente() {
  try {
    localStorage.removeItem(CHAVE_PENDENTE);
  } catch {
    // Nada a fazer.
  }
}

export function emailGuardado(): string {
  try {
    return localStorage.getItem(CHAVE_EMAIL) ?? '';
  } catch {
    return '';
  }
}

/** Envia o link mágico. Exige o provedor "Email link" ativo no console Firebase. */
export async function enviarLinkEmail(email: string): Promise<void> {
  const limpo = email.trim().toLowerCase();
  if (MOCK_QA) {
    localStorage.setItem(CHAVE_CONTA_GRATIS, '1');
    localStorage.setItem(CHAVE_EMAIL, limpo);
    localStorage.setItem('mn_mock_link', `${window.location.origin}/musicscale/domingo-escalado?entrar=1&mode=signIn&oobCode=mock-${limpo}`);
    return;
  }
  localStorage.setItem(CHAVE_CONTA_GRATIS, '1');
  localStorage.setItem(CHAVE_EMAIL, limpo);
  try {
    const metodos = await fetchSignInMethodsForEmail(auth, limpo);
    if (metodos.length > 0 && !metodos.includes('emailLink') && !metodos.includes('password')) {
      throw Object.assign(new Error('conta-google-existente'), { code: 'domingo/conta-google' });
    }
  } catch (erro) {
    if ((erro as { code?: string })?.code === 'domingo/conta-google') throw erro;
    // Sem essa checagem o fluxo segue; o Firebase ainda protege a conta.
  }
  await sendSignInLinkToEmail(auth, limpo, {
    url: `${window.location.origin}/musicscale/domingo-escalado?entrar=1`,
    handleCodeInApp: true,
  });
}

export function ehLinkDeEntrada(url: string): boolean {
  if (MOCK_QA) return url.includes('mode=signIn') && url.includes('oobCode=mock-');
  return Boolean(auth) && isSignInWithEmailLink(auth, url);
}

export async function concluirLinkEmail(email: string, url: string): Promise<User> {
  localStorage.setItem(CHAVE_CONTA_GRATIS, '1');
  if (MOCK_QA) return usuarioMock(email.trim().toLowerCase());
  const credencial = await signInWithEmailLink(auth, email.trim().toLowerCase(), url);
  return credencial.user;
}

export async function entrarComGoogle(): Promise<User> {
  localStorage.setItem(CHAVE_CONTA_GRATIS, '1');
  if (MOCK_QA) return usuarioMock('google@exemplo.com');
  const credencial = await signInWithPopup(auth, googleProvider);
  return credencial.user;
}

export async function sairDaContaGratis(): Promise<void> {
  limparPendente();
  if (MOCK_QA) { localStorage.removeItem(MOCK_SESSAO); return; }
  await signOut(auth);
}

/**
 * Cria ou atualiza o lead/perfil mínimo da pessoa. Igreja, cidade e
 * consentimento de novidades são opcionais e nunca bloqueiam salvar.
 */
export async function garantirPerfil(
  user: User,
  extras: { igreja: string; cidade: string; novidades: boolean },
): Promise<PerfilDomingoPronto> {
  if (MOCK_QA) {
    const leads = lerMock<Record<string, PerfilDomingoPronto>>(MOCK_LEADS, {});
    const perfil = {
      email: user.email ?? '', displayName: user.displayName ?? null,
      igreja: extras.igreja.trim() || leads[user.uid]?.igreja || '',
      cidade: extras.cidade.trim() || leads[user.uid]?.cidade || '',
      novidades: extras.novidades || leads[user.uid]?.novidades === true,
    };
    leads[user.uid] = perfil; gravarMock(MOCK_LEADS, leads);
    return perfil;
  }
  const ref = doc(db, COLECAO_LEADS, user.uid);
  const existente = await getDoc(ref);
  const base = {
    uid: user.uid,
    email: user.email ?? '',
    displayName: user.displayName ?? null,
    origem: 'domingo_pronto',
  };
  if (!existente.exists()) {
    await setDoc(ref, {
      ...base,
      igreja: extras.igreja.trim().slice(0, 120),
      cidade: extras.cidade.trim().slice(0, 120),
      novidades: extras.novidades,
      contaEstado: 'pre_cadastro',
      produtoAtivo: 'domingo_pronto',
      cultosSalvos: 0,
      compartilhamentos: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    return {
      email: base.email,
      displayName: base.displayName,
      igreja: extras.igreja.trim(),
      cidade: extras.cidade.trim(),
      novidades: extras.novidades,
    };
  }
  const dados = existente.data();
  const igreja = extras.igreja.trim() || String(dados.igreja ?? '');
  const cidade = extras.cidade.trim() || String(dados.cidade ?? '');
  const novidades = extras.novidades || dados.novidades === true;
  await updateDoc(ref, {
    ...base,
    contaEstado: String(dados.contaEstado ?? 'pre_cadastro'),
    produtoAtivo: String(dados.produtoAtivo ?? 'domingo_pronto'),
    igreja: igreja.slice(0, 120),
    cidade: cidade.slice(0, 120),
    novidades,
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  });
  return { email: base.email, displayName: base.displayName, igreja, cidade, novidades };
}

export async function lerPerfil(uid: string): Promise<PerfilDomingoPronto | null> {
  if (MOCK_QA) return lerMock<Record<string, PerfilDomingoPronto>>(MOCK_LEADS, {})[uid] ?? null;
  const snap = await getDoc(doc(db, COLECAO_LEADS, uid));
  if (!snap.exists()) return null;
  const dados = snap.data();
  return {
    email: String(dados.email ?? ''),
    displayName: (dados.displayName as string | null) ?? null,
    igreja: String(dados.igreja ?? ''),
    cidade: String(dados.cidade ?? ''),
    novidades: dados.novidades === true,
  };
}

export async function salvarPerfilLeve(
  uid: string,
  extras: { igreja: string; cidade: string; novidades: boolean },
): Promise<void> {
  if (MOCK_QA) {
    const leads = lerMock<Record<string, PerfilDomingoPronto>>(MOCK_LEADS, {});
    if (leads[uid]) { leads[uid] = { ...leads[uid], ...extras }; gravarMock(MOCK_LEADS, leads); }
    return;
  }
  await updateDoc(doc(db, COLECAO_LEADS, uid), {
    igreja: extras.igreja.trim().slice(0, 120),
    cidade: extras.cidade.trim().slice(0, 120),
    novidades: extras.novidades,
    updatedAt: serverTimestamp(),
  });
}

function paraCultoSalvo(id: string, dados: Record<string, unknown>): CultoSalvo | null {
  if (!CULTOS.includes(dados.culto as Culto)) return null;
  const musicas = musicasValidas(dados.musicas);
  if (!musicas) return null;
  const atualizado = dados.updatedAt as { toDate?: () => Date } | undefined;
  const criado = dados.createdAt as { toDate?: () => Date } | undefined;
  return {
    id,
    ownerUid: String(dados.ownerUid ?? ''),
    titulo: String(dados.titulo ?? `Culto de ${dados.culto as string}`).slice(0, 120),
    culto: dados.culto as Culto,
    musicas,
    dataCulto: dataValida(dados.dataCulto) ? dados.dataCulto : proximoDomingo(),
    atualizadoEm: atualizado?.toDate ? atualizado.toDate() : null,
    criadoEm: criado?.toDate ? criado.toDate() : null,
  };
}

export async function salvarNovoCulto(
  user: User,
  culto: Culto,
  musicas: MusicaDomingoPronto[],
  dataCulto: string = proximoDomingo(),
): Promise<string> {
  const ordenadas = ordenarPorMomento(musicas).slice(0, MAX_MUSICAS);
  if (MOCK_QA) {
    const cultos = lerMock<CultoMock[]>(MOCK_CULTOS, []);
    const id = `mock${Date.now().toString(36)}${cultos.length}`;
    cultos.push({
      id, ownerUid: user.uid, titulo: `Culto de ${culto}`, culto,
      musicas: ordenarPorMomento(musicas).slice(0, MAX_MUSICAS), dataCulto,
      atualizadoEm: new Date(), criadoEm: new Date(), atualizadoEmISO: new Date().toISOString(), criadoEmISO: new Date().toISOString(),
    });
    gravarMock(MOCK_CULTOS, cultos);
    return id;
  }
  const ref = await addDoc(collection(db, COLECAO_CULTOS), {
    ownerUid: user.uid,
    titulo: `Culto de ${culto}`,
    culto,
    cultoCodigo: CULTOS_CODIGO[culto],
    musicas: ordenadas,
    dataCulto,
    compartilhavel: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  updateDoc(doc(db, COLECAO_LEADS, user.uid), {
    cultosSalvos: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);
  return ref.id;
}

export async function atualizarCultoSalvo(
  id: string,
  culto: Culto,
  musicas: MusicaDomingoPronto[],
  dataCulto: string = proximoDomingo(),
): Promise<void> {
  if (MOCK_QA) {
    const cultos = lerMock<CultoMock[]>(MOCK_CULTOS, []).map((c) =>
      c.id === id ? { ...c, titulo: `Culto de ${culto}`, culto, dataCulto, musicas: ordenarPorMomento(musicas), atualizadoEmISO: new Date().toISOString() } : c);
    gravarMock(MOCK_CULTOS, cultos);
    return;
  }
  await updateDoc(doc(db, COLECAO_CULTOS, id), {
    titulo: `Culto de ${culto}`,
    culto,
    cultoCodigo: CULTOS_CODIGO[culto],
    musicas: ordenarPorMomento(musicas).slice(0, MAX_MUSICAS),
    dataCulto,
    updatedAt: serverTimestamp(),
  });
}

export async function listarMeusCultos(uid: string): Promise<CultoSalvo[]> {
  if (MOCK_QA) {
    return lerMock<CultoMock[]>(MOCK_CULTOS, [])
      .filter((c) => c.ownerUid === uid)
      .map((c) => ({ ...c, atualizadoEm: new Date(c.atualizadoEmISO), criadoEm: new Date(c.criadoEmISO ?? c.atualizadoEmISO) }))
      .sort((a, b) => (b.atualizadoEm?.getTime() ?? 0) - (a.atualizadoEm?.getTime() ?? 0));
  }
  const consulta = query(
    collection(db, COLECAO_CULTOS),
    where('ownerUid', '==', uid),
    limit(MAX_CULTOS_SALVOS),
  );
  const snap = await getDocs(consulta);
  // Ordenação no cliente: evita exigir índice composto novo no Firestore.
  return snap.docs
    .map((documento) => paraCultoSalvo(documento.id, documento.data()))
    .filter((culto): culto is CultoSalvo => culto !== null)
    .sort((a, b) => (b.atualizadoEm?.getTime() ?? 0) - (a.atualizadoEm?.getTime() ?? 0));
}

/** Leitura pública pelo id do link curto. Nunca expõe e-mail nem dona. */
export async function obterCultoCompartilhado(id: string): Promise<CultoSalvo | null> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return null;
  if (MOCK_QA) {
    const salvo = lerMock<CultoMock[]>(MOCK_CULTOS, []).find((c) => c.id === id);
    return salvo ? { ...salvo, atualizadoEm: new Date(salvo.atualizadoEmISO), criadoEm: new Date(salvo.criadoEmISO ?? salvo.atualizadoEmISO) } : null;
  }
  const snap = await getDoc(doc(db, COLECAO_CULTOS, id));
  if (!snap.exists()) return null;
  return paraCultoSalvo(snap.id, snap.data());
}

export async function duplicarCultoSalvo(user: User, salvo: CultoSalvo): Promise<string> {
  return salvarNovoCulto(user, salvo.culto, salvo.musicas, salvo.dataCulto);
}

export async function excluirCultoSalvo(id: string): Promise<void> {
  if (MOCK_QA) {
    gravarMock(MOCK_CULTOS, lerMock<CultoMock[]>(MOCK_CULTOS, []).filter((c) => c.id !== id));
    return;
  }
  await deleteDoc(doc(db, COLECAO_CULTOS, id));
}

export function linkCultoSalvo(origem: string, id: string): string {
  return `${origem}/musicscale/domingo-escalado?s=${id}`;
}

export function exibirLinkCultoSalvo(link: string): string {
  try {
    const url = new URL(link);
    const host =
      url.hostname === 'localhost' || url.hostname === '127.0.0.1'
        ? 'millionsnest.com'
        : url.host;
    return `${host}${url.pathname}${url.search}`;
  } catch {
    return 'millionsnest.com/musicscale/domingo-escalado';
  }
}

// ---------------------------------------------------------------------------
// Mock fiel SOMENTE para QA local (build com VITE_DOMINGO_PRONTO_MOCK=1).
// Em produção a variável não existe e este caminho é código morto: não há
// como ativá-lo em runtime. Existe porque o emulador de Firestore deste
// ambiente devolve 503 para qualquer documento; as Rules reais são
// provadas pela suíte tests/firestore/domingo_pronto.rules.test.ts no CI.
// ---------------------------------------------------------------------------
export const MOCK_QA = import.meta.env.VITE_DOMINGO_PRONTO_MOCK === '1';
const MOCK_CULTOS = 'mn_mock_domingo_cultos';
const MOCK_LEADS = 'mn_mock_domingo_leads';
const MOCK_SESSAO = 'mn_mock_domingo_sessao';

interface CultoMock extends CultoSalvo { atualizadoEmISO: string; criadoEmISO?: string }
function lerMock<T>(chave: string, padrao: T): T {
  try { return JSON.parse(localStorage.getItem(chave) ?? '') as T; } catch { return padrao; }
}
function gravarMock(chave: string, valor: unknown) {
  localStorage.setItem(chave, JSON.stringify(valor));
}
export function sessaoMock(): User | null {
  if (!MOCK_QA) return null;
  const sessao = lerMock<{ uid: string; email: string } | null>(MOCK_SESSAO, null);
  return sessao ? ({ uid: sessao.uid, email: sessao.email, displayName: null } as User) : null;
}
function usuarioMock(email: string): User {
  const uid = `mock-${email.replace(/[^a-z0-9]/gi, '-')}`;
  gravarMock(MOCK_SESSAO, { uid, email });
  return { uid, email, displayName: null } as User;
}

export function registrarCompartilhamento(uid: string) {
  if (MOCK_QA) return;
  updateDoc(doc(db, COLECAO_LEADS, uid), {
    compartilhamentos: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);
}
