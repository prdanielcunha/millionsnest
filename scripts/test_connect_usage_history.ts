import assert from 'node:assert/strict';
import {buildConnectUsageHistory} from '../src/server/services/connectUsageHistory.ts';
import {handleConnectUsageRead,type UsageReadDependencies} from '../src/server/services/connectUsageReadHandler.ts';
import type {AccountedLot} from '../src/server/services/connectWalletAccounting.ts';
const scope={walletId:'wallet-a',actorRef:'actor-a',appId:'nestfinance'},now=1500;
const amounts={messages:10,voiceReplies:2,sttSeconds:60,images:2,pdfPages:2,reports:3};
const zero={messages:0,voiceReplies:0,sttSeconds:0,images:0,pdfPages:0,reports:0};
const lot=(id:string,start:number,end:number,apps=['nestfinance']):AccountedLot=>({id,walletId:scope.walletId,eligibleAppIds:apps,kind:'extra',startsAtMs:start,expiresAtMs:end,granted:amounts,available:amounts,reserved:zero,consumed:zero,retired:zero,revoked:false});
const lots=[lot('private-expired',100,1000),lot('private-active',1100,2000),lot('private-scheduled',1800,2500),lot('private-other-app',1200,2000,['musicscale'])];
const args={scope,lots,complete:true,nowMs:now,validUntilMs:1600,maxLots:10,limit:2,cursor:null};
const page=buildConnectUsageHistory(args);
assert.deepEqual(page.rows.map(r=>r.status),['scheduled','active']);
assert.ok(page.nextCursor);
const second=buildConnectUsageHistory({...args,cursor:page.nextCursor});
assert.equal(second.rows.length,1);assert.equal(second.rows[0].status,'expired');
assert.equal(second.rows[0].meters.messages?.available,0);assert.equal(second.rows[0].meters.messages?.retired,10);
assert.equal(second.rows[0].meters.reports?.retired,3);assert.equal(second.nextCursor,null);
assert.doesNotMatch(JSON.stringify([page,second]),/private-expired|private-active|private-scheduled|private-other-app/);
assert.throws(()=>buildConnectUsageHistory({...args,scope:{...scope,actorRef:'foreign'},cursor:page.nextCursor}));
assert.throws(()=>buildConnectUsageHistory({...args,complete:false}));
assert.throws(()=>buildConnectUsageHistory({...args,lots:[...lots,lots[0]]}));
assert.throws(()=>buildConnectUsageHistory({...args,lots:[{...lots[0],walletId:'foreign'}]}));
assert.throws(()=>buildConnectUsageHistory({...args,cursor:'malformed'}));
assert.throws(()=>buildConnectUsageHistory({...args,limit:21}));
const selection={appId:'nestfinance',holder:{kind:'organization',ref:'org-a'}};
let reads=0;
const deps:UsageReadDependencies={verifyIdToken:async token=>{if(token!=='valid')throw Error();return {uid:'actor'};},readAuthorizedLots:async input=>{reads++;assert.deepEqual(input.selection,selection);return {kind:'authorized',scope,lots,complete:true,validUntilMs:1600};},now:()=>now,maxLots:10,maxSnapshotAgeMs:100};
async function request(body:unknown,authorization='Bearer valid',override:Partial<UsageReadDependencies>={}){
 let status=0,result:any;
 const res={setHeader(k:string,v:string){if(k==='Cache-Control')assert.equal(v,'no-store, private');},status(n:number){status=n;return res;},json(v:unknown){result=v;return v;}};
 await handleConnectUsageRead({headers:{authorization},body},res,{...deps,...override},'history');return {status,result};
}
async function main(){
 const body={selection,cursor:null,limit:2};
 assert.equal((await request(body,'Bearer bad')).status,401);
 assert.equal((await request({...body,walletId:'forged'})).status,400);
 assert.equal((await request({...body,limit:21})).status,400);assert.equal(reads,0);
 assert.equal((await request(body,'Bearer valid',{readAuthorizedLots:async()=>({kind:'denied'})})).status,403);
 const ok=await request(body);assert.equal(ok.status,200);assert.deepEqual(ok.result.history,page);
 const next=await request({...body,cursor:ok.result.history.nextCursor});assert.deepEqual(next.result.history,second);
 console.log('Hub credit lot history: canonical grant, pagination, expiry, report units, redaction and scope passed.');
}
void main().catch(e=>{console.error(e);process.exitCode=1;});
