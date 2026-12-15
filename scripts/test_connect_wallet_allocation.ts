import assert from 'node:assert/strict';
import { planWalletAllocation, type Lot, type Amounts } from '../src/server/services/connectWalletAllocation.ts';
const amounts = (messages=0, voiceReplies=0, sttSeconds=0, images=0, pdfPages=0): Amounts => ({messages,voiceReplies,sttSeconds,images,pdfPages});
const lot = (id: string, kind: Lot['kind'], expiresAtMs: number, available: Amounts, extra: Partial<Lot> = {}): Lot => ({id,walletId:'wallet_a',eligibleAppIds:['nestbalance'],kind,startsAtMs:0,expiresAtMs,available,...extra});
const lots = [lot('extra_late','extra',300,amounts(5,5,100,5,5)),lot('extra_early','extra',200,amounts(5,5,100,5,5)),lot('recurring','recurring',400,amounts(2,1,10,0,0))];
const input = {walletId:'wallet_a',appId:'nestbalance',nowMs:100,lots,demand:amounts(4,2,20,1,1)};
let passed=0;
const check=(name:string,fn:()=>void)=>{fn();passed++;console.log('PASS '+name);};
check('recurring before extras; FEFO; independent meters',()=>{
  const before=JSON.stringify(lots);
  assert.deepEqual(planWalletAllocation(input),[
    {lotId:'recurring',meter:'messages',quantity:2},{lotId:'extra_early',meter:'messages',quantity:2},
    {lotId:'recurring',meter:'voiceReplies',quantity:1},{lotId:'extra_early',meter:'voiceReplies',quantity:1},
    {lotId:'recurring',meter:'sttSeconds',quantity:10},{lotId:'extra_early',meter:'sttSeconds',quantity:10},
    {lotId:'extra_early',meter:'images',quantity:1},{lotId:'extra_early',meter:'pdfPages',quantity:1}
  ]);assert.equal(JSON.stringify(lots),before);
});
check('insufficient any meter rejects whole operation without mutation',()=>{const before=JSON.stringify(lots);assert.throws(()=>planWalletAllocation({...input,demand:amounts(1,1,0,0,99)}),/INSUFFICIENT_pdfPages/);assert.equal(JSON.stringify(lots),before);});
check('expired and future lots not eligible',()=>{assert.throws(()=>planWalletAllocation({...input,lots:[lot('expired','extra',100,amounts(99)),lot('future','extra',300,amounts(99),{startsAtMs:101})],demand:amounts(1)}),/INSUFFICIENT_messages/);});
check('wrong wallet fails closed',()=>{assert.throws(()=>planWalletAllocation({...input,lots:[...lots,lot('foreign','extra',300,amounts(99),{walletId:'wallet_b'})]}),/INVALID_LOT/);});
check('app scope does not implicitly share balance',()=>{assert.throws(()=>planWalletAllocation({...input,appId:'nestfinance'}),/INSUFFICIENT_messages/);});
check('duplicate lot cannot inflate capacity',()=>{assert.throws(()=>planWalletAllocation({...input,lots:[...lots,lots[0]]}),/INVALID_LOT/);});
check('voice requires general messages',()=>{assert.throws(()=>planWalletAllocation({...input,demand:amounts(0,1)}),/INVALID_DEMAND/);});
check('no-op is not a paid reservation',()=>{assert.throws(()=>planWalletAllocation({...input,demand:amounts()}),/INVALID_DEMAND/);});
check('invalid fractional/negative/overflow and extra meters rejected',()=>{for(const bad of [amounts(-1),amounts(1.5),amounts(Number.MAX_SAFE_INTEGER+1),{...amounts(1),tokens:10}])assert.throws(()=>planWalletAllocation({...input,demand:bad}),/INVALID_METERS/);});
check('processing only does not spend message balance',()=>{assert.deepEqual(planWalletAllocation({...input,demand:amounts(0,0,5)}),[{lotId:'recurring',meter:'sttSeconds',quantity:5}]);});
check('stable tie-break independent of input order',()=>{const a=lot('a','extra',200,amounts(5)),z=lot('z','extra',200,amounts(5));assert.deepEqual(planWalletAllocation({...input,lots:[z,a],demand:amounts(1)}),planWalletAllocation({...input,lots:[a,z],demand:amounts(1)}));assert.equal(planWalletAllocation({...input,lots:[z,a],demand:amounts(1)})[0].lotId,'a');});
check('trial comes before extras when both eligible',()=>{assert.equal(planWalletAllocation({...input,lots:[lots[0],lot('trial','trial',500,amounts(5))],demand:amounts(1)})[0].lotId,'trial');});
console.log('Wallet planning: '+passed+'/12 passed');
