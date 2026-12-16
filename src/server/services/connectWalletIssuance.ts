import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { CONNECT_WALLET_ROOT } from './connectOrganizationUsageRead.ts';
import { WALLET_METERS, type Amounts } from './connectWalletAllocation.ts';
import { assertLotConservation, type AccountedLot } from './connectWalletAccounting.ts';

export const CONNECT_ISSUANCE_ROOT='connect_commercial_issuance';
export const CONNECT_ISSUANCE_RECEIPTS_ROOT='connect_commercial_issuance_receipts';
type HolderKind='organization'|'household'|'personal';
type ApprovedIssuance={
  schemaVersion:1;status:'approved';
  // Trusted Hub approval, not caller-provided payment data. Only canonical
  // provisioning or verified-payment ingestion may create these records.
  sourceKind:'verified_payment'|'approved_trial'|'verified_renewal';
  sourceRef:string;walletId:string;holderKind:HolderKind;holderRef:string;
  eligibleAppIds:string[];lotKind:AccountedLot['kind'];
  startsAtMs:number;expiresAtMs:number;approvalExpiresAtMs:number;
  policyVersion:string;grants:Amounts;
};
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const uint=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const zero=():Amounts=>({messages:0,voiceReplies:0,sttSeconds:0,images:0,pdfPages:0});
const fail=(code:string):never=>{throw Error(code);};
const kindMap={verified_payment:'extra',approved_trial:'trial',verified_renewal:'recurring'} as const;
const supportedApps=new Set(['musicscale','nestfinance','nestlocal','nestjourney','nestlive','nestbalance']);

/**
 * Transactional issuance of previously approved entitlements in the Hub's
 * existing wallet. No HTTP route, no Stripe calls, no creation of approval or
 * access grants. A trusted upstream still MUST authenticate payment/renewal,
 * enforce trial eligibility and choose the scope/amounts from the Hub catalog.
 * Approval record IDs are deterministic across wallets to prevent double
 * issuance from the same source; receipt survives lot expiry or consumption.
 */
