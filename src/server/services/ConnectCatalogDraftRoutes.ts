import express, { type Express, type Request, type Response } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import { createConnectSandboxCheckout,type SandboxCheckoutPort } from './connectSandboxCheckout.ts';
import { buildApprovedConnectPlanningDraft } from './connectApprovedDraft.ts';
import { createConnectCatalogDraftStore } from './connectCatalogDraftStore.ts';

type Dependencies={
  enabled:()=>boolean;
  getDb:()=>Firestore|null;
  verify:(token:string)=>Promise<{uid:string;firebase?:{sign_in_provider?:string}}>;
  canManage:(role:string)=>boolean;
  now:()=>number;
  sandboxPort?:()=>SandboxCheckoutPort|null;
};
class RouteError extends Error {
  constructor(readonly status:number,readonly code:string){super(code);}
}
const validUid=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const validAdmin=(u:any,canManage:Dependencies['canManage'])=>!!u&&u.disabled!==true&&
  !['inactive','suspended','disabled','removed','revoked','archived','deleted'].includes(String(u.status??'').toLowerCase())&&
  typeof u.systemRole==='string'&&canManage(u.systemRole);
const rootPath='/api/admin/commercial/catalogs/connect/draft';
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

/** Admin-only draft staging. No public read, publish, payment or activation route.
 * The caller verifies revocation with Firebase Admin; roles come from Firestore.
 * Feature defaults OFF in the server composition root.
 */
