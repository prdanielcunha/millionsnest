import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Music, CalendarDays, FileText, UsersRound, Sparkles } from 'lucide-react';

const copy = {
  pt: {
    eyebrow:'DO ENSAIO AO CULTO', title:'O que cada integrante precisa, em um só lugar.',
    intro:'Uma experiência pensada para organizar o ministério e ajudar cada pessoa a chegar preparada.',
    demo:'Experimente mudar o tom agora', sample:'Demonstração interativa com acordes de exemplo, sem cadastro.', down:'Baixar um semitom', up:'Subir um semitom', reset:'Restaurar tom',
    cards:[
      ['Escalas sem retrabalho','Monte escalas, distribua funções, acompanhe confirmações e reúna a equipe.'],
      ['Repertório, cifras e letras','Encontre músicas, organize versões e tons, use a Biblioteca Viva e prepare o repertório da escala.'],
      ['Partituras e solos','Materiais por instrumento, partituras PDF em tela própria e tablaturas recolhíveis no trecho da cifra.'],
      ['Ferramentas para tocar','Transposição, capotraste, pads, metrônomo, clipes musicais e leitura focada para o momento do culto.'],
      ['Preparação individual','Revise o repertório e os materiais do seu instrumento, com preparação offline e indicação de mudanças desde o ensaio.'],
      ['Inteligência para a liderança','Sugestões de formação, substitutos e tons com revisão do líder; importação assistida e gestão de pendências.']
    ],
    availability:'Preparação offline, revisão de mudanças e sugestões avançadas estão em liberação. A disponibilidade dos recursos depende da versão e do plano.',
    action:'Prepare seu próximo culto com MusicScale', button:'Começar meus 7 dias grátis', reassurance:'Sem cartão de crédito. Sem cobrança automática.'
  },
  en: {
    eyebrow:'FROM REHEARSAL TO SERVICE', title:'What every team member needs, in one place.',
    intro:'Designed to organize worship ministries and help everyone arrive prepared.',
    demo:'Try changing the key now', sample:'Interactive sample chords, no account needed.', down:'Lower one semitone', up:'Raise one semitone', reset:'Reset key',
    cards:[
      ['Rosters without rework','Build rosters, assign roles, track confirmations and bring your team together.'],
      ['Setlists, chords and lyrics','Find songs, organize versions and keys, use the Live Library and prepare your setlist.'],
      ['Sheet music and solos','Instrument materials, PDF sheet music in a dedicated reader and collapsible tabs within chord charts.'],
      ['Tools for playing','Transposition, capo, pads, metronome, music videos and focused reading during the service.'],
      ['Personal preparation','Review your setlist and instrument materials, with offline preparation and changes since rehearsal.'],
      ['Intelligence for leaders','Lineup, substitute and key suggestions with leader review; assisted imports and pending tasks.']
    ],
    availability:'Offline preparation, change review and advanced suggestions are being released. Feature availability depends on the version and plan.',
    action:'Prepare your next service with MusicScale', button:'Start my 7 free days', reassurance:'No credit card. No automatic charge.'
  },
  es: {
    eyebrow:'DEL ENSAYO AL CULTO', title:'Lo que cada integrante necesita, en un solo lugar.',
    intro:'Una experiencia pensada para organizar el ministerio y ayudar a todos a llegar preparados.',
    demo:'Prueba el cambio de tono', sample:'Acordes de ejemplo interactivos, sin registro.', down:'Bajar un semitono', up:'Subir un semitono', reset:'Restaurar tono',
    cards:[
      ['Escalas sin retrabajo','Crea escalas, distribuye funciones, sigue las confirmaciones y reúne al equipo.'],
      ['Repertorio, acordes y letras','Encuentra canciones, organiza versiones y tonos, utiliza Biblioteca Viva y prepara el repertorio.'],
      ['Partituras y solos','Materiales por instrumento, partituras PDF en un lector propio y tablaturas plegables dentro de los acordes.'],
      ['Herramientas para tocar','Transposición, cejilla, pads, metrónomo, videoclips y lectura enfocada durante el culto.'],
      ['Preparación individual','Revisa el repertorio y los materiales de tu instrumento, con preparación sin conexión y cambios desde el ensayo.'],
      ['Inteligencia para líderes','Sugerencias de formación, sustitutos y tonos con revisión del líder; importación asistida y tareas pendientes.']
    ],
    availability:'Preparación sin conexión, revisión de cambios y sugerencias avanzadas están en proceso de lanzamiento. La disponibilidad depende de la versión y el plan.',
    action:'Prepara tu próximo culto con MusicScale', button:'Empezar mis 7 días gratis', reassurance:'Sin tarjeta de crédito. Sin cobro automático.'
  }
} as const;
const notes = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const icons = [CalendarDays,Music,FileText,Music,UsersRound,Sparkles];
export function MusicScaleGrowthShowcase({ onTrial }: {onTrial: () => void}) {
  const {i18n} = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'pt').split('-')[0];
  const c = copy[lang === 'en' ? 'en' : lang === 'es' ? 'es' : 'pt'];
  const [offset,setOffset]=useState(0);
  const note = (n:number) => notes[((n+offset)%12+12)%12];
  return <section id="music-toolkit" aria-labelledby="growth-toolkit-heading" className="border-y border-white/10 bg-[#0B111D] px-5 py-16 sm:px-8 md:py-24">
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-semibold tracking-widest text-[#A99BFF]">{c.eyebrow}</p>
      <h2 id="growth-toolkit-heading" className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-white md:text-5xl">{c.title}</h2>
      <p className="mt-4 max-w-2xl text-base text-slate-300 md:text-lg">{c.intro}</p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {c.cards.map(([title,desc],i)=>{const Icon=icons[i];return <article key={title} className="rounded-2xl border border-white/10 bg-[#121C2D] p-5"><Icon aria-hidden="true" className="h-6 w-6 text-[#9EBFFF]"/><h3 className="mt-4 text-lg font-semibold text-white">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-300">{desc}</p></article>})}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-slate-400">{c.availability}</p>
      <div className="mt-8 rounded-3xl border border-white/10 bg-[#101827] p-5 sm:p-8">
        <h3 className="text-xl font-semibold text-white">{c.demo}</h3><p className="mt-2 text-sm text-slate-300">{c.sample}</p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button type="button" aria-label={c.down} onClick={()=>setOffset(v=>(v+11)%12)} className="h-12 w-12 rounded-xl border border-white/20 text-xl text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">−</button>
          <output aria-live="polite" className="min-w-16 text-center text-3xl font-semibold text-[#8BC1FF]">{note(7)}</output>
          <button type="button" aria-label={c.up} onClick={()=>setOffset(v=>(v+1)%12)} className="h-12 w-12 rounded-xl border border-white/20 text-xl text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">+</button>
        </div>
        <div className="mt-5 grid grid-cols-4 gap-2 text-center font-mono text-lg text-[#8BC1FF]" aria-live="polite">{[7,2,4,0].map((n,i)=><div key={n} className="rounded-xl bg-black/30 px-2 py-3">{note(n)}{i===2?'m':''}</div>)}</div>
        <button type="button" onClick={()=>setOffset(0)} className="mt-4 min-h-11 text-sm text-slate-300 underline underline-offset-4">{c.reset}</button>
      </div>
      <div className="mt-8 flex flex-col items-start gap-4 rounded-2xl bg-[#17243A] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><h3 className="text-lg font-semibold text-white">{c.action}</h3><p className="mt-1 text-sm text-slate-300">{c.reassurance}</p></div>
        <button type="button" onClick={onTrial} className="min-h-12 w-full rounded-xl bg-[#2475D1] px-5 py-3 font-semibold text-white hover:bg-[#1E63B4] sm:w-auto">{c.button}</button>
      </div>
    </div>
  </section>;
}
