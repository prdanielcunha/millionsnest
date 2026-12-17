import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AudioLines, Bell, BookOpen, CalendarDays, CalendarPlus, CheckCircle2, ChevronDown, HelpCircle, Mail, XCircle, ChevronLeft, ChevronRight, Clock, Copy, Gauge, LayoutGrid, MapPin, Menu, Music2, Pencil, Play, Plus, TimerReset, Trash2, UserRound, UsersRound, X } from 'lucide-react';

// Public, isolated sample UI. Source reference: musicscale production 54c0b536:
// ScaleDetailModal, TeamStatusSummary, ChordsViewerModal, MusicianQuickTools, BottomNav.
// No account, Firestore, real organization data, audio, or copyrighted lyrics.
const songs = [
  { title:'Vitória No Deserto', artist:'Aline Barros', key:'G', bpm:null },
  { title:'Digno de Tudo / Te Exaltamos', artist:'Adoração Central', key:'F', bpm:null },
  { title:'O Encontro', artist:'Jefferson & Suellen', key:'A', bpm:69 },
  { title:'Ele vem', artist:null, key:null, bpm:null }
] as const;
function useCopy() {
  const { i18n } = useTranslation();
  const lang=(i18n.resolvedLanguage || i18n.language || 'pt').split('-')[0];
  return (pt:string,en:string,es:string)=>lang==='en'?en:lang==='es'?es:pt;
}
const circle='flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[.04] text-white/75';
const tool='inline-flex min-h-9 min-w-9 items-center justify-center rounded-[13px] border border-white/10 bg-white/[.04] text-white/80';
function SampleNote() {
  const l=useCopy();
  return <p className="border-t border-white/[.06] px-4 py-2 text-center text-[10px] leading-4 text-white/55">{l('Demonstração ilustrativa · dados de exemplo','Illustrative demo · sample data','Demostración ilustrativa · datos de ejemplo')}</p>;
}
function ScaleHeader() {
  const l=useCopy();
  return <div className="border-b border-white/[.06] bg-gradient-to-b from-white/[.035] to-transparent px-4 pb-4 pt-3 sm:px-5">
    <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/10"/>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><div className="mb-3 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[.08] bg-[#121318]/50 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white/70"><CalendarDays className="h-3.5 w-3.5 text-indigo-400"/>{l('Culto','Service','Culto')}</span>
        <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-400">{l('Arquivada','Archived','Archivada')}</span>
      </div><h3 className="text-[26px] font-extrabold leading-tight tracking-tight text-white sm:text-[32px]">{l('Culto Profético','Prophetic service','Culto profético')}</h3></div>
      <span className={circle+' h-9 w-9'}><X className="h-5 w-5"/></span>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] font-medium text-white/60">
      <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 opacity-65"/>{l('dom., 29 nov. 2026, 09:30','Sun, Nov 29, 2026, 09:30','dom., 29 nov. 2026, 09:30')}</span>
      <span className="inline-flex items-center gap-1.5 text-indigo-300"><MapPin className="h-4 w-4"/>{l('Templo principal','Main hall','Templo principal')}</span>
      <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4"/>2h</span>
      <span className="inline-flex items-center gap-1"><UserRound className="h-4 w-4"/>{l('Liderança','Leadership','Liderazgo')}</span>
    </div>
  </div>;
}
function ScaleFooter() {
  const l=useCopy();
  return <div className="flex items-center gap-1.5 border-t border-white/[.06] bg-[#0A0A0C] p-3">
    <span className={tool+' text-red-400'}><Trash2 className="h-4 w-4 text-red-400"/></span><span className="flex-1"/>
    {[Pencil,Copy,CalendarPlus].map((Icon,i)=><span className={tool} key={i}><Icon className="h-4 w-4"/></span>)}
    <span className="flex min-h-9 items-center rounded-[13px] bg-white px-3 text-[11px] font-bold text-[#0A0A0C]">{l('Compartilhar','Share','Compartir')}</span>
  </div>;
}
export function AuthenticRepertoire({compact=false}:{compact?:boolean}={}) {
  const l=useCopy();
  return <div data-testid="public-ms-repertoire" className="min-w-0 overflow-hidden rounded-[24px] border border-white/[.08] bg-[#0A0A0C] text-white">
    <ScaleHeader/>
    <div className="px-3 py-4 sm:px-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-500/20 bg-indigo-500/10 text-indigo-400"><Music2 className="h-4 w-4"/></span><h4 className="text-[18px] font-bold tracking-tight">{l('Repertório','Setlist','Repertorio')}</h4><span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-white/55">4</span></div>
        <span className="inline-flex min-h-9 items-center gap-2 rounded-full bg-indigo-500 px-3 text-[12px] font-bold text-white shadow-[0_4px_12px_rgba(99,102,241,.3)]"><Play className="h-3.5 w-3.5 fill-current"/>{l('Modo Performance','Performance mode','Modo Performance')}</span>
      </div>
      <div className="space-y-2.5">{songs.map((song,index)=><div key={song.title} className="flex items-center gap-3 rounded-[20px] border border-white/[.045] bg-[#121318]/50 p-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[.045] bg-[#1A1D24] font-mono text-[13px] font-bold text-white/40">{index+1}</span>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><p className="text-[14px] font-bold leading-snug tracking-tight text-white/90 sm:text-[16px]">{song.title}</p><span className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-300">{l('Completa','Complete','Completa')}</span></div>
        {(song.artist || song.key || song.bpm) && <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-white/45">{song.artist && <span>{song.artist}</span>}{song.key && <span className="rounded-md border border-indigo-500/20 bg-indigo-500/10 px-2 py-0.5 font-bold text-indigo-300">{song.key}</span>}{song.bpm && <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-300"><Clock className="h-3 w-3"/>{song.bpm}</span>}</div>}</div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-indigo-500/20 bg-indigo-500/10 text-indigo-400"><Play className="h-3.5 w-3.5 fill-current"/></span>
      </div>)}</div>
    </div>
    {!compact && <ScaleFooter/>}<SampleNote/>
  </div>;
}
export function AuthenticTeam() {
  const l=useCopy();
  const states=[
    [0,l('Confirmado','Confirmed','Confirmado'),'border-emerald-400/15 bg-emerald-500/[.065] text-emerald-300'],
    [7,l('Aguardando','Awaiting','Pendiente'),'border-white/[.08] bg-white/[.035] text-white/55'],
    [0,l('Ainda não sabe','Not sure','Aún no sabe'),'border-amber-400/15 bg-amber-500/[.065] text-amber-200'],
    [0,l('Não poderá','Unavailable','No podrá'),'border-red-400/15 bg-red-500/[.065] text-red-300']
  ] as const;
  return <div data-testid="public-ms-team" className="overflow-hidden rounded-[24px] border border-white/[.08] bg-[#0A0A0C] text-white"><ScaleHeader/>
    <section className="m-3 rounded-[20px] border border-white/[.07] bg-[#121318]">
      <div className="border-b border-white/[.055] p-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-[13px] border border-emerald-400/15 bg-emerald-500/[.065] text-emerald-300"><UsersRound className="h-[18px] w-[18px]"/></span><div><h4 className="text-[17px] font-bold tracking-tight">{l('Situação da Equipe','Team status','Estado del equipo')}</h4><p className="mt-1 text-[11px] text-white/45">0/7 · {l('confirmado','confirmed','confirmado')}</p></div></div>
        <p className="mt-4 text-[24px] font-semibold">0<span className="ml-1 text-[10px] text-white/40">%</span></p><div className="mt-2 h-1.5 rounded-full bg-white/[.07]" role="progressbar" aria-label={l('Confirmações','Confirmations','Confirmaciones')} aria-valuenow={0} aria-valuemin={0} aria-valuemax={100}/>
        <div className="mt-4 grid grid-cols-2 gap-2">{states.map(([n,label,cls])=><div key={label} className={'flex items-center gap-1.5 rounded-[12px] border px-2.5 py-3 '+cls}><span className="text-[17px] font-semibold tabular-nums">{n}</span><span className="text-[9px] font-bold uppercase tracking-wider">{label}</span></div>)}</div>
      </div>
      <div className="divide-y divide-white/[.045] px-2">{[l('Teclado','Keyboard','Teclado'),l('Guitarra','Guitar','Guitarra'),l('Ministro','Worship leader','Ministro')].map(role=><div key={role} className="flex items-center gap-3 rounded-[13px] px-2 py-3"><span className={tool}><Clock className="h-4 w-4 text-white/45"/></span><span className="flex-1 text-[13px] font-semibold text-white/80">{role}</span><span className="rounded-full border border-white/[.08] bg-white/[.035] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-white/50">{states[1][1]}</span></div>)}</div>
    </section><ScaleFooter/><SampleNote/>
  </div>;
}
const keys=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
export function AuthenticPerformance({interactive=false}:{interactive?:boolean}={}) {
  const l=useCopy();
  const [offset,setOffset]=useState(0);
  const [lyrics,setLyrics]=useState(false);
  const [speed,setSpeed]=useState(3);
  const note=(n:number)=>keys[((n+offset)%12+12)%12];
  const change=(n:number)=>setOffset(v=>(v+n+12)%12);
  const controls=(label:string,children:ReactNode,fn:()=>void)=>
    interactive?<button type="button" aria-label={label} onClick={fn} className="min-h-11 min-w-9 rounded-xl text-white/80 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400">{children}</button>:<span className="inline-flex min-h-11 min-w-9 items-center justify-center text-white/65">{children}</span>;
  return <div data-testid="public-ms-performance" className="overflow-hidden rounded-[24px] border border-white/[.08] bg-[#0A0A0C] text-white">
    <div className="flex items-center justify-between gap-2 border-b border-white/[.06] p-3"><span className={circle+' h-9 w-9'}><X className="h-5 w-5"/></span><div className="min-w-0 flex-1 text-center"><h4 className="text-[14px] font-bold tracking-tight">Vitória No Deserto</h4><p className="text-[11px] text-white/60">Aline Barros</p></div><div className="flex shrink-0 gap-1">{[Pencil,Clock].map((Icon,i)=><span key={i} className={circle+' h-7 w-7'}><Icon className="h-3.5 w-3.5"/></span>)}<span className={circle+' h-7 w-7 text-[8px] font-bold'}>PAD</span><span className={circle+' h-7 w-7 font-serif text-[13px]'}>Aa</span></div></div>
    <div className="p-3 border-b border-white/[.06]"><div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full border border-white/[.08] px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-white/50">{['Intro',l('Primeira parte','First part','Primera parte'),l('Segunda parte','Second part','Segunda parte'),l('Pré-refrão','Pre-chorus','Pre-estribillo')].map(s=><span key={s}>{s}</span>)}</div>
      <div className="mt-2 inline-flex rounded-[14px] border border-white/10 bg-white/[.04] p-1">
        {[true,false].map((v,i)=>interactive?<button key={i} type="button" aria-pressed={lyrics===v} onClick={()=>setLyrics(v)} className={'min-h-10 rounded-[11px] px-3 text-[12px] font-semibold '+(lyrics===v?'bg-indigo-400/25 text-white':'text-white/65')}>{v?l('Letra','Lyrics','Letra'):l('Cifra','Chords','Acordes')}</button>:<span key={i} className={'rounded-[11px] px-3 py-2 text-[12px] font-semibold '+(!v?'bg-indigo-400/25 text-white':'text-white/65')}>{v?l('Letra','Lyrics','Letra'):l('Cifra','Chords','Acordes')}</span>)}
      </div></div>
    <div className="min-h-[230px] space-y-8 p-4 sm:p-5">
      <div><span className="inline-block rounded-[13px] border border-white/10 bg-white/[.04] px-3 py-2 text-[12px] font-extrabold tracking-widest text-blue-400">INTRO</span>{!lyrics&&<div className="mt-7 flex flex-wrap justify-center gap-5 font-mono text-[20px] font-bold text-blue-400" aria-live="polite">{[7,2,4,0].map((n,i)=><span key={n}>{note(n)}{i===2?'m':''}</span>)}</div>}</div>
      <div><span className="inline-block rounded-[13px] border border-white/10 bg-white/[.04] px-3 py-2 text-[12px] font-extrabold tracking-widest text-blue-400">{l('PRIMEIRA PARTE','FIRST PART','PRIMERA PARTE')}</span>
        <div className="mt-4 font-mono text-[14px] leading-relaxed">{!lyrics&&<div className="flex gap-20 font-bold text-blue-400"><span>{note(7)}</span><span>{note(2)}</span></div>}<p>{l('Trecho instrumental de exemplo','Sample instrumental passage','Pasaje instrumental de ejemplo')}</p></div>
      </div>
    </div>
    <div className="border-t border-white/[.06] p-3">
      <div className="rounded-[20px] border border-white/[.08] p-2"><div className="flex justify-between px-2 text-[10px] font-bold uppercase tracking-widest text-white/50"><span>{l('Cifra','Chord','Acordes')} 1/4</span><span>{l('Culto','Service','Culto')}</span></div><div className="mt-2 grid grid-cols-2 gap-2"><span className="flex min-h-10 items-center justify-center gap-1 rounded-full border border-white/[.05] bg-white/[.035] text-[12px] text-white/45"><ChevronLeft className="h-4 w-4"/>{l('Sair','Exit','Salir')}</span><span className="flex min-h-10 items-center justify-center gap-1 rounded-full bg-white px-2 text-[12px] font-bold text-black">Digno de Tudo<ChevronRight className="h-4 w-4"/></span></div></div>
      <div className="mt-2 flex items-center gap-1 rounded-[22px] border border-white/[.08] bg-[#14151B] p-2"><div className="flex min-w-0 flex-1 items-center justify-between rounded-full bg-[#08090B]">{controls(l('Baixar um semitom','Lower one semitone','Bajar un semitono'),'−',()=>change(-1))}<div className="text-center"><div className="text-[9px] font-bold tracking-wider text-white/45">{l('TOM','KEY','TONO')}</div><output data-testid="public-ms-demo-key" className="text-[17px] font-bold text-sky-300">{note(7)}</output></div>{controls(l('Subir um semitom','Raise one semitone','Subir un semitono'),'+',()=>change(1))}</div><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black"><Play className="h-4 w-4 fill-current"/></span><div className="flex min-w-0 flex-1 items-center justify-between rounded-full bg-[#08090B]">{controls(l('Diminuir velocidade','Decrease speed','Reducir velocidad'),'−',()=>setSpeed(v=>Math.max(1,v-1)))}<div className="text-center"><div className="text-[9px] font-bold tracking-wider text-white/45">VEL</div><output className="text-[17px] font-bold">{speed}</output></div>{controls(l('Aumentar velocidade','Increase speed','Aumentar velocidad'),'+',()=>setSpeed(v=>Math.min(10,v+1)))}</div></div>
          {interactive && <button type="button" onClick={()=>setOffset(0)} className="mt-2 min-h-11 w-full rounded-xl text-[12px] font-semibold text-slate-300 underline underline-offset-4 focus-visible:outline focus-visible:outline-indigo-400">{l('Restaurar tom','Reset key','Restaurar tono')}</button>}
    </div><SampleNote/>
  </div>;
}
export function AuthenticDashboard() {
  const l=useCopy();
  const tools=[[Gauge,l('Afinador','Tuner','Afinador')],[TimerReset,l('Metrônomo','Metronome','Metrónomo')],[AudioLines,'Pads'],[BookOpen,l('Cifras','Chords','Acordes')]] as const;
  const nav=[[LayoutGrid,l('Painel','Dashboard','Panel')],[Music2,l('Músicas','Songs','Canciones')],[Plus,l('Criar','Create','Crear')],[CalendarDays,l('Escalas','Schedules','Turnos')],[BookOpen,l('Biblioteca','Library','Biblioteca')]] as const;
  return <div data-testid="public-ms-dashboard" className="overflow-hidden rounded-[24px] border border-white/[.08] bg-[#0D101A] text-white">
    <header className="flex items-center gap-3 border-b border-white/[.04] bg-[#0A131B] p-3"><span className={tool}><Menu className="h-5 w-5"/></span><div className="flex-1"><h3 className="text-[21px] font-bold leading-tight">{nav[0][1]} <span className="text-indigo-400">·</span></h3><p className="text-[10px] font-medium uppercase tracking-widest text-slate-400">{l('Ministério de exemplo','Sample ministry','Ministerio de ejemplo')}</p></div><span className={tool}><Bell className="h-5 w-5"/></span></header>
    <div className="bg-[radial-gradient(ellipse_at_top_left,rgba(20,123,146,.16),transparent_65%)] p-4 sm:p-5"><h4 className="text-[27px] font-extrabold tracking-tight">{l('Olá, músico','Hello, musician','Hola, músico')}</h4><p className="mt-2 text-[13px] text-slate-400">{l('Veja o que precisa da sua atenção hoje.','See what needs your attention today.','Mira lo que necesita tu atención hoy.')}</p><div className="my-5 h-px bg-gradient-to-r from-cyan-400/30 to-transparent"/>
    <p className="text-[10px] font-semibold uppercase tracking-[.19em] text-[#3ed5dd]/85">{l('Pronto para tocar','Ready to play','Listo para tocar')}</p><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h4 className="text-[19px] font-bold tracking-tight">{l('Ferramentas rápidas','Quick tools','Herramientas rápidas')}</h4><span className="text-[10px] font-semibold text-[#9db9e8]">{l('Ver ferramentas','View tools','Ver herramientas')}</span></div>
    <div className="grid grid-cols-4 gap-1.5">{tools.map(([Icon,label])=><div key={label} className="flex min-h-[72px] min-w-0 flex-col justify-between gap-2 rounded-2xl border border-white/[.075] bg-[#111821]/85 p-2 text-left"><Icon className="h-5 w-5 text-[#55ccd9]"/><span className="break-words text-[10px] font-semibold leading-3">{label}</span></div>)}</div>
    <div className="mt-5 rounded-[20px] border border-white/10 bg-[#17171D] p-4"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">{l('Agenda livre','Free schedule','Agenda libre')}</p><h4 className="mt-3 text-[22px] font-extrabold leading-tight tracking-tight">{l('Vamos preparar o próximo culto?','Ready to prepare the next service?','¿Preparamos el próximo culto?')}</h4><p className="mt-3 text-[14px] text-slate-400">{l('Você não tem compromissos próximos.','You have no upcoming commitments.','No tienes compromisos próximos.')}</p><div className="mt-4 rounded-[13px] bg-gradient-to-r from-[#4f8cff] to-[#6960f5] px-3 py-3 text-center text-[12px] font-bold">{l('Criar próxima escala','Create next schedule','Crear próxima escala')}</div><div className="mt-2 rounded-[13px] border border-white/10 bg-white/[.035] px-3 py-2.5 text-center text-[12px] font-semibold">{l('Escolher escala para repetir','Choose a schedule to repeat','Elegir turno para repetir')}</div></div>
    </div><div className="mx-3 mb-3 grid grid-cols-5 gap-0.5 rounded-[28px] border border-white/[.09] bg-gradient-to-b from-[#18181d] to-[#09090c] p-1.5">{nav.map(([Icon,label],i)=><div key={label} className={'flex min-w-0 flex-col items-center gap-1 rounded-[20px] py-2 '+(i===0?'bg-white/[.08] text-white':i===2?'text-indigo-300':'text-white/50')}><Icon className="h-[18px] w-[18px]"/><span className="max-w-full truncate text-[9px] font-medium">{label}</span></div>)}</div><SampleNote/>
  </div>;
}

// Auxiliary previews mirror ModernScaleForm, ScaleNotificationDetailModal and
// AssignmentResponseActions from MusicScale production. All state stays local.
export function AuthenticCreateScale() {
  const l=useCopy();
  const steps=[l('Evento','Event','Evento'),l('Banda','Band','Banda'),l('Repertório','Setlist','Repertorio'),l('Revisão','Review','Revisión')];
  const input='mt-1 flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[.035] px-3 text-[13px] font-medium text-white/85';
  const label='text-[11px] font-semibold text-slate-400';
  const fields=[
    [l('Culto','Service','Culto'),l('Culto','Service','Culto')],
    [l('Local','Location','Lugar'),l('Templo principal','Main hall','Templo principal')],
    [l('Nome do evento','Event name','Nombre del evento'),l('Culto Profético','Prophetic service','Culto profético')],
    [l('Tempo do evento','Event duration','Duración del evento'),l('2 horas (Padrão)','2 hours (Default)','2 horas (Predeterminado)')]
  ];
  return <div data-testid="public-ms-create-scale" className="overflow-hidden rounded-[24px] border border-white/[.08] bg-[#05070D] text-white">
    <div className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3"><div><h3 className="text-[22px] font-black leading-tight tracking-tight">{l('Nova Escala de Músicas','New music schedule','Nueva escala de música')}</h3><p className="mt-1 text-[13px] font-medium text-slate-400">{l('Organize as músicas e prepare seu repertório.','Organize the songs and prepare your setlist.','Organiza las canciones y prepara el repertorio.')}</p><span className="mt-3 inline-block rounded-md bg-indigo-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-indigo-300">0 {l('músicas · Banda não vinculada','songs · No linked band','canciones · Banda no vinculada')}</span></div><span className={circle+' h-9 w-9'}><X className="h-5 w-5"/></span></div>
      <div className="mt-4 flex overflow-x-auto border-b border-white/10">{steps.map((step,index)=><span key={step} className={'shrink-0 border-b-2 px-3 py-3 text-[12px] font-bold tracking-wide '+(index===0?'border-indigo-500 text-indigo-400':'border-transparent text-slate-500')}>{step}</span>)}</div>
      <div className="mt-5 space-y-5"><div><p className={label}>{l('Data e horário','Date and time','Fecha y hora')}</p><div className="grid grid-cols-[1fr_auto] gap-2"><span className={input}>06/12/2026<CalendarDays className="h-4 w-4 text-slate-400"/></span><span className={input}>09:30<Clock className="h-4 w-4 text-slate-400"/></span></div></div>
        {fields.map(([name,value])=><div key={name}><p className={label}>{name}</p><div className={input}><span>{value}</span><ChevronDown className="h-4 w-4 shrink-0 text-slate-400"/></div></div>)}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3 border-t border-white/[.06] p-4"><span className="flex min-h-12 items-center justify-center rounded-xl border border-white/10 bg-white/[.03] text-sm font-semibold text-slate-300">{l('Cancelar','Cancel','Cancelar')}</span><span className="flex min-h-12 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">{l('Avançar','Next','Avanzar')}</span></div><SampleNote/>
  </div>;
}
export function AuthenticNotification() {
  const l=useCopy();
  const [response,setResponse]=useState<'accepted'|'maybe'|'declined'|null>(null);
  const [reason,setReason]=useState('');
  const [declining,setDeclining]=useState(false);
  const options=[
    ['accepted',CheckCircle2,l('Confirmo','I confirm','Confirmo'),'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'],
    ['maybe',HelpCircle,l('Ainda não sei','Not sure yet','Aún no sé'),'border-amber-500/20 bg-amber-500/10 text-amber-400'],
    ['declined',XCircle,l('Não poderei','I cannot attend','No podré'),'border-red-500/20 bg-red-500/10 text-red-400']
  ] as const;
  const info=[
    [l('Quando','When','Cuándo'),l('Domingo, 6 de dezembro','Sunday, December 6','Domingo, 6 de diciembre')],
    [l('Onde','Where','Dónde'),l('Templo principal','Main hall','Templo principal')],
    [l('Sua função','Your role','Tu función'),l('Teclado','Keyboard','Teclado')]
  ];
  return <div data-testid="public-ms-notification" className="overflow-hidden rounded-[24px] border border-white/[.08] bg-[#121214] text-white">
    <div className="flex items-center justify-between border-b border-white/[.05] p-4"><span className="text-sm font-bold uppercase tracking-widest text-slate-300">{l('Sua escala','Your schedule','Tu escala')}</span><X className="h-5 w-5 text-slate-400"/></div>
    <div className="space-y-5 p-4 sm:p-5"><div><h3 className="text-[22px] font-bold leading-tight">{l('Você foi escalado para tocar Teclado','You have been assigned to play keyboard','Has sido asignado para tocar teclado')}</h3><h4 className="mt-2 text-base font-medium text-slate-300">{l('Culto Profético','Prophetic service','Culto profético')}</h4></div>
      <div className="grid gap-4 rounded-2xl border border-white/[.04] bg-white/[.02] p-4">{info.map(([label,value],i)=><div key={label}><p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</p><p className="text-sm font-medium text-slate-200">{value}</p>{i===0&&<p className="text-sm text-slate-400">09:30</p>}</div>)}</div>
      <div className="flex flex-col gap-2">{options.map(([id,Icon,label,selected])=><button type="button" aria-pressed={response===id} key={id} onClick={()=>{if(id==='declined'){setDeclining(true);return;}setResponse(id);setDeclining(false)}} className={'flex h-[46px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-indigo-400 '+(response===id?selected:'border-transparent bg-white/[.03] text-slate-300 hover:bg-white/[.06]')}><Icon className="h-4 w-4"/>{label}</button>)}
      {declining&&<div className="rounded-xl border border-white/10 p-3"><label className="block text-xs text-slate-300">{l('Motivo (opcional)','Reason (optional)','Motivo (opcional)')}<textarea value={reason} onChange={e=>setReason(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 p-2 text-sm text-white" /></label><div className="mt-2 flex gap-2"><button type="button" onClick={()=>setDeclining(false)} className="min-h-11 flex-1 rounded-lg border border-white/10 text-sm">{l('Cancelar','Cancel','Cancelar')}</button><button type="button" onClick={()=>{setResponse('declined');setDeclining(false);setReason('')}} className="min-h-11 flex-1 rounded-lg bg-red-500/15 text-sm font-semibold text-red-300">{l('Confirmar resposta','Confirm response','Confirmar respuesta')}</button></div></div>}
      {response&&<p role="status" className="text-center text-[11px] text-slate-400">{l('Resposta simulada, sem envio de dados.','Simulated response, no data sent.','Respuesta simulada, sin envío de datos.')}</p>}</div>
      <div className="flex items-center gap-2"><span className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-white px-2 text-center text-sm font-bold text-black">{l('Ver escala completa','View full schedule','Ver escala completa')}</span>{[CalendarPlus,Mail,Trash2].map((Icon,i)=><span key={i} className={tool+' h-11 w-10'}><Icon className={'h-4 w-4 '+(i===2?'text-red-400':'')}/></span>)}</div>
    </div><SampleNote/>
  </div>;
}
