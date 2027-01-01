/**
 * Funil de vendas (Respostas Prontas + Aventura em Casa) — Painel CEO.
 *
 * Somente leitura agregada: eventos do pixel MillionsNest-Pixel (Meta),
 * pedidos da Cakto e Views de Reels do Instagram. Nenhum dado pessoal de
 * cliente entra neste contrato — a validação abaixo é uma whitelist que
 * descarta qualquer campo fora do agregado.
 *
 * Fonte de dados: snapshot gravado no servidor (Firestore, via Admin SDK,
 * coleção `sales_funnel_snapshots`). A leitura ao vivo no Meta/Cakto exige
 * credenciais no servidor do Hub que ainda não existem
 * (META_ACCESS_TOKEN, META_PIXEL_DATASET_ID, CAKTO_API_KEY); enquanto isso
 * o endpoint de atualização responde o estado honesto
 * `awaiting_connection` com os nomes que faltam, sem inventar número e
 * sem expor valor de segredo. O snapshot inicial é a leitura real de
 * 01/01/2027 (~01:26 America/Sao_Paulo): os dois produtos com zero
 * eventos/pedidos e o histórico Lumévia/loja antiga separado.
 */

export type SalesFunnelPageKind = 'Venda' | 'Amostra' | 'Guias' | 'Pagamento';

export interface SalesFunnelPage {
  label: string;
  market: string;
  kind: SalesFunnelPageKind;
  url?: string;
  visits: number;
  interest: number;
  clicks: number;
  payment: number;
}

export interface SalesFunnelProduct {
  id: string;
  name: string;
  priceLabel: string;
  funnel: {
    pageView: number;
    viewContent: number;
    initiateCheckout: number;
    purchaseApproved: number;
    waitingPayment: number;
    canceledOrRefunded: number;
  };
  note: string;
  pages: SalesFunnelPage[];
}

export interface SalesFunnelSnapshot {
  capturedAtIso: string;
  capturedAtLabel: string;
  products: SalesFunnelProduct[];
  cakto: {
    totalOrders: number;
    paid: number;
    waitingPayment: number;
    refused: number;
    canceled: number;
    refunded: number;
    chargeback: number;
    activeProducts: number;
    note: string;
  };
  metaHistory: {
    datasetLabel: string;
    createdLabel: string;
    lastEventLabel: string;
    last7Days: SalesFunnelWindow;
    last28Days: SalesFunnelWindow;
    hosts: Array<{ host: string; label: string; detail: string }>;
  };
  pages: { count: number; eventsDetail: string; videoDetail: string };
  limits: string[];
  videos: {
    readLabel: string;
    periodLabel: string;
    accounts: Array<{
      handle: string;
      productLabel: string;
      status: string;
      note: string;
      reels: Array<{ views: number; dateLabel: string; url: string }>;
    }>;
  };
}

export interface SalesFunnelWindow {
  label: string;
  pageView: number;
  viewContent: number;
  contact: number;
  initiateCheckout: number;
  purchase: number;
  detail: string;
}

/** Variáveis de servidor necessárias para a leitura ao vivo (só nomes). */
export const SALES_FUNNEL_REQUIRED_ENV = [
  'META_ACCESS_TOKEN',
  'META_PIXEL_DATASET_ID',
  'CAKTO_API_KEY',
] as const;

export function salesFunnelConnectionStatus(env: NodeJS.ProcessEnv = process.env) {
  const missing = SALES_FUNNEL_REQUIRED_ENV.filter((name) => !env[name]?.trim());
  return {
    live: missing.length === 0,
    status: missing.length === 0 ? ('connected' as const) : ('awaiting_connection' as const),
    missing: [...missing],
  };
}

const zeroPage = (
  label: string,
  market: string,
  kind: SalesFunnelPageKind,
  url?: string,
): SalesFunnelPage => ({
  label,
  market,
  kind,
  ...(url ? { url } : {}),
  visits: 0,
  interest: 0,
  clicks: 0,
  payment: 0,
});

