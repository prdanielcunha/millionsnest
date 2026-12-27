import { createHash } from 'node:crypto';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { resolveEcosystemAppAccess, type EcosystemAppId } from './EcosystemAccessResolver.js';
import type { UsageReadDependencies } from './connectUsageReadHandler.ts';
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
export function connectCommercialAccessKey(uid:string,appId:string,holderKind:'organization'|'household'|'personal',holderRef:string){
  return createHash('sha256').update(JSON.stringify([1,holderKind,holderRef,appId,uid])).digest('hex');
}
export function connectOrganizationAccessKey(uid:string,appId:string,organizationId:string){
  return connectCommercialAccessKey(uid,appId,'organization',organizationId);
}
/** Initial organizational commercial resolver. NestBalance personal/Lar must
 * use its own explicit domain authority and remains denied by this resolver.
 * No fallback to global roles or other accounts. */
export function createConnectOrganizationUsageRead(db:Firestore){return createConnectCommercialUsageRead(db,{allowOrganization:true,allowNestBalance:false});}
/** Separate opt-in gates; no household role grants commercial access by itself. */
export function createConnectCommercialUsageRead(db:Firestore,policy:{allowOrganization:boolean;allowNestBalance:boolean}){
  return createConnectUsageFirestoreRead(db,(tx,input)=>resolveConnectCommercialAuthority(db,tx,input,policy,'read'));
}

/** Shared transactional authority. Read permission never implies spend permission. */
export async function resolveConnectCommercialAuthority(db:Firestore,tx:Transaction,input:Parameters<UsageReadDependencies['readAuthorizedLots']>[0],policy:{allowOrganization:boolean;allowNestBalance:boolean},capability:'read'|'spend') {
    const {uid,selection,nowMs}=input;
    if(capability!=='read'&&capability!=='spend')throw Error('COMMERCIAL_CAPABILITY_INVALID');
    const denied={kind:'denied'} as const;
    if(!id(uid)||!id(selection.holder.ref))return denied;
    const {kind,ref}=selection.holder;
    const organization=kind==='organization'&&policy.allowOrganization&&apps.has(selection.appId);
    const nestBalance=policy.allowNestBalance&&selection.appId==='nestbalance'&&(kind==='personal'||kind==='household');
    if(!organization&&!nestBalance)return denied;
    if(nestBalance&&kind==='personal'&&ref!==uid)return denied;
    const grantRef=db.collection(CONNECT_ACCESS_ROOT).doc(connectCommercialAccessKey(uid,selection.appId,kind,ref));
    const grant=(await tx.get(grantRef)).data();
    if(!grant||grant.schemaVersion!==1||grant.status!=='active'||grant.uid!==uid||grant.appId!==selection.appId||
      grant.holderKind!==kind||grant.holderRef!==ref||
      (capability==='read'?grant.readUsage!==true:grant.spendUsage!==true)||
      !id(grant.walletId)||!id(grant.actorRef)||!validUntil(grant.expiresAtMs,nowMs))return denied;
    const walletRef=db.collection(CONNECT_WALLET_ROOT).doc(grant.walletId);
    const wallet=(await tx.get(walletRef)).data();
    if(!wallet||wallet.schemaVersion!==1||wallet.status!=='active'||wallet.holderKind!==kind||
      wallet.holderRef!==ref||!Array.isArray(wallet.eligibleAppIds)||
      !wallet.eligibleAppIds.includes(selection.appId)||!validUntil(wallet.expiresAtMs,nowMs))return denied;
    // Canonical app access is re-evaluated inside this SAME transaction.
    // Explicit commercial access above is still required even for global roles.
    if(organization){
      const access=await resolveEcosystemAppAccess({uid,organizationId:ref,appId:selection.appId as EcosystemAppId,db,transaction:tx});
      if(!access.accessible||access.decisionState!=='granted'||access.organizationId!==ref||access.appId!==selection.appId||(capability==='spend'&&(access.readOnly===true||access.canWrite===false)))return denied;
    }else{
      // NestBalance uses shared Firebase users/households, not organization roles.
      // Recheck the app-specific session revocation marker without its UI cache.
      const user=(await tx.get(db.collection('users').doc(uid))).data();
      if(!user||user.disabled===true||['inactive','suspended','disabled','removed','revoked','archived','deleted'].includes(String(user.status??'').toLowerCase()))return denied;
      const authTime=input.authTimeSeconds;
      const revokedBefore=user.nestBalanceRevokedBeforeSeconds??0;
      if(typeof authTime!=='number'||!Number.isSafeInteger(authTime)||authTime<=0||
        typeof revokedBefore!=='number'||!Number.isSafeInteger(revokedBefore)||revokedBefore<0||authTime<=revokedBefore)return denied;
      if(kind==='household'){
        if(!/^[A-Za-z0-9_-]{6,128}$/.test(ref))return denied;
        const home=db.collection('households').doc(ref);
        const [house,member]=await Promise.all([tx.get(home),tx.get(home.collection('members').doc(uid))]);
        if(!house.exists||!member.exists)return denied;
        const m=member.data();
        if(!m||m.enabled===false||['inactive','suspended','disabled','removed','revoked','archived'].includes(String(m.status??'').toLowerCase())||
          !['owner','admin','manager','member','read_only'].includes(m.role)||(capability==='spend'&&m.role==='read_only'))return denied;
      }
    }
    return {kind:'authorized' as const,uid,selection,scope:{walletId:grant.walletId,actorRef:grant.actorRef,appId:selection.appId},
      validUntilMs:Math.min(grant.expiresAtMs,wallet.expiresAtMs),lotsQuery:walletRef.collection('lots')};
}
