import * as crypto from 'node:crypto';
import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import {resolveNestLocalAiEntitlement, type NestLocalAiEntitlement} from './NestLocalAiEntitlement.js';
import type { Request, Response } from 'express';
import { isGlobalPrivilegedRole } from '../../lib/permissionService.js';
import { resolveEcosystemAppAccess, type EcosystemAppId } from './EcosystemAccessResolver.js';

const ISSUER = 'https://millionsnest.com';
const AUDIENCE = 'nestai';
const TOKEN_TTL_SECONDS = 300;
const RESOLVER_APPS = new Set<EcosystemAppId>(['musicscale', 'nestfinance', 'nestlocal', 'nestjourney']);
const PUBLIC_GUEST_APPS = new Set(['nestlume']);

const KNOWN_APPS = new Set([
  'millionsnest',
  'musicscale',
  'nestfinance',
  'nestlocal',
  'nestjourney',
  'connect',
  'nestaffiliate',
  'nestlume',
  'nestai',
  'lumevia',
]);

type PrivateJwk = JsonWebKey & { d?: string };
type PublicSigningJwk = JsonWebKey & { kid: string; alg: 'ES256'; use: 'sig' };

function parsePrivateJwk(env: NodeJS.ProcessEnv = process.env): PrivateJwk {
  const raw = String(env.NESTAI_SIGNING_PRIVATE_JWK || '').trim();
  if (!raw) throw new Error('NESTAI_SIGNING_KEY_MISSING');
  const jwk = JSON.parse(raw) as PrivateJwk;
  if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.d || !jwk.x || !jwk.y) {
    throw new Error('NESTAI_SIGNING_KEY_INVALID');
  }
  return jwk;
}

function publicJwkFromPrivate(privateJwk: PrivateJwk): PublicSigningJwk {
  const canonical = JSON.stringify({
    crv: privateJwk.crv,
    kty: privateJwk.kty,
    x: privateJwk.x,
    y: privateJwk.y,
  });
  const kid = crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 24);
  return {
    kty: 'EC',
    crv: 'P-256',
    x: privateJwk.x,
    y: privateJwk.y,
    kid,
    alg: 'ES256',
    use: 'sig',
  };
}

function encodeJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

export function getNestAiJwks(env: NodeJS.ProcessEnv = process.env): { keys: PublicSigningJwk[] } {
  return { keys: [publicJwkFromPrivate(parsePrivateJwk(env))] };
}

