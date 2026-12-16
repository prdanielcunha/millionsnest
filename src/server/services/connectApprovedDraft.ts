import type { reviewConnectCatalogEconomics } from './connectPackageEconomics.ts';
type Candidate=Omit<Parameters<typeof reviewConnectCatalogEconomics>[0],'nowMs'>;
/** Approved commercial direction v1.5, not an active catalog.
 * The cost values below are deliberately named planning assumptions.
 * This initializer can ONLY be used by the private draft staging store.
 * Never extend validity or reuse these estimates as verified provider rates.
 */
export function buildApprovedConnectPlanningDraft(nowMs:number):Candidate {
 if(!Number.isSafeInteger(nowMs)||nowMs<0||nowMs>Number.MAX_SAFE_INTEGER-86400000)throw Error('CONNECT_DRAFT_INVALID');
 const rows=[
  {id:'mini',priceInCents:500,messages:40,voiceReplies:5,minutes:5,images:5,pdfPages:3,reportLimit:3,overhead:500000},
  {id:'essential',priceInCents:1000,messages:80,voiceReplies:12,minutes:15,images:20,pdfPages:10,reportLimit:8,overhead:750000},
  {id:'plus',priceInCents:1990,messages:180,voiceReplies:30,minutes:30,images:40,pdfPages:20,reportLimit:15,overhead:1250000},
  {id:'pro',priceInCents:4990,messages:480,voiceReplies:80,minutes:75,images:100,pdfPages:60,reportLimit:40,overhead:2500000},
 ];
 const rateRevision='v15-unverified-planning';
 const fee=(paymentBps:number,fixedPaymentMicroBrl:number)=>({
  normal:{paymentBps,fixedPaymentMicroBrl,taxBps:600,lossBps:200},
  conservative:{paymentBps,fixedPaymentMicroBrl,taxBps:1550,lossBps:200},
 });
 return {catalog:{revision:1,version:'v1.5-planning',status:'draft',currency:'BRL',offers:rows.map(r=>({
  id:r.id,active:true,priceInCents:r.priceInCents,grants:{messages:r.messages,voiceReplies:r.voiceReplies,sttSeconds:r.minutes*60,images:r.images,pdfPages:r.pdfPages},
 }))},expectedRevision:1,expectedRateRevision:rateRevision,
 offers:rows.map(r=>({packageId:r.id,reportLimit:r.reportLimit,modes:r.id==='mini'?['consolidated']:['consolidated','separate'],
  rateCard:{revision:rateRevision,validUntilMs:nowMs+86400000,unit:'micro-BRL',costs:{message:45000,voiceReply:10000,sttSecond:334,image:12000,pdfPage:12000,report:25000,overhead:r.overhead}},
 })),
 fees:{consolidated:fee(469,0),separate:fee(399,390000)}};
}
