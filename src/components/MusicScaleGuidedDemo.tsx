import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bell,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  GripVertical,
  Headphones,
  MapPin,
  Music2,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  UsersRound,
  Volume2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { AuthenticRepertoire, AuthenticTeam, AuthenticPerformance, AuthenticDashboard } from "./MusicScaleAuthenticPreview.js";

export interface MusicScaleDemoStep {
  step: string;
  title: string;
  desc: string;
}

interface MusicScaleGuidedDemoProps {
  steps: MusicScaleDemoStep[];
  activeStep: number;
  onSelectStep: (index: number) => void;
}

function FrameHeader({ title, kicker }: { title: string; kicker: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <div className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#637083]">{kicker}</div>
        <div className="mt-1 truncate text-[12px] font-semibold text-white sm:text-sm">{title}</div>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-emerald-300" />
        <span className="text-[8px] font-semibold text-[#788596]">MusicScale</span>
      </div>
    </div>
  );
}

function CreateScaleVisual() {
  const { t } = useTranslation(["musicscale"]);
  return (
    <div className="h-full bg-[#07090D]">
      <FrameHeader title={t("demo_visual.create_title", "Nova Escala de Músicas")} kicker={t("demo_visual.product_ui", "INTERFACE DO PRODUTO")} />
      <div className="p-4 sm:p-5">
        <div className="flex gap-3 overflow-hidden border-b border-white/[0.07] pb-3">
          {[
            t("demo_visual.event", "Evento"),
            t("demo_visual.band", "Banda"),
            t("demo_visual.repertoire", "Repertório"),
            t("demo_visual.review", "Revisão"),
          ].map((label, index) => (
            <div key={label} className={`shrink-0 text-[9px] font-semibold ${index === 0 ? "text-[#6FAEFF]" : "text-[#596576]"}`}>
              {label}
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/[0.08] bg-[#111723] p-3">
            <div className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#667487]">{t("demo_visual.date", "Data")}</div>
            <div className="mt-2 flex items-center gap-2 text-[10px] font-semibold text-white">
              <CalendarDays className="h-3.5 w-3.5 text-[#6FAEFF]" /> 13/09/2026
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#111723] p-3">
            <div className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#667487]">{t("demo_visual.time", "Horário")}</div>
            <div className="mt-2 flex items-center gap-2 text-[10px] font-semibold text-white">
              <Clock3 className="h-3.5 w-3.5 text-[#6FAEFF]" /> 19:00
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#111723] p-3">
            <div className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#667487]">{t("demo_visual.location", "Local")}</div>
            <div className="mt-2 flex items-center gap-2 text-[10px] font-semibold text-white">
              <MapPin className="h-3.5 w-3.5 text-[#6FAEFF]" /> {t("demo_visual.main_temple", "Templo Principal")}
            </div>
          </div>
        </div>
        <div className="mt-3 rounded-xl border border-[#2B85EB]/20 bg-[#2B85EB]/[0.06] p-3">
          <div className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#7CB7FF]">{t("demo_visual.event_type", "Tipo de evento")}</div>
          <div className="mt-1.5 text-[11px] font-semibold text-white">{t("demo_visual.sunday_service", "Culto de Domingo")}</div>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <div className="rounded-xl border border-white/[0.08] px-3 py-2 text-[9px] font-semibold text-[#8B96A5]">{t("demo_visual.save_draft", "Salvar rascunho")}</div>
          <div className="rounded-xl bg-white px-3 py-2 text-[9px] font-semibold text-[#07090D]">{t("demo_visual.next", "Avançar")}</div>
        </div>
      </div>
    </div>
  );
}

export function RepertoireVisual({hero=false}: {hero?:boolean} = {}) { return <AuthenticRepertoire compact={hero}/>; }

function NotificationsVisual() {
  const { t } = useTranslation(["musicscale"]);
  return (
    <div className="h-full bg-[#07090D]">
      <FrameHeader title={t("demo_visual.notifications_title", "Notificações")} kicker={t("demo_visual.product_ui", "INTERFACE DO PRODUTO")} />
      <div className="p-4 sm:p-5">
        <div className="rounded-2xl border border-[#6166FF]/20 bg-[#6166FF]/[0.055] p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6166FF]/15">
              <Bell className="h-4 w-4 text-[#AAA8FF]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-semibold text-white">{t("demo_visual.assigned_notification", "Você foi escalado")}</span>
                <span className="rounded-full bg-[#2B85EB]/10 px-2 py-0.5 text-[7px] font-bold uppercase tracking-[0.12em] text-[#8EC2FF]">{t("demo_visual.new", "Novo")}</span>
              </div>
              <div className="mt-1 text-[9px] text-[#8994A3]">{t("demo_visual.sunday_service", "Culto de Domingo")} · 19:00</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[8px] text-[#9AA5B4]">{t("demo_visual.role_vocal", "Vocal")}</span>
                <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[8px] text-[#9AA5B4]">5 {t("demo_visual.songs", "músicas")}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.05] p-3 text-center">
            <Check className="mx-auto h-4 w-4 text-emerald-300" />
            <div className="mt-2 text-[8px] font-semibold text-emerald-200">{t("demo_visual.confirm", "Confirmar")}</div>
          </div>
          <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3 text-center">
            <CircleHelp className="mx-auto h-4 w-4 text-amber-300" />
            <div className="mt-2 text-[8px] font-semibold text-amber-200">{t("demo_visual.maybe", "Ainda não sei")}</div>
          </div>
          <div className="rounded-xl border border-red-400/15 bg-red-400/[0.05] p-3 text-center">
            <span className="mx-auto flex h-4 w-4 items-center justify-center text-[13px] text-red-300">×</span>
            <div className="mt-2 text-[8px] font-semibold text-red-200">{t("demo_visual.decline", "Não poderei")}</div>
          </div>
        </div>
        <p className="mt-4 text-[8px] leading-relaxed text-[#667283]">
          {t("demo_visual.notification_note", "A equipe recebe o contexto da escala e responde sem depender de mensagens espalhadas.")}
        </p>
      </div>
    </div>
  );
}

function ConfirmationsVisual() { return <AuthenticTeam/>; }
function PerformanceVisual() { return <AuthenticPerformance interactive/>; }

const visuals = [CreateScaleVisual, RepertoireVisual, NotificationsVisual, ConfirmationsVisual, PerformanceVisual, AuthenticDashboard];

export function MusicScaleGuidedDemo({ steps, activeStep, onSelectStep }: MusicScaleGuidedDemoProps) {
  const { t } = useTranslation(["musicscale"]);
  const reduceMotion = useReducedMotion();
  const ActiveVisual = visuals[activeStep] || CreateScaleVisual;

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:gap-12 xl:gap-16 lg:items-center">
      <div className="lg:col-span-8 min-w-0">
        <div className="relative overflow-hidden rounded-[1.5rem] border border-white/[0.09] bg-white/[0.025] p-2 shadow-[0_30px_100px_rgba(0,0,0,.42)] sm:rounded-[2rem] sm:p-3">
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,.06),transparent_24%,transparent_70%,rgba(43,133,235,.08))]" />
          <div className="relative overflow-hidden rounded-[1.15rem] border border-white/[0.07] bg-[#07090D] sm:rounded-[1.45rem]">
            <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#0A0D13]/90 px-3.5 py-2.5 backdrop-blur-xl sm:px-4">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-white/[0.14]" />
                <span className="h-2 w-2 rounded-full bg-white/[0.10]" />
                <span className="h-2 w-2 rounded-full bg-white/[0.07]" />
              </div>
              <div className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#5D697A]">{t("demo_visual.real_product_demo", "DEMONSTRAÇÃO DO PRODUTO")}</div>
            </div>
            <div className="min-h-[360px] max-w-[560px] mx-auto">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStep}
                  initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.995 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -8, scale: 0.995 }}
                  transition={{ duration: 0.24 }}
                  className="h-full"
                >
                  <ActiveVisual />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="mt-4 lg:hidden">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 no-scrollbar" role="tablist" aria-label={t("demo_guided_label", "Demonstração guiada")}>
            {steps.map((item, index) => (
              <button
                key={item.step}
                type="button"
                role="tab"
                aria-selected={activeStep === index}
                onClick={() => onSelectStep(index)}
                className={`min-h-[42px] shrink-0 rounded-full border px-4 text-[11px] font-semibold transition ${activeStep === index ? "border-[#2B85EB]/35 bg-[#2B85EB]/12 text-white" : "border-white/[0.08] bg-white/[0.02] text-[#7B8797]"}`}
              >
                {item.step} · {item.title}
              </button>
            ))}
          </div>
          <div className="mt-2 rounded-2xl border border-white/[0.06] bg-white/[0.018] p-4">
            <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#6FAEFF]">{t("demo_guided_label", "Demonstração guiada")} · {activeStep + 1}/{steps.length}</div>
            <h3 className="mt-2 text-lg font-semibold text-white">{steps[activeStep]?.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#8C98A8]">{steps[activeStep]?.desc}</p>
          </div>
        </div>
      </div>

      <div className="hidden lg:col-span-4 lg:flex lg:flex-col lg:gap-3">
        {steps.map((item, index) => (
          <button
            key={item.step}
            type="button"
            onClick={() => onSelectStep(index)}
            aria-pressed={activeStep === index}
            className={`group flex min-h-[88px] items-start gap-4 rounded-2xl border p-4 text-left transition ${activeStep === index ? "border-[#2B85EB]/25 bg-[#2B85EB]/[0.065]" : "border-white/[0.06] bg-white/[0.015] hover:border-white/[0.11] hover:bg-white/[0.03]"}`}
          >
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${activeStep === index ? "border-[#2B85EB]/40 bg-[#2B85EB]/15 text-[#9CC8FF]" : "border-white/[0.08] bg-white/[0.025] text-[#657184]"}`}>{item.step}</div>
            <div className="min-w-0 flex-1">
              <div className={`text-sm font-semibold ${activeStep === index ? "text-white" : "text-[#B0B8C4]"}`}>{item.title}</div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#697586]">{item.desc}</p>
            </div>
            <ChevronRight className={`mt-1 h-4 w-4 shrink-0 transition-transform ${activeStep === index ? "translate-x-0.5 text-[#76B5FF]" : "text-[#465263] group-hover:translate-x-0.5"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
