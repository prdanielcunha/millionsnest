import { useTranslation } from "react-i18next";
import { getPublicProductApps } from "../lib/apps.js";
import { AudioLines, MapPin, Radio } from "lucide-react";
import { MillionsNestLogo } from "./MillionsNestLogo.js";

// Product icons follow the approved central catalog; only MusicScale uses its optimized official variant.
const productIconAssets = Object.fromEntries(getPublicProductApps().map(app => [app.id, app.iconAsset]));
productIconAssets.musicscale = '/brand/musicscale/v1/mark-192.png';

const nodes = [
  {id:'musicscale',name:'MusicScale',x:50,y:17},
  {id:'nestfinance',name:'NestFinance',x:25,y:82},
  {id:'nestjourney',name:'NestJourney',x:75,y:82},
] as const;

/** Illustrative ecosystem architecture, not a live telemetry display. */
export function ProductMotionStage() {
  const {t}=useTranslation(['landing']);
  return <figure className="relative isolate overflow-hidden rounded-[22px] border border-white/10 bg-[#090B14]">
    <div className="relative min-h-[340px] sm:min-h-[390px]">
      <div aria-hidden="true" className="absolute inset-0 opacity-40" style={{backgroundImage:'radial-gradient(rgba(155,155,255,.20) 1px,transparent 1px)',backgroundSize:'22px 22px',maskImage:'radial-gradient(ellipse,black 20%,transparent 75%)'}}/>
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
        <defs><linearGradient id="nest-orbit-line"><stop stopColor="#5E73FF" stopOpacity=".18"/><stop offset=".5" stopColor="#A38AFF" stopOpacity=".8"/><stop offset="1" stopColor="#5E73FF" stopOpacity=".18"/></linearGradient></defs>
        <ellipse cx="50" cy="50" rx="36" ry="41" stroke="#A38AFF" strokeOpacity=".12" strokeWidth=".2" vectorEffect="non-scaling-stroke"/>
        <ellipse cx="50" cy="50" rx="24" ry="28" stroke="#A38AFF" strokeOpacity=".2" strokeWidth=".5" vectorEffect="non-scaling-stroke"/>
        {nodes.map(n=><path key={n.id} d={`M50 50 Q50 ${n.y} ${n.x} ${n.y}`} stroke="url(#nest-orbit-line)" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>)}
      </svg>
      <div className="absolute left-1/2 top-1/2 flex h-[96px] w-[96px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-[25px] border border-[#A38AFF]/30 bg-[#151329] shadow-[0_0_60px_rgba(107,70,255,.20)] sm:h-[116px] sm:w-[116px]">
        <MillionsNestLogo markOnly className="h-12 w-12 sm:h-14 sm:w-14"/><span className="mt-2 text-[10px] font-semibold text-[#D9D1FF]">Hub</span>
      </div>
      {nodes.map(n=>{
        const app=getPublicProductApps().find(a=>a.id===n.id);
        const asset=productIconAssets[n.id];
        return <a key={n.id} href={n.id==='musicscale'?'#produto-musicscale':'#ecossistema'} className="absolute flex w-[42%] max-w-[176px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-[#121622] px-2 py-3 text-center shadow-[0_12px_30px_rgba(0,0,0,.25)] transition-colors hover:border-[#A99BFF]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A99BFF] motion-reduce:transition-none sm:py-4" style={{left:n.x+'%',top:n.y+'%'}}>
          {asset?<img src={asset} alt="" width={34} height={34} className="h-8 w-8 object-contain"/>:<MapPin className="h-8 w-8 text-[#A99BFF]" aria-hidden="true"/>}
          <span className="text-xs font-semibold text-white sm:text-sm">{n.name}</span>
          <span className="text-[10px] text-slate-400">{t(app?.badgeLabelKey || (app?.status==='active'?'ecosystem_status_live':'ecosystem_status_soon'))}</span>
        </a>
      })}
    </div>
    <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 text-xs text-[#A5AEC4]">
      <span className="sr-only">{t("hero_demo_sample")}</span><span className="inline-flex items-center gap-2"><Radio aria-hidden="true" className="h-4 w-4 text-[#B5A5FF]"/>MillionsNest Connect</span>
      <span className="inline-flex items-center gap-2"><AudioLines aria-hidden="true" className="h-4 w-4 text-[#8AB8FF]"/>NestTuner</span>
    </figcaption>
  </figure>;
}