/**
 * Catálogo verificado de páginas (endereços conferidos nos registros de
 * Daniel e nas páginas publicadas). Contagens vêm do snapshot; o catálogo
 * só garante que toda página apareça, agrupada por tipo.
 */
export const SALES_FUNNEL_CATALOG: Record<string, SalesFunnelPage[]> = {
  'respostas-prontas': [
    zeroPage('Página de venda', 'Brasil', 'Venda', 'https://millionsnest.com/respostas-prontas/'),
    zeroPage('Página de venda', 'Portugal', 'Venda', 'https://millionsnest.com/respostas-prontas/pt/'),
    zeroPage('Página de venda', 'Espanha', 'Venda', 'https://millionsnest.com/respuestas-listas/es/'),
    zeroPage('Página de venda', 'México', 'Venda', 'https://millionsnest.com/respuestas-listas/mx/'),
    zeroPage('Página de venda', 'América Latina', 'Venda', 'https://millionsnest.com/respuestas-listas/latam/'),
    zeroPage('Página de venda', 'Estados Unidos', 'Venda', 'https://millionsnest.com/ready-replies/'),
    zeroPage('Amostra grátis', 'Brasil', 'Amostra', 'https://millionsnest.com/respostas-prontas/amostra.html'),
    zeroPage('Pagamento na Cakto', 'Brasil', 'Pagamento', 'https://pay.cakto.com.br/k5zfhkv'),
    zeroPage('Pagamento na Cakto', 'Portugal', 'Pagamento', 'https://pay.cakto.com.br/3ejqpgi'),
    zeroPage('Pagamento na Cakto', 'Espanha', 'Pagamento', 'https://pay.cakto.com.br/mzb57km'),
    zeroPage('Pagamento na Cakto', 'México', 'Pagamento', 'https://pay.cakto.com.br/rpnbus7'),
    zeroPage('Pagamento na Cakto', 'América Latina', 'Pagamento', 'https://pay.cakto.com.br/cdqdv24'),
    zeroPage('Pagamento na Cakto', 'Estados Unidos', 'Pagamento', 'https://pay.cakto.com.br/337sywx'),
  ],
  'aventura-em-casa': [
    zeroPage('Página de venda', 'Brasil', 'Venda', 'https://www.millionsnest.com/aventura-em-casa/'),
    zeroPage('Amostra grátis', 'Brasil', 'Amostra', 'https://www.millionsnest.com/aventura-em-casa/amostra/'),
    zeroPage('Guias para pais', 'Brasil', 'Guias', 'https://www.millionsnest.com/aventura-em-casa/guias/'),
    zeroPage('Pagamento na Cakto', 'Português (Brasil)', 'Pagamento', 'https://pay.cakto.com.br/wsfweke'),
    zeroPage('Pagamento na Cakto', 'Português (Portugal)', 'Pagamento', 'https://pay.cakto.com.br/3bkwznc'),
    zeroPage('Pagamento na Cakto', 'Espanhol', 'Pagamento', 'https://pay.cakto.com.br/izmncp8'),
    zeroPage('Pagamento na Cakto', 'Inglês', 'Pagamento', 'https://pay.cakto.com.br/shgtuey'),
  ],
};

const zeroFunnel = () => ({
  pageView: 0,
  viewContent: 0,
  initiateCheckout: 0,
  purchaseApproved: 0,
  waitingPayment: 0,
  canceledOrRefunded: 0,
});