export function issueNestAiToken(params: {
  uid: string;
  organizationId: string;
  appId: string;
  appCheckAppId: string;
  capabilities?: string[];
  aiEntitlement?: NestLocalAiEntitlement;
  tokenType?: 'user' | 'guest' | 'service';
  locale?: "pt-BR" | "en" | "es";
  nowSeconds?: number;
  env?: NodeJS.ProcessEnv;
}): { token: string; expiresIn: number } {
  const env = params.env ?? process.env;
  const privateJwk = parsePrivateJwk(env);
  const publicJwk = publicJwkFromPrivate(privateJwk);
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: 'ES256', typ: 'JWT', kid: publicJwk.kid });
  const payload = encodeJson({
    iss: ISSUER,
    aud: AUDIENCE,
    sub: params.uid,
    organizationId: params.organizationId,
    appId: params.appId,
    capabilities: params.capabilities ?? ['ai:run', 'ai:stream'],
    scopes: params.capabilities ?? ['ai:run', 'ai:stream'],
    tokenType: params.tokenType ?? 'user',
    appCheckAppId: params.appCheckAppId,
    ...(params.aiEntitlement && params.appId === 'nestlocal' ? { aiEntitlement: params.aiEntitlement } : {}),
    ...(params.locale ? { locale: params.locale } : {}),
    iat: now,
    nbf: now - 5,
    exp: now + TOKEN_TTL_SECONDS,
    jti: crypto.randomUUID(),
  });
  const input = `${header}.${payload}`;
  const key = crypto.createPrivateKey({ key: privateJwk as crypto.JsonWebKey, format: 'jwk' });
  const signature = crypto.sign('sha256', Buffer.from(input), {
    key,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
  return { token: `${input}.${signature}`, expiresIn: TOKEN_TTL_SECONDS };
}

async function genericAppAccess(params: {
  db: admin.firestore.Firestore;
  uid: string;
  organizationId: string;
  appId: string;
}): Promise<boolean> {
  const { db, uid, organizationId, appId } = params;
  const [userDoc, orgDoc, memberDoc] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('organizations').doc(organizationId).get(),
    db.collection('organizations').doc(organizationId).collection('members').doc(uid).get(),
  ]);
  if (!userDoc.exists || !orgDoc.exists) return false;
  const user = userDoc.data() || {};
  if (isGlobalPrivilegedRole(user.systemRole || user.globalRole)) return true;

  const org = orgDoc.data() || {};
  if (['inactive', 'archived', 'suspended', 'disabled'].includes(String(org.status || '').toLowerCase()) || org.disabled === true) {
    return false;
  }

  const owner = [org.ownerUid, org.ownerId, org.ownerUserId, org.owner_user_id].some((value) => value === uid);
  const member = memberDoc.exists ? memberDoc.data() || {} : {};
  const memberActive = memberDoc.exists
    && member.enabled !== false
    && !['inactive', 'suspended', 'disabled', 'removed', 'revoked', 'archived'].includes(String(member.status || 'active').toLowerCase());
  if (!owner && !memberActive) return false;

  const app = org.apps?.[appId];
  const enabledApps = Array.isArray(org.enabledApps) ? org.enabledApps : [];
  return app === true
    || app?.enabled === true
    || ['active', 'trialing'].includes(String(app?.status || '').toLowerCase())
    || enabledApps.includes(appId);
}

// Lumévia uses personal identities and its own database; no organization or global admin grant.
export function lumeviaAppCheckAllowed(appId: string, demo = false, env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NESTAI_LUMEVIA_ENABLED === 'true' && (!demo || env.NESTAI_LUMEVIA_DEMO_ENABLED === 'true') && !!env.NESTAI_LUMEVIA_APP_CHECK_ID && appId === env.NESTAI_LUMEVIA_APP_CHECK_ID;
}
export async function authorizeLumeviaStudio(decoded: Pick<admin.auth.DecodedIdToken,'uid'|'email'|'email_verified'|'firebase'>, db: admin.firestore.Firestore): Promise<boolean> {
  if (!decoded.uid || decoded.uid.includes('/') || decoded.firebase?.sign_in_provider !== 'google.com' || decoded.email_verified !== true || !decoded.email) return false;
  const owner = await db.collection('admins').doc(decoded.uid).get();
  if (owner.data()?.active === true) return true;
  const email=decoded.email.trim().toLowerCase();
  if (!email || email.includes('/') || email.length>254) return false;
  return (await db.collection('teamAccess').doc(email).get()).data()?.active === true;
}

export async function authorizeNestAiApp(params: {
  db: admin.firestore.Firestore;
  uid: string;
  organizationId: string;
  appId: string;
}): Promise<boolean> {
  if (!KNOWN_APPS.has(params.appId) || params.appId === 'lumevia') return false; // Dedicated authorization branch only.
  if (params.appId === 'millionsnest' && params.organizationId !== 'global') return false;
  // Hub AI summaries are ecosystem-level capabilities, not organization-admin features.
  // Both NestAI console and MillionsNest Hub require a global privileged identity.
  if (params.appId === 'nestai' || params.appId === 'millionsnest') {
    const userDoc = await params.db.collection('users').doc(params.uid).get();
    if (!userDoc.exists) return false;
    const user = userDoc.data() || {};
    return isGlobalPrivilegedRole(user.systemRole || user.globalRole);
  }
  if (RESOLVER_APPS.has(params.appId as EcosystemAppId)) {
    const access = await resolveEcosystemAppAccess({
      uid: params.uid,
      organizationId: params.organizationId,
      appId: params.appId as EcosystemAppId,
      db: params.db,
    });
    return access.accessible;
  }
  return genericAppAccess(params);
}

