import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { resolveEcosystemAppAccess, type EcosystemAppId } from './EcosystemAccessResolver.js';
import { createConnectUsageFirestoreRead } from './connectUsageFirestoreRead.ts';

/** New Hub-owned commercial records (candidate schema, Admin SDK only).
 * Never infer wallet access from an organization role, an app role or Stripe
 * status alone. Grant provisioning/revocation must be a separate trusted
 * commercial command. This reader cannot create or modify records.
 */
export const CONNECT_WALLET_ROOT='connect_commercial_wallets';
export const CONNECT_ACCESS_ROOT='connect_commercial_access';
const apps=new Set<string>(['musicscale','nestfinance','nestlocal','nestjourney','nestlive']);
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const validUntil=(v:unknown,now:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>now;
export function connectOrganizationAccessKey(uid:string,appId:string,organizationId:string){
  return createHash('sha256').update(JSON.stringify([1,'organization',organizationId,appId,uid])).digest('hex');
}
/** Initial organizational commercial resolver. NestBalance personal/Lar must
 * use its own explicit domain authority and remains denied by this resolver.
 * No fallback to global roles or other accounts. */
export function createConnectOrganizationUsageRead(db:Firestore){
  return createConnectUsageFirestoreRead(db,async(tx,input)=>{
    const {uid,selection,nowMs}=input;
    const denied={kind:'denied'} as const;
    if(!id(uid)||selection.holder.kind!=='organization'||!id(selection.holder.ref)||!apps.has(selection.appId))return denied;
    const organizationId=selection.holder.ref;
    const grantRef=db.collection(CONNECT_ACCESS_ROOT).doc(connectOrganizationAccessKey(uid,selection.appId,organizationId));
    const grant=(await tx.get(grantRef)).data();
    if(!grant||grant.schemaVersion!==1||grant.status!=='active'||grant.uid!==uid||grant.appId!==selection.appId||
      grant.holderKind!=='organization'||grant.holderRef!==organizationId||grant.readUsage!==true||
      !id(grant.walletId)||!id(grant.actorRef)||!validUntil(grant.expiresAtMs,nowMs))return denied;
    const walletRef=db.collection(CONNECT_WALLET_ROOT).doc(grant.walletId);
    const wallet=(await tx.get(walletRef)).data();
    if(!wallet||wallet.schemaVersion!==1||wallet.status!=='active'||wallet.holderKind!=='organization'||
      wallet.holderRef!==organizationId||!Array.isArray(wallet.eligibleAppIds)||
      !wallet.eligibleAppIds.includes(selection.appId)||!validUntil(wallet.expiresAtMs,nowMs))return denied;
    // Canonical app access is re-evaluated inside this SAME transaction.
    // Explicit commercial access above is still required even for global roles.
    const access=await resolveEcosystemAppAccess({uid,organizationId,appId:selection.appId as EcosystemAppId,db,transaction:tx});
    if(!access.accessible||access.decisionState!=='granted'||access.organizationId!==organizationId||
      access.appId!==selection.appId)return denied;
    return {kind:'authorized',uid,selection,scope:{walletId:grant.walletId,actorRef:grant.actorRef,appId:selection.appId},
      validUntilMs:Math.min(grant.expiresAtMs,wallet.expiresAtMs),lotsQuery:walletRef.collection('lots')};
  });
}
