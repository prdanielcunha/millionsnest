import {useCallback,useEffect,useRef,useState} from 'react';
import {RefreshCw,ShieldCheck,AlertTriangle} from 'lucide-react';
import {ConnectSandboxCheckoutPanel} from './ConnectSandboxCheckoutPanel.js';

const api='/api/admin/commercial/catalogs/connect/draft';
type User={uid:string;getIdToken:(forceRefresh?:boolean)=>Promise<string>};
type Draft={
 revision:number;stagedAtMs:number;commercialActivationAllowed:false;rateEvidenceVerified:false;
 candidate:{catalog:{version:string;offers:{id:string;active:boolean;priceInCents:number;grants:{messages:number;voiceReplies:number;sttSeconds:number;images:number;pdfPages:number}}[]};offers:{packageId:string;reportLimit:number;modes?:string[]}[]};
 review:{passesEconomicReview:boolean;evaluations:{packageId:string;mode:string;passes:boolean;stressWarning:boolean;normal:{contributionMicroBrl:number};conservative:{contributionMicroBrl:number};stress:{contributionMicroBrl:number}}[]};
};
const money=(n:number,scale=100)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/scale);
const names:Record<string,string>={mini:'Mini',essential:'Essencial',plus:'Plus',pro:'Pro'};
const button='rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white disabled:opacity-40';