async function readNestLocalAiEntitlement(
  db: admin.firestore.Firestore,
  organizationId: string,
): Promise<NestLocalAiEntitlement | undefined> {
  // Backend-only records. No client subscription, plan or trial data is trusted.
  if (process.env.NESTAI_COMMERCIAL_CREDITS_ENABLED !== 'true') return undefined;
  const [orgSnap, subSnap, trialSnap] = await Promise.all([
    db.collection('organizations').doc(organizationId).get(),
    db.collection('subscriptions').doc(organizationId).get(),
    db.collection('nestlocal_internal_trials').doc(organizationId).get(),
  ]);
  const org = orgSnap.exists ? orgSnap.data() || {} : {};
  const sub = subSnap.exists ? subSnap.data() || {} : {};
  const entitlement = resolveNestLocalAiEntitlement({
    organizationApp: org.apps?.nestlocal,
    subscription: sub.apps?.nestlocal,
    internalTrial: trialSnap.exists ? trialSnap.data() : null,
  });
  return entitlement ?? undefined;
}

function nestLocalSessionHash(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function validNestLocalSessionToken(raw: string): boolean {
  return /^nl_[A-Za-z0-9_-]{43}$/.test(raw);
}

function normalizeEcosystemSessionVersion(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? value : 1;
}

export async function handleNestLocalNestAiSessionTokenRequest(
  req: Request,
  res: Response,
  db: admin.firestore.Firestore,
): Promise<Response> {
  const authHeader = String(req.headers.authorization || '');
  const rawSession = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length) : '';
  if (!validNestLocalSessionToken(rawSession)) {
    return res.status(401).json({ error: 'NESTLOCAL_SESSION_REQUIRED' });
  }

  try {
    const sessionDoc = await db.collection('nestlocal_sessions').doc(nestLocalSessionHash(rawSession)).get();
    if (!sessionDoc.exists) return res.status(401).json({ error: 'NESTLOCAL_SESSION_INVALID' });

    const session = sessionDoc.data() || {};
    const expiresAt = session.expiresAt?.toDate?.();
    const uid = String(session.uid || '').trim();
    const organizationId = String(session.organizationId || '').trim();
    if (
      session.status !== 'active' ||
      session.appId !== 'nestlocal' ||
      !uid ||
      !organizationId ||
      organizationId.includes('/') ||
      !expiresAt ||
      expiresAt.getTime() <= Date.now()
    ) {
      return res.status(401).json({ error: 'NESTLOCAL_SESSION_INVALID' });
    }

    const userDoc = await db.collection('users').doc(uid).get();
    if (!userDoc.exists) return res.status(401).json({ error: 'NESTLOCAL_SESSION_INVALID' });
    const user = userDoc.data() || {};
    if (normalizeEcosystemSessionVersion(user.ecosystemSessionVersion) !== Number(session.sessionVersion)) {
      return res.status(401).json({ error: 'NESTLOCAL_SESSION_REVOKED' });
    }

    if (!await authorizeNestAiApp({ db, uid, organizationId, appId: 'nestlocal' })) {
      return res.status(403).json({ error: 'NESTAI_ACCESS_DENIED' });
    }

    const localeValue = String(req.body?.locale || 'pt-BR');
    const locale = ['pt-BR', 'en', 'es'].includes(localeValue)
      ? localeValue as 'pt-BR' | 'en' | 'es'
      : 'pt-BR';

    const issued = issueNestAiToken({
      uid,
      organizationId,
      appId: 'nestlocal',
      appCheckAppId: 'server:nestlocal',
      capabilities: ['ai:run', 'ai:stream'],
      tokenType: 'service',
      locale,
      aiEntitlement: await readNestLocalAiEntitlement(db, organizationId),
    });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      token: issued.token,
      tokenType: 'Bearer',
      expiresIn: issued.expiresIn,
      organizationId,
      appId: 'nestlocal',
    });
  } catch (error) {
    console.error('[NestAI] NestLocal session exchange failed', error instanceof Error ? error.message : 'unknown');
    return res.status(503).json({ error: 'NESTAI_SESSION_EXCHANGE_UNAVAILABLE' });
  }
}

