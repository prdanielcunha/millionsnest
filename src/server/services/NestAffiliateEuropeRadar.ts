import {applicationDefault} from 'firebase-admin/app';
import express,{type Express,type Request,type Response} from 'express';
import type {Firestore} from 'firebase-admin/firestore';
import {randomUUID} from 'node:crypto';
type Context={dbInstance:Firestore;organizationId:string;actorUid:string;isGlobal:boolean};
type Resolver=(req:Request,res:Response,options:{adminOnly:boolean})=>Promise<Context|null>;
const COUNTRIES=['ES','FR','IT','PT'];
const BASE_FIELDS=['id','page_id','page_name','ad_delivery_start_time','ad_delivery_stop_time','ad_creative_bodies','ad_creative_link_titles','ad_creative_link_descriptions','publisher_platforms','languages','eu_total_reach'];
export class RadarError extends Error {constructor(public code:string,public http=503,public retryAfterMs:number|null=null){super(code)}}
type Search={country:string;term:string;status:string;from?:string;to?:string};
export function parseRadarSearch(body:Record<string,unknown>):Search{
 const country=String(body.country??''),term=typeof body.term==='string'?body.term.trim():'',status=String(body.status??'ALL');
 if(!COUNTRIES.includes(country)||!term||term.length>100||!['ACTIVE','INACTIVE','ALL'].includes(status))throw new RadarError('INVALID_SEARCH',400);
 const from=body.from,to=body.to;
 const valid=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if((from!==undefined&&!valid(from))||(to!==undefined&&!valid(to))||(typeof from==='string'&&typeof to==='string'&&from>to))throw new RadarError('INVALID_DATE',400);
 return {country,term,status,...(typeof from==='string'?{from}:{}),...(typeof to==='string'?{to}:{})};
}
export function archiveUrl(version:string,s:Search,after?:string){
 if(!/^v\d+\.\d+$/.test(version))throw new RadarError('VERSION_NOT_CONFIGURED');
 const url=new URL('https://graph.facebook.com/'+version+'/ads_archive');
 url.search=new URLSearchParams({ad_type:'ALL',ad_reached_countries:JSON.stringify([s.country]),search_terms:s.term,ad_active_status:s.status,fields:BASE_FIELDS.join(','),limit:'25',...(s.from?{ad_delivery_date_min:s.from}:{}),...(s.to?{ad_delivery_date_max:s.to}:{}),...(after?{after}:{})}).toString();
 return url;
}
const clean=(x:unknown,n=500)=>typeof x==='string'?x.slice(0,n):null;
const list=(x:unknown)=>Array.isArray(x)?x.filter((v):v is string=>typeof v==='string').slice(0,10).map(v=>v.slice(0,2000)):null;
export function normalizeArchiveAd(input:unknown,country:string,observedAt:string){
 if(!input||typeof input!=='object')return null;
 const a=input as Record<string,unknown>;
 if(typeof a.id!=='string'||!/^\d{1,32}$/.test(a.id))return null;
 return {adId:a.id,source:'META_AD_LIBRARY',queriedCountry:country,observedAt,pageId:clean(a.page_id,32),advertiser:clean(a.page_name),deliveryStart:clean(a.ad_delivery_start_time,40),deliveryStop:clean(a.ad_delivery_stop_time,40),creativeBodies:list(a.ad_creative_bodies),creativeTitles:list(a.ad_creative_link_titles),creativeDescriptions:list(a.ad_creative_link_descriptions),platforms:list(a.publisher_platforms),languages:list(a.languages),euReach:typeof a.eu_total_reach==='number'&&Number.isSafeInteger(a.eu_total_reach)&&a.eu_total_reach>=0?a.eu_total_reach:null,sourceUrl:'https://www.facebook.com/ads/library/?id='+a.id};
}
export function providerError(status:number,code:unknown){
 if(code===190||status===401)return new RadarError('META_TOKEN_INVALID_OR_EXPIRED',424);
 if(status===429||[4,17,32,613].includes(Number(code)))return new RadarError('META_RATE_LIMITED',429);
 if(status===403||code===10||code===200)return new RadarError('META_PERMISSION_REQUIRED',424);
 if(status===400||code===100)return new RadarError('META_QUERY_OR_FIELD_UNSUPPORTED',422);
 return new RadarError('META_UNAVAILABLE',503);
}
export function retryDelay(header:string|null,now=Date.now()){
 if(!header)return null;
 const n=Number(header);const delay=Number.isFinite(n)?n*1000:Date.parse(header)-now;
 return Number.isFinite(delay)?Math.max(0,delay):null;
}
async function boundedBody(response:globalThis.Response){
 const reader=response.body?.getReader();if(!reader)return '';
 const decoder=new TextDecoder();let size=0,result='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000)throw new RadarError('META_RESPONSE_TOO_LARGE');result+=decoder.decode(value,{stream:true});}return result+decoder.decode();}
 finally{await reader.cancel().catch(()=>undefined);reader.releaseLock();}
}
export async function readArchivePage(s:Search,version:string,token:string,after?:string,request:typeof fetch=fetch,signal?:AbortSignal){
 const timeout=AbortSignal.timeout(12000);
 let r:globalThis.Response;
 try{r=await request(archiveUrl(version,s,after),{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:signal?AbortSignal.any([signal,timeout]):timeout});}catch{throw new RadarError('META_NETWORK_OR_TIMEOUT');}
 // Never persist or expose raw provider payloads or paging.next URLs.
 const text=await boundedBody(r);
 let body;try{body=JSON.parse(text)}catch{throw providerError(r.status,null)}
 if(!r.ok||body?.error){const err=providerError(r.status,body?.error?.code);err.retryAfterMs=retryDelay(r.headers.get('Retry-After'));throw err;}
 if(!Array.isArray(body?.data))throw new RadarError('META_INVALID_RESPONSE');
 const cursor=body?.paging?.cursors?.after;
 const hasNext=typeof body?.paging?.next==='string'&&body.data.length>0;
 return {rows:body.data.slice(0,25).map((x:unknown)=>normalizeArchiveAd(x,s.country,new Date().toISOString())).filter((x:unknown)=>x!==null),next:hasNext&&typeof cursor==='string'&&cursor.length<=4096?cursor:null,incomplete:hasNext&&!(typeof cursor==='string'&&cursor.length<=4096)};
}
export async function retryRadarPage<T>(attempt:()=>Promise<T>,signal?:AbortSignal,sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms)),random=Math.random):Promise<T>{
 for(let i=0;i<2;i++){
  if(signal?.aborted)throw new RadarError('CANCELLED',499);
  try{return await attempt()}catch(e){
   if(!(e instanceof RadarError)||!['META_RATE_LIMITED','META_UNAVAILABLE','META_NETWORK_OR_TIMEOUT'].includes(e.code)||i===1)throw e;
   const delay=Math.max(e.retryAfterMs??0,500*2**i+Math.floor(random()*250));
   // Do not retry earlier than the provider requested; return to the operator instead.
   if(delay>3000)throw e;
   await sleep(delay);
  }
 }
 throw new RadarError('META_UNAVAILABLE');
}
const base=(c:Context)=>c.dbInstance.collection('organizations').doc(c.organizationId).collection('products').doc('nestaffiliate');
const enabled=()=>process.env.META_AD_LIBRARY_ENABLED==='true';
function configured(c:Context){
 return enabled()&&process.env.META_AD_LIBRARY_ORGANIZATION_ID===c.organizationId&&Boolean(process.env.META_AD_LIBRARY_TOKEN)&&/^v\d+\.\d+$/.test(process.env.META_GRAPH_VERSION??'');
}
function cap(value:string|undefined,defaultValue:number,max:number){const n=Number(value);return Number.isInteger(n)&&n>0?Math.min(n,max):defaultValue;}
async function reserve(c:Context){
 const ref=base(c).collection('quotaUsage').doc('meta-radar-'+new Date().toISOString().slice(0,10));
 const max=cap(process.env.META_AD_LIBRARY_MAX_QUERIES_PER_DAY,20,100);
 await c.dbInstance.runTransaction(async tx=>{const d=(await tx.get(ref)).data();const count=Number(d?.count??0);if(!Number.isSafeInteger(count)||count<0||count>=max)throw new RadarError('RADAR_DAILY_LIMIT',429);tx.set(ref,{organizationId:c.organizationId,count:count+1,date:new Date().toISOString().slice(0,10)});});
}