export function ConnectCatalogDraftPanel({user}:{user:User;key?:string}){
 // Component is keyed by verified user UID by its parent. Abort and sequence
 // checks keep a previous request from replacing a fresher authorized snapshot.
 const [draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[unavailable,setUnavailable]=useState(false),[error,setError]=useState('');
 const [loaded,setLoaded]=useState(false);
 const seq=useRef(0),pending=useRef<AbortController|null>(null);
 const load=useCallback(async()=>{
   const request=++seq.current;
   pending.current?.abort();
   const controller=new AbortController();pending.current=controller;
   setBusy(true);setError('');setDraft(null);setLoaded(false);setUnavailable(false);
   try{
     const token=await user.getIdToken();
     if(controller.signal.aborted||request!==seq.current)return;
     const response=await fetch(api,{cache:'no-store',signal:controller.signal,headers:{Authorization:'Bearer '+token}});
     if(controller.signal.aborted||request!==seq.current)return;
     if(response.status===404){setUnavailable(true);return;}
     if(!response.ok)throw Error(response.status===401||response.status===403?'Acesso administrativo não autorizado.':'Não foi possível consultar o rascunho.');
     const body=await response.json();
     if(controller.signal.aborted||request!==seq.current)return;
     if(body?.commercialActivationAllowed!==false||!Object.hasOwn(body,'draft')||
       (body.draft!==null&&(body.draft?.commercialActivationAllowed!==false||body.draft?.rateEvidenceVerified!==false||
        !Array.isArray(body.draft?.candidate?.catalog?.offers)||!Array.isArray(body.draft?.candidate?.offers)||!Array.isArray(body.draft?.review?.evaluations))))
       throw Error('Resposta de homologação inválida.');
     setDraft(body.draft);setLoaded(true);
   }catch(e){if(!controller.signal.aborted&&request===seq.current)setError(e instanceof Error?e.message:'Falha na consulta.');}
   finally{if(!controller.signal.aborted&&request===seq.current)setBusy(false);}
 },[user]);
 const initialize=async()=>{
   if(busy||!loaded||draft||unavailable||!window.confirm('Criar o rascunho v1.5 com preços e custos estimados? Isso não publica ofertas nem autoriza cobranças.'))return;
   const request=++seq.current;
   pending.current?.abort();
   const controller=new AbortController();pending.current=controller;
   setBusy(true);setError('');
   try{
     const token=await user.getIdToken();
     if(controller.signal.aborted||request!==seq.current)return;
     const response=await fetch(api+'/initialize',{method:'POST',cache:'no-store',signal:controller.signal,redirect:'error',
       headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}'});
     if(controller.signal.aborted||request!==seq.current)return;
     if(response.status===409){await load();return;}
     if(!response.ok)throw Error(response.status===401||response.status===403?'Acesso administrativo não autorizado.':'Não foi possível criar o rascunho.');
     await load();
   }catch(e){if(!controller.signal.aborted&&request===seq.current)setError(e instanceof Error?e.message:'Falha ao criar rascunho.');}
   finally{if(!controller.signal.aborted&&request===seq.current)setBusy(false);}
 };
 useEffect(()=>{void load();return()=>{seq.current++;pending.current?.abort();};},[load]);
 return <section className="space-y-5 rounded-2xl border border-white/10 bg-[#111827] p-4 md:p-6" aria-label="Catálogo Connect em homologação">
  <header className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-widest text-sky-400">MillionsNest · Central Comercial</p><h2 className="mt-2 text-xl font-semibold text-white">Connect</h2><p className="mt-1 text-sm text-slate-400">Franquias e rentabilidade em homologação. Nenhuma cobrança é autorizada por este painel.</p></div><button className={button+' inline-flex items-center gap-2'} disabled={busy} onClick={()=>void load()}><RefreshCw size={16} aria-hidden="true"/>Atualizar</button></header>
  <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0B0F19] p-3 text-sm text-slate-300"><ShieldCheck size={20} className="shrink-0 text-sky-400" aria-hidden="true"/><div><strong className="text-white">Publicação bloqueada</strong><p className="mt-1">Custos ainda não certificados pelos fornecedores. Uma avaliação econômica favorável não libera vendas.</p></div></div>
  {busy&&<p role="status" className="text-sm text-slate-400">Consultando o Hub…</p>}
  {error&&<p role="alert" className="rounded-lg border border-red-500/30 p-3 text-sm text-red-300">{error}</p>}
  {unavailable&&<p role="status" className="text-sm text-slate-400">A consulta de homologação está desativada neste ambiente.</p>}
  {loaded&&!draft&&<div className="space-y-3 rounded-xl border border-white/10 p-4"><p role="status" className="text-sm text-slate-400">Ainda não existe uma revisão de rascunho no Hub. Crie a proposta v1.5 aprovada para revisar custos estimados, sem publicar ofertas.</p><button type="button" disabled={busy} onClick={()=>void initialize()} className={button}>Criar rascunho v1.5</button></div>}
  {draft&&<>
   <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="text-slate-300">Revisão {draft.revision} · {draft.candidate.catalog.version}</span><span className="rounded-full border border-white/10 px-3 py-1 text-slate-200">{draft.review.passesEconomicReview?'Avaliação favorável (estimada)':'Revisão necessária'}</span></div>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{draft.candidate.catalog.offers.map(o=><article key={o.id} className="min-w-0 space-y-3 rounded-xl border border-white/10 bg-[#0B0F19] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="break-all font-semibold text-white">{names[o.id]||o.id}</h3><span className="text-xs text-slate-400">{o.active?'No rascunho':'Inativo'}</span></div><p className="text-2xl font-semibold tabular-nums text-white">{money(o.priceInCents)}</p><dl className="grid grid-cols-2 gap-2 text-sm text-slate-400">{[['Respostas',o.grants.messages],['Voz',o.grants.voiceReplies],['Transcrição (min)',o.grants.sttSeconds/60],['Fotos',o.grants.images],['Páginas PDF',o.grants.pdfPages],['Relatórios',draft.candidate.offers.find(x=>x.packageId===o.id)?.reportLimit??'—']].map(([label,value])=><div key={label} className="min-w-0"><dt>{label}</dt><dd className="font-medium tabular-nums text-white">{value}</dd></div>)}</dl></article>)}</div>
   <ConnectSandboxCheckoutPanel key={user.uid+':'+draft.revision} user={user} revision={draft.revision} offers={draft.candidate.catalog.offers.filter(o=>o.active&&draft.candidate.offers.some(r=>r.packageId===o.id&&r.modes?.includes('separate')))}/>
   <div className="space-y-2"><h3 className="font-semibold text-white">Contribuição estimada por cobrança</h3>{draft.review.evaluations.map(e=><article key={e.packageId+':'+e.mode} className="space-y-2 rounded-xl border border-white/10 p-3"><div className="flex flex-wrap items-center justify-between gap-2 text-sm"><strong className="text-white">{names[e.packageId]||e.packageId} · {e.mode==='consolidated'?'Consolidada':'Separada'}</strong><span className="text-slate-300">{e.passes?'Critério econômico atendido':'Critério não atendido'}</span></div><dl className="grid grid-cols-3 gap-2 text-sm text-slate-400">{[['Normal',e.normal.contributionMicroBrl],['Conservador',e.conservative.contributionMicroBrl],['Estresse',e.stress.contributionMicroBrl]].map(([label,value])=><div key={label}><dt>{label}</dt><dd className="font-medium tabular-nums text-white">{money(Number(value),1e6)}</dd></div>)}</dl>{e.stressWarning&&<p className="flex items-center gap-2 text-xs text-amber-300"><AlertTriangle size={14} aria-hidden="true"/>Margem de estresse abaixo da meta.</p>}</article>)}</div>
  </>}
 </section>;
}
