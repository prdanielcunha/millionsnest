import assert from 'node:assert/strict';
import {decodeMetaSecret,RadarError,retryRadarPage,retryDelay,archiveUrl,normalizeArchiveAd,parseRadarSearch,providerError,readArchivePage} from '../src/server/services/NestAffiliateEuropeRadar.js';
assert.equal(decodeMetaSecret({payload:{data:Buffer.from('fixture-token').toString('base64')}}),'fixture-token');
assert.throws(()=>decodeMetaSecret({payload:{data:Buffer.from('bad token').toString('base64')}}),/META_SECRET_UNAVAILABLE/);
assert.throws(()=>decodeMetaSecret({}),/META_SECRET_UNAVAILABLE/);
const s=parseRadarSearch({country:'ES',term:'recetario digital',status:'ALL',from:'2026-11-01'});
assert.equal(s.country,'ES');
assert.throws(()=>parseRadarSearch({country:'BR',term:'x'}));
assert.throws(()=>parseRadarSearch({country:'PT',term:'x',from:'2026-02-30'}));
const u=archiveUrl('v27.0',s,'opaque');
assert.equal(u.hostname,'graph.facebook.com');assert.equal(u.searchParams.get('ad_type'),'ALL');assert.equal(u.searchParams.get('ad_reached_countries'),'["ES"]');assert.equal(u.searchParams.get('after'),'opaque');assert.equal(u.searchParams.has('access_token'),false);
assert.throws(()=>archiveUrl('https://invalid.example',s));
const row=normalizeArchiveAd({id:'123',page_name:'Fixture',ad_snapshot_url:'https://example.com/?access_token=secret'},'ES','2026-12-17');
assert.equal(row?.euReach,null);assert.equal(row?.sourceUrl,'https://www.facebook.com/ads/library/?id=123');assert.ok(!JSON.stringify(row).includes('secret'));
assert.equal(normalizeArchiveAd({id:'invalid'},'PT','2026-12-17'),null);
assert.equal(providerError(400,190).code,'META_TOKEN_INVALID_OR_EXPIRED');assert.equal(providerError(403,null).code,'META_PERMISSION_REQUIRED');assert.equal(providerError(400,613).code,'META_RATE_LIMITED');
async function run(){
 const fixtureFetch:typeof fetch=async(input,init)=>{
  assert.ok(!String(input).includes('dummy-token'));
  assert.equal(new Headers(init?.headers).get('Authorization'),'Bearer dummy-token');
  return new Response(JSON.stringify({data:[{id:'123',eu_total_reach:0}],paging:{next:'https://example.com/?access_token=secret',cursors:{after:'opaque'}}}),{status:200});
 };
 const page=await readArchivePage(s,'v27.0','dummy-token',undefined,fixtureFetch);
 assert.equal(page.next,'opaque');assert.equal(page.rows[0]?.euReach,0);assert.ok(!JSON.stringify(page).includes('secret'));
 await assert.rejects(readArchivePage(s,'v27.0','dummy-token',undefined,async()=>new Response(JSON.stringify({error:{code:190,message:'secret'}}),{status:400})),/META_TOKEN_INVALID_OR_EXPIRED/);
 assert.equal(retryDelay('2',0),2000);
 let attempts=0;const delays:number[]=[];
 const ok=await retryRadarPage(async()=>{if(++attempts===1)throw new RadarError('META_RATE_LIMITED',429,1200);return 'ok';},undefined,async ms=>{delays.push(ms)},()=>0);
 assert.equal(ok,'ok');assert.deepEqual(delays,[1200]);
 attempts=0;
 await assert.rejects(retryRadarPage(async()=>{attempts++;throw new RadarError('META_RATE_LIMITED',429,10000);},undefined,async()=>{},()=>0),/META_RATE_LIMITED/);
 assert.equal(attempts,1);
 console.log('Radar Europe adapter fixture assertions passed; no live Meta requests.');
}
void run().catch(e=>{console.error(e);process.exitCode=1});
