import type { Firestore } from 'firebase-admin/firestore';
import { CONNECT_QUOTE_METERS, type ConnectQuoteCatalog } from './connectPackageQuote.ts';
import { ECONOMICS_COST_KEYS, reviewConnectCatalogEconomics } from './connectPackageEconomics.ts';

type ReviewInput = Parameters<typeof reviewConnectCatalogEconomics>[0];
const uint=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const uidValid=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const fail=(code:string):never=>{throw Error(code);};

/**
 * Hub-owned staging only; no published root document, Stripe, provider, grant,
 * public route or runtime activation. Caller must supply a verified nonanonymous
 * actor UID and canonical global commercial-admin role predicate, never a
 * client-provided role. Recheck role in the SAME transaction as the write.
 * Rates here are planning assumptions, not verified payment/provider evidence.
 */
export function createConnectCatalogDraftStore(db:Firestore,options:{
  enabled:boolean; now:()=>number; canManage:(role:string)=>boolean;
}){
  const root=db.collection('commercialCatalogs').doc('connect');
  const current=root.collection('draftState').doc('current');
  const versions=root.collection('draftRevisions');
  return async function stage(input:{
    actorUid:string; expectedPreviousRevision:number;
    candidate:Omit<ReviewInput,'nowMs'>;
  }){
    if(options.enabled!==true)fail('CONNECT_DRAFT_DISABLED');
    if(!input||!uidValid(input.actorUid)||!uint(input.expectedPreviousRevision)||
      input.expectedPreviousRevision>=100000000)fail('CONNECT_DRAFT_INVALID');
    const actorUid=input.actorUid, previous=input.expectedPreviousRevision;
    const raw=input.candidate;
    if(!raw||!raw.catalog||raw.catalog.revision!==previous+1||
      raw.expectedRevision!==previous+1||!Array.isArray(raw.catalog.offers)||
      raw.catalog.offers.length>32||!Array.isArray(raw.offers)||raw.offers.length>32||
      typeof raw.catalog.version!=='string'||raw.catalog.version.length>64||
      typeof raw.expectedRateRevision!=='string'||raw.expectedRateRevision.length>64)
      fail('CONNECT_DRAFT_INVALID');
    // Validate complete coverage first; normalize only recognized fields, never
    // store arbitrary client metadata or provider secrets.
    const nowMs=options.now();
    reviewConnectCatalogEconomics({...raw,nowMs});
    const catalog:ConnectQuoteCatalog={
      revision:raw.catalog.revision,version:raw.catalog.version,status:'draft',currency:'BRL',
      offers:raw.catalog.offers.map(o=>{
        if(!uint(o.priceInCents)||o.priceInCents<1||!o.grants||
          Object.keys(o.grants).length!==CONNECT_QUOTE_METERS.length||
          CONNECT_QUOTE_METERS.some(m=>!Object.hasOwn(o.grants,m)||!uint(o.grants[m]))||
          o.grants.messages<1||o.grants.voiceReplies>o.grants.messages)fail('CONNECT_DRAFT_INVALID_OFFER');
        return {id:o.id,active:o.active,priceInCents:o.priceInCents,
          grants:Object.fromEntries(CONNECT_QUOTE_METERS.map(m=>[m,o.grants[m]])) as typeof o.grants};
      }),
    };
    const offers=raw.offers.map(o=>({packageId:o.packageId,reportLimit:o.reportLimit,modes:[...o.modes],
      rateCard:{revision:o.rateCard.revision,validUntilMs:o.rateCard.validUntilMs,unit:'micro-BRL' as const,
        costs:Object.fromEntries(ECONOMICS_COST_KEYS.map(k=>[k,o.rateCard.costs[k]])) as typeof o.rateCard.costs}}));
    const feesFor=(mode:'consolidated'|'separate')=>{
      const f=raw.fees[mode];
      if(!f||!f.normal||!f.conservative)fail('CONNECT_DRAFT_INVALID_FEES');
      const pick=(s:typeof f.normal)=>({paymentBps:s.paymentBps,taxBps:s.taxBps,lossBps:s.lossBps,fixedPaymentMicroBrl:s.fixedPaymentMicroBrl});
      for(const s of [f.normal,f.conservative])if(![s.paymentBps,s.taxBps,s.lossBps,s.fixedPaymentMicroBrl].every(uint)||
        s.paymentBps+s.taxBps+s.lossBps>=10000)fail('CONNECT_DRAFT_INVALID_FEES');
      return {normal:pick(f.normal),conservative:pick(f.conservative)};
    };
    const candidate={catalog,expectedRevision:previous+1,expectedRateRevision:raw.expectedRateRevision,
      offers,fees:{consolidated:feesFor('consolidated'),separate:feesFor('separate')}};
    return db.runTransaction(async tx=>{
      const actor=await tx.get(db.collection('users').doc(actorUid));
      const user=actor.data();
      if(!actor.exists||!user||user.disabled===true||
        ['inactive','suspended','disabled','removed','revoked','archived','deleted'].includes(String(user.status??'').toLowerCase())||
        typeof user.systemRole!=='string'||!options.canManage(user.systemRole))fail('CONNECT_DRAFT_DENIED');
      const versionRef=versions.doc(String(catalog.revision));
      const [head,existing]=await Promise.all([tx.get(current),tx.get(versionRef)]);
      const last=head.data();
      if((head.exists&&(!last||last.schemaVersion!==1||last.status!=='draft'||!uint(last.revision)||last.revision<1))||
        (head.exists?last!.revision:0)!==previous||existing.exists)fail('CONNECT_DRAFT_REVISION_CONFLICT');
      const stagedAtMs=options.now();
      const review=reviewConnectCatalogEconomics({...candidate,nowMs:stagedAtMs});
      const record={schemaVersion:1,status:'draft',revision:catalog.revision,actorUid,stagedAtMs,
        candidate,review,commercialActivationAllowed:false,rateEvidenceVerified:false};
      tx.create(versionRef,record);
      tx.set(current,{schemaVersion:1,status:'draft',revision:catalog.revision,
        version:catalog.version,actorUid,stagedAtMs,passesEconomicReview:review.passesEconomicReview,
        commercialActivationAllowed:false,rateEvidenceVerified:false});
      return {revision:catalog.revision,review,commercialActivationAllowed:false as const};
    });
  };
}