/** Firebase Admin verifies the signature and returns an envelope containing appId.
 * Never read top-level app_id/sub: those fields belong to the nested token.
 * Never accept a caller-supplied identifier instead of a verified response.
 */
export function verifiedAppCheckId(verified: { appId?: unknown; token?: unknown }): string {
  const appId = typeof verified.appId === 'string' ? verified.appId.trim() : '';
  if (!appId) throw new Error('APP_CHECK_APP_ID_MISSING');
  return appId;
}

export async function handleNestAiTokenRequest(req: Request, res: Response, db: admin.firestore.Firestore): Promise<Response> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'UNAUTHENTICATED' });

  let decoded: admin.auth.DecodedIdToken;
  try {
    decoded = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
  } catch {
    return res.status(401).json({ error: 'INVALID_TOKEN' });
  }

  const organizationId = String(req.body?.organizationId || '').trim();
  const appId = String(req.body?.appId || '').trim().toLowerCase();
  const localeValue = String(req.body?.locale || 'pt-BR');
  const locale = ['pt-BR', 'en', 'es'].includes(localeValue) ? localeValue as 'pt-BR' | 'en' | 'es' : 'pt-BR';

  const appCheckHeader = String(req.headers['x-firebase-appcheck'] || '');
  if (!appCheckHeader) return res.status(401).json({ error: 'APP_CHECK_REQUIRED' });

  let appCheckAppId = '';
  try {
    // Firebase Admin verifyToken() returns { appId, token }, not flat JWT claims.
    // The former flat claim lookup rejected every valid token with APP_ID_MISSING.
    const verified = await admin.appCheck().verifyToken(appCheckHeader);
    appCheckAppId = verifiedAppCheckId(verified);
  } catch (error) {
    return res.status(401).json({
      error: error instanceof Error && error.message === 'APP_CHECK_APP_ID_MISSING'
        ? 'APP_CHECK_APP_ID_MISSING'
        : 'APP_CHECK_INVALID',
    });
  }
  if (!organizationId || organizationId.length > 256 || organizationId.includes('/') || !KNOWN_APPS.has(appId)) {
    return res.status(400).json({ error: 'INVALID_REQUEST' });
  }
  // The Hub's own AI tasks operate only in the reserved global namespace.
  if (appId === 'millionsnest' && organizationId !== 'global') {
    return res.status(400).json({ error: 'INVALID_REQUEST' });
  }

  if (appId === 'lumevia') {
    if (organizationId !== 'studio:lumevia' || !lumeviaAppCheckAllowed(appCheckAppId)) return res.status(403).json({error:'NESTAI_LUMEVIA_DENIED'});
    try {
      const allowed = await authorizeLumeviaStudio(decoded, getFirestore(admin.app(), 'lumevia'));
      if (!allowed) return res.status(403).json({error:'NESTAI_ACCESS_DENIED'});
      const issued=issueNestAiToken({uid:decoded.uid,organizationId,appId,appCheckAppId,capabilities:['lumevia:studio'],locale,tokenType:'user'});
      res.setHeader('Cache-Control','no-store');
      return res.status(200).json({token:issued.token,tokenType:'Bearer',expiresIn:issued.expiresIn});
    } catch { return res.status(503).json({error:'NESTAI_LUMEVIA_UNAVAILABLE'}); }
  }

  if (!await authorizeNestAiApp({ db, uid: decoded.uid, organizationId, appId })) {
    return res.status(403).json({ error: 'NESTAI_ACCESS_DENIED' });
  }

  try {
    let capabilities = ['ai:run', 'ai:stream'];
    if (appId === 'nestai') {
      const userDoc = await db.collection('users').doc(decoded.uid).get();
      const user = userDoc.exists ? userDoc.data() || {} : {};
      if (!isGlobalPrivilegedRole(user.systemRole || user.globalRole)) {
        return res.status(403).json({ error: 'NESTAI_ADMIN_ACCESS_DENIED' });
      }
      capabilities = ['ai:run', 'ai:stream', 'ai:admin'];
    }
    const aiEntitlement = appId === 'nestlocal'
      ? await readNestLocalAiEntitlement(db, organizationId)
      : undefined;
    const issued = issueNestAiToken({ uid: decoded.uid, organizationId, appId, appCheckAppId, capabilities, locale,
      ...(aiEntitlement ? { aiEntitlement } : {}) });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ token: issued.token, tokenType: 'Bearer', expiresIn: issued.expiresIn });
  } catch (error) {
    console.error('[NestAI] token issue failed', error instanceof Error ? error.message : 'unknown');
    return res.status(503).json({ error: 'NESTAI_SIGNING_UNAVAILABLE' });
  }
}

