import {useCallback,useEffect,useRef,useState} from 'react';

type User={uid:string;getIdToken:(forceRefresh?:boolean)=>Promise<string>};
type Offer={id:string;priceInCents:number;active:boolean};
const meterNames={messages:'Mensagens',voiceReplies:'Respostas em áudio',sttSeconds:'Transcrição (segundos)',images:'Fotos',pdfPages:'Páginas PDF',reports:'Relatórios'} as const;
type Meter=keyof typeof meterNames;
type Fulfillment={created:boolean;grants:Record<Meter,number>;available:Record<Meter,number>;expiresAtMs:number};
type Result={orderId:string;sessionId:string;status:'pending'|'test_paid'|'expired';checkoutUrl:string|null;totalInCents:number;reportUnits:number;sandbox:true;realCreditsIssued:false;commercialActivationAllowed:false;fulfillment?:Fulfillment};
const api='/api/admin/commercial/catalogs/connect/sandbox-orders';
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const labels:Record<string,string>={essential:'Essencial',plus:'Plus',pro:'Pro'};
const btn='min-h-10 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white disabled:opacity-40';
function parseResult(x:any):Result{
 if(!x||x.sandbox!==true||x.realCreditsIssued!==false||x.commercialActivationAllowed!==false||
    !/^[a-f0-9]{64}$/.test(x.orderId)||!/^cs_test_[A-Za-z0-9]{1,200}$/.test(x.sessionId)||
    !['pending','test_paid','expired'].includes(x.status)||!Number.isSafeInteger(x.totalInCents)||x.totalInCents<1||
    !Number.isSafeInteger(x.reportUnits)||x.reportUnits<0)throw Error('Resposta de teste inválida.');
 if(x.checkoutUrl!==null){
  const url=new URL(x.checkoutUrl);
  if(x.status!=='pending'||url.protocol!=='https:'||url.hostname!=='checkout.stripe.com'||url.port||url.username||url.password||!url.pathname.includes(x.sessionId))
   throw Error('Endereço de checkout de teste inválido.');
 }
 if(Object.hasOwn(x,'fulfillment')){
  const f=x.fulfillment;
  if(x.status!=='test_paid'||!f||typeof f.created!=='boolean'||!Number.isSafeInteger(f.expiresAtMs)||f.expiresAtMs<1||
    !f.grants||!f.available||Object.keys(f.grants).length!==6||Object.keys(f.available).length!==6||
    !Object.keys(meterNames).every(k=>Number.isSafeInteger(f.grants[k])&&f.grants[k]>=0&&Number.isSafeInteger(f.available[k])&&f.available[k]>=0&&f.available[k]<=f.grants[k])||
    f.grants.reports!==x.reportUnits)throw Error('Créditos de teste inválidos.');
 }
 return x as Result;
}
export function ConnectSandboxCheckoutPanel({user,revision,offers}:{user:User;revision:number;offers:Offer[];key?:string}){
 const [choice,setChoice]=useState(offers[0]?.id??''),[quantity,setQuantity]=useState(1);
 const [result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [disabled,setDisabled]=useState(false);
 const pending=useRef<AbortController|null>(null),sequence=useRef(0);
 const attempt=useRef<{cart:string;requestId:string}|null>(null);
 const selected=offers.find(o=>o.active&&o.id===choice);
 const request=useCallback(async(orderId:string|null,body?:unknown,fulfill=false)=>{
  const seq=++sequence.current;pending.current?.abort();const controller=new AbortController();pending.current=controller;
  setBusy(true);setError('');setDisabled(false);
  try{
   const token=await user.getIdToken();
   if(controller.signal.aborted||seq!==sequence.current)return;
   const response=await fetch(api+(orderId?'/'+orderId:'')+(fulfill?'/fulfill':''),{method:body?'POST':'GET',cache:'no-store',redirect:'error',signal:controller.signal,
    headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
   if(controller.signal.aborted||seq!==sequence.current)return;
   const payload=await response.json().catch(()=>null);
   if(controller.signal.aborted||seq!==sequence.current)return;
   if(response.status===404&&payload?.code==='CONNECT_SANDBOX_DISABLED'){setDisabled(true);setResult(null);return;}
   if(!response.ok){
    if(response.status===401||response.status===403||response.status===404)setResult(null);
    throw Error(response.status===409?'O rascunho mudou ou o pedido expirou. Atualize o catálogo antes de tentar novamente.':
     response.status===401||response.status===403?'Acesso administrativo não autorizado.':'Não foi possível verificar o checkout de teste.');
   }
   const verified=parseResult(payload);
   if(orderId&&verified.orderId!==orderId)throw Error('Pedido de teste não corresponde à consulta.');
   setResult(verified);
  }catch(e){if(!controller.signal.aborted&&seq===sequence.current){setResult(null);setError(e instanceof Error?e.message:'Falha na homologação.');}}
  finally{if(!controller.signal.aborted&&seq===sequence.current)setBusy(false);}
 },[user]);
 useEffect(()=>{
  // Order ID is opaque and the backend checks the actor; redirect is not proof of payment.
  const returned=new URLSearchParams(window.location.search).get('connectSandbox');
  if(returned&&/^[a-f0-9]{64}$/.test(returned))void request(returned);
  return ()=>{sequence.current++;pending.current?.abort();};
 },[request]);
 function create(){
  if(!selected||busy||result||!Number.isSafeInteger(quantity)||quantity<1||quantity>5)return;
  const cart=JSON.stringify([revision,selected.id,quantity]);
  if(attempt.current?.cart!==cart)attempt.current={cart,requestId:crypto.randomUUID()};
  void request(null,{expectedRevision:revision,requestId:attempt.current.requestId,items:[{packageId:selected.id,quantity}]});
 }
 return <section className="space-y-4 rounded-xl border border-white/10 bg-[#0B0F19] p-4" aria-label="Checkout Stripe em teste">
  <div><h3 className="font-semibold text-white">Homologar checkout Stripe</h3><p className="mt-1 text-sm text-slate-400">Ambiente de teste. Não use cartão real. Nenhum crédito de produção será emitido.</p></div>
  {disabled&&<p role="status" className="text-sm text-slate-400">Sandbox desativado ou credencial de teste ainda não configurada.</p>}
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
  {!result&&<div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm text-slate-300">Pacote para recarga de teste
      <select value={choice} disabled={busy} onChange={e=>setChoice(e.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-[#111827] p-2 text-white">
       {offers.filter(o=>o.active).map(o=><option key={o.id} value={o.id}>{labels[o.id]||o.id} — {money(o.priceInCents)}</option>)}
      </select></label>
      <label className="text-sm text-slate-300">Quantidade<select value={quantity} disabled={busy} onChange={e=>setQuantity(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-white/15 bg-[#111827] p-2 text-white">{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    </div>
    {selected&&<p className="text-sm text-slate-300">Total de teste: <strong className="text-white">{money(selected.priceInCents*quantity)}</strong></p>}
    <button type="button" className={btn} disabled={busy||!selected} onClick={create}>{busy?'Consultando…':'Criar checkout de teste'}</button>
  </div>}
  {result&&<div className="space-y-3">
    <p role="status" className="text-sm text-slate-300">{result.status==='test_paid'?'Pagamento de teste verificado pelo servidor.':result.status==='expired'?'Sessão de teste expirada.':'Aguardando pagamento de teste.'}</p>
    <p className="text-lg font-semibold text-white">{money(result.totalInCents)}</p>
    <div className="flex flex-wrap gap-2">{result.checkoutUrl&&<a className={btn} href={result.checkoutUrl}>Abrir checkout de teste</a>}
      <button type="button" className={btn} disabled={busy} onClick={()=>void request(result.orderId)}>Verificar pagamento</button>
      {result.status==='test_paid'&&!result.fulfillment&&<button type="button" className={btn} disabled={busy} onClick={()=>void request(result.orderId,{},true)}>Emitir créditos de teste</button>}
      <button type="button" className={btn} disabled={busy} onClick={()=>{setResult(null);setError('');attempt.current=null;}}>Novo teste</button>
    </div>
    {result.fulfillment&&<div className="space-y-2 rounded-xl border border-white/10 p-3">
     <p role="status" className="text-sm font-semibold text-emerald-300">{result.fulfillment.created?'Créditos de teste emitidos.':'Emissão anterior confirmada, sem duplicar créditos.'}</p>
     <dl className="grid grid-cols-2 gap-2 text-sm text-slate-300">{(Object.keys(meterNames) as Meter[]).map(k=><div key={k}><dt>{meterNames[k]}</dt><dd className="font-semibold text-white">{result.fulfillment!.available[k]} / {result.fulfillment!.grants[k]}</dd></div>)}</dl>
     <p className="text-xs text-slate-400">Carteira exclusiva deste pedido de teste. Não altera nenhum cliente.</p>
    </div>}
    <p className="text-xs text-slate-400">Sem emissão de créditos reais ou ativação comercial.</p>
  </div>}
 </section>;
}
