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
import { LocalScale, LocalRepertoire, LocalConfirmation, LocalPerformance } from "./product-preview/MusicScalePublicPreview.js";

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

function CreateScaleVisual() { return <LocalScale/>; }

export function RepertoireVisual({hero=false}: {hero?:boolean} = {}) { return <div className={hero?'':'h-full'}><LocalRepertoire/></div>; }

function NotificationsVisual() { return <LocalScale notification/>; }

function ConfirmationsVisual() { return <LocalConfirmation/>; }

function PerformanceVisual() { return <LocalPerformance/>; }

const visuals = [CreateScaleVisual, RepertoireVisual, NotificationsVisual, ConfirmationsVisual, PerformanceVisual];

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
            <div className="min-h-[360px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStep}
                  initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.995 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -8, scale: 0.995 }}
                  transition={{ duration: 0.24 }}
                  className="min-w-0"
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
            <h3 className="mt-2 text-lg font-semibold text-white">{steps[activeStep].title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#8C98A8]">{steps[activeStep].desc}</p>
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
