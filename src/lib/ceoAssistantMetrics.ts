/**
 * Painel CEO — métricas do assistente (coleção Firestore `assistant_cases`)
 * e consumo de cota NestAI por organização
 * (`organizations/{orgId}/musicscaleLiveAiUsage/{YYYY-MM|trial}`).
 *
 * Módulo puro (sem Firebase/React) para ser testável em `scripts/` e para
 * nenhuma regra de agregação viver dentro do componente.
 *
 * Autoridade de acesso NÃO é este módulo nem o cliente: é o
 * `firestore.rules` canônico do hub (`allow read: if isSystemAdmin()` em
 * `assistant_cases`, já deployado em production pela PR #555). O gate de
 * cliente abaixo só evita montar/consultar para quem não é administrador
 * global/CEO; mesmo forçando a UI, a leitura é negada nas Rules.
 *
 * Privacidade: os eventos já nascem minimizados/mascarados no MusicScale
 * (resumo ≤300 chars mascarado, usuário = id + papel, sem e-mail). Este
 * painel só lê, agrega e exporta o que já existe — nenhuma escrita, nenhum
 * dado novo de organização, custo adicional zero (leitura limitada).
 */

export type AssistantCaseEventType =
  | 'case_started'
  | 'resolved'
  | 'unresolved'
  | 'whatsapp_handoff'
  | 'feedback_positive'
  | 'feedback_negative'
  | 'not_understood'
  | 'error';

export interface AssistantCaseEvent {
  app?: string;
  sessionId?: string;
  organizationId?: string;
  organizationName?: string;
  userId?: string;
  userRole?: string;
  eventType?: string;
  problemId?: string;
  entryChannel?: string;
  summary?: string;
  diagnosisCode?: string;
  actionExecuted?: string;
  route?: string;
  createdAtMs?: number;
}

/**
 * Papéis globais que as Rules reconhecem em `isSystemAdmin()`
 * (`isCanonicalGlobalSystemRole` sobre `systemRole`/`globalRole`),
 * espelhando `src/lib/permissionService.ts` (canônicos + legado `admin`).
 * `ecosystem_support` NÃO entra: suporte não lê o banco de dúvidas.
 */
export const CEO_PANEL_GLOBAL_ROLES = [
  'ceo',
  'global_admin',
  'ecosystem_owner',
  'founder',
  'admin', // legado, reconhecido pelas Rules até a migração de papéis
] as const;

export function canViewCeoAssistantPanel(
  profile: { systemRole?: string | null; globalRole?: string | null } | null | undefined,
): boolean {
  if (!profile) return false;
  const roles = [profile.systemRole, profile.globalRole]
    .map((role) => String(role || '').trim().toLowerCase())
    .filter(Boolean);
  return roles.some((role) =>
    (CEO_PANEL_GLOBAL_ROLES as readonly string[]).includes(role),
  );
}

export interface CeoAssistantMetrics {
  totalCases: number;
  resolved: number;
  unresolved: number;
  whatsapp: number;
  feedbackPositive: number;
  feedbackNegative: number;
  notUnderstood: number;
  errors: number;
  /** resolved / (resolved + unresolved + whatsapp); 0 sem desfecho. */
  resolutionRate: number;
  topProblems: Array<{ problemId: string; count: number }>;
  topNotUnderstood: Array<{ summary: string; count: number }>;
  byOrganization: Array<{
    organizationId: string;
    organizationName: string;
    cases: number;
    resolved: number;
    unresolved: number;
    whatsapp: number;
  }>;
  byEntryChannel: Array<{ entryChannel: string; count: number }>;
}

const KNOWN_EVENT_TYPES = new Set<string>([
  'case_started',
  'resolved',
  'unresolved',
  'whatsapp_handoff',
  'feedback_positive',
  'feedback_negative',
  'not_understood',
  'error',
]);

