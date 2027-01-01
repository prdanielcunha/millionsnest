import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SALES_FUNNEL_INITIAL_SNAPSHOT,
  salesFunnelConnectionStatus,
  sanitizeSalesFunnelSnapshot,
} from '../src/server/services/SalesFunnelService.js';

const admin = readFileSync('src/pages/EcosystemAdmin.tsx', 'utf8');
const panel = readFileSync('src/components/admin/SalesFunnelPanel.tsx', 'utf8');
const server = readFileSync('server.ts', 'utf8');

// Seção montada só dentro do EcosystemAdmin (que redireciona não-globais).
assert.match(admin, /SalesFunnelPanel/, 'admin must mount the sales funnel section');
assert.match(admin, /Funil de vendas/, 'admin sidebar must label the sales funnel section');
assert.match(
  admin,
  /isGlobalPrivilegedUser\(profile\)/,
  'admin page must keep the global-privileged gate',
);

// Painel lê só pelo servidor, com token; nenhuma credencial no navegador.
assert.match(panel, /\/api\/admin\/analytics\/sales-funnel/, 'panel must use the admin sales-funnel API');
assert.match(panel, /Authorization: `Bearer \$\{token\}`/, 'panel must send the Firebase token');
assert.equal(panel.includes('META_ACCESS_TOKEN'), false, 'panel must not reference server secrets');
assert.equal(panel.includes('CAKTO_API_KEY'), false, 'panel must not reference server secrets');

// Organização pedida: abas, agrupamento, filtro, atualizar com data/hora.
for (const label of ['Visão geral', 'Respostas Prontas', 'Aventura em Casa', 'Vídeos']) {
  assert.ok(panel.includes(label), `panel must expose tab ${label}`);
}
for (const group of ['Venda', 'Amostra', 'Guias', 'Pagamento']) {
  assert.ok(panel.includes(`'${group}'`), `panel must group pages by ${group}`);
}
assert.match(panel, /Mercado/, 'panel must filter by market');
assert.match(panel, /Atualizar agora/, 'panel must expose the refresh button');
assert.match(panel, /Última leitura/, 'panel must show the last reading date/time');
assert.match(panel, /Abrir página/, 'cards must link to the real page');
assert.match(panel, /Aguardando conexão Meta\/Cakto no servidor/, 'panel must show the honest awaiting state');

// Servidor: mesmo padrão de acesso das métricas existentes.
assert.match(server, /app\.get\('\/api\/admin\/analytics\/sales-funnel'/, 'server must expose the snapshot endpoint');
assert.match(server, /sales-funnel\/snapshot/, 'server must expose the snapshot write endpoint');
assert.match(server, /sales-funnel\/refresh/, 'server must expose the refresh endpoint');
assert.match(server, /requireSalesFunnelAdmin/, 'server must gate sales funnel by admin check');
assert.match(server, /isGlobalPrivilegedRole\(actorDoc\.data\(\)\?\.systemRole\)/, 'server must require global privileged role');

// Snapshot inicial é a leitura real de 01/01/2027: zeros nos dois produtos.
assert.equal(SALES_FUNNEL_INITIAL_SNAPSHOT.capturedAtIso, '2027-01-01T01:26:00-03:00');
for (const product of SALES_FUNNEL_INITIAL_SNAPSHOT.products) {
  assert.equal(product.funnel.pageView, 0, `${product.id} starts with zero PageView`);
  assert.equal(product.funnel.purchaseApproved, 0, `${product.id} starts with zero purchases`);
  assert.ok(product.pages.length > 0, `${product.id} catalog pages present`);
  for (const page of product.pages) assert.ok(page.url?.startsWith('https://'), 'catalog page has visible address');
}
assert.equal(SALES_FUNNEL_INITIAL_SNAPSHOT.cakto.totalOrders, 0);
assert.equal(SALES_FUNNEL_INITIAL_SNAPSHOT.metaHistory.last7Days.pageView, 4, 'Lumévia history kept separate');

// Sem credencial: estado honesto com os nomes que faltam, sem valores.
const status = salesFunnelConnectionStatus({});
assert.equal(status.live, false);
assert.equal(status.status, 'awaiting_connection');
assert.deepEqual(status.missing, ['META_ACCESS_TOKEN', 'META_PIXEL_DATASET_ID', 'CAKTO_API_KEY']);

// Whitelist: dado pessoal/extra nunca entra no snapshot gravado.
const sanitized = sanitizeSalesFunnelSnapshot({
  ...SALES_FUNNEL_INITIAL_SNAPSHOT,
  customerEmail: 'alguem@example.com',
  products: SALES_FUNNEL_INITIAL_SNAPSHOT.products.map((p) => ({ ...p, buyerName: 'Fulano' })),
});
assert.ok(sanitized, 'valid aggregate snapshot passes');
assert.equal(JSON.stringify(sanitized).includes('alguem@example.com'), false);
assert.equal(JSON.stringify(sanitized).includes('Fulano'), false);
assert.equal(sanitizeSalesFunnelSnapshot({ capturedAtIso: 'x' }), null, 'invalid snapshot rejected');
assert.equal(
  sanitizeSalesFunnelSnapshot({
    ...SALES_FUNNEL_INITIAL_SNAPSHOT,
    products: [{ ...SALES_FUNNEL_INITIAL_SNAPSHOT.products[0], funnel: { pageView: -1 } }],
  }),
  null,
  'negative counts rejected',
);

console.log('PASS sales funnel panel: admin-only gate, honest awaiting state, aggregate-only snapshot');