export function connectIssuanceKey(kind:ApprovedIssuance['sourceKind'],sourceRef:string){
  if(!Object.hasOwn(kindMap,kind)||!id(sourceRef))fail('ISSUANCE_SOURCE_INVALID');
  return hash([1,kind,sourceRef]);
}
function validate(a:ApprovedIssuance,key:string){
  if(!a||a.schemaVersion!==1||a.status!=='approved'||!Object.hasOwn(kindMap,a.sourceKind)||
     connectIssuanceKey(a.sourceKind,a.sourceRef)!==key||a.lotKind!==kindMap[a.sourceKind]||
     !id(a.walletId)||!id(a.holderRef)||!['organization','household','personal'].includes(a.holderKind)||
     !id(a.policyVersion)||!Array.isArray(a.eligibleAppIds)||!a.eligibleAppIds.length||a.eligibleAppIds.length>6||
     a.eligibleAppIds.some(app=>!supportedApps.has(app))||new Set(a.eligibleAppIds).size!==a.eligibleAppIds.length||
     (a.holderKind==='organization'?a.eligibleAppIds.includes('nestbalance'):a.eligibleAppIds.some(app=>app!=='nestbalance'))||
     !uint(a.startsAtMs)||!uint(a.expiresAtMs)||a.expiresAtMs<=a.startsAtMs||
     !uint(a.approvalExpiresAtMs)||!a.grants||Object.keys(a.grants).length!==WALLET_METERS.length||
     WALLET_METERS.some(m=>!Object.hasOwn(a.grants,m)||!uint(a.grants[m]))||
     a.grants.messages<1||a.grants.voiceReplies>a.grants.messages)fail('ISSUANCE_APPROVAL_INVALID');
}
export function createConnectWalletIssuance(db:Firestore,options:{enabled:boolean;now:()=>number;maxLots?:number}){
  const maxLots=options.maxLots??100;
  if(!uint(maxLots)||maxLots<1||maxLots>100)fail('ISSUANCE_POLICY_INVALID');
  return async function issue(approvalKey:string){
    if(options.enabled!==true)fail('ISSUANCE_DISABLED');
    if(typeof approvalKey!=='string'||!(/^[a-f0-9]{64}$/).test(approvalKey))fail('ISSUANCE_SOURCE_INVALID');
    return db.runTransaction(async tx=>{
      const now=options.now();if(!uint(now))fail('ISSUANCE_CLOCK_INVALID');
      const approvalRef=db.collection(CONNECT_ISSUANCE_ROOT).doc(approvalKey);
      const receiptRef=db.collection(CONNECT_ISSUANCE_RECEIPTS_ROOT).doc(approvalKey);
      const [approvalDoc,receiptDoc]=await Promise.all([tx.get(approvalRef),tx.get(receiptRef)]);
      const a=approvalDoc.data() as ApprovedIssuance;validate(a,approvalKey);
      const eligibleAppIds=[...a.eligibleAppIds].sort();
      const fingerprint=hash([a.sourceKind,a.sourceRef,a.walletId,a.holderKind,a.holderRef,eligibleAppIds,
        a.lotKind,a.startsAtMs,a.expiresAtMs,a.approvalExpiresAtMs,a.policyVersion,...WALLET_METERS.map(m=>a.grants[m])]);
      const walletRef=db.collection(CONNECT_WALLET_ROOT).doc(a.walletId);
      const lotId=approvalKey;
      const lotRef=walletRef.collection('lots').doc(lotId);
      if(receiptDoc.exists){
        const previous=receiptDoc.data();
        if(previous?.fingerprint!==fingerprint||previous.walletId!==a.walletId||previous.lotId!==lotId)
          fail('ISSUANCE_REPLAY_CONFLICT');
        const existing=(await tx.get(lotRef)).data() as AccountedLot;
        assertLotConservation(existing);
        if(existing.id!==lotId||existing.walletId!==a.walletId||WALLET_METERS.some(m=>existing.granted[m]!==a.grants[m]))
          fail('ISSUANCE_RECEIPT_INCONSISTENT');
        return {created:false,walletId:a.walletId,lotId};
      }
      if(now>=a.approvalExpiresAtMs||now>=a.expiresAtMs)fail('ISSUANCE_EXPIRED');
      const [walletDoc,lotDoc,lots]=await Promise.all([tx.get(walletRef),tx.get(lotRef),tx.get(walletRef.collection('lots').limit(maxLots))]);
      const wallet=walletDoc.data();
      if(!wallet||wallet.schemaVersion!==1||wallet.status!=='active'||wallet.holderKind!==a.holderKind||
         wallet.holderRef!==a.holderRef||!Array.isArray(wallet.eligibleAppIds)||
         eligibleAppIds.some(app=>!wallet.eligibleAppIds.includes(app))||!uint(wallet.expiresAtMs)||
         wallet.expiresAtMs<=now||a.expiresAtMs>wallet.expiresAtMs)fail('ISSUANCE_WALLET_SCOPE');
      if(lotDoc.exists)fail('ISSUANCE_ORPHAN_LOT');
      if(lots.size>=maxLots)fail('ISSUANCE_LOT_BOUND');
      const lot:AccountedLot={id:lotId,walletId:a.walletId,eligibleAppIds,kind:a.lotKind,
        startsAtMs:a.startsAtMs,expiresAtMs:a.expiresAtMs,granted:{...a.grants},available:{...a.grants},
        consumed:zero(),reserved:zero(),retired:zero(),revoked:false};
      assertLotConservation(lot);
      tx.create(lotRef,lot);
      tx.create(receiptRef,{schemaVersion:1,fingerprint,walletId:a.walletId,lotId,sourceKind:a.sourceKind,
        issuedAtMs:now,policyVersion:a.policyVersion});
      return {created:true,walletId:a.walletId,lotId};
    });
  };
}