/** Normaliza documento bruto do Firestore; descarta o que não é evento. */
export function normalizeAssistantCaseEvent(
  raw: unknown,
): AssistantCaseEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const eventType = String(data.eventType || '');
  if (!KNOWN_EVENT_TYPES.has(eventType)) return null;
  const createdAtMs = Number(data.createdAtMs);
  if (!Number.isFinite(createdAtMs) || createdAtMs <= 0) return null;
  const text = (value: unknown, max: number) =>
    String(value ?? '').slice(0, max);
  return {
    app: text(data.app, 40),
    sessionId: text(data.sessionId, 80),
    organizationId: text(data.organizationId, 128),
    organizationName: text(data.organizationName, 120),
    userId: text(data.userId, 128),
    userRole: text(data.userRole, 60),
    eventType,
    problemId: text(data.problemId, 40) || 'unknown',
    entryChannel: text(data.entryChannel, 40) || 'text',
    summary: text(data.summary, 300),
    diagnosisCode: text(data.diagnosisCode, 80),
    actionExecuted: text(data.actionExecuted, 80),
    route: text(data.route, 120),
    createdAtMs,
  };
}

export function aggregateCeoAssistantMetrics(
  events: AssistantCaseEvent[],
  options: { sinceMs: number },
): CeoAssistantMetrics {
  const scoped = events.filter(
    (event) => (event.createdAtMs ?? 0) >= options.sinceMs,
  );
  const count = (type: AssistantCaseEventType) =>
    scoped.filter((event) => event.eventType === type).length;

  const resolved = count('resolved');
  const unresolved = count('unresolved');
  const whatsapp = count('whatsapp_handoff');
  const decided = resolved + unresolved + whatsapp;

  const problemCounts = new Map<string, number>();
  const notUnderstoodCounts = new Map<string, number>();
  const channelCounts = new Map<string, number>();
  const orgMap = new Map<string, CeoAssistantMetrics['byOrganization'][number]>();

  for (const event of scoped) {
    if (event.eventType === 'case_started') {
      const problemId = event.problemId || 'unknown';
      problemCounts.set(problemId, (problemCounts.get(problemId) || 0) + 1);
      const channel = event.entryChannel || 'text';
      channelCounts.set(channel, (channelCounts.get(channel) || 0) + 1);
    }
    if (event.eventType === 'not_understood' && event.summary) {
      notUnderstoodCounts.set(
        event.summary,
        (notUnderstoodCounts.get(event.summary) || 0) + 1,
      );
    }
    const organizationId = event.organizationId || '';
    if (organizationId) {
      const current = orgMap.get(organizationId) || {
        organizationId,
        organizationName: event.organizationName || organizationId,
        cases: 0,
        resolved: 0,
        unresolved: 0,
        whatsapp: 0,
      };
      if (event.eventType === 'case_started') current.cases += 1;
      if (event.eventType === 'resolved') current.resolved += 1;
      if (event.eventType === 'unresolved') current.unresolved += 1;
      if (event.eventType === 'whatsapp_handoff') current.whatsapp += 1;
      orgMap.set(organizationId, current);
    }
  }

  const ranked = <T extends { count: number }>(rows: T[]) =>
    rows.sort((a, b) => b.count - a.count);

  return {
    totalCases: count('case_started'),
    resolved,
    unresolved,
    whatsapp,
    feedbackPositive: count('feedback_positive'),
    feedbackNegative: count('feedback_negative'),
    notUnderstood: count('not_understood'),
    errors: count('error'),
    resolutionRate: decided ? resolved / decided : 0,
    topProblems: ranked(
      [...problemCounts.entries()].map(([problemId, value]) => ({
        problemId,
        count: value,
      })),
    ).slice(0, 10),
    topNotUnderstood: ranked(
      [...notUnderstoodCounts.entries()].map(([summary, value]) => ({
        summary,
        count: value,
      })),
    ).slice(0, 10),
    byOrganization: [...orgMap.values()]
      .sort((a, b) => b.cases - a.cases)
      .slice(0, 20),
    byEntryChannel: ranked(
      [...channelCounts.entries()].map(([entryChannel, value]) => ({
        entryChannel,
        count: value,
      })),
    ),
  };
}

const csvCell = (value: string | number): string =>
  `"${String(value).replace(/"/g, '""')}"`;

