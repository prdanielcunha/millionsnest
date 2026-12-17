import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";

// Public portfolio only: this creative studio is not a Hub subscription or entitlement.
const origin = "https://lumevia.millionsnest.com/";
const link = (placement: "hero_visual" | "portfolio" | "quote") =>
  origin + "?utm_source=millionsnest&utm_medium=referral&utm_content=" + placement + (placement === "quote" ? "#orcamento" : "");
const brand = "/brand/lumevia/v1/";
const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F0D8AF]";

export function LumeviaTeaser() {
  const { t } = useTranslation(["landing"]);
  return <a href={link("hero_visual")} className={`group mt-2 flex min-h-20 items-center gap-3 overflow-hidden rounded-2xl border border-[#D8B987]/20 bg-[#1C1818] p-3 hover:border-[#D8B987]/60 ${focus}`}>
    <img src={brand+"symbol.webp"} width={81} height={100} alt="" className="h-12 w-10 shrink-0 object-contain" decoding="async"/>
    <div className="min-w-0 flex-1"><span className="block text-sm font-semibold text-[#F5E6D3]">Lumévia Studio</span><span className="mt-1 block text-xs leading-relaxed text-[#C9B7A5]">{t("lumevia_teaser")}</span></div>
    <ArrowUpRight className="h-5 w-5 shrink-0 text-[#D8B987]" aria-hidden="true"/>
  </a>;
}

export function LumeviaShowcase() {
  const { t } = useTranslation(["landing"]);
  return <article id="lumevia-studio" data-testid="public-lumevia-showcase" aria-labelledby="lumevia-title" className="relative mt-5 grid overflow-hidden rounded-[30px] border border-[#D8B987]/25 bg-[#191619] shadow-[0_35px_90px_rgba(0,0,0,.28)] lg:grid-cols-[.72fr_1.28fr]">
    <div className="relative flex min-w-0 flex-col justify-center overflow-hidden p-7 sm:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(216,185,135,.12),transparent_70%)]"/>
      <div className="relative">
        <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-[#D8B987]">{t("lumevia_label")}</p>
        <h3 id="lumevia-title" className="mt-5"><img src={brand+"wordmark.webp"} width={556} height={162} alt="Lumévia Studio" loading="lazy" decoding="async" className="h-auto w-56 max-w-full object-contain object-left sm:w-64"/></h3>
        <p className="mt-6 text-balance text-3xl font-semibold leading-[1.08] tracking-[-.04em] text-[#F5E6D3] sm:text-4xl">{t("lumevia_title")}</p>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#C9B7A5] sm:text-base">{t("lumevia_desc")}</p>
        <p className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs leading-relaxed text-[#E3C9A6]">{["lumevia_feature_1","lumevia_feature_2","lumevia_feature_3"].map(key=><span key={key}>{t(key)}</span>)}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <a data-testid="lumevia-visit" href={link("portfolio")} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#E8D3B1] px-4 py-3 text-sm font-semibold text-[#241B18] hover:bg-[#F4E4CB] ${focus}`}>{t("lumevia_cta")}<ArrowUpRight className="h-4 w-4" aria-hidden="true"/></a>
          <a data-testid="lumevia-quote" href={link("quote")} className={`inline-flex min-h-12 items-center justify-center rounded-xl border border-[#D8B987]/35 px-4 py-3 text-sm font-semibold text-[#F0D8AF] hover:bg-white/5 ${focus}`}>{t("lumevia_quote")}</a>
        </div>
      </div>
    </div>
    <figure className="relative min-h-[220px] overflow-hidden bg-[#251F20] lg:min-h-[410px]">
      <img src={brand+"chegada-lia.webp"} width={910} height={512} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover lg:absolute lg:inset-0"/>
      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-5 pb-5 pt-14 text-xs font-medium text-white">{t("lumevia_preview")}</figcaption>
    </figure>
  </article>;
}
