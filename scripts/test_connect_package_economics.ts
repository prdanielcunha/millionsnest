import assert from 'node:assert/strict';
import { evaluateConnectPackageEconomics, reviewConnectCatalogEconomics, type EconomicsRateCard, type EconomicsScenario } from '../src/server/services/connectPackageEconomics.ts';
import type { ConnectQuoteOffer, ConnectQuoteCatalog } from '../src/server/services/connectPackageQuote.ts';
// Synthetic v1.5 planning assumptions, NOT certified provider rates or live prices.
// STT 0.02 BRL/min rounds UP to 334 micro-BRL per second.
const rate: EconomicsRateCard = {revision:'synthetic-v15',validUntilMs:2000,unit:'micro-BRL',costs:{
  message:45000,voiceReply:10000,sttSecond:334,image:12000,pdfPage:12000,report:25000,overhead:750000,
}};
const offer: ConnectQuoteOffer = {id:'essential',active:true,priceInCents:1000,grants:{
  messages:80,voiceReplies:12,sttSeconds:900,images:20,pdfPages:10,
}};
const scenario: EconomicsScenario = {paymentBps:469,taxBps:1550,lossBps:200,fixedPaymentMicroBrl:0,minimumMarginBps:1500,variableCostMultiplierBps:10000};
const base = {offer,reportLimit:8,rateCard:rate,scenario,nowMs:1000};
let checks=0;
function check(name:string, fn:()=>void){fn();checks++;console.log('PASS '+name);}
check('full simultaneous consumption, consolidated billing',()=>{
  const result=evaluateConnectPackageEconomics(base);
  assert.equal(result.revenueMicroBrl,10000000);
  assert.equal(result.operatingMicroBrl,5330600);
  assert.equal(result.paymentMicroBrl,469000);
  assert.equal(result.taxMicroBrl,1550000);
  assert.equal(result.lossMicroBrl,200000);
  assert.equal(result.contributionMicroBrl,2450400);
  assert.equal(result.maxOperatingMicroBrl,6281000);
  assert.equal(result.meetsMargin,true);
});
check('stress 20 percent variable costs only',()=>{
  const r=evaluateConnectPackageEconomics({...base,scenario:{...scenario,variableCostMultiplierBps:12000}});
  assert.equal(r.operatingMicroBrl,6246720);
  assert.equal(r.contributionMicroBrl,1534280);
  assert.equal(r.meetsMargin,true);
});
check('reject margin below target, even if positive',()=>{
  const r=evaluateConnectPackageEconomics({...base,scenario:{...scenario,minimumMarginBps:2500}});
  assert.equal(r.meetsMargin,false);
  assert.ok(r.contributionMicroBrl>0);
});
check('separate payment must include fixed fee',()=>{
  const r=evaluateConnectPackageEconomics({...base,scenario:{...scenario,paymentBps:399,fixedPaymentMicroBrl:390000}});
  assert.equal(r.paymentMicroBrl,789000);
  assert.equal(r.contributionMicroBrl,2130400);
});
check('expensive rate fails margin',()=>{
  assert.equal(evaluateConnectPackageEconomics({...base,rateCard:{...rate,costs:{...rate.costs,message:100000}}}).meetsMargin,false);
});
check('missing and stale rate fail closed',()=>{
  const {report: _report,...missing}=rate.costs;
  assert.throws(()=>evaluateConnectPackageEconomics({...base,rateCard:{...rate,costs:missing as EconomicsRateCard['costs']}}),/RATE_UNKNOWN/);
  assert.throws(()=>evaluateConnectPackageEconomics({...base,nowMs:2000}),/RATE_UNKNOWN/);
  assert.throws(()=>evaluateConnectPackageEconomics({...base,rateCard:{...rate,costs:{...rate.costs,message:NaN}}}),/RATE_UNKNOWN/);
});
check('invalid report quota and price fail closed',()=>{
  for(const reportLimit of [-1,81,1.5])assert.throws(()=>evaluateConnectPackageEconomics({...base,reportLimit}),/INVALID_/);
  assert.throws(()=>evaluateConnectPackageEconomics({...base,offer:{...offer,priceInCents:0}}),/INVALID_OFFER/);
});
check('invalid rates and scenarios fail closed',()=>{
  for(const taxBps of [-1,10000,1.5])assert.throws(()=>evaluateConnectPackageEconomics({...base,scenario:{...scenario,taxBps}}),/INVALID_SCENARIO/);
  assert.throws(()=>evaluateConnectPackageEconomics({...base,scenario:{...scenario,variableCostMultiplierBps:9999}}),/INVALID_SCENARIO/);
});
check('large integers cannot silently overflow',()=>{
  assert.throws(()=>evaluateConnectPackageEconomics({...base,offer:{...offer,priceInCents:Number.MAX_SAFE_INTEGER}}),/OVERFLOW/);
});
check('percentage fees round upward, no floating point money',()=>{
  const r=evaluateConnectPackageEconomics({...base,offer:{...offer,priceInCents:1},scenario:{...scenario,paymentBps:1,taxBps:1,lossBps:1}});
  assert.equal(r.paymentMicroBrl,1);
  assert.equal(r.taxMicroBrl,1);
  assert.equal(r.lossMicroBrl,1);
});
console.log('Connect package economics synthetic contract: '+checks+'/10 scenarios passed');

