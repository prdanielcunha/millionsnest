import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  aggregateCeoAssistantMetrics,
  assistantCasesToCsv,
  canViewCeoAssistantPanel,
  nestAiUsageMonthKey,
  normalizeAssistantCaseEvent,
  normalizeNestAiUsage,
  summarizeNestAiUsage,
  type AssistantCaseEvent,
} from '../src/lib/ceoAssistantMetrics.js';

/* Gate CEO: só papel global canônico (+ legado admin das Rules). */
for (const systemRole of ['ceo', 'global_admin', 'ecosystem_owner', 'founder', 'admin', 'CEO']) {
  assert.equal(canViewCeoAssistantPanel({ systemRole }), true, systemRole);
}
assert.equal(canViewCeoAssistantPanel({ globalRole: 'global_admin' }), true);
for (const systemRole of ['user', 'ecosystem_support', 'owner', 'member', '', undefined, null]) {
  assert.equal(
    canViewCeoAssistantPanel({ systemRole: systemRole as any }),
    false,
    `papel não-global não pode ver o painel: ${String(systemRole)}`,
  );
}
assert.equal(canViewCeoAssistantPanel(null), false);
assert.equal(canViewCeoAssistantPanel(undefined), false);

/* Normalização descarta lixo e limita campos. */
assert.equal(normalizeAssistantCaseEvent(null), null);
assert.equal(normalizeAssistantCaseEvent({ eventType: 'hack', createdAtMs: 1 }), null);
assert.equal(normalizeAssistantCaseEvent({ eventType: 'resolved', createdAtMs: 0 }), null);
const normalized = normalizeAssistantCaseEvent({
  eventType: 'case_started',
  createdAtMs: 1000,
  summary: 'x'.repeat(500),
  organizationId: 'org1',
});
assert.equal(normalized?.summary?.length, 300);
assert.equal(normalized?.problemId, 'unknown');

const now = Date.now();
const event = (
  partial: Partial<AssistantCaseEvent>,
): AssistantCaseEvent => ({
  app: 'musicscale',
  sessionId: 's1',
  organizationId: 'org1',
  organizationName: 'Igreja Um',
  userId: 'u1',
  userRole: 'member',
  eventType: 'case_started',
  problemId: 'scale_not_found',
  entryChannel: 'text',
  summary: 'não acho a escala',
  diagnosisCode: '',
  actionExecuted: '',
  route: '/scales',
  createdAtMs: now,
  ...partial,
});

const metrics = aggregateCeoAssistantMetrics(
  [
    event({}),
    event({}),
    event({ eventType: 'resolved' }),
    event({ eventType: 'unresolved' }),
    event({ eventType: 'whatsapp_handoff' }),
    event({ eventType: 'not_understood', summary: 'ajuda com som' }),
    event({ eventType: 'not_understood', summary: 'ajuda com som' }),
    event({ eventType: 'error' }),
    event({
      organizationId: 'org2',
      organizationName: 'Igreja Dois',
      problemId: 'chord_wrong_key',
      entryChannel: 'voice',
    }),
    event({ createdAtMs: now - 40 * 24 * 60 * 60 * 1000 }), // fora da janela
  ],
  { sinceMs: now - 30 * 24 * 60 * 60 * 1000 },
);
assert.equal(metrics.totalCases, 3);
assert.equal(metrics.resolved, 1);
assert.equal(metrics.unresolved, 1);
assert.equal(metrics.whatsapp, 1);
assert.equal(metrics.resolutionRate, 1 / 3);
assert.equal(metrics.notUnderstood, 2);
assert.equal(metrics.errors, 1);
assert.deepEqual(metrics.topProblems[0], { problemId: 'scale_not_found', count: 2 });
assert.deepEqual(metrics.topNotUnderstood[0], { summary: 'ajuda com som', count: 2 });
assert.equal(metrics.byOrganization[0].organizationName, 'Igreja Um');
assert.equal(metrics.byOrganization[0].cases, 2);
assert.equal(metrics.byOrganization[0].whatsapp, 1);

const empty = aggregateCeoAssistantMetrics([], { sinceMs: 0 });
assert.equal(empty.totalCases, 0);
assert.equal(empty.resolutionRate, 0);

const csv = assistantCasesToCsv([event({ summary: 'disse "oi", tudo bem' })]);
assert.match(csv, /"disse ""oi"", tudo bem"/);
assert.match(csv.split('\n')[0], /^createdAt,organizationId,/);

/* Cota NestAI: mês UTC, normalização e resumo sem vazar organização. */
assert.equal(nestAiUsageMonthKey(Date.UTC(2026, 11, 27)), '2026-12');
const usageRows = [
  normalizeNestAiUsage('org1', 'Igreja Um', { requests: 42, byTask: { import: 40, repair: 2 } }, { requests: 3 }, true),
  normalizeNestAiUsage('org2', 'Igreja Dois', null, null, true),
  normalizeNestAiUsage('org3', 'Igreja Três', null, null, false),
];
const quota = summarizeNestAiUsage(usageRows);
assert.equal(quota.totalMonthRequests, 42);
assert.equal(quota.totalTrialRequests, 3);
assert.equal(quota.organizationsWithUsage, 1);
assert.equal(quota.unreadableOrganizations, 1);
assert.equal(quota.topConsumers[0].organizationId, 'org1');
assert.deepEqual(quota.topConsumers[0].byTask[0], { task: 'import', requests: 40 });

/* Contrato do componente: gate antes de consultar, somente leitura. */
const panel = readFileSync(
  resolve('src/components/admin/CeoAssistantPanel.tsx'),
  'utf8',
);
assert.match(panel, /canViewCeoAssistantPanel\(profile\)/);
assert.match(panel, /if \(!allowed\) return;/, 'sem papel global, nenhuma consulta');
assert.match(panel, /if \(!allowed\) return null;/, 'sem papel global, nada renderiza');
assert.match(panel, /collection\(db, 'assistant_cases'\)/);
assert.match(panel, /limit\(MAX_EVENTS\)/, 'leitura de eventos limitada');
assert.match(panel, /musicscaleLiveAiUsage/, 'cota lida do documento do servidor');
for (const writeApi of ['addDoc', 'setDoc', 'updateDoc', 'deleteDoc', 'writeBatch']) {
  assert.ok(!panel.includes(writeApi), `painel CEO é somente leitura: ${writeApi}`);
}

/* Contrato das Rules: leitura só isSystemAdmin, sem suporte, sem escrita. */
const rules = readFileSync(resolve('firestore.rules'), 'utf8');
const blockStart = rules.indexOf('match /assistant_cases/{caseId}');
assert.ok(blockStart >= 0, 'firestore.rules precisa do bloco assistant_cases (espelho da production/PR #555)');
const block = rules.slice(blockStart, rules.indexOf('\n    }', blockStart));
assert.match(block, /allow read: if isSystemAdmin\(\);/);
assert.match(block, /allow update, delete: if false;/);
assert.ok(!/ecosystem_support|isEcosystemSupport/.test(block), 'suporte não lê o banco de dúvidas');
assert.ok(!/allow read: if isAuthenticated/.test(block), 'autenticado comum nunca lê');

console.log('CEO assistant panel contract passed.');