export function registerConnectCatalogDraftRoutes(app:Express,deps:Dependencies){
  async function authorize(req:Request){
    if(deps.enabled()!==true)throw new RouteError(404,'CONNECT_DRAFT_DISABLED');
    const token=/^Bearer ([A-Za-z0-9._-]{1,8192})$/.exec(req.headers.authorization||'');
    if(!token)throw new RouteError(401,'CONNECT_DRAFT_SESSION_REQUIRED');
    let identity:Awaited<ReturnType<Dependencies['verify']>>;
    try{identity=await deps.verify(token[1]);}catch{throw new RouteError(401,'CONNECT_DRAFT_SESSION_INVALID');}
    if(!validUid(identity?.uid)||identity.firebase?.sign_in_provider==='anonymous')throw new RouteError(403,'CONNECT_DRAFT_DENIED');
    const db=deps.getDb();
    if(!db)throw new RouteError(503,'CONNECT_DRAFT_UNAVAILABLE');
    return {db,uid:identity.uid};
  }
  function respond(res:Response,e:unknown){
    res.set('Cache-Control','no-store');
    if(e instanceof RouteError)return res.status(e.status).json({code:e.code});
    const code=e instanceof Error?e.message:'';
    if(code==='CONNECT_SANDBOX_DISABLED')return res.status(404).json({code});
    if(code==='CONNECT_SANDBOX_DENIED')return res.status(403).json({code});
    if(code==='CONNECT_SANDBOX_NOT_FOUND')return res.status(404).json({code});
    if(['CONNECT_SANDBOX_CONFLICT','CONNECT_SANDBOX_STALE','CONNECT_SANDBOX_EXPIRED','CONNECT_SANDBOX_MARGIN','CONNECT_SANDBOX_UNPAID'].includes(code))return res.status(409).json({code});
    if(['CONNECT_SANDBOX_INVALID','CONNECT_SANDBOX_PACKAGE_UNAVAILABLE','CONNECT_QUOTE_INVALID','CONNECT_QUOTE_LIMIT','CONNECT_PACKAGE_UNAVAILABLE'].includes(code))return res.status(400).json({code});
    if(code==='CONNECT_DRAFT_DENIED')return res.status(403).json({code});
    if(code==='CONNECT_DRAFT_DISABLED')return res.status(404).json({code});
    if(code==='CONNECT_DRAFT_REVISION_CONFLICT')return res.status(409).json({code});
    if(/^(CONNECT_DRAFT_INVALID(?:_OFFER|_FEES)?|CONNECT_CATALOG_REVIEW_(?:INVALID|INCOMPLETE|RATE_REVISION|INVALID_MODE|INVALID_FEES)|CONNECT_ECONOMICS_(?:INVALID_INPUT|INVALID_OFFER|RATE_UNKNOWN|INVALID_SCENARIO|OVERFLOW))$/.test(code))
      return res.status(400).json({code});
    return res.status(503).json({code:'CONNECT_DRAFT_UNAVAILABLE'});
  }
  app.get(rootPath,async(req,res)=>{
    try{
      const {db,uid}=await authorize(req);
      const root=db.collection('commercialCatalogs').doc('connect');
      const draft=await db.runTransaction(async tx=>{
        const user=(await tx.get(db.collection('users').doc(uid))).data();
        if(!validAdmin(user,deps.canManage))throw new RouteError(403,'CONNECT_DRAFT_DENIED');
        const head=await tx.get(root.collection('draftState').doc('current'));
        if(!head.exists)return null;
        const h=head.data();
        if(!h||h.schemaVersion!==1||h.status!=='draft'||!Number.isSafeInteger(h.revision)||h.revision<1||
          h.commercialActivationAllowed!==false||h.rateEvidenceVerified!==false)throw new RouteError(503,'CONNECT_DRAFT_UNAVAILABLE');
        const snapshot=await tx.get(root.collection('draftRevisions').doc(String(h.revision)));
        const d=snapshot.data();
        if(!d||d.schemaVersion!==1||d.status!=='draft'||d.revision!==h.revision||
          d.commercialActivationAllowed!==false||d.rateEvidenceVerified!==false)throw new RouteError(503,'CONNECT_DRAFT_UNAVAILABLE');
        return {revision:d.revision,candidate:d.candidate,review:d.review,stagedAtMs:d.stagedAtMs,
          commercialActivationAllowed:false,rateEvidenceVerified:false};
      });
      res.set('Cache-Control','no-store');
      return res.json({draft,commercialActivationAllowed:false});
    }catch(e){return respond(res,e);}
  });
  app.post(rootPath+'/initialize',express.json({limit:'1kb'}),async(req,res)=>{
    try{
      const {db,uid}=await authorize(req);
      if(!req.is('application/json'))throw new RouteError(415,'CONNECT_DRAFT_CONTENT_TYPE');
      if(!record(req.body)||Object.keys(req.body).length!==0)throw new RouteError(400,'CONNECT_DRAFT_INVALID');
      const stage=createConnectCatalogDraftStore(db,{enabled:deps.enabled(),now:deps.now,canManage:deps.canManage});
      // Exact CAS: only initialize an empty catalog. Never replace an existing
      // revision or renew old planning assumptions without an explicit review.
      const result=await stage({actorUid:uid,expectedPreviousRevision:0,candidate:buildApprovedConnectPlanningDraft(deps.now())});
      res.set('Cache-Control','no-store');
      return res.status(201).json(result);
    }catch(e){return respond(res,e);}
  });
  // Dedicated admin test checkout; never mounted in ordinary billing routes.
  const sandboxPath='/api/admin/commercial/catalogs/connect/sandbox-orders';
  async function sandbox(req:Request){
    const {db,uid}=await authorize(req);
    const port=deps.sandboxPort?.();
    if(!port)throw new RouteError(404,'CONNECT_SANDBOX_DISABLED');
    return {uid,service:createConnectSandboxCheckout(db,{enabled:true,now:deps.now,canManage:deps.canManage,port})};
  }
  app.post(sandboxPath,express.json({limit:'4kb'}),async(req,res)=>{
    try{
      const {uid,service}=await sandbox(req);
      if(!req.is('application/json'))throw new RouteError(415,'CONNECT_DRAFT_CONTENT_TYPE');
      const result=await service.create(uid,req.body);
      res.set('Cache-Control','no-store');
      return res.status(201).json(result);
    }catch(e){return respond(res,e);}
  });
  app.get(sandboxPath+'/:orderId',async(req,res)=>{
    try{
      const {uid,service}=await sandbox(req);
      const result=await service.status(uid,req.params.orderId);
      res.set('Cache-Control','no-store');
      return res.json(result);
    }catch(e){return respond(res,e);}
  });
  app.post(sandboxPath+'/:orderId/fulfill',express.json({limit:'1kb'}),async(req,res)=>{
    try{
      const {uid,service}=await sandbox(req);
      if(!req.is('application/json'))throw new RouteError(415,'CONNECT_DRAFT_CONTENT_TYPE');
      if(!record(req.body)||Object.keys(req.body).length!==0)throw new RouteError(400,'CONNECT_SANDBOX_INVALID');
      const result=await service.fulfill(uid,req.params.orderId);
      res.set('Cache-Control','no-store');
      return res.status(result.fulfillment.created?201:200).json(result);
    }catch(e){return respond(res,e);}
  });
  app.put(rootPath,express.json({limit:'64kb'}),async(req,res)=>{
    try{
      const {db,uid}=await authorize(req);
      // Deny unauthorized users before evaluating the proposed financial data;
      // the store repeats the role check inside the write transaction.
      const user=(await db.collection('users').doc(uid).get()).data();
      if(!validAdmin(user,deps.canManage))throw new RouteError(403,'CONNECT_DRAFT_DENIED');
      if(!req.is('application/json'))throw new RouteError(415,'CONNECT_DRAFT_CONTENT_TYPE');
      if(!record(req.body)||Object.keys(req.body).some(k=>!['expectedPreviousRevision','candidate'].includes(k))||
        typeof req.body.expectedPreviousRevision!=='number'||!record(req.body.candidate))throw new RouteError(400,'CONNECT_DRAFT_INVALID');
      const stage=createConnectCatalogDraftStore(db,{enabled:deps.enabled(),now:deps.now,canManage:deps.canManage});
      const result=await stage({actorUid:uid,expectedPreviousRevision:req.body.expectedPreviousRevision,
        candidate:req.body.candidate as Parameters<typeof stage>[0]['candidate']});
      res.set('Cache-Control','no-store');
      return res.status(201).json(result);
    }catch(e){return respond(res,e);}
  });
}
