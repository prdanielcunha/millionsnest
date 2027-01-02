import { useEffect, useState } from "react";
import { useNavigate, Navigate, useLocation } from "react-router-dom";
import { useTranslation, Trans } from "react-i18next";
import { MusicScaleGuidedDemo, RepertoireVisual } from "../components/MusicScaleGuidedDemo.js";
import { Footer } from "../components/Footer.js";
import { pixelTrack, leaveMarketingPage } from "../lib/metaPixel.js";
import { AdsConsent, DeviceShowcase, SaturdayPain, WhatsAppButton, WhatsAppFloating } from "../components/MusicScaleConversion.js";
import { Pricing } from "../components/Pricing.js";
import { MusicScaleGrowthShowcase } from "../components/MusicScaleGrowthShowcase.js";
import { LanguageSwitcher } from "../components/LanguageSwitcher.js";
import { MillionsNestLogo } from "../components/MillionsNestLogo.js";
import { CheckCircle2, ArrowRight, ChevronDown } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.js";
import { useOrganization } from "../contexts/OrganizationContext.js";
import { isSubscriptionValid } from "../lib/subscriptionHelpers.js";
import { openEcosystemModule } from "../lib/ecosystemLauncher.js";
import { analytics } from "../lib/analytics.js";
import { trackMusicScaleCampaign } from "../lib/publicFunnelAnalytics.js";
import { isGlobalPrivilegedUser } from "../lib/permissionService.js";

// Premium Brand Lockup Component to replace LogoMS_Horiz.png
const MusicScaleLogo = ({ className = "" }: { className?: string }) => {
  const { t } = useTranslation(["musicscale"]);
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative flex-shrink-0">
        <div className="absolute inset-0 bg-[#2B85EB]/20 blur-md rounded-full" />
        <img src="/brand/musicscale/v1/mark-192.png" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src="/LogoIconMusicScale-1.png";}} alt="" className="w-10 h-10 md:w-12 md:h-12 object-contain relative z-10" />
      </div>
      <div className="flex flex-col items-start justify-center">
        <span className="text-xl md:text-2xl font-bold tracking-tight text-white leading-none mb-1">MusicScale</span>
        <span className="text-[10px] md:text-xs font-medium text-[#A0A7B5] tracking-widest uppercase leading-none">
          {t('tagline', 'Menos caos. Mais propósito.')}
        </span>
      </div>
    </div>
  );
};

