import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Loader2, Play, RefreshCw } from 'lucide-react';

/**
 * Funil de vendas — Respostas Prontas + Aventura em Casa (Painel CEO).
 *
 * Somente admin global/CEO: a página que hospeda (EcosystemAdmin) já
 * redireciona quem não é global, e a autoridade real é o servidor
 * (`/api/admin/analytics/sales-funnel` exige token Firebase + papel
 * global conferido em users/{uid}). Forçar a UI não lê nada: o servidor
 * responde 401/403. Nenhuma credencial Meta/Cakto chega ao navegador;
 * os números são agregados (eventos/pedidos), sem dado pessoal.
 */

type AdminUserLike = {
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
};

type PageKind = 'Venda' | 'Amostra' | 'Guias' | 'Pagamento';

interface FunnelPage {
  label: string;
  market: string;
  kind: PageKind;
  url?: string;
  visits: number;
  interest: number;
  clicks: number;
  payment: number;
}

interface FunnelProduct {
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
  pages: FunnelPage[];
}

interface SalesFunnelSnapshot {
  capturedAtIso: string;
  capturedAtLabel: string;
  products: FunnelProduct[];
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
    last7Days: FunnelWindow;
    last28Days: FunnelWindow;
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

interface FunnelWindow {
  label: string;
  pageView: number;
  viewContent: number;
  contact: number;
  initiateCheckout: number;
  purchase: number;
  detail: string;
}

interface SalesFunnelPayload {
  snapshot: SalesFunnelSnapshot;
  source: string;
  connection: { live: boolean; status: string; missing: string[] };
  refreshed?: boolean;
  detail?: string;
}

const fmt = (n: number) => n.toLocaleString('pt-BR');

const PRODUCT_THEMES: Record<string, { stages: string[]; glow: string; badge: string }> = {
  'respostas-prontas': {
    stages: ['#22d3ee', '#818cf8', '#c084fc', '#e879f9'],
    glow: 'linear-gradient(90deg,#22d3ee,#818cf8,#e879f9)',
    badge: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200',
  },
  'aventura-em-casa': {
    stages: ['#2dd4bf', '#34d399', '#a3e635', '#fbbf24'],
    glow: 'linear-gradient(90deg,#2dd4bf,#34d399,#fbbf24)',
    badge: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
  },
};
const FALLBACK_THEME = PRODUCT_THEMES['respostas-prontas'];

const PAGE_GROUPS: PageKind[] = ['Venda', 'Amostra', 'Guias', 'Pagamento'];

function conversion(from: number, to: number): string | null {
  if (from <= 0) return null;
  return `${((to / from) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

type TabId = 'overview' | 'respostas-prontas' | 'aventura-em-casa' | 'videos';

export function SalesFunnelPanel({ user }: { user: AdminUserLike | null }) {
  const [data, setData] = useState<SalesFunnelPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<TabId>('overview');

  const request = useCallback(
    async (path: string, method: 'GET' | 'POST') => {
      if (!user) throw new Error('Sessão não encontrada.');
      const token = await user.getIdToken();
      const response = await fetch(path, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(
          response.status === 403
            ? 'Acesso restrito ao administrador global/CEO.'
            : body.error || 'Não foi possível carregar o funil de vendas.',
        );
      }
      return (await response.json()) as SalesFunnelPayload;
    },
    [user],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await request('/api/admin/analytics/sales-funnel', 'GET'));
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar o funil de vendas.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setNotice('');
    setError('');
    try {
      const payload = await request('/api/admin/analytics/sales-funnel/refresh', 'POST');
      setData(payload);
      setNotice(
        payload.detail ||
          'Aguardando conexão Meta/Cakto no servidor. A última leitura continua valendo.',
      );
    } catch (err: any) {
      setError(err?.message || 'Não foi possível atualizar agora.');
    } finally {
      setRefreshing(false);
    }
  }, [request]);

  const snapshot = data?.snapshot;
  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'overview', label: 'Visão geral' },
    { id: 'respostas-prontas', label: 'Respostas Prontas' },
    { id: 'aventura-em-casa', label: 'Aventura em Casa' },
    { id: 'videos', label: 'Vídeos' },
  ];

  return (
    <section className="rounded-3xl border border-white/10 bg-[#080B11] p-5 md:p-7">
      <div className="flex flex-col gap-5 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6EAFFF]">
            Painel CEO · somente admin global
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-white">
            Funil de vendas
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#8C97A7]">
            Quantos entraram, viram a oferta, clicaram para comprar, chegaram
            no pagamento e pagaram — Respostas Prontas e Aventura em Casa, por
            produto e por página. O pixel conta eventos, não identifica pessoas.
          </p>
          {snapshot && (
            <p className="mt-3 text-sm text-[#8C97A7]">
              Última leitura:{' '}
              <strong className="font-semibold text-white">{snapshot.capturedAtLabel}</strong>
              {' · '}Meta = visitas e cliques · Cakto = pedidos · Instagram = vídeos
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading || refreshing}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-50"
        >
          {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Atualizar agora
        </button>
      </div>

      {data && !data.connection.live && (
        <div className="mt-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 text-sm leading-relaxed text-amber-100">
          <strong className="font-semibold">Aguardando conexão Meta/Cakto no servidor.</strong>{' '}
          Os números abaixo são a última leitura real gravada
          {snapshot ? ` (${snapshot.capturedAtLabel})` : ''}. Para a leitura ao
          vivo faltam no servidor do Hub:{' '}
          <span className="font-mono text-[13px]">{data.connection.missing.join(', ')}</span>.
        </div>
      )}
      {notice && (
        <p role="status" className="mt-4 text-sm leading-relaxed text-[#A0A7B5]">
          {notice}
        </p>
      )}

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Funil de vendas">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
              tab === item.id
                ? 'bg-[#2B85EB]/15 text-[#6EAFFF]'
                : 'text-[#A0A7B5] hover:bg-white/5 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && (
        <p className="flex items-center gap-2 py-14 text-sm text-[#8C97A7]">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando a última leitura…
        </p>
      )}
      {!loading && error && (
        <div className="mt-6 rounded-2xl border border-red-400/25 bg-red-400/10 p-4 text-sm text-red-100">
          {error}
        </div>
      )}

      {!loading && !error && snapshot && tab === 'overview' && (
        <Overview snapshot={snapshot} onOpenProduct={(id) => setTab(id as TabId)} />
      )}
      {!loading && !error && snapshot && (tab === 'respostas-prontas' || tab === 'aventura-em-casa') && (
        <ProductDetail
          product={snapshot.products.find((p) => p.id === tab) || snapshot.products[0]}
        />
      )}
      {!loading && !error && snapshot && tab === 'videos' && <Videos snapshot={snapshot} />}
    </section>
  );
}

function Overview({
  snapshot,
  onOpenProduct,
}: {
  snapshot: SalesFunnelSnapshot;
  onOpenProduct: (id: string) => void;
}) {
  const allZero = snapshot.products.every(
    (p) =>
      p.funnel.pageView === 0 &&
      p.funnel.viewContent === 0 &&
      p.funnel.initiateCheckout === 0 &&
      p.funnel.purchaseApproved === 0,
  );
  return (
    <div className="mt-6 space-y-8">
      {allZero && (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
          <div
            aria-hidden="true"
            className="h-1"
            style={{ background: 'linear-gradient(90deg,#22d3ee,#818cf8,#e879f9,#fbbf24)' }}
          />
          <div className="p-5">
            <h3 className="text-base font-semibold text-white">
              Pixel no ar, aguardando as primeiras visitas
            </h3>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#8C97A7]">
              O pixel entrou nas {fmt(snapshot.pages.count)} páginas na noite de
              31/12/2026 e ainda não registrou evento dos dois produtos. Na Cakto
              também não há pedido ainda. Os zeros são o retrato real desta leitura.
            </p>
          </div>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {snapshot.products.map((product) => (
          <div key={product.id}>
            <ProductFunnelCard product={product} onOpen={() => onOpenProduct(product.id)} />
          </div>
        ))}
      </div>

      <div>
        <h3 className="text-lg font-semibold text-white">Pedidos na Cakto</h3>
        <p className="mt-1 text-sm text-[#8C97A7]">
          Conta inteira, todos os produtos e idiomas. Fonte: Cakto.
        </p>
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-5xl font-extrabold leading-none text-white">
              {fmt(snapshot.cakto.totalOrders)}
            </span>
            <span className="text-sm text-[#8C97A7]">
              pedidos · {fmt(snapshot.cakto.activeProducts)} produtos ativos no ar
            </span>
          </div>
          <dl className="mt-6 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-6">
            <Stat label="Pagos" value={snapshot.cakto.paid} tone="#34d399" />
            <Stat label="Aguardando" value={snapshot.cakto.waitingPayment} tone="#fbbf24" />
            <Stat label="Recusados" value={snapshot.cakto.refused} />
            <Stat label="Cancelados" value={snapshot.cakto.canceled} />
            <Stat label="Reembolsos" value={snapshot.cakto.refunded} />
            <Stat label="Chargeback" value={snapshot.cakto.chargeback} />
          </dl>
          <p className="mt-5 text-sm leading-relaxed text-[#8C97A7]">{snapshot.cakto.note}</p>
        </div>
      </div>

      <History snapshot={snapshot} />
    </div>
  );
}

function ProductFunnelCard({
  product,
  onOpen,
}: {
  product: FunnelProduct;
  onOpen?: () => void;
}) {
  const theme = PRODUCT_THEMES[product.id] ?? FALLBACK_THEME;
  const arrived =
    product.funnel.purchaseApproved +
    product.funnel.waitingPayment +
    product.funnel.canceledOrRefunded;
  const stages = [
    { label: 'Entrou na página', tech: 'PageView · Meta', value: product.funnel.pageView },
    { label: 'Viu a oferta', tech: 'ViewContent · Meta', value: product.funnel.viewContent },
    { label: 'Clicou para comprar', tech: 'InitiateCheckout · Meta', value: product.funnel.initiateCheckout },
    { label: 'Chegou no pagamento', tech: 'Pedido gerado · Cakto', value: arrived },
  ];
  const max = Math.max(...stages.map((s) => s.value), 0);
  const salePage = product.pages.find((p) => p.kind === 'Venda' && p.market === 'Brasil');

  return (
    <article className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <div aria-hidden="true" className="h-1.5" style={{ background: theme.glow }} />
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold leading-tight text-white">{product.name}</h3>
            <p className="mt-1 text-sm text-[#8C97A7]">{product.priceLabel}</p>
          </div>
          {salePage?.url && (
            <a
              href={salePage.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Abrir página <ExternalLink className="h-4 w-4 opacity-70" />
            </a>
          )}
        </div>

        <ol className="mt-6">
          {stages.map((stage, i) => {
            const prev = stages[i - 1];
            const rate = prev ? conversion(prev.value, stage.value) : null;
            const color = theme.stages[i] ?? '#2B85EB';
            const width = max > 0 ? Math.max((stage.value / max) * 100, stage.value > 0 ? 5 : 0) : 0;
            return (
              <li key={stage.label}>
                {prev && (
                  <div className="flex items-center gap-2.5 py-1.5 pl-1">
                    <span aria-hidden="true" className="text-xs text-[#8C97A7]">↓</span>
                    <span className="text-sm text-[#8C97A7]">
                      {rate ? (
                        <>
                          <strong className="font-bold text-white">{rate}</strong> seguiram para
                          esta etapa
                        </>
                      ) : (
                        'conversão: —'
                      )}
                    </span>
                  </div>
                )}
                <div className="flex items-end justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-base font-bold leading-snug text-white">{stage.label}</p>
                    <p className="text-sm text-[#8C97A7]">{stage.tech}</p>
                  </div>
                  <span className="text-4xl font-extrabold leading-none" style={{ color }}>
                    {fmt(stage.value)}
                  </span>
                </div>
                <div aria-hidden="true" className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{ width: `${width}%`, background: color }}
                  />
                </div>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 grid grid-cols-3 gap-2.5">
          <Outcome label="Pagou" detail="Compra aprovada" value={product.funnel.purchaseApproved} tone="#34d399" />
          <Outcome label="Aguardando" detail="Pix não pago" value={product.funnel.waitingPayment} tone="#fbbf24" />
          <Outcome label="Cancelou" detail="Ou reembolso" value={product.funnel.canceledOrRefunded} tone="#f87171" />
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#8C97A7]">
          Resultado dos pedidos · fonte Cakto. Quem só abre o pagamento e sai sem
          gerar pedido aparece no clique, não aqui.
        </p>

        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            className="mt-5 min-h-12 w-full rounded-full border border-white/10 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            Ver páginas de {product.name} por mercado
          </button>
        )}
      </div>
    </article>
  );
}

function ProductDetail({ product }: { product: FunnelProduct }) {
  const markets = useMemo(
    () => [...new Set(product.pages.map((p) => p.market))],
    [product],
  );
  const [market, setMarket] = useState<string>('Todos');
  const visible = product.pages.filter((p) => market === 'Todos' || p.market === market);
  const theme = PRODUCT_THEMES[product.id] ?? FALLBACK_THEME;

  return (
    <div className="mt-6 space-y-8">
      <div className="max-w-2xl">
        <ProductFunnelCard product={product} />
      </div>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-white">Páginas de {product.name}</h3>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#8C97A7]">
              Visitas, interesse e clique vêm do pixel (Meta); pagamento, dos
              pedidos gerados (Cakto). {product.note}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-[#A0A7B5]">
            Mercado
            <select
              value={market}
              onChange={(event) => setMarket(event.target.value)}
              className="min-h-11 rounded-full border border-white/10 bg-[#0B0F19] px-4 text-sm font-semibold text-white"
            >
              <option value="Todos">Todos</option>
              {markets.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>

        {PAGE_GROUPS.map((group) => {
          const pages = visible.filter((p) => p.kind === group);
          if (pages.length === 0) return null;
          return (
            <div key={group} className="mt-7">
              <h4 className="text-sm font-bold uppercase tracking-[0.14em] text-[#8C97A7]">
                {group}
              </h4>
              <div className="mt-3 grid items-start gap-4 sm:grid-cols-2">
                {pages.map((page) => (
                  <article
                    key={`${page.kind}-${page.market}-${page.url || page.label}`}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                  >
                    <div className="flex flex-wrap gap-2">
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${theme.badge}`}>
                        {product.name}
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-[#A0A7B5]">
                        {page.market}
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-[#A0A7B5]">
                        {page.kind}
                      </span>
                    </div>
                    <h5 className="mt-3 text-base font-bold leading-snug text-white">
                      {product.name} — {page.kind} {page.market}
                    </h5>
                    <p className="mt-0.5 text-sm text-[#8C97A7]">{page.label}</p>
                    {page.url && (
                      <p className="mt-2 break-all font-mono text-[13px] leading-relaxed text-[#6EAFFF]">
                        {page.url}
                      </p>
                    )}
                    <dl className="mt-4 grid grid-cols-4 gap-2">
                      <PageStat label="Visitas" value={page.visits} />
                      <PageStat label="Interesse" value={page.interest} />
                      <PageStat label="Clique" value={page.clicks} />
                      <PageStat label="Pagamento" value={page.payment} />
                    </dl>
                    {page.url && (
                      <a
                        href={page.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                        aria-label={`Abrir ${product.name} ${page.kind} ${page.market}`}
                      >
                        Abrir página <ExternalLink className="h-4 w-4 opacity-70" />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </div>
          );
        })}
        {visible.length === 0 && (
          <p className="mt-6 text-sm text-[#8C97A7]">Nenhuma página neste mercado.</p>
        )}
      </div>
    </div>
  );
}