// Cloud Run reads the dedicated secret's latest enabled version. No token or
// provider payload is logged or returned. A short cache avoids a Secret Manager
// access for every page and an invalid Meta response immediately invalidates it.
let tokenCache:{token:string;expires:number}|null=null;
export function decodeMetaSecret(value:unknown){
 if(!value||typeof value!=='object')throw new RadarError('META_SECRET_UNAVAILABLE',424);
 const data=(value as {payload?:{data?:unknown}}).payload?.data;
 if(typeof data!=='string'||data.length>12000||!data)throw new RadarError('META_SECRET_UNAVAILABLE',424);
 const token=Buffer.from(data,'base64').toString('utf8').trim();
 if(!token||token.length>8192||!/^[\x21-\x7e]+$/.test(token))throw new RadarError('META_SECRET_UNAVAILABLE',424);
 return token;
}
async function currentMetaToken(){
 if(!process.env.K_SERVICE)return process.env.META_AD_LIBRARY_TOKEN!;
 if(tokenCache&&tokenCache.expires>Date.now())return tokenCache.token;
 try{
  const {access_token}=await applicationDefault().getAccessToken();
  const response=await fetch('https://secretmanager.googleapis.com/v1/projects/millionsnest/secrets/meta-ad-library-token/versions/latest:access',{headers:{Authorization:'Bearer '+access_token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new RadarError('META_SECRET_UNAVAILABLE',424);
  const token=decodeMetaSecret(JSON.parse(await boundedBody(response)));
  tokenCache={token,expires:Date.now()+120000};
  return token;
 }catch{throw new RadarError('META_SECRET_UNAVAILABLE',424)}
}

export function registerNestAffiliateEuropeRadar(app:Express,resolve:Resolver){
 const prefix='/api/v1/nestaffiliate/radar';
 app.get(prefix+'/integration/status',async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  try{const c=await resolve(req,res,{adminOnly:true});if(!c)return;if(!c.isGlobal)return res.status(403).json({error:'OPERATOR_REQUIRED'});return res.json({status:configured(c)?'TEST_PENDING':'NOT_CONFIGURED',enabled:enabled()});}catch{return res.status(503).json({error:'RADAR_UNAVAILABLE'});}
 });
 async function execute(req:Request,res:Response,test:boolean){
  res.set('Cache-Control','private, no-store');
  let ref:FirebaseFirestore.DocumentReference|undefined;
  let pages=0,ads=0;
  try{
   const c=await resolve(req,res,{adminOnly:true});if(!c)return;
   if(!c.isGlobal)return res.status(403).json({error:'OPERATOR_REQUIRED'});
   if(!configured(c))throw new RadarError('META_NOT_CONFIGURED',424);
   const s=parseRadarSearch(req.body??{});
   const limit=test?1:cap(process.env.META_AD_LIBRARY_MAX_PAGES_PER_QUERY,2,3);
   const id=randomUUID();ref=base(c).collection('radarEuropeQueries').doc(id);
   await ref.create({organizationId:c.organizationId,actorId:c.actorUid,id,...s,state:'RUNNING',createdAt:new Date().toISOString()});
   const seen=new Set<string>();const rows=[];let after:string|undefined;let truncated=false;
   const abort=new AbortController();res.on('close',()=>abort.abort());
   for(let p=0;p<limit;p++){
    if(abort.signal.aborted)throw new RadarError('CANCELLED',499);
    const page=await retryRadarPage(async()=>{const token=await currentMetaToken();await reserve(c);return readArchivePage(s,process.env.META_GRAPH_VERSION!,token,after,fetch,abort.signal);},abort.signal);
    pages++;
    const batch=c.dbInstance.batch();
    for(const a of page.rows){if(!a||seen.has(a.adId))continue;seen.add(a.adId);rows.push(a);batch.create(base(c).collection('radarEuropeMetaObservations').doc(id+'_'+a.adId),{...a,organizationId:c.organizationId,queryId:id});}
    await batch.commit();ads=seen.size;
    truncated=page.incomplete||Boolean(page.next);
    if(!page.next)break;
    if(page.next===after)break;
    after=page.next;
   }
   await ref.update({state:truncated?'PARTIAL':'COMPLETE',pages,ads,finishedAt:new Date().toISOString(),truncated});
   return res.json({id,status:'QUERY_SUCCEEDED',state:truncated?'PARTIAL':'COMPLETE',pages,ads,rows,truncated,commercialEvidenceRequiresReview:true});
  }catch(e){
   const err=e instanceof RadarError?e:new RadarError('RADAR_UNAVAILABLE');
   if(err.code==='META_TOKEN_INVALID_OR_EXPIRED')tokenCache=null;
   if(ref)await ref.update({state:pages?'PARTIAL':'FAILED',pages,ads,error:err.code,finishedAt:new Date().toISOString()}).catch(()=>undefined);
   if(!res.headersSent&&!res.destroyed){if(err.retryAfterMs!==null)res.set('Retry-After',String(Math.ceil(err.retryAfterMs/1000)));return res.status(err.http).json({error:err.code,pages,ads});}
  }
 }
 app.get(prefix+'/history',async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  try{const c=await resolve(req,res,{adminOnly:false});if(!c)return;
   const result=await base(c).collection('radarEuropeQueries').orderBy('createdAt','desc').limit(30).get();
   return res.json({queries:result.docs.map(d=>d.data()),limit:30});
  }catch{return res.status(503).json({error:'RADAR_HISTORY_UNAVAILABLE'});}
 });
 app.get(prefix+'/search/:id',async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  try{const c=await resolve(req,res,{adminOnly:false});if(!c)return;
   const id=String(req.params.id);if(!/^[a-f0-9-]{36}$/.test(id))return res.status(400).json({error:'INVALID_ID'});
   const q=await base(c).collection('radarEuropeQueries').doc(id).get();if(!q.exists)return res.status(404).json({error:'QUERY_NOT_FOUND'});
   return res.json({query:q.data()});
  }catch{return res.status(503).json({error:'RADAR_HISTORY_UNAVAILABLE'});}
 });
 app.post(prefix+'/integration/test',express.json({limit:'4kb'}),(req,res)=>void execute(req,res,true));
 app.post(prefix+'/search',express.json({limit:'4kb'}),(req,res)=>void execute(req,res,false));
}
