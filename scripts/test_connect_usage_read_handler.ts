import assert from 'node:assert/strict';
import { handleConnectUsageRead,type UsageReadDependencies } from '../src/server/services/connectUsageReadHandler.ts';
const scope={walletId:'wallet-a',actorRef:'actor-a',appId:'nestbalance'};
const selection={appId:'nestbalance',holder:{kind:'household',ref:'lar-a'}};
let reads=0;
const deps:UsageReadDependencies={verifyIdToken:async t=>{if(t!=='valid')throw Error('invalid');return {uid:'user-a'};},readAuthorizedLots:async input=>{
  reads++;assert.equal(input.uid,'user-a');assert.deepEqual(input.selection,selection);
  return {kind:'authorized',scope,lots:[],complete:true,validUntilMs:2000};
},now:()=>1500,maxLots:10,maxSnapshotAgeMs:200};
async function call(body:unknown=selection,authorization:string|undefined='Bearer valid',patch:Partial<UsageReadDependencies>={},mode:'snapshot'|'scope'='snapshot'){
 const headers:Record<string,string>={};let status=0;let result:unknown;
 const response={setHeader(k:string,v:string){headers[k]=v;},status(c:number){status=c;return this;},json(v:unknown){result=v;return v;}};
 await handleConnectUsageRead({headers:{authorization},body},response,{...deps,...patch},mode);
 assert.equal(headers['Cache-Control'],'no-store, private');return {status,result};
}
async function main(){
 assert.equal((await call(selection,'invalid')).status,401);
 assert.equal((await call(selection,'Bearer bad')).status,401);
 assert.equal((await call({...selection,walletId:'forged'})).status,400);
 assert.equal((await call({...selection,holder:{kind:'organization',ref:'org-a'}})).status,400);
 assert.equal((await call({...selection,appId:'nestfinance'})).status,400);
 assert.equal(reads,0);
 const ok=await call();assert.equal(ok.status,200);assert.equal((ok.result as any).snapshot.validUntilMs,1700);
 assert.deepEqual((ok.result as any).snapshot.scope,scope);
 const discovered=await call(selection,'Bearer valid',{},'scope');
 assert.deepEqual(discovered,{status:200,result:{success:true,selection,scope,validUntilMs:1700}});
 assert.equal((await call(selection,'Bearer bad',{},'scope')).status,401);
 assert.equal((await call(selection,'Bearer valid',{readAuthorizedLots:async()=>({kind:'denied'})},'scope')).status,403);
 assert.equal((await call({...selection,holder:{kind:['household'],ref:'lar-a'}})).status,400);
 assert.equal((await call(selection,'Bearer valid',{readAuthorizedLots:async()=>({kind:'denied'})})).status,403);
 assert.equal((await call(selection,'Bearer valid',{readAuthorizedLots:async()=>({kind:'authorized',scope:{...scope,appId:'other'},lots:[],complete:true,validUntilMs:2000})})).status,503);
 assert.equal((await call(selection,'Bearer valid',{readAuthorizedLots:async()=>({kind:'authorized',scope,lots:[],complete:false,validUntilMs:2000})})).status,503);
 assert.equal((await call(selection,'Bearer valid',{readAuthorizedLots:async()=>{throw Error('private details');}})).status,503);
 let ticks=0;
 assert.equal((await call(selection,'Bearer valid',{now:()=>ticks++===0?1500:1800})).status,503);
 console.log('Connect usage read boundary: authentication, no-store, exact selector, authorized scope, expiry and fail-closed tests passed');
}
void main().catch(e=>{console.error(e);process.exitCode=1;});