/** Leitura real de 01/01/2027 ~01:26 (Meta + Cakto + Instagram). */
export const SALES_FUNNEL_INITIAL_SNAPSHOT: SalesFunnelSnapshot = {
  capturedAtIso: '2027-01-01T01:26:00-03:00',
  capturedAtLabel: '01/01/2027, por volta das 01:26 (horário de Brasília)',
  products: [
    {
      id: 'respostas-prontas',
      name: 'Respostas Prontas',
      priceLabel: 'Brasil R$ 37, bump R$ 14,90, mais mercados internacionais',
      funnel: zeroFunnel(),
      note: 'Pixel publicado na noite de 31/12/2026 nas páginas de venda, amostra e guias. Nenhum evento registrado ainda nesta leitura.',
      pages: SALES_FUNNEL_CATALOG['respostas-prontas'],
    },
    {
      id: 'aventura-em-casa',
      name: 'Aventura em Casa',
      priceLabel: 'Brasil R$ 47, bump R$ 19,90, mais idiomas internacionais',
      funnel: zeroFunnel(),
      note: 'Pixel publicado na noite de 31/12/2026 nas páginas de venda, amostra e guias. Nenhum evento registrado ainda nesta leitura.',
      pages: SALES_FUNNEL_CATALOG['aventura-em-casa'],
    },
  ],
  cakto: {
    totalOrders: 0,
    paid: 0,
    waitingPayment: 0,
    refused: 0,
    canceled: 0,
    refunded: 0,
    chargeback: 0,
    activeProducts: 20,
    note: 'Nenhum pedido na conta inteira ainda, em reais nem em dólar. Os 20 produtos estão ativos e no ar; só falta o primeiro pedido ser criado.',
  },
  metaHistory: {
    datasetLabel: 'MillionsNest-Pixel (1145149864797117), ativo',
    createdLabel: 'Criado em 11/12/2026',
    lastEventLabel: 'Último disparo (navegador e servidor): 27/12/2026, por volta das 22:59',
    last7Days: {
      label: 'Últimos 7 dias (25/12/2026 a 01/01/2027)',
      pageView: 4,
      viewContent: 0,
      contact: 0,
      initiateCheckout: 0,
      purchase: 0,
      detail:
        'As 4 visitas são da Lumévia (lumevia.millionsnest.com): 2 em 25/12 e 2 em 27/12. Nada do Respostas Prontas nem da Aventura em Casa.',
    },
    last28Days: {
      label: 'Janela de 28 dias (04/12/2026 a 01/01/2027)',
      pageView: 103,
      viewContent: 29,
      contact: 6,
      initiateCheckout: 0,
      purchase: 0,
      detail:
        'As 29 visualizações de oferta são todas da loja antiga (shop.millionsnest.com). A quebra por endereço pode não fechar com o total, porque parte dos eventos não traz endereço aproveitável.',
    },
    hosts: [
      {
        host: 'millionsnest.com',
        label: 'Respostas Prontas e Aventura em Casa',
        detail:
          'Nenhum evento ainda. O pixel das 25 páginas foi publicado na noite de 31/12/2026 e ainda não gerou evento visível nesta leitura.',
      },
      {
        host: 'Checkout da Cakto',
        label: 'Página de pagamento',
        detail: 'Nenhum evento ainda de início de checkout nem de compra vindos do checkout.',
      },
      {
        host: 'lumevia.millionsnest.com',
        label: 'Histórico, outro produto',
        detail: '4 visitas nos últimos 7 dias (2 em 25/12, 2 em 27/12). Não é dos dois produtos desta seção.',
      },
      {
        host: 'shop.millionsnest.com',
        label: 'Histórico, loja antiga',
        detail: '29 visualizações de oferta na janela de 28 dias. Não é dos dois produtos desta seção.',
      },
    ],
  },
  pages: {
    count: 25,
    eventsDetail:
      'Nas 25 páginas o pixel marca visita sempre; visualização da oferta nas páginas de venda e amostra, identificando produto e mercado; e clique para o checkout quando a pessoa toca num link de pagamento da Cakto.',
    videoDetail:
      'Ainda não medido no site: não há vídeo em nenhuma das 25 páginas de venda hoje, então não existe evento de vídeo para contar. Os vídeos do Instagram aparecem em aba própria, de fonte separada.',
  },
  limits: [
    'O pixel conta eventos, não identifica pessoas. Dá para saber quantos eventos houve em cada etapa, nunca quem foi, individualmente.',
    'O Meta consulta no máximo 28 dias por vez e agrega por evento e por endereço da página. Ele não separa produto dentro do checkout, não mostra visitantes únicos nem valor ou receita.',
    'A Cakto só enxerga quem gerou pedido. Quem abre o checkout e sai sem gerar pedido não aparece lá; esse passo quem mede é o clique no pixel.',
    'Pedidos em reais e em dólar são consultas separadas na Cakto e nunca são somados como se fossem a mesma moeda.',
    'Compra só conta quando aprovada. Pix gerado e não pago fica em aguardando pagamento, nunca como venda.',
    'Vídeo do Instagram é fonte separada do pixel do site: Views contam reprodução/exibição no Instagram e não dizem quem entrou na página depois.',
  ],
  videos: {
    readLabel: 'Lido em 01/01/2027',
    periodLabel: 'Reels de 01 a 31/12/2026 · Views = vezes que o vídeo foi reproduzido ou exibido',
    accounts: [
      {
        handle: '@respostasprontas.whats',
        productLabel: 'Respostas Prontas',
        status: 'Primeiros vídeos a caminho',
        note: 'Conta nova, ainda sem Reel publicado nesta leitura.',
        reels: [],
      },
      {
        handle: '@aventuraemcasa.app',
        productLabel: 'Aventura em Casa',
        status: 'Primeiros vídeos a caminho',
        note: 'Conta nova, ainda sem Reel publicado nesta leitura.',
        reels: [],
      },
      {
        handle: '@musicscaleapp',
        productLabel: 'MusicScale',
        status: '3 Reels recentes',
        note: 'Vídeos mais recentes do período.',
        reels: [
          { views: 318, dateLabel: '28/12', url: 'https://www.instagram.com/reel/DhgoeH8vqFx/' },
          { views: 228, dateLabel: '29/12', url: 'https://www.instagram.com/reel/DhjNUduPX7Y/' },
          { views: 136, dateLabel: '31/12', url: 'https://www.instagram.com/reel/DhnqfdcO8u7/' },
        ],
      },
      {
        handle: '@lumeviastudio',
        productLabel: 'Lumévia Studio',
        status: '9 Reels no período',
        note: 'Os 4 mais vistos do período.',
        reels: [
          { views: 153, dateLabel: 'Mais visto', url: 'https://www.instagram.com/reel/DhFhvqTud6g/' },
          { views: 142, dateLabel: '2º mais visto', url: 'https://www.instagram.com/reel/DhVP2bFukX7/' },
          { views: 139, dateLabel: '3º mais visto', url: 'https://www.instagram.com/reel/Dgvj2pThAMJ/' },
          { views: 128, dateLabel: '4º mais visto', url: 'https://www.instagram.com/reel/Dg0p6MiBLce/' },
        ],
      },
    ],
  },
};