const FAQItem = ({ question, answer }: { question: string, answer: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="border border-white/10 rounded-2xl bg-[#0B0F19] overflow-hidden transition-colors hover:border-white/20">
      <button
        onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen}
        className="w-full px-6 py-5 flex items-center justify-between text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8BC1FF]"
      >
        <span className="text-lg font-medium text-white pr-4">{question}</span>
        <ChevronDown className={`w-5 h-5 text-[#A0A7B5] transition-transform duration-300 shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      <div 
        className="px-6 overflow-hidden transition-all duration-300 ease-in-out"
        style={{ maxHeight: isOpen ? '500px' : '0', opacity: isOpen ? 1 : 0, paddingBottom: isOpen ? '1.25rem' : '0' }}
      >
        <p className="text-[#A0A7B5] leading-relaxed">
          {answer}
        </p>
      </div>
    </div>
  );
};


// Domingo Escalado em destaque (frente orgânica 01/01/2027): amostra gratuita com
// lacuna clara para o pago, mecanismo nomeado e plano B do líder.
const DomingoProntoLacuna = ({ lang }: { lang: string }) => {
  const c = lang === "en" ? {
    eyebrow: "Free sample", title: "Sunday ready in 1 minute. No sign-up to build it.",
    steps: [["Paste the songs","The list already sitting in your WhatsApp group works."],["Order the moments","Opening, worship, communion, response and closing, in the right order."],["Send it to the team","By link or image, nobody installs anything. Save it free with your email."]],
    free: "Domingo Escalado (free)", paid: "MusicScale",
    rows: [["Service order","1 service a week, up to 6 songs","Unlimited services and songs"],["Sharing","Link and image, unlimited","Full schedule for each person"],["History","Last 8 services","Full repertoire and history"],["Chords and key","Does not transpose","Chords follow the key change"],["Confirmation","Does not confirm","See who confirmed, on the schedule"],["Stage","—","Live direction, metronome, tuner and pads"]],
    planbTitle: "The leader's plan B",
    planb: "Musician missing? The schedule shows who confirmed and who can cover. Key changed at 8:40? The chords transpose and the whole team plays the same version.",
    cta: "Build Sunday for free", note: "millionsnest.com/musicscale/domingo-escalado — build it without an account; save it free with email.",
  } : lang === "es" ? {
    eyebrow: "Muestra gratuita", title: "Domingo listo en 1 minuto. Sin registro para armarlo.",
    steps: [["Pega las canciones","Sirve la lista que hoy está en el grupo de WhatsApp."],["Ordena los momentos","Apertura, adoración, Cena, respuesta y cierre, en el orden correcto."],["Envíalo al equipo","Por enlace o imagen, nadie instala nada. Guárdalo gratis con tu correo."]],
    free: "Domingo Escalado (gratis)", paid: "MusicScale",
    rows: [["Orden del culto","1 culto por semana, hasta 6 canciones","Cultos y canciones sin límite"],["Compartir","Enlace e imagen, sin límite","Escala completa para cada uno"],["Historial","Últimos 8 cultos","Repertorio e historial completos"],["Cifra y tono","No transpone","La cifra acompaña el tono"],["Confirmación","No confirma","Quién confirmó, en la escala"],["Escenario","—","Dirección en vivo, metrónomo, afinador y pads"]],
    planbTitle: "El plan B del líder",
    planb: "¿Faltó un músico? La escala muestra quién confirmó y quién puede cubrir. ¿Cambió el tono a las 8:40? La cifra transpone y todo el equipo toca la misma versión.",
    cta: "Armar el domingo gratis", note: "millionsnest.com/musicscale/domingo-escalado — ármalo sin cuenta; guárdalo gratis con correo.",
  } : {
    eyebrow: "Amostra gratuita", title: "Domingo pronto em 1 minuto. Sem cadastro para montar.",
    steps: [["Cole as músicas","A lista que hoje está no grupo do WhatsApp serve."],["Organize os momentos","Abertura, adoração, Ceia, resposta e encerramento, na ordem certa."],["Envie para a equipe","Por link ou imagem, sem ninguém instalar nada. Guarde grátis com seu e-mail."]],
    free: "Domingo Escalado (grátis)", paid: "MusicScale",
    rows: [["Ordem do culto","1 culto por semana, até 6 músicas","Cultos e músicas sem limite"],["Compartilhar","Link e imagem, sem limite","Escala completa para cada um"],["Histórico","Últimos 8 cultos","Repertório e histórico completos"],["Cifra e tom","Não transpõe","Cifra que acompanha o tom"],["Confirmação","Não confirma","Quem confirmou, na escala"],["Palco","—","Direção ao vivo, metrônomo, afinador e pads"]],
    planbTitle: "Plano B do líder",
    planb: "Músico faltou? A escala mostra quem confirmou e quem pode cobrir, sem caçar resposta no grupo. Tom mudou às 8h40? A cifra transpõe e a equipe inteira passa a tocar igual.",
    cta: "Montar o domingo grátis", note: "millionsnest.com/musicscale/domingo-escalado — monte sem cadastro; guarde grátis com e-mail.",
  };
  return (
    <section className="relative px-5 py-14 sm:px-8 md:py-20" aria-labelledby="domingo-escalado-title">
      <div className="mx-auto max-w-[1240px]">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">{c.eyebrow}</p>
        <h2 id="domingo-escalado-title" className="mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-white md:text-5xl">{c.title}</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {c.steps.map(([t,d],i)=>(
            <div key={t} className="rounded-3xl border border-fuchsia-300/20 bg-gradient-to-b from-fuchsia-500/[0.07] to-cyan-400/[0.04] p-7">
              <div className="text-xs font-bold tracking-widest text-fuchsia-300">0{i+1}</div>
              <h3 className="mt-5 text-lg font-semibold text-white">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B9C4D3]">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 overflow-x-auto rounded-3xl border border-white/10">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="bg-white/[0.04] text-white"><th className="px-5 py-4 font-semibold"></th><th className="px-5 py-4 font-semibold">{c.free}</th><th className="px-5 py-4 font-semibold">{c.paid}</th></tr></thead>
            <tbody>{c.rows.map(([a,b,d])=>(
              <tr key={a} className="border-t border-white/[0.07]"><td className="px-5 py-3.5 font-medium text-white">{a}</td><td className="px-5 py-3.5 text-[#B9C4D3]">{b}</td><td className="px-5 py-3.5 text-[#B9C4D3]">{d}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <div className="mt-8 flex flex-col gap-5 rounded-3xl border border-cyan-300/20 bg-cyan-400/[0.05] p-7 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-semibold text-white">{c.planbTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#B9C4D3]">{c.planb}</p>
            <p className="mt-3 text-xs text-[#8FA3BC]">{c.note}</p>
          </div>
          <a href="/musicscale/domingo-escalado?utm_source=pagina-musicscale&utm_medium=amostra&utm_campaign=domingo_escalado_2027-01" className="inline-flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 via-violet-600 to-cyan-500 px-6 py-3 text-base font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300">{c.cta}<ArrowRight className="h-4 w-4" aria-hidden="true"/></a>
        </div>
      </div>
    </section>
  );
};

export function MusicScaleLanding() {
  const { t, i18n } = useTranslation(["musicscale", "common", "landing"]);
  const demoLang = (i18n.resolvedLanguage || i18n.language || 'pt').split('-')[0];
  const navigate = useNavigate();
  const { hash, search } = useLocation();
  const { user, profile, loading: authLoading } = useAuth();
  const { organization, subscription, currentUserPerms, loadingOrg } = useOrganization();
  const [activeDemoStep, setActiveDemoStep] = useState(0);

  useEffect(() => {
    analytics.track('page_view', {
      app: 'musicscale',
      metadata: { page: 'sales_landing' }
    });
  }, []);

  useEffect(() => {
    if (!hash) { window.scrollTo(0,0); return; }
    const id = hash.slice(1);
    if (id === 'comece-com-ajuda') {
      const support = document.getElementById(id)?.closest('details');
      if (support) support.open = true;
    }
    const timer = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({block:'start'}),100);
    return () => window.clearTimeout(timer);
  },[hash,authLoading,loadingOrg]);

  useEffect(() => { trackMusicScaleCampaign(search); }, [search]);

  const isSubscribed = isSubscriptionValid(subscription);
  const isGlobalAdmin = isGlobalPrivilegedUser(profile);
  const hasAccess = isSubscribed || isGlobalAdmin;

  if (authLoading || (user && loadingOrg)) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 rounded-full border-2 border-[#2B85EB]/30 border-t-[#2B85EB] animate-spin" aria-live="polite" />
          <span className="text-[#A1A1AA] text-sm font-medium">{t('common:loadingDashboard', 'Abrindo seu painel...')}</span>
        </div>
      </div>
    );
  }

  if (user && hasAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLaunch = () => {
    if (!user || !profile || !organization) {
      navigate('/login');
      return;
    }
    openEcosystemModule('musicscale', user, profile, organization, currentUserPerms).catch((err) => {
      console.error(err);
      navigate('/dashboard');
    });
  };

  const handleStartTrial = () => {
    analytics.track('trial_cta_clicked', {
      app: 'musicscale',
      userId: user?.uid,
      organizationId: organization?.id,
      metadata: { action: 'choose_plan', source: 'sales_landing_primary' }
    });

    sessionStorage.removeItem("purchase_intent");
    sessionStorage.removeItem("purchase_app");
    if (!user) pixelTrack('TrialCtaClick');
    leaveMarketingPage();
    if (!user) {
      // Um clique a menos: vai direto ao login e o teste é ativado na volta.
      sessionStorage.setItem('mn_musicscale_trial_after_login', '1');
      navigate('/login?next=%2Ftrial');
      return;
    }
    navigate('/trial');
  };

  const demoSteps = [
    { step: "01", title: t('musicscale:demo_step1_title', 'Crie a escala'), desc: t('musicscale:demo_step1_desc', 'Arraste membros e distribua funções rapidamente.') },
    { step: "02", title: t('musicscale:demo_step2_title', 'Adicione repertório e tons'), desc: t('musicscale:demo_step2_desc', 'Anexe músicas da biblioteca com links e cifras.') },
    { step: "03", title: t('musicscale:demo_step3_title', 'Notifique a equipe'), desc: t('musicscale:demo_step3_desc', 'Dispare notificações automáticas para todos os envolvidos.') },
    { step: "04", title: t('musicscale:demo_step4_title', 'Receba confirmações'), desc: t('musicscale:demo_step4_desc', 'Acompanhe quem confirmou presença no aplicativo.') },
    { step: "05", title: t('musicscale:demo_step5_title', 'Use o Performance Mode'), desc: t('musicscale:demo_step5_desc', 'Visual escuro e focado para o momento do culto.') },
    { step: "06", title: demoLang === "en" ? "Explore the dashboard" : demoLang === "es" ? "Explora el panel" : "Conheça o painel", desc: demoLang === "en" ? "Quick tools and your next service in one place." : demoLang === "es" ? "Herramientas rápidas y tu próximo culto." : "Ferramentas rápidas e seu próximo culto em um só lugar." },
  ];

  return (
    <div className="min-h-screen font-sans overflow-x-hidden pb-20 md:pb-0 bg-[#050505] text-[#F5F7FA] selection:bg-[#2B85EB]/30 selection:text-white">
      <header className="absolute inset-x-0 top-0 z-30 px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4">
          <a href="/" className="shrink-0" aria-label="MillionsNest"><MillionsNestLogo markOnly className="h-8 w-8 sm:hidden" /><MillionsNestLogo className="hidden h-8 w-auto sm:block" /></a>
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            <a href="/musicscale/domingo-escalado" className="hidden min-h-11 items-center text-sm font-semibold text-[#B9C4D3] hover:text-white md:inline-flex">{t('musicscale:domingo_pronto_tools')}</a>
            <a href="#pricing-section" className="hidden text-sm font-semibold text-[#B9C4D3] hover:text-white sm:block">{t('musicscale:conversion_plans')}</a>
            <button type="button" onClick={handleStartTrial} className="min-h-11 rounded-xl bg-white px-3 sm:px-5 text-sm font-bold text-[#0B0F19] transition hover:bg-[#DCEBFF]">{t('musicscale:conversion_trial')}</button>
          </div>
        </div>
      </header>

      {/* Hero Section — editorial layout, no autoplay or heavy screenshot */}
      <section data-testid="musicscale-conversion-hero" className="relative isolate overflow-hidden px-5 pb-12 pt-28 sm:px-8 lg:pb-20 lg:pt-36" aria-labelledby="music-hero-title">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_25%,rgba(43,133,235,.16),transparent_48%),radial-gradient(ellipse_at_20%_0%,rgba(104,54,255,.08),transparent_42%)]" />
        <div className="mx-auto grid max-w-[1240px] items-center gap-9 lg:grid-cols-[.94fr_1.06fr] lg:gap-12">
          <div className="min-w-0">
            <MusicScaleLogo className="mb-7" />
            <h1 id="music-hero-title" className="max-w-[700px] text-balance text-[clamp(2.45rem,5.1vw,4.85rem)] font-semibold leading-[1.04] tracking-[-.055em] text-white">
              <Trans i18nKey="musicscale:conversion_hero" components={{1:<span className="text-[#86BCFF]"/>}} />
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#B9C4D3] sm:text-lg">{t('musicscale:hero_subtitle')}</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a href="/musicscale/domingo-escalado?utm_source=pagina-musicscale&utm_medium=hero&utm_campaign=domingo_escalado_2027-01" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 via-violet-600 to-cyan-500 px-5 py-3 text-base font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300">{t('musicscale:domingo_pronto_cta')}<ArrowRight className="h-4 w-4" aria-hidden="true"/></a>
              <button type="button" onClick={isSubscribed?handleLaunch:handleStartTrial} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-cyan-300/35 px-5 py-3 text-base font-semibold text-white hover:bg-cyan-400/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300">{isSubscribed?t('musicscale:open_app'):t('musicscale:hero_cta_primary')}<ArrowRight className="h-4 w-4" aria-hidden="true"/></button>
              <WhatsAppButton className="min-h-14" />
            </div>
            <p className="mt-3 text-sm text-[#B9C4D3]">{t('musicscale:editorial_trial')}</p>
            <a href="/apps/musicscale/launch" className="group mt-5 flex min-h-14 items-center gap-3 rounded-2xl border border-[#86BCFF]/30 bg-[#101A2B] px-4 py-3 transition hover:border-[#86BCFF]/70 hover:bg-[#14233A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#86BCFF]">
              <img src="/brand/musicscale/v1/mark-192.png" alt="" className="h-9 w-9 shrink-0 object-contain"/>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white">{t('landing:access_musicscale')}</span><span className="mt-1 block text-xs leading-relaxed text-[#B9C4D3]">{t('landing:access_music_hint')}</span></span><ArrowRight className="h-4 w-4 shrink-0 text-[#86BCFF] transition-transform group-hover:translate-x-0.5" aria-hidden="true"/>
            </a>
            <div className="mt-7 border-l-2 border-[#619AF4] pl-4">
              <p className="text-sm font-semibold text-white">{t('musicscale:subscription_scope_badge')}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#AAB5C5]">{t('musicscale:subscription_scope_desc')}</p>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#AAB5C5]">{['hero_benefit_1','hero_benefit_2','hero_benefit_3','hero_benefit_4'].map(key=><span key={key} className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#86BCFF]" aria-hidden="true"/>{t('musicscale:'+key)}</span>)}</div>
          </div>
          <div className="min-w-0">
            <div className="rounded-[28px] border border-white/10 bg-[#101725] p-2 shadow-[0_26px_75px_rgba(0,0,0,.42)] sm:p-3">
              <div className="flex items-center justify-between px-2 py-2 text-[10px] text-slate-400"><span>musicscale.millionsnest.com</span><span>{t('musicscale:editorial_preview')}</span></div>
              <div className="overflow-hidden rounded-[20px] border border-white/10"><RepertoireVisual hero /></div>
            </div>
            <p className="mt-3 text-center text-xs text-slate-400">{t('musicscale:editorial_audience')}</p>
          </div>
        </div>
      </section>


      <SaturdayPain />

      <DomingoProntoLacuna lang={demoLang} />

      <DeviceShowcase onStart={handleStartTrial} />

      {/* App em Ação Demo */}
      <section id="musicscale-demo" className="scroll-mt-28 py-12 md:py-16 relative">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20">
            <h2 className="text-3xl md:text-5xl font-semibold tracking-tight mb-4">
              {t('musicscale:demo_title', 'Veja em 60 segundos como o MusicScale organiza sua escala.')}
            </h2>
            <p className="text-xl text-[#A0A7B5] max-w-2xl mx-auto">
              {t('musicscale:demo_subtitle', 'Um fluxo simples: monte a escala, defina o repertório, envie para a equipe e acompanhe confirmações.')}
            </p>
          </div>
          
          <MusicScaleGuidedDemo
            steps={demoSteps}
            activeStep={activeDemoStep}
            onSelectStep={(index) => {
              setActiveDemoStep(index);
              analytics.track('app_usage', {
                app: 'musicscale',
                userId: user?.uid,
                organizationId: organization?.id,
                metadata: { action: 'sales_demo_step_selected', step: index + 1 }
              });
            }}
          />
        </div>
      </section>

      <MusicScaleGrowthShowcase onTrial={handleStartTrial} />

      {/* Guided onboarding & support — factual promises, plan-specific premium services remain separate */}
      <details className="mx-auto max-w-6xl px-5 py-4"><summary className="cursor-pointer rounded-xl border border-white/10 px-5 py-4 text-sm font-semibold text-white">{t("musicscale:editorial_more")}</summary>
      <section id="comece-com-ajuda" className="border-t border-white/5 bg-[#080C14] px-6 py-24 md:py-28" aria-labelledby="music-help-heading">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8BC1FF]">{t('musicscale:support_eyebrow')}</p>
            <h2 id="music-help-heading" className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-white md:text-5xl">
              {t('musicscale:support_title')}
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-[#A0AFC2]">{t('musicscale:support_description')}</p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {([
              ['support_step1_title', 'support_step1_desc'],
              ['support_step2_title', 'support_step2_desc'],
              ['support_step3_title', 'support_step3_desc']
            ] as const).map(([titleKey, descKey], index) => (
              <div key={titleKey} className="rounded-3xl border border-white/[0.09] bg-white/[0.025] p-7">
                <div className="text-xs font-bold tracking-widest text-[#6EAFFF]">0{index + 1}</div>
                <h3 className="mt-6 text-lg font-semibold text-white">{t(`musicscale:${titleKey}`)}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#9BA8B9]">{t(`musicscale:${descKey}`)}</p>
              </div>
            ))}
          </div>
          <div className="mt-9 flex flex-col gap-5 rounded-2xl border border-[#2B85EB]/20 bg-[#2B85EB]/[0.06] p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-white">{t('musicscale:support_trial_title')}</p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#AAB6C7]">{t('musicscale:support_trial_desc')}</p>
            </div>
            <button onClick={handleStartTrial} type="button" className="min-h-12 shrink-0 rounded-xl bg-[#2B85EB] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#4297F1]">
              {t('musicscale:support_cta')}
            </button>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#8794A5]">{t('musicscale:support_premium_note')}</p>
        </div>
      </section>

      </details>
      {/* Pricing Section with Premium Transition */}
      <div id="pricing-section" className="scroll-mt-24 pt-4 pb-8 bg-[#050505] relative">
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-[#0B0F19] to-transparent pointer-events-none" />
        <Pricing />
        <div className="px-5 pt-8 text-center"><p className="mb-4 text-[#A0AFC2]">{t('musicscale:conversion_pricing_help')}</p><WhatsAppButton /></div>
      </div>

      {/* FAQ Específico */}
      <section className="py-12 md:py-16 bg-[#050505] relative border-t border-white/5">
        <div className="absolute top-0 right-1/4 w-[800px] h-[400px] bg-[#2B85EB]/5 blur-[120px] rounded-full pointer-events-none z-0" />
        <div className="max-w-4xl mx-auto px-6 relative z-10">
          <div className="text-center mb-8">
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6">
              {t('musicscale:faq_title', 'Perguntas frequentes')}
            </h2>
            <p className="text-xl text-[#A0A7B5]">
              {t('musicscale:faq_subtitle', 'Tudo que você precisa saber antes de organizar sua primeira escala.')}
            </p>
          </div>
          
          <div className="space-y-4">
            <FAQItem 
              question={t('musicscale:faq_q1', 'Minha igreja é pequena. Ainda faz sentido usar o MusicScale?')} 
              answer={t('musicscale:faq_a1', 'Sim. A falta de organização e o estresse afetam igrejas de todos os tamanhos. O MusicScale foi desenhado para ser simples e rápido, liberando o líder do retrabalho e ajudando a equipe a chegar mais preparada no domingo, independente se você tem 5 ou 50 músicos.')} 
            />
            <FAQItem 
              question={t('musicscale:faq_q2', 'Meus músicos vão precisar instalar algo complicado?')} 
              answer={t('musicscale:faq_a2', 'Não. O MusicScale funciona perfeitamente pelo navegador do celular. Os músicos acessam as escalas, cifras e confirmam presença de forma fluida, sem precisar baixar aplicativos pesados.')} 
            />
            <FAQItem 
              question={t('musicscale:faq_q3', 'O MusicScale substitui o WhatsApp?')} 
              answer={t('musicscale:faq_a3', 'O MusicScale substitui a bagunça do WhatsApp. Você ainda pode usar grupos para conversar, mas a informação oficial (quem toca, qual repertório, qual tom, quem confirmou) fica salva e sempre atualizada no MusicScale.')} 
            />
            <FAQItem 
              question={t('musicscale:faq_q4', 'Consigo organizar repertório, tons e cifras?')} 
              answer={t('musicscale:faq_a4', 'Exatamente! Ao montar a escala, você adiciona as músicas, define o tom para aquele culto e anexa links (YouTube/Spotify) e cifras. A equipe já abre o app e vê tudo pronto para ensaiar.')} 
            />
            <FAQItem 
              question={t('musicscale:faq_q5', 'Dá para confirmar presença na escala?')} 
              answer={t('musicscale:faq_a5', 'Sim. Assim que a escala é enviada, o músico recebe uma notificação e pode confirmar ou recusar a participação com um clique. Você, como líder, sabe quem estará lá sem precisar cobrar.')} 
            />
            <FAQItem 
              question={t('musicscale:faq_q6', 'O MusicScale é um sistema financeiro ou administrativo?')} 
              answer={t('musicscale:faq_a6', 'Não. O MusicScale é 100% focado no Ministério de Louvor. Se sua igreja precisar de gestão administrativa ou financeira no futuro, o ecossistema MillionsNest oferecerá outros aplicativos integrados para isso.')} 
            />
            <FAQItem 
              question={t('musicscale:faq_q7', 'Posso testar antes de pagar?')} 
              answer={t('musicscale:faq_a7', 'Experimente os recursos Pro por 7 dias, sem cartão e sem cobrança automática. Até 20 importações da Biblioteca Viva e 10 consultas assistidas por IA. Escolha o plano depois.')}
            />
            <FAQItem
              question={t('musicscale:faq_q8', 'Cada músico ou vocal precisa pagar uma assinatura?')}
              answer={t('musicscale:faq_a8', 'Não. A cobrança é da organização, não de cada pessoa. A igreja ou ministério escolhe um plano e convida os integrantes incluídos naquele limite. Cada pessoa usa seu próprio login sem pagar outra assinatura. No Pro, o número de pessoas é ilimitado.')}
            />
            <FAQItem
              question={t('musicscale:faq_q9')}
              answer={t('musicscale:faq_a9')}
            />
          </div>
        </div>
      </section>

      {/* Final CTA Premium */}
      <section className="py-16 md:py-24 px-6 relative overflow-hidden bg-[#050505] border-t border-white/5">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[600px] bg-[#2B85EB]/10 rounded-full blur-[150px] pointer-events-none" />
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <MusicScaleLogo className="justify-center mb-6" />
          <h2 className="text-4xl md:text-5xl font-semibold mb-5 tracking-tight text-white leading-tight">
            {t('musicscale:final_cta_title', 'Sua próxima escala pode ser organizada com clareza, beleza e paz.')}
          </h2>
          <p className="text-base md:text-lg text-[#A0A7B5] mb-7 font-light max-w-2xl mx-auto">
            {t('musicscale:final_cta_subtitle', 'Comece hoje e veja sua equipe preparada antes do próximo culto.')}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 w-full sm:w-auto">
            <button 
              onClick={handleStartTrial}
              className="group relative w-full sm:w-auto px-10 py-5 bg-[#2B85EB] text-white text-lg font-bold rounded-2xl shadow-[0_0_50px_rgba(43,133,235,0.3)] hover:shadow-[0_0_80px_rgba(43,133,235,0.6)] transition-all overflow-hidden"
            >
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-in-out" />
              <div className="relative flex items-center justify-center gap-2">
                {t('musicscale:final_cta_button', 'Começar teste grátis')} 
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
            <WhatsAppButton />
          </div>
        </div>
      </section>

      <Footer />
      <WhatsAppFloating />
      {!user && <AdsConsent />}
    </div>
  );
}