const fees = {consolidated:{normal:{paymentBps:469,taxBps:600,lossBps:200,fixedPaymentMicroBrl:0},conservative:{paymentBps:469,taxBps:1550,lossBps:200,fixedPaymentMicroBrl:0}},separate:{normal:{paymentBps:399,taxBps:600,lossBps:200,fixedPaymentMicroBrl:390000},conservative:{paymentBps:399,taxBps:1550,lossBps:200,fixedPaymentMicroBrl:390000}}};
const catalog: ConnectQuoteCatalog={revision:5,version:'draft-v15',status:'draft',currency:'BRL',offers:[offer,{...offer,id:'mini',priceInCents:500,grants:{messages:40,voiceReplies:5,sttSeconds:300,images:5,pdfPages:3}}]};
const reviewInput={catalog,expectedRevision:5,expectedRateRevision:rate.revision,fees,nowMs:1000,offers:[
  {packageId:'essential',reportLimit:8,rateCard:rate,modes:['consolidated','separate'] as const},
  {packageId:'mini',reportLimit:3,rateCard:{...rate,costs:{...rate.costs,overhead:500000}},modes:['consolidated'] as const},
]};
check('all active draft offers and sale modes reviewed',()=>{
  const r=reviewConnectCatalogEconomics(reviewInput);
  assert.equal(r.evaluations.length,3);
  assert.equal(r.passesEconomicReview,true);
  assert.ok(r.stressWarnings.some(x=>x.packageId==='essential'&&x.mode==='separate'));
  assert.equal(catalog.status,'draft');
});
check('partial review, duplicate and unknown offers rejected',()=>{
  for(const offers of [reviewInput.offers.slice(0,1),[reviewInput.offers[0],reviewInput.offers[0]],[reviewInput.offers[0],{...reviewInput.offers[1],packageId:'unknown'}]])assert.throws(()=>reviewConnectCatalogEconomics({...reviewInput,offers}),/INCOMPLETE/);
});
check('stale catalog and mixed rate revisions rejected',()=>{
  assert.throws(()=>reviewConnectCatalogEconomics({...reviewInput,expectedRevision:6}),/REVIEW_INVALID/);
  assert.throws(()=>reviewConnectCatalogEconomics({...reviewInput,expectedRateRevision:'different'}),/RATE_REVISION/);
});
check('separate payment without fixed fee rejected',()=>{
  assert.throws(()=>reviewConnectCatalogEconomics({...reviewInput,fees:{...fees,separate:{...fees.separate,normal:{...fees.separate.normal,fixedPaymentMicroBrl:0}}}}),/INVALID_FEES/);
});
check('one failing offer blocks whole review',()=>{
  const r=reviewConnectCatalogEconomics({...reviewInput,offers:[reviewInput.offers[0],{...reviewInput.offers[1],rateCard:{...rate,costs:{...rate.costs,message:200000}}}]});
  assert.equal(r.passesEconomicReview,false);
});
check('published catalog is never mutated or certified by draft review',()=>{
  assert.throws(()=>reviewConnectCatalogEconomics({...reviewInput,catalog:{...catalog,status:'published'}}),/REVIEW_INVALID/);
});
check('four v1.5 candidate paid packages, full consumption and stress warnings',()=>{
  const plus: ConnectQuoteOffer={id:'plus',active:true,priceInCents:1990,grants:{messages:180,voiceReplies:30,sttSeconds:1800,images:40,pdfPages:20}};
  const pro: ConnectQuoteOffer={id:'pro',active:true,priceInCents:4990,grants:{messages:480,voiceReplies:80,sttSeconds:4500,images:100,pdfPages:60}};
  const result=reviewConnectCatalogEconomics({...reviewInput,catalog:{...catalog,offers:[...catalog.offers,plus,pro]},offers:[
    ...reviewInput.offers,
    {packageId:'plus',reportLimit:15,rateCard:{...rate,costs:{...rate.costs,overhead:1250000}},modes:['consolidated','separate']},
    {packageId:'pro',reportLimit:40,rateCard:{...rate,costs:{...rate.costs,overhead:2500000}},modes:['consolidated','separate']},
  ]});
  assert.equal(result.evaluations.length,7);
  assert.equal(result.passesEconomicReview,true);
  assert.ok(result.stressWarnings.some(x=>x.packageId==='plus'));
  assert.ok(result.stressWarnings.some(x=>x.packageId==='pro'));
});
console.log('Connect economics and draft review: '+checks+'/17 scenarios passed');
