import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  HelpCircle,
  Loader2,
  MessageCircle,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { db } from '../../lib/firebase.js';
import {
  aggregateCeoAssistantMetrics,
  assistantCasesToCsv,
  canViewCeoAssistantPanel,
  nestAiUsageMonthKey,
  normalizeAssistantCaseEvent,
  normalizeNestAiUsage,
  summarizeNestAiUsage,
  type AssistantCaseEvent,
  type NestAiUsageRow,
} from '../../lib/ceoAssistantMetrics.js';

/**
 * Painel CEO — dúvidas do assistente + cota NestAI (somente leitura).
 *
 * Trava em duas camadas:
 * 1. Cliente: sem papel global (ceo/global_admin/ecosystem_owner/founder/
 *    admin legado) o componente não monta e NENHUMA consulta é feita.
 *    A página que o hospeda (EcosystemAdmin) já redireciona não-globais.
 * 2. Autoridade real: `firestore.rules` canônico do hub —
 *    `assistant_cases: allow read: if isSystemAdmin()` (deployado em
 *    production pela PR #555) e a regra de namespace do tenant para
 *    `musicscaleLiveAiUsage`. Forçar a UI não lê nada: a Rules nega.
 *
 * Custo: leitura limitada (≤1000 eventos recentes + 2 documentos de cota
 * por organização listada, teto de 200 organizações), sem escrita, sem
 * chamada de IA, sem serviço novo. Custo adicional zero.
 */

type OrganizationLike = { id: string; name?: string };
type ProfileLike = {
  systemRole?: string | null;
  globalRole?: string | null;
} | null;

const MAX_EVENTS = 1000;
const MAX_USAGE_ORGS = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