/** Completa páginas do catálogo que o snapshot não trouxer (contagem zero). */
export function withSalesFunnelCatalog(snapshot: SalesFunnelSnapshot): SalesFunnelSnapshot {
  return {
    ...snapshot,
    products: snapshot.products.map((product) => {
      const catalog = SALES_FUNNEL_CATALOG[product.id];
      if (!catalog) return product;
      const byKey = new Map(
        (product.pages || []).map((page) => [`${page.kind}|${page.market}|${page.url || ''}`, page]),
      );
      return {
        ...product,
        pages: catalog.map((page) => byKey.get(`${page.kind}|${page.market}|${page.url || ''}`) || page),
      };
    }),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const count = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100_000_000
    ? value
    : null;

const text = (value: unknown, max = 600): string | null =>
  typeof value === 'string' && value.length <= max ? value : null;

const httpsUrl = (value: unknown): string | null => {
  const url = text(value, 500);
  return url && /^https:\/\/[^\s]+$/.test(url) ? url : null;
};

/**
 * Valida um snapshot recebido por whitelist: só agregado conhecido passa.
 * Qualquer campo pessoal/extra é descartado; estrutura inválida retorna null.
 */
export function sanitizeSalesFunnelSnapshot(input: unknown): SalesFunnelSnapshot | null {
  if (!isRecord(input)) return null;
  const capturedAtIso = text(input.capturedAtIso, 64);
  const capturedAtLabel = text(input.capturedAtLabel, 200);
  if (!capturedAtIso || !capturedAtLabel || Number.isNaN(Date.parse(capturedAtIso))) return null;
  if (!Array.isArray(input.products) || input.products.length < 1 || input.products.length > 8) return null;

  const products: SalesFunnelProduct[] = [];
  for (const raw of input.products) {
    if (!isRecord(raw) || !isRecord(raw.funnel)) return null;
    const id = text(raw.id, 80);
    const name = text(raw.name, 120);
    const priceLabel = text(raw.priceLabel, 300);
    const note = text(raw.note, 1000);
    if (!id || !name || priceLabel === null || note === null) return null;
    const funnelKeys = [
      'pageView',
      'viewContent',
      'initiateCheckout',
      'purchaseApproved',
      'waitingPayment',
      'canceledOrRefunded',
    ] as const;
    const funnel = {} as SalesFunnelProduct['funnel'];
    for (const key of funnelKeys) {
      const value = count(raw.funnel[key]);
      if (value === null) return null;
      funnel[key] = value;
    }
    const pages: SalesFunnelPage[] = [];
    if (raw.pages !== undefined) {
      if (!Array.isArray(raw.pages) || raw.pages.length > 64) return null;
      for (const rawPage of raw.pages) {
        if (!isRecord(rawPage)) return null;
        const label = text(rawPage.label, 160);
        const market = text(rawPage.market, 120);
        const kind = rawPage.kind;
        if (!label || !market || !['Venda', 'Amostra', 'Guias', 'Pagamento'].includes(kind as string)) {
          return null;
        }
        const visits = count(rawPage.visits);
        const interest = count(rawPage.interest);
        const clicks = count(rawPage.clicks);
        const payment = count(rawPage.payment);
        if (visits === null || interest === null || clicks === null || payment === null) return null;
        const url = rawPage.url === undefined ? undefined : httpsUrl(rawPage.url);
        if (rawPage.url !== undefined && !url) return null;
        pages.push({
          label,
          market,
          kind: kind as SalesFunnelPageKind,
          ...(url ? { url } : {}),
          visits,
          interest,
          clicks,
          payment,
        });
      }
    }
    products.push({ id, name, priceLabel, funnel, note, pages });
  }

  if (!isRecord(input.cakto)) return null;
  const caktoKeys = [
    'totalOrders',
    'paid',
    'waitingPayment',
    'refused',
    'canceled',
    'refunded',
    'chargeback',
    'activeProducts',
  ] as const;
  const cakto = {} as SalesFunnelSnapshot['cakto'];
  for (const key of caktoKeys) {
    const value = count(input.cakto[key]);
    if (value === null) return null;
    cakto[key] = value;
  }
  const caktoNote = text(input.cakto.note, 1000);
  if (caktoNote === null) return null;
  cakto.note = caktoNote;

  // Histórico/limites/vídeos: reaproveita o inicial quando não vierem
  // válidos, para uma leitura nova nunca apagar o contexto honesto.
  const fallback = SALES_FUNNEL_INITIAL_SNAPSHOT;
  const snapshot: SalesFunnelSnapshot = {
    capturedAtIso,
    capturedAtLabel,
    products,
    cakto,
    metaHistory: isRecord(input.metaHistory)
      ? (sanitizeHistory(input.metaHistory) ?? fallback.metaHistory)
      : fallback.metaHistory,
    pages: isRecord(input.pages)
      ? (sanitizePages(input.pages) ?? fallback.pages)
      : fallback.pages,
    limits:
      Array.isArray(input.limits) &&
      input.limits.length > 0 &&
      input.limits.length <= 20 &&
      input.limits.every((item) => text(item, 1000) !== null)
        ? (input.limits as string[])
        : fallback.limits,
    videos: isRecord(input.videos)
      ? (sanitizeVideos(input.videos) ?? fallback.videos)
      : fallback.videos,
  };
  return withSalesFunnelCatalog(snapshot);
}

function sanitizeWindow(raw: unknown): SalesFunnelWindow | null {
  if (!isRecord(raw)) return null;
  const label = text(raw.label, 200);
  const detail = text(raw.detail, 1000);
  if (!label || detail === null) return null;
  const keys = ['pageView', 'viewContent', 'contact', 'initiateCheckout', 'purchase'] as const;
  const window = { label, detail } as SalesFunnelWindow;
  for (const key of keys) {
    const value = count(raw[key]);
    if (value === null) return null;
    window[key] = value;
  }
  return window;
}

function sanitizeHistory(raw: Record<string, unknown>): SalesFunnelSnapshot['metaHistory'] | null {
  const datasetLabel = text(raw.datasetLabel, 300);
  const createdLabel = text(raw.createdLabel, 200);
  const lastEventLabel = text(raw.lastEventLabel, 300);
  const last7Days = sanitizeWindow(raw.last7Days);
  const last28Days = sanitizeWindow(raw.last28Days);
  if (!datasetLabel || !createdLabel || !lastEventLabel || !last7Days || !last28Days) return null;
  if (!Array.isArray(raw.hosts) || raw.hosts.length > 12) return null;
  const hosts: SalesFunnelSnapshot['metaHistory']['hosts'] = [];
  for (const rawHost of raw.hosts) {
    if (!isRecord(rawHost)) return null;
    const host = text(rawHost.host, 200);
    const label = text(rawHost.label, 200);
    const detail = text(rawHost.detail, 1000);
    if (!host || !label || detail === null) return null;
    hosts.push({ host, label, detail });
  }
  return { datasetLabel, createdLabel, lastEventLabel, last7Days, last28Days, hosts };
}

function sanitizePages(raw: Record<string, unknown>): SalesFunnelSnapshot['pages'] | null {
  const countValue = count(raw.count);
  const eventsDetail = text(raw.eventsDetail, 1000);
  const videoDetail = text(raw.videoDetail, 1000);
  if (countValue === null || eventsDetail === null || videoDetail === null) return null;
  return { count: countValue, eventsDetail, videoDetail };
}

function sanitizeVideos(raw: Record<string, unknown>): SalesFunnelSnapshot['videos'] | null {
  const readLabel = text(raw.readLabel, 200);
  const periodLabel = text(raw.periodLabel, 400);
  if (!readLabel || !periodLabel || !Array.isArray(raw.accounts) || raw.accounts.length > 12) return null;
  const accounts: SalesFunnelSnapshot['videos']['accounts'] = [];
  for (const rawAccount of raw.accounts) {
    if (!isRecord(rawAccount) || !Array.isArray(rawAccount.reels) || rawAccount.reels.length > 30) return null;
    const handle = text(rawAccount.handle, 120);
    const productLabel = text(rawAccount.productLabel, 120);
    const status = text(rawAccount.status, 200);
    const note = text(rawAccount.note, 600);
    if (!handle || !productLabel || !status || note === null) return null;
    const reels: Array<{ views: number; dateLabel: string; url: string }> = [];
    for (const rawReel of rawAccount.reels) {
      if (!isRecord(rawReel)) return null;
      const views = count(rawReel.views);
      const dateLabel = text(rawReel.dateLabel, 80);
      const url = httpsUrl(rawReel.url);
      if (views === null || !dateLabel || !url) return null;
      reels.push({ views, dateLabel, url });
    }
    accounts.push({ handle, productLabel, status, note, reels });
  }
  return { readLabel, periodLabel, accounts };
}
