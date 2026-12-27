import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  Link2,
  ListMusic,
  MessageCircle,
  Music2,
  Plus,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { analytics } from '../lib/analytics.js';
import {
  CULTOS,
  CULTOS_CODIGO,
  DICA_TRANSICAO,
  MAX_MUSICAS,
  MOMENTOS,
  SUGESTOES,
  decodificarEstado,
  exibirLinkCompartilhavel,
  faixaQuantidade,
  limparNome,
  listaFormatada,
  mensagemEquipe,
  montarLinkCompartilhavel,
  ordenarPorMomento,
  parseListaColada,
  tempoEstimadoMin,
  type Culto,
  type Momento,
  type MusicaDomingoPronto,
} from '../lib/domingoPronto.js';

const GRADIENTE = 'linear-gradient(90deg,#d946ef,#6366f1,#2563eb,#06b6d4)';
const FOCO =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300';

function registrar(action: string, culto: Culto, quantidade: number) {
  analytics.track('app_usage', {
    app: 'musicscale',
    metadata: {
      action,
      source: 'domingo_pronto',
      culto: CULTOS_CODIGO[culto],
      faixa: faixaQuantidade(quantidade),
    },
  });
}

export function DomingoPronto() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const estadoDoLink = useMemo(
    () => decodificarEstado(new URLSearchParams(search).get('c')),
    [search],
  );

  const [culto, setCulto] = useState<Culto>(estadoDoLink?.culto ?? 'Santa Ceia');
  const [musicas, setMusicas] = useState<MusicaDomingoPronto[]>(
    estadoDoLink?.musicas ?? SUGESTOES['Santa Ceia'],
  );
  const [modo, setModo] = useState<'tenho' | 'sugestoes'>(estadoDoLink ? 'tenho' : 'sugestoes');
  const [gerado, setGerado] = useState(Boolean(estadoDoLink));
  const [listaColada, setListaColada] = useState('');
  const [novaMusica, setNovaMusica] = useState('');
  const [novoMomento, setNovoMomento] = useState<Momento>('Adoração');
  const [aviso, setAviso] = useState<{ texto: string; local: 'lista' | 'geral' | 'resultado' } | null>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);
  const avisoTimer = useRef<number | undefined>(undefined);

  const ordenadas = useMemo(() => ordenarPorMomento(musicas), [musicas]);
  const linkCompartilhavel = useMemo(
    () =>
      typeof window === 'undefined'
        ? ''
        : montarLinkCompartilhavel(window.location.origin, culto, musicas),
    [culto, musicas],
  );

  useEffect(() => {
    registrar('domingo_pronto_view', estadoDoLink?.culto ?? 'Santa Ceia', estadoDoLink?.musicas.length ?? 0);
    // Somente na abertura da página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const tituloAnterior = document.title;
    const langAnterior = document.documentElement.lang;
    document.title = 'Domingo Pronto — monte o louvor do culto grátis | MusicScale';
    document.documentElement.lang = 'pt-BR';

    const descricao =
      'Ferramenta gratuita do MusicScale: cole as músicas, organize a ordem e os momentos do culto e compartilhe com a equipe pelo WhatsApp. Sem cadastro.';
    const canonical = 'https://www.millionsnest.com/musicscale/domingo-pronto';
    const alterados: Array<{ elemento: Element; atributo: string; anterior: string | null }> = [];
    const definirMeta = (seletor: string, atributo: string, valor: string) => {
      const elemento = document.head.querySelector(seletor);
      if (!elemento) return;
      alterados.push({ elemento, atributo, anterior: elemento.getAttribute(atributo) });
      elemento.setAttribute(atributo, valor);
    };
    definirMeta('meta[name="description"]', 'content', descricao);
    definirMeta('meta[property="og:title"]', 'content', 'Domingo Pronto — seu culto pronto em 1 minuto');
    definirMeta('meta[property="og:description"]', 'content', descricao);
    definirMeta('meta[name="twitter:title"]', 'content', 'Domingo Pronto — seu culto pronto em 1 minuto');
    definirMeta('meta[name="twitter:description"]', 'content', descricao);

    let linkCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const canonicalCriado = !linkCanonical;
    if (!linkCanonical) {
      linkCanonical = document.createElement('link');
      linkCanonical.rel = 'canonical';
      document.head.appendChild(linkCanonical);
    }
    const canonicalAnterior = linkCanonical.getAttribute('href');
    linkCanonical.setAttribute('href', canonical);

    return () => {
      document.title = tituloAnterior;
      document.documentElement.lang = langAnterior;
      alterados.forEach(({ elemento, atributo, anterior }) => {
        if (anterior === null) elemento.removeAttribute(atributo);
        else elemento.setAttribute(atributo, anterior);
      });
      if (canonicalCriado) linkCanonical?.remove();
      else if (canonicalAnterior) linkCanonical?.setAttribute('href', canonicalAnterior);
    };
  }, []);

  // Aviso inline, no fluxo da página: nunca cobre o conteúdo como um toast fixo.
  const mostrarAviso = (texto: string, local: 'lista' | 'geral' | 'resultado' = 'geral') => {
    setAviso({ texto, local });
    window.clearTimeout(avisoTimer.current);
    avisoTimer.current = window.setTimeout(() => setAviso(null), 7000);
  };

  const avisoInline = (local: 'lista' | 'geral' | 'resultado') =>
    aviso?.local === local ? (
      <div
        role="status"
        aria-live="polite"
        className="mt-3 flex items-start gap-2 rounded-2xl border border-cyan-300/[.28] bg-cyan-400/[.08] px-4 py-3 text-sm font-medium leading-relaxed text-cyan-50"
      >
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
        <span className="flex-1">{aviso.texto}</span>
        <button
          type="button"
          aria-label="Fechar aviso"
          onClick={() => setAviso(null)}
          className={`-mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-cyan-200/80 transition hover:bg-white/[.08] hover:text-white ${FOCO}`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    ) : null;

  const trocarCulto = (novoCulto: Culto) => {
    setCulto(novoCulto);
    setGerado(false);
    if (modo === 'sugestoes') setMusicas(SUGESTOES[novoCulto]);
  };

  const usarSugestoes = () => {
    setModo('sugestoes');
    setMusicas(SUGESTOES[culto]);
    setGerado(false);
  };

  const usarListaColada = () => {
    const parseadas = parseListaColada(listaColada, culto);
    if (parseadas.length === 0) {
      mostrarAviso('Cole pelo menos uma música, uma por linha.', 'lista');
      return;
    }
    setMusicas(parseadas);
    setGerado(false);
    mostrarAviso(
      parseadas.length === 1
        ? '1 música adicionada, com o momento sugerido abaixo. Troque se quiser.'
        : `${parseadas.length} músicas adicionadas. Sugerimos um momento para cada uma pela ordem da lista — troque o que quiser.`,
      'lista',
    );
  };

  const adicionarMusica = () => {
    const nome = limparNome(novaMusica);
    if (!nome) return;
    if (musicas.length >= MAX_MUSICAS) {
      mostrarAviso(`O Domingo Pronto monta até ${MAX_MUSICAS} músicas por culto.`);
      return;
    }
    setMusicas((atuais) => [...atuais, { nome, momento: novoMomento }]);
    setNovaMusica('');
    setGerado(false);
  };

  const mover = (indice: number, direcao: -1 | 1) => {
    setMusicas((atuais) => {
      const destino = indice + direcao;
      if (destino < 0 || destino >= atuais.length) return atuais;
      const copia = [...atuais];
      [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
      return copia;
    });
    setGerado(false);
  };

  const gerar = () => {
    if (musicas.length === 0) {
      mostrarAviso('Adicione pelo menos uma música para montar o culto.');
      return;
    }
    setGerado(true);
    registrar('domingo_pronto_generated', culto, musicas.length);
    window.setTimeout(() => {
      resultadoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const copiarTexto = async (texto: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      try {
        const area = document.createElement('textarea');
        area.value = texto;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const copiou = document.execCommand('copy');
        area.remove();
        return copiou;
      } catch {
        return false;
      }
    }
  };

  const compartilharWhatsApp = () => {
    registrar('domingo_pronto_shared', culto, musicas.length);
    const texto = encodeURIComponent(mensagemEquipe(culto, linkCompartilhavel));
    window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener,noreferrer');
  };

  const copiarLink = async () => {
    const copiou = await copiarTexto(linkCompartilhavel);
    if (copiou) {
      registrar('domingo_pronto_shared', culto, musicas.length);
      mostrarAviso('Link copiado. É só colar no grupo da equipe.', 'resultado');
    } else {
      mostrarAviso('Não consegui copiar automaticamente. Use o botão Compartilhar ou tente de novo.', 'resultado');
    }
  };

  const compartilharNativo = async () => {
    if (!navigator.share) {
      await copiarLink();
      return;
    }
    try {
      await navigator.share({
        title: `Culto de ${culto} — Domingo Pronto`,
        text: mensagemEquipe(culto, linkCompartilhavel),
        url: linkCompartilhavel,
      });
      registrar('domingo_pronto_shared', culto, musicas.length);
    } catch {
      // A pessoa cancelou o compartilhamento; nada a fazer.
    }
  };

  const salvarNoMusicScale = async () => {
    registrar('domingo_pronto_save_clicked', culto, musicas.length);
    sessionStorage.setItem(
      'mn_domingo_pronto',
      JSON.stringify({ culto, musicas: ordenadas, criadoEm: new Date().toISOString() }),
    );
    sessionStorage.setItem('mn_musicscale_trial_after_login', '1');
    await copiarTexto(listaFormatada(culto, musicas));
    navigate('/login?next=%2Ftrial');
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#050914] font-sans text-[#F7F9FF]" style={{ colorScheme: 'dark' }}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(720px 420px at 6% -8%, rgba(217,70,239,.20), transparent 62%), radial-gradient(760px 460px at 104% 4%, rgba(34,211,238,.18), transparent 60%), radial-gradient(900px 600px at 50% 115%, rgba(37,99,235,.14), transparent 65%), linear-gradient(165deg,#070B18,#050914 55%,#07111F)',
        }}
      />
      <div className="relative mx-auto max-w-[1180px] px-5 pb-20 pt-6 sm:px-8">
        <header className="flex items-center gap-3">
          <Link to="/musicscale" className={`flex items-center gap-3 rounded-2xl ${FOCO}`} aria-label="MusicScale">
            <img
              src="/brand/musicscale/v1/mark-192.png"
              alt=""
              className="h-11 w-11 rounded-[14px] object-cover shadow-[0_10px_30px_rgba(124,58,237,.35)]"
            />
            <span className="leading-tight">
              <span className="block text-[17px] font-bold tracking-tight">MusicScale</span>
              <span className="block text-[11px] text-[#A7B4CC]">Menos caos. Mais propósito.</span>
            </span>
          </Link>
          <nav aria-label="MusicScale" className="ml-auto flex items-center gap-2 sm:gap-5">
            <span className="hidden text-sm font-medium text-[#CBD5E1] sm:block">Ferramentas gratuitas</span>
            <Link
              to="/musicscale#pricing-section"
              className={`hidden min-h-11 items-center text-sm font-medium text-[#A7B4CC] transition hover:text-white sm:inline-flex ${FOCO} rounded-lg px-1`}
            >
              Planos
            </Link>
            <Link
              to="/login?next=%2Ftrial"
              className={`inline-flex min-h-11 items-center rounded-full border border-cyan-300/35 bg-cyan-400/[.07] px-4 text-sm font-bold text-cyan-100 transition hover:bg-cyan-400/[.14] ${FOCO}`}
            >
              Teste grátis
            </Link>
          </nav>
        </header>

        <main>
          <section className="pt-12 sm:pt-16" aria-labelledby="domingo-pronto-titulo">
            <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-cyan-300">
              Ferramenta gratuita · sem cadastro
            </p>
            <h1
              id="domingo-pronto-titulo"
              className="mt-4 max-w-[760px] text-balance text-[clamp(2.6rem,7vw,4.6rem)] font-extrabold leading-[1.02] tracking-[-.045em]"
            >
              Seu domingo,
              <br />
              <span
                className="bg-clip-text text-transparent"
                style={{ backgroundImage: 'linear-gradient(90deg,#f0abfc,#a78bfa,#60a5fa,#22d3ee)' }}
              >
                pronto em 1 minuto.
              </span>
            </h1>
            <p className="mt-5 max-w-[620px] text-base leading-relaxed text-[#A7B4CC] sm:text-lg">
              Cole as músicas que você já escolheu. O MusicScale organiza a ordem, os momentos do
              culto e a mensagem para a equipe.
            </p>
            {estadoDoLink && (
              <p className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-400/[.07] px-4 py-2 text-sm text-cyan-100">
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                Culto compartilhado com você. Pode editar e montar o seu.
              </p>
            )}
          </section>

          <div className="mt-10 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.02fr_.98fr] lg:gap-8">
            <section
              aria-label="Montar o culto"
              className="min-w-0 rounded-[24px] border border-sky-200/[.16] bg-white/[.045] p-5 shadow-[0_28px_80px_rgba(2,6,23,.42)] backdrop-blur-xl sm:p-6"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                  style={{ background: GRADIENTE }}
                  aria-hidden="true"
                >
                  1
                </span>
                <h2 className="text-xs font-extrabold uppercase tracking-[.12em] text-blue-100">
                  Qual é o culto?
                </h2>
              </div>
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Tipo de culto">
                {CULTOS.map((item) => {
                  const ativo = culto === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => trocarCulto(item)}
                      className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition motion-safe:duration-200 ${FOCO} ${
                        ativo
                          ? 'border-transparent text-white shadow-[0_10px_26px_rgba(79,70,229,.35)]'
                          : 'border-sky-200/[.16] bg-white/[.04] text-blue-100 hover:bg-white/[.08]'
                      }`}
                      style={ativo ? { background: GRADIENTE } : undefined}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex items-center gap-2.5">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                  style={{ background: GRADIENTE }}
                  aria-hidden="true"
                >
                  2
                </span>
                <h2 className="text-xs font-extrabold uppercase tracking-[.12em] text-blue-100">
                  Músicas do culto
                </h2>
              </div>

              <div
                className="mt-4 grid grid-cols-1 gap-1.5 rounded-[20px] border border-sky-200/[.14] bg-[#020617]/50 p-1.5 min-[520px]:grid-cols-2"
                role="group"
                aria-label="Como começar"
              >
                <button
                  type="button"
                  aria-pressed={modo === 'tenho'}
                  onClick={() => setModo('tenho')}
                  className={`min-h-12 rounded-2xl px-4 py-2.5 text-sm font-bold leading-snug transition ${FOCO} ${
                    modo === 'tenho' ? 'bg-white/[.1] text-white' : 'text-[#A7B4CC] hover:text-white'
                  }`}
                >
                  Já tenho as músicas
                </button>
                <button
                  type="button"
                  aria-pressed={modo === 'sugestoes'}
                  onClick={usarSugestoes}
                  className={`min-h-12 rounded-2xl px-4 py-2.5 text-sm font-bold leading-snug transition ${FOCO} ${
                    modo === 'sugestoes' ? 'bg-white/[.1] text-white' : 'text-[#A7B4CC] hover:text-white'
                  }`}
                >
                  Quero sugestões
                </button>
              </div>

              {modo === 'tenho' && (
                <div className="mt-4">
                  <label htmlFor="lista-colada" className="text-sm font-semibold text-blue-50">
                    Cole a lista que você mandaria no WhatsApp
                  </label>
                  <textarea
                    id="lista-colada"
                    value={listaColada}
                    onChange={(event) => setListaColada(event.target.value)}
                    rows={4}
                    placeholder={'Uma música por linha\nEx.: A Mensagem da Cruz\nVem Cear\nPorque Ele Vive'}
                    className={`mt-2 w-full resize-y rounded-2xl border border-sky-200/[.16] bg-[#020617]/50 px-4 py-3 text-[15px] leading-relaxed text-white placeholder:text-[#7C8AA5] ${FOCO}`}
                  />
                  <button
                    type="button"
                    onClick={usarListaColada}
                    className={`mt-2 min-h-11 w-full rounded-2xl border border-violet-300/30 bg-violet-500/[.1] px-4 text-sm font-bold text-violet-100 transition hover:bg-violet-500/[.18] ${FOCO}`}
                  >
                    Usar esta lista
                  </button>
                  <p className="mt-2 text-xs leading-relaxed text-[#8FA1BD]">
                    Sugerimos o momento de cada música pela ordem da lista e pelo tipo de culto.
                    Você pode trocar qualquer um abaixo.
                  </p>
                  {avisoInline('lista')}
                </div>
              )}

              <ul className="mt-2" aria-label="Músicas escolhidas">
                {musicas.map((musica, indice) => (
                  <li
                    key={`${musica.nome}-${indice}`}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-sky-200/[.1] py-3"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-sky-300/[.16] bg-sky-400/[.08] text-xs font-extrabold text-sky-100">
                      {indice + 1}
                    </span>
                    <span className="min-w-[170px] flex-1">
                      <span className="block truncate text-[15px] font-semibold tracking-[-.01em]">
                        {musica.nome}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#A7B4CC]">
                        {DICA_TRANSICAO[musica.momento]}
                      </span>
                    </span>
                    <label className="sr-only" htmlFor={`momento-${indice}`}>
                      Momento de {musica.nome}
                    </label>
                    <select
                      id={`momento-${indice}`}
                      value={musica.momento}
                      onChange={(event) => {
                        const momento = event.target.value as Momento;
                        setMusicas((atuais) =>
                          atuais.map((item, i) => (i === indice ? { ...item, momento } : item)),
                        );
                        setGerado(false);
                      }}
                      className={`order-4 ml-11 min-h-11 w-[calc(100%-92px)] shrink-0 appearance-none rounded-full border border-cyan-300/[.22] bg-[#0B1B2A] px-3 pr-8 text-[13px] font-semibold text-cyan-100 sm:order-none sm:ml-0 sm:w-[152px] ${FOCO}`}
                      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23a5f3fc' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center' }}
                    >
                      {MOMENTOS.map((momento) => (
                        <option key={momento} value={momento} className="bg-[#0B1220] text-white">
                          {momento}
                        </option>
                      ))}
                    </select>
                    <span className="order-5 flex shrink-0 flex-col sm:order-none">
                      <button
                        type="button"
                        aria-label={`Subir ${musica.nome}`}
                        disabled={indice === 0}
                        onClick={() => mover(indice, -1)}
                        className={`flex h-[22px] w-8 items-center justify-center rounded-md text-[#A7B4CC] transition hover:bg-white/[.07] hover:text-white disabled:opacity-30 ${FOCO}`}
                      >
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Descer ${musica.nome}`}
                        disabled={indice === musicas.length - 1}
                        onClick={() => mover(indice, 1)}
                        className={`flex h-[22px] w-8 items-center justify-center rounded-md text-[#A7B4CC] transition hover:bg-white/[.07] hover:text-white disabled:opacity-30 ${FOCO}`}
                      >
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </span>
                    <button
                      type="button"
                      aria-label={`Remover ${musica.nome}`}
                      onClick={() => {
                        setMusicas((atuais) => atuais.filter((_, i) => i !== indice));
                        setGerado(false);
                      }}
                      className={`order-3 flex h-11 w-8 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] sm:order-none transition hover:bg-white/[.07] hover:text-white ${FOCO}`}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              {musicas.length === 0 && (
                <p className="border-t border-sky-200/[.1] py-5 text-sm text-[#A7B4CC]">
                  Nenhuma música ainda. Cole uma lista, digite uma música ou peça sugestões.
                </p>
              )}

              <div className="mt-4 grid grid-cols-1 gap-2 min-[520px]:grid-cols-[1fr_148px]">
                <div>
                  <label htmlFor="nova-musica" className="mb-1.5 block text-sm font-semibold text-blue-50">
                    Adicionar outra música
                  </label>
                  <input
                    id="nova-musica"
                    value={novaMusica}
                    onChange={(event) => setNovaMusica(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        adicionarMusica();
                      }
                    }}
                    placeholder="Nome da música"
                    maxLength={80}
                    className={`min-h-12 w-full min-w-0 rounded-2xl border border-sky-200/[.16] bg-[#020617]/50 px-4 text-[15px] text-white placeholder:text-[#7C8AA5] ${FOCO}`}
                  />
                </div>
                <div>
                  <label htmlFor="novo-momento" className="mb-1.5 block text-sm font-semibold text-blue-50">
                    Momento
                  </label>
                  <select
                    id="novo-momento"
                    value={novoMomento}
                    onChange={(event) => setNovoMomento(event.target.value as Momento)}
                    className={`min-h-12 w-full appearance-none rounded-2xl border border-sky-200/[.16] bg-[#0B1B2A] px-3 pr-8 text-sm text-white ${FOCO}`}
                    style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23a5f3fc' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center' }}
                  >
                    {MOMENTOS.map((momento) => (
                      <option key={momento} value={momento} className="bg-[#0B1220]">
                        {momento}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={adicionarMusica}
                className={`mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/30 bg-violet-500/[.1] px-4 text-sm font-bold text-violet-100 transition hover:bg-violet-500/[.18] ${FOCO}`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Adicionar à lista
              </button>

              {avisoInline('geral')}
              <button
                type="button"
                onClick={gerar}
                className={`mt-4 min-h-[54px] w-full rounded-2xl px-5 text-[15px] font-extrabold text-white shadow-[0_16px_38px_rgba(79,70,229,.38)] transition motion-safe:hover:brightness-110 ${FOCO}`}
                style={{ background: GRADIENTE }}
              >
                Montar a ordem do culto
              </button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-[#8FA1BD]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Sem cadastro. Nada é salvo em servidor: o link carrega a sua lista.
              </p>
            </section>

            <section
              ref={resultadoRef}
              aria-label="Resultado do culto organizado"
              aria-live="polite"
              className="min-w-0 scroll-mt-6 rounded-[24px] border border-cyan-300/[.2] bg-gradient-to-b from-cyan-950/[.42] to-white/[.025] p-5 shadow-[0_28px_80px_rgba(2,6,23,.38)] backdrop-blur-xl sm:p-6 lg:sticky lg:top-6"
            >
              {gerado && musicas.length > 0 ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold tracking-[-.02em]">
                        Culto de {culto} organizado
                      </h2>
                      <p className="mt-1 text-sm text-[#A7B4CC]">
                        Ordem pensada para o ambiente fluir
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-cyan-300/[.22] px-3 py-1.5 text-xs font-bold text-cyan-100">
                      <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />≈{' '}
                      {tempoEstimadoMin(musicas)} min
                    </span>
                  </div>

                  <ol className="relative ml-[5px] mt-5 border-l border-transparent pl-5">
                    <span
                      aria-hidden="true"
                      className="absolute bottom-2 left-[-1px] top-2 w-px"
                      style={{ background: 'linear-gradient(#e879f9,#818cf8,#22d3ee)' }}
                    />
                    {ordenadas.map((musica, indice) => (
                      <li key={`${musica.nome}-${indice}`} className="relative py-2">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[25px] top-[15px] h-[9px] w-[9px] rounded-full bg-sky-400 shadow-[0_0_0_4px_rgba(14,165,233,.14)]"
                        />
                        <span className="block text-[15px] font-semibold">{musica.nome}</span>
                        <span className="mt-0.5 block text-[13px] leading-relaxed text-[#A7B4CC]">
                          {musica.momento} · {DICA_TRANSICAO[musica.momento]}
                        </span>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-5 border-t border-sky-200/[.12] pt-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-sky-50">
                      <ListMusic className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                      Mensagem pronta para a equipe
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#A7B4CC]">
                      Equipe, nosso louvor de {culto} já está organizado. Abram o link para ver a
                      ordem e o momento de cada música.
                    </p>
                    <p
                      className="mt-3 flex items-center gap-2 rounded-full border border-cyan-300/[.2] bg-[#020617]/45 py-2 pl-3 pr-2.5 text-[11px] font-semibold tracking-[-.01em] text-cyan-200 min-[520px]:text-[13px]"
                      title={linkCompartilhavel}
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
                      <span className="truncate">{exibirLinkCompartilhavel(linkCompartilhavel)}</span>
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#8FA1BD]">
                      Quem tiver o link vê esta lista. Compartilhe só com a sua equipe.
                    </p>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={compartilharWhatsApp}
                        className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold text-white transition motion-safe:hover:brightness-110 ${FOCO}`}
                        style={{ background: GRADIENTE }}
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={copiarLink}
                        className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-sky-200/[.2] bg-white/[.05] px-3 text-sm font-bold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
                      >
                        <Copy className="h-4 w-4" aria-hidden="true" />
                        Copiar link
                      </button>
                      <button
                        type="button"
                        onClick={compartilharNativo}
                        className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-sky-200/[.2] bg-white/[.05] px-3 text-sm font-bold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
                      >
                        <Share2 className="h-4 w-4" aria-hidden="true" />
                        Compartilhar
                      </button>
                    </div>
                  </div>

                  {avisoInline('resultado')}
                  <div className="mt-5 rounded-2xl border border-violet-300/[.2] bg-violet-500/[.07] p-4">
                    <h3 className="flex items-center gap-2 text-[15px] font-bold">
                      <Music2 className="h-4 w-4 text-fuchsia-300" aria-hidden="true" />
                      Quer salvar e escalar a equipe?
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#B9C4D3]">
                      Ao continuar, a lista organizada é copiada para você colar no assistente de
                      criação do MusicScale. Lá entram escala, tom de cada vocal e confirmações.
                    </p>
                    <button
                      type="button"
                      onClick={salvarNoMusicScale}
                      className={`mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-cyan-300/[.38] bg-cyan-400/[.08] px-4 text-sm font-extrabold text-cyan-50 transition hover:bg-cyan-400/[.15] ${FOCO}`}
                    >
                      Salvar este culto no MusicScale
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <p className="mt-2 text-center text-xs text-[#8FA1BD]">
                      7 dias grátis, sem cartão.
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex min-h-[320px] flex-col items-center justify-center text-center">
                  <span
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-300/[.18] bg-white/[.04]"
                    aria-hidden="true"
                  >
                    <ListMusic className="h-6 w-6 text-cyan-300" />
                  </span>
                  <h2 className="mt-5 text-lg font-bold tracking-[-.02em]">
                    O culto organizado aparece aqui
                  </h2>
                  <p className="mt-2 max-w-[340px] text-sm leading-relaxed text-[#A7B4CC]">
                    Escolha o tipo de culto, confira as músicas e toque em “Montar a ordem do
                    culto”. Você recebe a sequência, o tempo estimado e o link para a equipe.
                  </p>
                </div>
              )}
            </section>
          </div>

          <section
            aria-label="Como funciona"
            className="mt-12 grid gap-3 sm:grid-cols-3"
          >
            {[
              ['1 · Cole ou escolha', 'A lista que já está no seu WhatsApp, ou sugestões pelo tipo de culto.'],
              ['2 · Organize os momentos', 'Abertura, adoração, Ceia, resposta e encerramento na ordem certa.'],
              ['3 · Envie para a equipe', 'Um link bonito com a ordem das músicas, sem criar conta.'],
            ].map(([titulo, texto]) => (
              <article
                key={titulo}
                className="rounded-[20px] border border-sky-200/[.12] bg-white/[.035] p-5 backdrop-blur"
              >
                <h2 className="text-sm font-extrabold tracking-[-.01em]">{titulo}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#A7B4CC]">{texto}</p>
              </article>
            ))}
          </section>

          <footer className="mt-14 flex flex-col items-center gap-3 border-t border-sky-200/[.1] pt-7 text-center">
            <img src="/brand/musicscale/v1/mark-192.png" alt="" className="h-9 w-9 rounded-xl object-cover" />
            <p className="text-sm text-[#A7B4CC]">
              Domingo Pronto é uma ferramenta gratuita do{' '}
              <Link to="/musicscale" className={`font-semibold text-cyan-200 hover:text-white ${FOCO} rounded`}>
                MusicScale
              </Link>
              . Menos caos. Mais propósito.
            </p>
          </footer>
        </main>
      </div>

    </div>
  );
}