const labels = {
  pt: {
    title: 'Assistente — dúvidas e cota NestAI',
    subtitle:
      'Somente administrador global/CEO. Leitura do banco de dúvidas do MusicScale e do consumo de IA por organização.',
    refresh: 'Atualizar',
    loading: 'Carregando métricas…',
    denied:
      'Leitura negada. Confira se o seu papel global está ativo e se as Rules de assistant_cases estão deployadas.',
    failed: 'Não foi possível carregar as métricas agora.',
    truncated: `Mostrando os ${MAX_EVENTS} eventos mais recentes; períodos longos podem estar incompletos.`,
    cases: 'Dúvidas iniciadas',
    resolved: 'Resolvidas',
    unresolved: 'Não resolvidas',
    whatsapp: 'Foram para o WhatsApp',
    resolutionRate: 'Taxa de resolução',
    notUnderstood: 'Não entendeu',
    errors: 'Erros',
    topProblems: 'Maiores dúvidas',
    topNotUnderstood: 'Frases que o assistente não entendeu',
    byOrganization: 'Por organização',
    empty: 'Nenhum evento neste período ainda.',
    exportCsv: 'Exportar CSV',
    exportJson: 'Exportar JSON',
    quotaTitle: 'Consumo NestAI por organização (mês atual)',
    quotaEmpty: 'Nenhuma organização consumiu cota neste mês ainda.',
    quotaNote:
      'Contagem de requisições gravada pelo servidor do hub. O teto mensal é configurado no servidor; este painel só mostra o consumo.',
    month: 'Mês',
    trial: 'Trial',
    unreadable: 'organização(ões) sem leitura (inativa/expirada)',
    periods: { d7: '7 dias', d30: '30 dias', d90: '90 dias', all: 'Tudo carregado' },
  },
  en: {
    title: 'Assistant — questions and NestAI quota',
    subtitle:
      'Global administrator/CEO only. Reads the MusicScale question bank and AI usage per organization.',
    refresh: 'Refresh',
    loading: 'Loading metrics…',
    denied:
      'Read denied. Check that your global role is active and the assistant_cases rules are deployed.',
    failed: 'Metrics could not be loaded right now.',
    truncated: `Showing the ${MAX_EVENTS} most recent events; long periods may be incomplete.`,
    cases: 'Questions started',
    resolved: 'Resolved',
    unresolved: 'Unresolved',
    whatsapp: 'Went to WhatsApp',
    resolutionRate: 'Resolution rate',
    notUnderstood: 'Not understood',
    errors: 'Errors',
    topProblems: 'Top questions',
    topNotUnderstood: 'Phrases the assistant did not understand',
    byOrganization: 'By organization',
    empty: 'No events in this period yet.',
    exportCsv: 'Export CSV',
    exportJson: 'Export JSON',
    quotaTitle: 'NestAI usage per organization (current month)',
    quotaEmpty: 'No organization has used quota this month yet.',
    quotaNote:
      'Request count recorded by the hub server. The monthly cap is configured on the server; this panel only shows usage.',
    month: 'Month',
    trial: 'Trial',
    unreadable: 'organization(s) unreadable (inactive/expired)',
    periods: { d7: '7 days', d30: '30 days', d90: '90 days', all: 'All loaded' },
  },
  es: {
    title: 'Asistente — dudas y cuota NestAI',
    subtitle:
      'Solo administrador global/CEO. Lectura del banco de dudas de MusicScale y del consumo de IA por organización.',
    refresh: 'Actualizar',
    loading: 'Cargando métricas…',
    denied:
      'Lectura denegada. Verifica que tu rol global esté activo y que las Rules de assistant_cases estén desplegadas.',
    failed: 'No fue posible cargar las métricas ahora.',
    truncated: `Mostrando los ${MAX_EVENTS} eventos más recientes; los períodos largos pueden estar incompletos.`,
    cases: 'Dudas iniciadas',
    resolved: 'Resueltas',
    unresolved: 'No resueltas',
    whatsapp: 'Fueron a WhatsApp',
    resolutionRate: 'Tasa de resolución',
    notUnderstood: 'No entendió',
    errors: 'Errores',
    topProblems: 'Mayores dudas',
    topNotUnderstood: 'Frases que el asistente no entendió',
    byOrganization: 'Por organización',
    empty: 'Ningún evento en este período todavía.',
    exportCsv: 'Exportar CSV',
    exportJson: 'Exportar JSON',
    quotaTitle: 'Consumo NestAI por organización (mes actual)',
    quotaEmpty: 'Ninguna organización consumió cuota este mes todavía.',
    quotaNote:
      'Conteo de solicitudes registrado por el servidor del hub. El tope mensual se configura en el servidor; este panel solo muestra el consumo.',
    month: 'Mes',
    trial: 'Trial',
    unreadable: 'organización(es) sin lectura (inactiva/expirada)',
    periods: { d7: '7 días', d30: '30 días', d90: '90 días', all: 'Todo cargado' },
  },
} as const;

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function CeoAssistantPanel({
  profile,
  organizations,
}: {
  profile: ProfileLike;
  organizations: OrganizationLike[];
}) {
  const { i18n } = useTranslation();
  const lang = (i18n.language || 'pt').slice(0, 2) as keyof typeof labels;
  const t = labels[lang] || labels.pt;
  const allowed = canViewCeoAssistantPanel(profile);

  const [events, setEvents] = useState<AssistantCaseEvent[]>([]);
  const [usage, setUsage] = useState<NestAiUsageRow[]>([]);
  const [period, setPeriod] = useState<'d7' | 'd30' | 'd90' | 'all'>('d30');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!allowed) return; // sem papel global: nenhuma consulta é feita
    setLoading(true);
    setError('');
    try {
      const snapshot = await getDocs(
        query(
          collection(db, 'assistant_cases'),
          orderBy('createdAtMs', 'desc'),
          limit(MAX_EVENTS),
        ),
      );
      setEvents(
        snapshot.docs
          .map((item) => normalizeAssistantCaseEvent(item.data()))
          .filter((event): event is AssistantCaseEvent => event !== null),
      );

      const monthKey = nestAiUsageMonthKey(Date.now());
      const orgs = organizations.slice(0, MAX_USAGE_ORGS);
      const rows: NestAiUsageRow[] = [];
      for (let index = 0; index < orgs.length; index += 20) {
        const batch = orgs.slice(index, index + 20);
        rows.push(
          ...(await Promise.all(
            batch.map(async (org) => {
              try {
                const [monthDoc, trialDoc] = await Promise.all([
                  getDoc(
                    doc(db, 'organizations', org.id, 'musicscaleLiveAiUsage', monthKey),
                  ),
                  getDoc(
                    doc(db, 'organizations', org.id, 'musicscaleLiveAiUsage', 'trial'),
                  ),
                ]);
                return normalizeNestAiUsage(
                  org.id,
                  org.name || org.id,
                  monthDoc.exists() ? monthDoc.data() : null,
                  trialDoc.exists() ? trialDoc.data() : null,
                  true,
                );
              } catch {
                // Organização inativa/expirada nega pela regra do tenant:
                // marca sem leitura, sem derrubar o painel nem vazar dado.
                return normalizeNestAiUsage(org.id, org.name || org.id, null, null, false);
              }
            }),
          )),
        );
      }
      setUsage(rows);
    } catch (loadError: any) {
      setError(
        loadError?.code === 'permission-denied' ? t.denied : t.failed,
      );
    } finally {
      setLoading(false);
    }
  }, [allowed, organizations, t.denied, t.failed]);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = useMemo(() => {
    const sinceMs =
      period === 'all'
        ? 0
        : Date.now() - { d7: 7, d30: 30, d90: 90 }[period] * DAY_MS;
    return aggregateCeoAssistantMetrics(events, { sinceMs });
  }, [events, period]);

  const quota = useMemo(() => summarizeNestAiUsage(usage), [usage]);

  if (!allowed) return null;

  const cards = [
    { label: t.cases, value: metrics.totalCases, icon: HelpCircle },
    { label: t.resolved, value: metrics.resolved, icon: CheckCircle2 },
    { label: t.unresolved, value: metrics.unresolved, icon: XCircle },
    { label: t.whatsapp, value: metrics.whatsapp, icon: MessageCircle },
    {
      label: t.resolutionRate,
      value: `${Math.round(metrics.resolutionRate * 100)}%`,
      icon: Sparkles,
    },
    { label: t.notUnderstood, value: metrics.notUnderstood, icon: HelpCircle },
    { label: t.errors, value: metrics.errors, icon: AlertCircle },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{t.title}</h2>
          <p className="mt-1 max-w-2xl text-xs text-[#A0A7B5]">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm text-[#A0A7B5] hover:bg-white/5"
        >
          <RefreshCw className="h-4 w-4" /> {t.refresh}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(t.periods) as Array<keyof typeof t.periods>).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setPeriod(key)}
            className={`min-h-11 rounded-xl px-4 py-2 text-sm font-medium ${
              period === key
                ? 'bg-[#2B85EB]/10 text-[#2B85EB]'
                : 'text-[#A0A7B5] hover:bg-white/5'
            }`}
          >
            {t.periods[key]}
          </button>
        ))}
        <button
          type="button"
          disabled={!events.length}
          onClick={() =>
            download('assistant-cases.csv', assistantCasesToCsv(events), 'text/csv')
          }
          className="flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm text-[#A0A7B5] hover:bg-white/5 disabled:opacity-40"
        >
          <Download className="h-4 w-4" /> {t.exportCsv}
        </button>
        <button
          type="button"
          disabled={!events.length}
          onClick={() =>
            download(
              'assistant-cases.json',
              JSON.stringify(events, null, 2),
              'application/json',
            )
          }
          className="flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm text-[#A0A7B5] hover:bg-white/5 disabled:opacity-40"
        >
          <Download className="h-4 w-4" /> {t.exportJson}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#A0A7B5]">
          <Loader2 className="h-5 w-5 animate-spin text-[#2B85EB]" /> {t.loading}
        </div>
      ) : error ? (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      ) : (
        <>
          {events.length >= MAX_EVENTS && (
            <p className="text-xs text-[#A0A7B5]">{t.truncated}</p>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cards.map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-white/5 bg-white/[0.02] p-4"
              >
                <card.icon className="h-5 w-5 text-[#2B85EB]" />
                <p className="mt-2 text-2xl font-bold">{card.value}</p>
                <p className="text-xs text-[#A0A7B5]">{card.label}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h3 className="font-semibold">{t.topProblems}</h3>
              {metrics.topProblems.length ? (
                <ul className="mt-3 space-y-2 text-sm">
                  {metrics.topProblems.map((row) => (
                    <li key={row.problemId} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">{row.problemId}</span>
                      <span className="font-semibold">{row.count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[#A0A7B5]">{t.empty}</p>
              )}
              {!!metrics.topNotUnderstood.length && (
                <>
                  <h4 className="mt-5 text-sm font-semibold">
                    {t.topNotUnderstood}
                  </h4>
                  <ul className="mt-2 space-y-2 text-sm text-[#A0A7B5]">
                    {metrics.topNotUnderstood.map((row) => (
                      <li key={row.summary} className="flex justify-between gap-3">
                        <span className="min-w-0 truncate">“{row.summary}”</span>
                        <span className="font-semibold text-white">{row.count}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h3 className="font-semibold">{t.byOrganization}</h3>
              {metrics.byOrganization.length ? (
                <ul className="mt-3 space-y-2 text-sm">
                  {metrics.byOrganization.map((row) => (
                    <li
                      key={row.organizationId}
                      className="flex flex-wrap justify-between gap-2"
                    >
                      <span className="min-w-0 truncate">{row.organizationName}</span>
                      <span className="text-[#A0A7B5]">
                        {row.cases} · ✓ {row.resolved} · ✗ {row.unresolved} ·{' '}
                        {t.whatsapp}: {row.whatsapp}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[#A0A7B5]">{t.empty}</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
            <h3 className="font-semibold">{t.quotaTitle}</h3>
            <p className="mt-1 text-xs text-[#A0A7B5]">{t.quotaNote}</p>
            {quota.topConsumers.some(
              (row) => (row.monthRequests ?? 0) + (row.trialRequests ?? 0) > 0,
            ) ? (
              <ul className="mt-3 space-y-2 text-sm">
                {quota.topConsumers
                  .filter(
                    (row) =>
                      (row.monthRequests ?? 0) + (row.trialRequests ?? 0) > 0,
                  )
                  .map((row) => (
                    <li
                      key={row.organizationId}
                      className="flex flex-wrap justify-between gap-2"
                    >
                      <span className="min-w-0 truncate">
                        {row.organizationName}
                        {!!row.byTask.length && (
                          <span className="text-[#A0A7B5]">
                            {' '}
                            ({row.byTask.map((task) => `${task.task}: ${task.requests}`).join(', ')})
                          </span>
                        )}
                      </span>
                      <span className="text-[#A0A7B5]">
                        {t.month}: {row.monthRequests ?? 0} · {t.trial}:{' '}
                        {row.trialRequests ?? 0}
                      </span>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-[#A0A7B5]">{t.quotaEmpty}</p>
            )}
            {!!quota.unreadableOrganizations && (
              <p className="mt-3 text-xs text-[#A0A7B5]">
                {quota.unreadableOrganizations} {t.unreadable}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