function Videos({ snapshot }: { snapshot: SalesFunnelSnapshot }) {
  const videos = snapshot.videos;
  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold text-white">Vídeos no Instagram</h3>
        <p className="text-sm text-[#8C97A7]">{videos.readLabel}</p>
      </div>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#8C97A7]">
        {videos.periodLabel}. Fonte separada do pixel do site: mostra quem
        assistiu, não quem entrou na página depois. {snapshot.pages.videoDetail}
      </p>
      <div className="mt-5 grid items-start gap-4 sm:grid-cols-2">
        {videos.accounts.map((account) => (
          <article
            key={account.handle}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
          >
            <p className="text-sm font-semibold text-[#6EAFFF]">{account.productLabel}</p>
            <h4 className="mt-1 text-base font-bold leading-snug text-white">{account.handle}</h4>
            <p className="mt-1 text-sm font-semibold text-white">{account.status}</p>
            <p className="mt-0.5 text-sm text-[#8C97A7]">{account.note}</p>
            {account.reels.length > 0 ? (
              <ul className="mt-4 space-y-2">
                {account.reels.map((reel) => (
                  <li key={reel.url}>
                    <a
                      href={reel.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-2.5 transition-colors hover:bg-white/10"
                      aria-label={`Abrir Reel de ${account.handle} com ${fmt(reel.views)} visualizações`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2B85EB] text-white">
                          <Play className="h-3.5 w-3.5 fill-current" />
                        </span>
                        <span>
                          <span className="block text-lg font-extrabold leading-none text-white">
                            {fmt(reel.views)}{' '}
                            <span className="text-sm font-semibold text-[#8C97A7]">Views</span>
                          </span>
                          <span className="mt-0.5 block text-sm text-[#8C97A7]">{reel.dateLabel}</span>
                        </span>
                      </span>
                      <ExternalLink className="h-4 w-4 text-[#8C97A7]" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-white/15 px-4 py-3.5 text-sm leading-relaxed text-[#8C97A7]">
                Sem visualização para mostrar ainda — o primeiro Reel entra aqui
                na próxima leitura.
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

function History({ snapshot }: { snapshot: SalesFunnelSnapshot }) {
  const history = snapshot.metaHistory;
  return (
    <div className="space-y-4">
      <details className="group rounded-2xl border border-white/10 bg-white/[0.03]">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 p-5">
          <span>
            <span className="block text-base font-semibold text-white">
              Histórico antigo do pixel
            </span>
            <span className="mt-0.5 block text-sm text-[#8C97A7]">
              Lumévia e loja antiga — fora do funil dos dois produtos
            </span>
          </span>
          <span aria-hidden="true" className="text-xl text-[#8C97A7] transition-transform group-open:rotate-180">
            ⌄
          </span>
        </summary>
        <div className="space-y-5 px-5 pb-5">
          <p className="text-sm leading-relaxed text-[#8C97A7]">
            {history.datasetLabel}. {history.createdLabel}. {history.lastEventLabel}.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <WindowCard window={history.last7Days} />
            <WindowCard window={history.last28Days} />
          </div>
          <ul className="space-y-3">
            {history.hosts.map((host) => (
              <li key={host.host} className="rounded-2xl bg-white/5 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-bold text-white">{host.host}</span>
                  <span className="text-sm font-semibold text-[#6EAFFF]">{host.label}</span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-[#8C97A7]">{host.detail}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm leading-relaxed text-[#8C97A7]">{snapshot.pages.eventsDetail}</p>
        </div>
      </details>

      <details className="group rounded-2xl border border-white/10 bg-white/[0.03]">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 p-5">
          <span>
            <span className="block text-base font-semibold text-white">
              O que este funil não enxerga
            </span>
            <span className="mt-0.5 block text-sm text-[#8C97A7]">Limites honestos de cada fonte</span>
          </span>
          <span aria-hidden="true" className="text-xl text-[#8C97A7] transition-transform group-open:rotate-180">
            ⌄
          </span>
        </summary>
        <ul className="space-y-3 px-5 pb-5">
          {snapshot.limits.map((limit) => (
            <li key={limit} className="rounded-2xl bg-white/5 p-4 text-sm leading-relaxed text-[#8C97A7]">
              {limit}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function WindowCard({ window: w }: { window: FunnelWindow }) {
  const stats: Array<[string, number]> = [
    ['Visitas', w.pageView],
    ['Viu oferta', w.viewContent],
    ['Contato', w.contact],
    ['Checkout', w.initiateCheckout],
    ['Compra', w.purchase],
  ];
  return (
    <div className="rounded-2xl bg-white/5 p-4">
      <h4 className="text-sm font-bold text-white">{w.label}</h4>
      <dl className="mt-4 grid grid-cols-5 gap-x-2">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dd className="text-2xl font-extrabold leading-none text-white">{fmt(value)}</dd>
            <dt className="mt-1 text-xs leading-snug text-[#8C97A7]">{label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-3.5 text-sm leading-relaxed text-[#8C97A7]">{w.detail}</p>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div>
      <dd className="text-3xl font-extrabold leading-none text-white" style={tone ? { color: tone } : undefined}>
        {fmt(value)}
      </dd>
      <dt className="mt-1 text-sm leading-snug text-[#8C97A7]">{label}</dt>
    </div>
  );
}

function Outcome({
  label,
  detail,
  value,
  tone,
}: {
  label: string;
  detail: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="rounded-2xl bg-white/5 p-3">
      <p className="text-3xl font-extrabold leading-none" style={{ color: tone }}>
        {fmt(value)}
      </p>
      <p className="mt-1.5 whitespace-nowrap text-[13px] font-semibold leading-snug tracking-tight text-white">
        {label}
      </p>
      <p className="text-sm leading-snug text-[#8C97A7]">{detail}</p>
    </div>
  );
}

function PageStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white/5 px-1 py-2 text-center">
      <dd
        className={`block text-xl font-extrabold leading-none ${value > 0 ? 'text-white' : 'text-[#8C97A7]'}`}
      >
        {fmt(value)}
      </dd>
      <dt className="mt-1 block whitespace-nowrap text-[10px] leading-tight tracking-tight text-[#8C97A7]">
        {label}
      </dt>
    </div>
  );
}