function normalizeLocale(value: unknown): 'pt-BR' | 'en' | 'es' {
  const raw = String(value || 'pt-BR');
  return ['pt-BR', 'en', 'es'].includes(raw) ? raw as 'pt-BR' | 'en' | 'es' : 'pt-BR';
}

async function verifiedAppCheckAppId(req: Request): Promise<string> {
  const appCheckHeader = String(req.headers['x-firebase-appcheck'] || '');
  if (!appCheckHeader) throw new Error('APP_CHECK_REQUIRED');
  const verified = await admin.appCheck().verifyToken(appCheckHeader);
  return verifiedAppCheckId(verified);
}

export async function handleNestAiGuestTokenRequest(req: Request, res: Response): Promise<Response> {
  const appId = String(req.body?.appId || '').trim().toLowerCase();
  const locale = normalizeLocale(req.body?.locale);
  const sessionId = String(req.body?.sessionId || '').trim();

  if (!PUBLIC_GUEST_APPS.has(appId) && appId !== 'lumevia') return res.status(403).json({ error: 'NESTAI_GUEST_APP_DENIED' });
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(sessionId)) return res.status(400).json({ error: 'NESTAI_GUEST_SESSION_INVALID' });

  let appCheckAppId = '';
  try {
    appCheckAppId = await verifiedAppCheckAppId(req);
  } catch (error) {
    const code = error instanceof Error ? error.message : 'APP_CHECK_INVALID';
    return res.status(401).json({ error: code === 'APP_CHECK_REQUIRED' ? code : 'APP_CHECK_INVALID' });
  }

  if (appId === 'lumevia' && !lumeviaAppCheckAllowed(appCheckAppId, true)) return res.status(403).json({error:'NESTAI_LUMEVIA_DEMO_DENIED'});
  const pseudonym = crypto.createHash('sha256')
    .update(appId + ':' + appCheckAppId + ':' + sessionId)
    .digest('hex')
    .slice(0, 32);

  try {
    const issued = issueNestAiToken({
      uid: 'guest:' + pseudonym,
      organizationId: 'public:' + appId,
      appId,
      appCheckAppId,
      capabilities: appId === 'lumevia' ? ['lumevia:demo'] : ['ai:run', 'ai:stream'],
      tokenType: 'guest',
      locale,
    });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ token: issued.token, tokenType: 'Bearer', expiresIn: issued.expiresIn, organizationId: 'public:' + appId });
  } catch (error) {
    console.error('[NestAI] guest token issue failed', error instanceof Error ? error.message : 'unknown');
    return res.status(503).json({ error: 'NESTAI_SIGNING_UNAVAILABLE' });
  }
}

export function handleNestAiJwksRequest(_req: Request, res: Response): Response {
  try {
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=60');
    return res.status(200).json(getNestAiJwks());
  } catch {
    return res.status(503).json({ error: 'NESTAI_JWKS_UNAVAILABLE' });
  }
}
