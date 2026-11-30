import { ArrowRight, CreditCard, Languages, ShieldCheck, Workflow } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation, Trans } from "react-i18next";
import { MillionsNestLogo } from "./MillionsNestLogo.js";
import { ProductMotionStage } from "./ProductMotionStage.js";
import { trackHomeMusicScaleInterest } from "../lib/publicFunnelAnalytics.js";

export function Hero() {
  const navigate=useNavigate();
  const {t}=useTranslation(['landing']);
  const trust=[{icon:ShieldCheck,label:t('hero_trust_identity')},{icon:CreditCard,label:t('hero_trust_billing')},{icon:Languages,label:t('hero_trust_languages')},{icon:Workflow,label:t('hero_trust_release')}];
  return <section aria-labelledby="nest-hero-title" className="relative isolate overflow-hidden bg-[#07080D] px-5 pb-10 pt-28 sm:px-8 lg:pb-16 lg:pt-36">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_22%,rgba(100,48,255,.17),transparent_50%),radial-gradient(ellipse_at_18%_0%,rgba(43,133,235,.09),transparent_45%)]"/>
    <div className="mx-auto max-w-[1240px]">
      <div className="grid items-center gap-10 lg:grid-cols-[.9fr_1.1fr] lg:gap-12">
        <div className="min-w-0">
          <MillionsNestLogo markOnly className="mb-5 h-16 w-16"/>
          <p className="text-xs font-semibold tracking-[.19em] text-[#B5A5FF]">{t('editorial_tag')}</p>
          <h1 id="nest-hero-title" className="mt-4 text-balance text-[clamp(2.55rem,5.2vw,4.9rem)] font-semibold leading-[1.01] tracking-[-.06em] text-white"><Trans i18nKey="landing:hero_title" components={{1:<span className="bg-gradient-to-r from-[#C5D9FF] to-[#B29CFF] bg-clip-text text-transparent"/>}}/></h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-[#BAC4D3] sm:text-lg">{t('editorial_desc')}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a href="#ecossistema" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#E9E2FF] px-5 py-3 text-sm font-semibold text-[#1C1245] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{t('editorial_cta')}<ArrowRight className="h-4 w-4" aria-hidden="true"/></a>
            <button type="button" onClick={()=>{trackHomeMusicScaleInterest('hero_primary');navigate('/musicscale#musicscale-demo')}} className="inline-flex min-h-14 items-center justify-center rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-white hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{t('editorial_product')}</button>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-400">{t('hero_support_note')}</p>
        </div>
        <div className="min-w-0 rounded-[28px] border border-white/10 bg-[#11121D] p-2 shadow-[0_28px_80px_rgba(0,0,0,.4)] sm:p-3">
          <div className="flex items-center justify-between px-3 py-2 text-[10px] text-slate-400"><span>MillionsNest Hub</span><span className="text-[#B5A5FF]">{t('hero_canvas_label')}</span></div>
          <ProductMotionStage/>
        </div>
      </div>
      <div className="mt-8 grid gap-x-6 gap-y-4 border-y border-white/10 py-5 sm:grid-cols-2 lg:grid-cols-4">
        {trust.map(({icon:Icon,label})=><div key={label} className="flex items-center gap-3 text-xs leading-snug text-[#B8C3D2]"><Icon className="h-5 w-5 shrink-0 text-[#B5A5FF]" aria-hidden="true"/><span>{label}</span></div>)}
      </div>
    </div>
  </section>;
}