export function assistantCasesToCsv(events: AssistantCaseEvent[]): string {
  const header = [
    'createdAt', 'organizationId', 'organizationName', 'userId', 'userRole',
    'eventType', 'problemId', 'entryChannel', 'summary', 'diagnosisCode',
    'actionExecuted', 'route', 'sessionId',
  ];
  const rows = events.map((event) =>
    [
      new Date(event.createdAtMs ?? 0).toISOString(),
      event.organizationId || '',
      event.organizationName || '',
      event.userId || '',
      event.userRole || '',
      event.eventType || '',
      event.problemId || '',
      event.entryChannel || '',
      event.summary || '',
      event.diagnosisCode || '',
      event.actionExecuted || '',
      event.route || '',
      event.sessionId || '',
    ]
      .map(csvCell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

/* ------------------------------------------------------------------ */
/* Cota NestAI por organização (quando existir)                        */
/* ------------------------------------------------------------------ */

/**
 * O consumo já é gravado pelo servidor do hub em
 * `organizations/{orgId}/musicscaleLiveAiUsage/{YYYY-MM}` (`requests`,
 * `byTask`) e `.../trial` (balde vitalício do trial), por
 * `MusicScaleLiveAiGatewayService.consumeBudget`. Escrita do cliente é
 * negada nas Rules; leitura cai na regra genérica de namespace do tenant
 * (`checkOrgReadAccess`, que inclui `isSystemAdmin()`, + `isOrgActive`).
 * Por isso o painel lê documento a documento das organizações já listadas
 * no EcosystemAdmin — sem collectionGroup e sem mudar Rules. Organização
 * inativa/expirada pode negar a leitura: isso vira "sem leitura", nunca
 * vazamento nem erro da página inteira.
 */
export interface NestAiUsageRow {
  organizationId: string;
  organizationName: string;
  monthRequests: number | null;
  trialRequests: number | null;
  byTask: Array<{ task: string; requests: number }>;
  /** false quando a leitura foi negada (ex.: organização inativa). */
  readable: boolean;
}

export function nestAiUsageMonthKey(nowMs: number): string {
  const date = new Date(nowMs);
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${date.getUTCFullYear()}-${month}`;
}

export function normalizeNestAiUsage(
  organizationId: string,
  organizationName: string,
  monthDoc: unknown,
  trialDoc: unknown,
  readable: boolean,
): NestAiUsageRow {
  const requestsOf = (doc: unknown): number | null => {
    if (!doc || typeof doc !== 'object') return readable ? 0 : null;
    const requests = Number((doc as Record<string, unknown>).requests);
    return Number.isSafeInteger(requests) && requests >= 0 ? requests : 0;
  };
  const byTaskRaw =
    monthDoc && typeof monthDoc === 'object'
      ? (monthDoc as Record<string, unknown>).byTask
      : null;
  const byTask =
    byTaskRaw && typeof byTaskRaw === 'object'
      ? Object.entries(byTaskRaw as Record<string, unknown>)
          .map(([task, value]) => ({
            task: String(task).slice(0, 80),
            requests: Number(value) || 0,
          }))
          .filter((row) => row.requests > 0)
          .sort((a, b) => b.requests - a.requests)
      : [];
  return {
    organizationId,
    organizationName: organizationName || organizationId,
    monthRequests: requestsOf(monthDoc),
    trialRequests: requestsOf(trialDoc),
    byTask,
    readable,
  };
}

export function summarizeNestAiUsage(rows: NestAiUsageRow[]): {
  organizationsWithUsage: number;
  totalMonthRequests: number;
  totalTrialRequests: number;
  unreadableOrganizations: number;
  topConsumers: NestAiUsageRow[];
} {
  const readable = rows.filter((row) => row.readable);
  return {
    organizationsWithUsage: readable.filter(
      (row) => (row.monthRequests ?? 0) > 0 || (row.trialRequests ?? 0) > 0,
    ).length,
    totalMonthRequests: readable.reduce(
      (sum, row) => sum + (row.monthRequests ?? 0),
      0,
    ),
    totalTrialRequests: readable.reduce(
      (sum, row) => sum + (row.trialRequests ?? 0),
      0,
    ),
    unreadableOrganizations: rows.length - readable.length,
    topConsumers: [...readable]
      .sort(
        (a, b) =>
          (b.monthRequests ?? 0) +
          (b.trialRequests ?? 0) -
          ((a.monthRequests ?? 0) + (a.trialRequests ?? 0)),
      )
      .slice(0, 20),
  };
}
