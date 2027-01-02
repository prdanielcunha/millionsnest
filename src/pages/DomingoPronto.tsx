import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  Link2,
  ImageDown,
  ListMusic,
  Mail,
  MessageCircle,
  Music2,
  Plus,
  Share2,
  Lock,
  ShieldCheck,
  Trash2,
  Users,
  CalendarCheck,
  Library,
  Sparkles,
  ArrowDownUp,
  UserCheck,
  X,
} from 'lucide-react';
import { analytics } from '../lib/analytics.js';
import { AuthenticPerformance } from '../components/MusicScaleAuthenticPreview.js';
import { useAuth } from '../contexts/AuthContext.js';
import { gerarImagemCulto } from '../lib/domingoProntoImagem.js';
import {
  atualizarCultoSalvo,
  concluirLinkEmail,
  ehLinkDeEntrada,
  emailGuardado,
  enviarLinkEmail,
  entrarComGoogle,
  excluirCultoSalvo,
  exibirLinkCultoSalvo,
  garantirPerfil,
  guardarPendente,
  lerPendente,
  lerPerfil,
  limparPendente,
  linkCultoSalvo,
  listarMeusCultos,
  obterCultoCompartilhado,
  registrarCompartilhamento,
  sairDaContaGratis,
  salvarNovoCulto,
  salvarPerfilLeve,
  sessaoMock,
  type CultoSalvo,
} from '../lib/domingoProntoConta.js';
import {
  CULTOS,
  CULTOS_CODIGO,
  LIMITES_GRATUITO,
  inicioDaSemana,
  proximaLiberacao,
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
  proximoDomingo,
  fraseDataCulto,
  tempoEstimadoMin,
  type Culto,
  type Momento,
  type MusicaDomingoPronto,
} from '../lib/domingoPronto.js';

const GRADIENTE = 'linear-gradient(90deg,#d946ef,#6366f1,#2563eb,#06b6d4)';
const FOCO =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300';

function registrar(action: string, culto: Culto, quantidade: number, recurso?: string) {
  analytics.track('app_usage', {
    app: 'musicscale',
    metadata: {
      action,
      source: 'domingo_pronto',
      culto: CULTOS_CODIGO[culto],
      faixa: faixaQuantidade(quantidade),
      ...(recurso ? { recurso } : {}),
    },
  });
}

type RecursoTravado =
  | 'clonar'
  | 'cifra_tom'
  | 'escala_confirmacoes'
  | 'limite_semanal'
  | 'acervo'
  | 'performance'
  | 'ensaio'
  | 'biblioteca'
  | 'kit_pastor';
const CONVITE_TRAVADO: Record<RecursoTravado, { titulo: string; texto: string }> = {
  clonar: {
    titulo: 'Sábado à noite, sem começar do zero',
    texto: 'Aqui cada semana pede uma lista nova. No MusicScale, o culto anterior vira ponto de partida: você clona, ajusta o que mudou e recupera a noite para descansar e se preparar.',
  },
  cifra_tom: {
    titulo: 'Cada voz no tom em que ela floresce',
    texto: 'Aqui a ordem fica pronta, mas o tom continua sendo descoberto no ensaio. No MusicScale, cifra, letra e tom de cada vocal ficam guardados, com transposição em um toque para ninguém cantar forçando a voz.',
  },
  escala_confirmacoes: {
    titulo: 'Uma equipe cuidada, não cobrada',
    texto: 'Aqui a equipe recebe a lista, mas você continua perguntando quem vem. No MusicScale, cada pessoa confirma presença e você enxerga quem falta antes do ensaio — sem correria, sem cobrança no grupo.',
  },
  acervo: {
    titulo: 'A memória da sua igreja, guardada',
    texto: 'Aqui as músicas vivem só nesta semana. No MusicScale, elas formam o acervo da igreja, com cifra, tom e histórico de quando cada uma foi cantada — a história do ministério não se perde no grupo.',
  },
  performance: {
    titulo: 'Presença inteira no culto, sem procurar papel',
    texto: 'Aqui a equipe vê a ordem pelo link. No MusicScale, durante o culto, cada músico acompanha o Modo Performance com a música e o tom certos na tela, livre para ministrar.',
  },
  ensaio: {
    titulo: 'Ensaio que começa na hora',
    texto: 'Aqui o culto fica organizado, mas o ensaio ainda depende de combinar no grupo. No MusicScale, ele entra na escala e a equipe confirma antes — respeito pelo tempo de quem serve.',
  },
  biblioteca: {
    titulo: 'Sua biblioteca vira memória da igreja',
    texto: 'Cada culto salvo aqui conta um pedaço da história do seu ministério. No MusicScale, essas músicas ganham cifra, tom de cada vocal e histórico, para a memória da igreja continuar crescendo.',
  },
  kit_pastor: {
    titulo: 'Mostre ao pastor o que a equipe ganha',
    texto: 'Um texto pronto e respeitoso para encaminhar no WhatsApp, com o teste de 7 dias sem cartão.',
  },
  limite_semanal: {
    titulo: 'Você já montou o culto gratuito desta semana',
    texto: 'Nada foi apagado: seus cultos continuam aqui para ver, editar e compartilhar. O próximo culto gratuito libera na segunda-feira. No MusicScale você monta quantos cultos quiser.',
  },
};

type CardVitrine = {
  recurso: RecursoTravado;
  imagem: string;
  alt: string;
  dor: string;
  titulo: string;
  texto: string;
};

const VITRINE: CardVitrine[] = [
  {
    recurso: 'acervo',
    imagem: '/brand/musicscale/v1/telas/acervo.svg',
    alt: 'Tela real do MusicScale com Nova Música e Ver Músicas, o repertório da igreja',
    dor: 'A história do ministério se perde no grupo',
    titulo: 'A memória da sua igreja',
    texto: 'Cada música guardada com cifra, tom e histórico — pronta para voltar na hora certa.',
  },
  {
    recurso: 'escala_confirmacoes',
    imagem: '/brand/musicscale/v1/telas/presenca.svg',
    alt: 'Tela real do MusicScale mostrando presença da próxima escala: confirmados e aguardando',
    dor: 'Sábado à noite e ninguém sabe quem vem',
    titulo: 'Equipe cuidada, domingo sem sobressalto',
    texto: 'Cada pessoa confirma presença e você vê quem falta antes do ensaio, sem cobrar no grupo.',
  },
  {
    recurso: 'clonar',
    imagem: '/brand/musicscale/v1/telas/clonar.svg',
    alt: 'Tela real do MusicScale com Nova Escala e Ver Escalas',
    dor: 'Toda semana a mesma correria',
    titulo: 'Comece de onde parou',
    texto: 'Clone a escala da semana passada, ajuste o que mudou e recupere seu tempo.',
  },
  {
    recurso: 'cifra_tom',
    imagem: '/brand/musicscale/v1/telas/transposicao.svg',
    alt: 'Tela real do MusicScale com prévia de cifra transposta para outro tom',
    dor: 'A voz força porque o tom não é dela',
    titulo: 'Cada vocal no seu tom',
    texto: 'Cifra com mudança de tom em um toque, salva para toda a equipe cantar com liberdade.',
  },
  {
    recurso: 'performance',
    imagem: '/brand/musicscale/v1/telas/performance.svg',
    alt: 'Tela real do MusicScale no celular com o culto e o botão Entrar no Modo Performance',
    dor: 'No culto, cada um procura a música',
    titulo: 'Olhos livres para ministrar',
    texto: 'Modo Performance com a escala inteira na tela, na ordem, durante o culto.',
  },
];

function VitrineMusicScale({
  compartilhado,
  onAbrir,
}: {
  compartilhado?: boolean;
  onAbrir: (recurso: RecursoTravado) => void;
}) {
  return (
    <section aria-label="Veja o MusicScale completo" className="mt-5">
      <div className="flex items-center gap-2.5">
        <img src="/brand/musicscale/v1/mark-192.png" alt="" className="h-7 w-7 shrink-0 object-contain" />
        <div className="min-w-0">
          <h3 className="text-sm font-bold tracking-[-.01em]">
            {compartilhado ? 'Mensagem enviada. Imagine o domingo sem sobressalto' : 'Seu ministério, visto como ele merece'}
          </h3>
          <p className="text-xs leading-relaxed text-[#8FA1BD]">
            Telas reais do MusicScale. Arraste e imagine sua equipe assim: cuidada, confirmada e preparada.
          </p>
        </div>
      </div>
      <div className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {VITRINE.map((card) => (
          <article
            key={card.recurso}
            className="w-[84%] shrink-0 snap-start overflow-hidden rounded-[20px] border border-violet-300/[.18] bg-white/[.035] sm:w-[62%]"
          >
            <div className="overflow-hidden">
              <img
                src={card.imagem}
                alt={card.alt}
                loading="lazy"
                className="h-36 w-full object-cover object-top transition duration-500 motion-safe:hover:scale-[1.03]"
              />
            </div>
            <div className="p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-fuchsia-300">
                {card.dor}
              </p>
              <h4 className="mt-1.5 text-[15px] font-bold tracking-[-.01em]">{card.titulo}</h4>
              <p className="mt-1 text-[13px] leading-relaxed text-[#A7B4CC]">{card.texto}</p>
              <button
                type="button"
                onClick={() => onAbrir(card.recurso)}
                className={`mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-cyan-300/[.3] bg-cyan-400/[.07] px-3.5 text-[13px] font-extrabold text-cyan-50 transition hover:bg-cyan-400/[.13] ${FOCO}`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Ver no teste grátis
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}


function KitPastor({ onUsar }: { onUsar: () => void }) {
  const texto = [
    'Pastor, queria mostrar uma ferramenta que pode cuidar melhor da nossa equipe de louvor: o MusicScale.',
    '',
    'Com ele, a escala fica organizada, cada pessoa confirma presença antes do ensaio, as músicas ficam guardadas com cifra e tom de cada vocal, e ninguém precisa descobrir no culto que faltou alguém.',
    '',
    'Dá para testar por 7 dias grátis, sem cartão e sem cobrança automática. Se a igreja quiser continuar, os planos começam em R$ 19,90/mês para a organização toda, não por pessoa.',
    '',
    'Posso testar com a equipe neste domingo? https://www.millionsnest.com/musicscale',
  ].join('\n');
  return (
    <div className="mt-4 rounded-2xl border border-sky-200/[.12] bg-white/[.025] p-4">
      <h3 className="text-sm font-bold tracking-[-.01em]">Quem decide é o pastor?</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-[#A7B4CC]">
        Encaminhe um texto pronto e respeitoso mostrando o que a equipe ganha, o teste de
        7 dias sem cartão e o plano a partir de R$ 19,90/mês para a igreja toda.
      </p>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onUsar}
        className={`mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-cyan-300/[.3] bg-cyan-400/[.07] px-3.5 text-[13px] font-extrabold text-cyan-50 transition hover:bg-cyan-400/[.13] ${FOCO}`}
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Enviar kit para o pastor no WhatsApp
      </a>
    </div>
  );
}

function ProntidaoDomingo({
  quantidadeMusicas,
  onAbrir,
}: {
  quantidadeMusicas: number;
  onAbrir: (recurso: RecursoTravado) => void;
}) {
  // Pesos transparentes: músicas 40, equipe 25, tons 20, ensaio 15.
  const pontosMusicas = quantidadeMusicas >= 3 ? 40 : quantidadeMusicas > 0 ? 20 : 0;
  const prontidao = pontosMusicas;
  const lacunas: Array<{
    recurso: RecursoTravado;
    rotulo: string;
    detalhe: string;
    icone: typeof Users;
  }> = [
    {
      recurso: 'escala_confirmacoes',
      rotulo: 'Equipe sem confirmação',
      detalhe: 'a paz de saber quem vem, antes do ensaio',
      icone: Users,
    },
    {
      recurso: 'cifra_tom',
      rotulo: 'Tons não definidos',
      detalhe: 'cada voz merece cantar sem forçar',
      icone: Music2,
    },
    {
      recurso: 'ensaio',
      rotulo: 'Ensaio não marcado',
      detalhe: 'respeito pelo tempo de quem serve',
      icone: CalendarCheck,
    },
  ];
  return (
    <div className="mt-5 rounded-2xl border border-sky-200/[.12] bg-white/[.025] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-bold tracking-[-.01em]">Seu domingo está {prontidao}% pronto</h3>
        <span className="shrink-0 text-xs font-semibold text-cyan-200">músicas e ordem ✓</span>
      </div>
      <div
        className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/[.07]"
        role="progressbar"
        aria-valuenow={prontidao}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Prontidão do domingo: ${prontidao} por cento`}
      >
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${prontidao}%`, background: GRADIENTE }}
        />
      </div>
      <p className="mt-2.5 text-[13px] leading-relaxed text-[#A7B4CC]">
        A lista está pronta e você já pode compartilhar. Para o domingo ser sem sobressalto, ainda falta cuidar disto:
      </p>
      <ul className="mt-3 space-y-1.5">
        {lacunas.map(({ recurso, rotulo, detalhe, icone: Icone }) => (
          <li key={recurso}>
            <button
              type="button"
              onClick={() => onAbrir(recurso)}
              className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-left transition hover:bg-white/[.05] ${FOCO}`}
            >
              <Icone className="h-4 w-4 shrink-0 text-fuchsia-300" aria-hidden="true" />
              <span className="min-w-0 text-[13px] leading-snug">
                <span className="font-semibold text-blue-50">{rotulo}</span>
                <span className="text-[#8FA1BD]"> · {detalhe}</span>
              </span>
              <Lock className="ml-auto h-3.5 w-3.5 shrink-0 text-[#8FA1BD]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid grid-cols-2 gap-2" aria-label="Vagas da equipe ainda vazias">
        {['Vocal', 'Guitarra', 'Teclado', 'Bateria'].map((vaga) => (
          <button
            key={vaga}
            type="button"
            onClick={() => onAbrir('escala_confirmacoes')}
            className={`min-h-11 rounded-xl border border-dashed border-sky-200/[.22] px-3 text-left transition hover:border-cyan-300/[.45] hover:bg-white/[.04] ${FOCO}`}
          >
            <span className="block text-[13px] font-semibold text-blue-50">{vaga}</span>
            <span className="block text-[11px] text-[#8FA1BD]">quem vai tocar?</span>
          </button>
        ))}
      </div>
    </div>
  );
}

type RecursoDemo = 'demo_transposicao' | 'demo_presenca' | 'demo_ia';


const EQUIPE_DEMO = [
  { nome: 'Marina', funcao: 'vocal' },
  { nome: 'Rafael', funcao: 'guitarra' },
  { nome: 'Beatriz', funcao: 'teclado' },
  { nome: 'Thiago', funcao: 'bateria' },
];

const PEDIDOS_IA_DEMO = [
  {
    chip: 'Monta o domingo',
    resposta:
      'Posso montar a partir da escala fixa da sua equipe: abertura, adoração, ceia e encerramento. Quer ver a prévia antes de salvar?',
  },
  {
    chip: 'Troca a música da ceia',
    resposta:
      'Encontrei opções no repertório da sua igreja para o momento da ceia. Escolha uma e eu mostro a prévia da troca, sem mexer em nada ainda.',
  },
  {
    chip: 'Quem ainda não confirmou?',
    resposta:
      'Faltam 2 confirmações para domingo. Quer que eu mostre quem são, para você cuidar disso sem precisar cobrar no grupo?',
  },
];

function CardAnuncio({
  icone: Icone,
  dor,
  titulo,
  texto,
  children,
  className = '',
}: {
  icone: typeof Music2;
  dor: string;
  titulo: string;
  texto: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={`relative flex min-w-0 flex-col overflow-hidden rounded-[24px] border border-violet-300/[.18] bg-white/[.035] p-5 backdrop-blur ${className}`}>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{ background: GRADIENTE }}
      />
      <div className="flex items-center gap-2.5">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/[.22] bg-cyan-400/[.07]"
          aria-hidden="true"
        >
          <Icone className="h-4 w-4 text-cyan-200" />
        </span>
        <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-fuchsia-300">
          {dor}
        </p>
      </div>
      <h3 className="mt-3 text-[17px] font-bold leading-snug tracking-[-.015em]">{titulo}</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-[#A7B4CC]">{texto}</p>
      <div className="mt-4 flex flex-1 flex-col rounded-2xl border border-sky-200/[.12] bg-[#020617]/50 p-4">
        {children}
      </div>
    </article>
  );
}

function CardsAnuncioMusicScale({
  onDemo,
  onTestar,
}: {
  onDemo: (recurso: RecursoDemo) => void;
  onTestar: () => void;
}) {
  const [confirmados, setConfirmados] = useState(1);
  const [pedidoIa, setPedidoIa] = useState(0);

  const simularPresenca = () => {
    setConfirmados((atual) => (atual >= EQUIPE_DEMO.length ? 1 : atual + 1));
    onDemo('demo_presenca');
  };

  return (
    <section aria-labelledby="cards-anuncio-titulo" className="mt-12">
      <style>{`@keyframes dp-demo-in{from{opacity:.2;transform:translateY(5px)}to{opacity:1;transform:none}}.dp-demo-in{animation:dp-demo-in .35s ease both}@media (prefers-reduced-motion:reduce){.dp-demo-in{animation:none}}`}</style>
      <div className="flex items-center gap-2.5">
        <img src="/brand/musicscale/v1/mark-192.png" alt="" className="h-8 w-8 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-cyan-300">
            Conheça o MusicScale
          </p>
          <h2 id="cards-anuncio-titulo" className="mt-0.5 text-xl font-extrabold tracking-[-.025em] sm:text-2xl">
            O que muda quando a escala vive no app
          </h2>
        </div>
      </div>
      <p className="mt-2.5 max-w-[560px] text-sm leading-relaxed text-[#A7B4CC]">
        Toque e experimente três demonstrações rápidas. Seu culto gratuito continua
        aqui, montado e pronto para compartilhar, sem nenhum bloqueio.
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <CardAnuncio
          icone={ArrowDownUp}
          dor="O tom mudou 5 minutos antes do culto?"
          titulo="Experimente mudar o tom agora"
          texto="Demonstração interativa com acordes de exemplo, sem cadastro. É a mesma experiência do site do MusicScale: a cifra inteira muda de tom na hora e toda a equipe vê a versão certa."
          className="lg:col-span-2"
        >
          <div
            className="mx-auto w-full max-w-[560px] [&_button]:min-h-11 [&_button]:min-w-11"
            onClickCapture={(evento) => {
              if ((evento.target as HTMLElement).closest('button')) onDemo('demo_transposicao');
            }}
          >
            <AuthenticPerformance interactive />
          </div>
          <button
            type="button"
            onClick={onTestar}
            className={`mx-auto mt-4 inline-flex min-h-11 w-full max-w-[560px] items-center justify-center gap-1.5 rounded-xl border border-cyan-300/[.3] bg-cyan-400/[.07] px-3.5 text-[13px] font-extrabold text-cyan-50 transition hover:bg-cyan-400/[.13] ${FOCO}`}
          >
            Teste de 7 dias, sem cartão
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </CardAnuncio>

        <CardAnuncio
          icone={UserCheck}
          dor="Quem confirmou? E quem só visualizou?"
          titulo="A equipe confirma, você respira"
          texto="No MusicScale, cada pessoa confirma presença na própria escala e você enxerga quem falta antes do ensaio — cuidado com a equipe, sem cobrança no grupo."
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full border border-fuchsia-300/[.3] bg-fuchsia-400/[.08] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[.12em] text-fuchsia-200">
              Simulação
            </span>
            <span aria-live="polite" className="text-xs font-semibold text-cyan-100">
              {confirmados} de {EQUIPE_DEMO.length} confirmados
            </span>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-white/[.07]"
            role="progressbar"
            aria-valuenow={confirmados}
            aria-valuemin={0}
            aria-valuemax={EQUIPE_DEMO.length}
            aria-label={`Simulação de presença: ${confirmados} de ${EQUIPE_DEMO.length} confirmados`}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${(confirmados / EQUIPE_DEMO.length) * 100}%`, background: GRADIENTE }}
            />
          </div>
          <ul className="mt-3 space-y-1" aria-label="Equipe de exemplo confirmando presença">
            {EQUIPE_DEMO.map((pessoa, indice) => {
              const confirmado = indice < confirmados;
              return (
                <li
                  key={pessoa.nome}
                  className="flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5"
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white transition ${
                      confirmado ? '' : 'bg-white/[.08] text-[#8FA1BD]'
                    }`}
                    style={confirmado ? { background: GRADIENTE } : undefined}
                  >
                    {pessoa.nome[0]}
                  </span>
                  <span className="min-w-0 flex-1 text-[13px] leading-snug">
                    <span className="font-semibold text-blue-50">{pessoa.nome}</span>
                    <span className="text-[#8FA1BD]"> · {pessoa.funcao}</span>
                  </span>
                  {confirmado ? (
                    <span
                      key={`ok-${confirmados}`}
                      className="dp-demo-in inline-flex shrink-0 items-center gap-1 rounded-full border border-cyan-300/[.3] bg-cyan-400/[.09] px-2.5 py-1 text-[11px] font-extrabold text-cyan-100"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Confirmado
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-200/[.16] px-2.5 py-1 text-[11px] font-semibold text-[#8FA1BD]">
                      <Clock3 className="h-3 w-3" aria-hidden="true" />
                      Aguardando
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mb-4 mt-2 text-[11px] leading-relaxed text-[#8FA1BD]">
            Nomes fictícios, só para você sentir como é saber quem vem.
          </p>
          <button
            type="button"
            onClick={simularPresenca}
            className={`mt-auto inline-flex min-h-11 items-center justify-center gap-1.5 self-start rounded-xl border border-cyan-300/[.3] bg-cyan-400/[.07] px-3.5 text-[13px] font-extrabold text-cyan-50 transition hover:bg-cyan-400/[.13] ${FOCO}`}
          >
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {confirmados >= EQUIPE_DEMO.length
              ? 'Simular de novo'
              : 'Simular próxima confirmação'}
          </button>
        </CardAnuncio>

        <CardAnuncio
          icone={Sparkles}
          dor="Sábado à noite, montando tudo sozinho?"
          titulo="Peça ao assistente, confirme a prévia"
          texto="No MusicScale, o assistente ajuda a criar a partir das escalas e do repertório da sua igreja — e nada é aplicado sem você ver a prévia e confirmar."
        >
          <span className="self-start rounded-full border border-fuchsia-300/[.3] bg-fuchsia-400/[.08] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[.12em] text-fuchsia-200">
            Exemplo de conversa
          </span>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Pedidos de exemplo ao assistente">
            {PEDIDOS_IA_DEMO.map((pedido, indice) => (
              <button
                key={pedido.chip}
                type="button"
                aria-pressed={pedidoIa === indice}
                onClick={() => {
                  setPedidoIa(indice);
                  onDemo('demo_ia');
                }}
                className={`min-h-11 rounded-full border px-3.5 text-[13px] font-bold transition ${FOCO} ${
                  pedidoIa === indice
                    ? 'border-transparent text-white'
                    : 'border-sky-200/[.2] bg-white/[.05] text-blue-50 hover:bg-white/[.09]'
                }`}
                style={pedidoIa === indice ? { background: GRADIENTE } : undefined}
              >
                {pedido.chip}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="mt-3.5 flex items-start gap-2.5">
            <img
              src="/brand/musicscale/v1/mark-192.png"
              alt=""
              className="mt-0.5 h-7 w-7 shrink-0 object-contain"
            />
            <p
              key={pedidoIa}
              className="dp-demo-in min-w-0 flex-1 rounded-2xl rounded-tl-md border border-violet-300/[.2] bg-violet-500/[.08] px-3.5 py-3 text-[13px] leading-relaxed text-blue-50"
            >
              {PEDIDOS_IA_DEMO[pedidoIa].resposta}
            </p>
          </div>
          <p className="mt-auto pt-4 text-[11px] leading-relaxed text-[#8FA1BD]">
            Isto é um exemplo gravado, não a IA ao vivo. No app, o assistente
            trabalha com os dados da sua igreja e sempre pede sua confirmação.
          </p>
        </CardAnuncio>
      </div>
    </section>
  );
}

export function DomingoPronto() {
  const { search } = useLocation();
  const estadoDoLink = useMemo(
    () => decodificarEstado(new URLSearchParams(search).get('c')),
    [search],
  );

  const [culto, setCulto] = useState<Culto>(estadoDoLink?.culto ?? 'Santa Ceia');
  const [dataCulto, setDataCulto] = useState<string>(estadoDoLink?.dataCulto ?? proximoDomingo());
  const [musicas, setMusicas] = useState<MusicaDomingoPronto[]>(
    estadoDoLink?.musicas ?? SUGESTOES['Santa Ceia'],
  );
  const [modo, setModo] = useState<'tenho' | 'sugestoes'>(estadoDoLink ? 'tenho' : 'sugestoes');
  const [gerado, setGerado] = useState(Boolean(estadoDoLink));
  const [listaColada, setListaColada] = useState('');
  const [novaMusica, setNovaMusica] = useState('');
  const [novoMomento, setNovoMomento] = useState<Momento>('Adoração');
  const [aviso, setAviso] = useState<{ texto: string; local: 'lista' | 'geral' | 'resultado' } | null>(null);
  const { user: usuarioHub } = useAuth();
  const [usuarioMockQa, setUsuarioMockQa] = useState(() => sessaoMock());
  const user = usuarioHub ?? usuarioMockQa;
  const [vista, setVista] = useState<'montar' | 'entrar' | 'link-enviado' | 'meus-cultos'>('montar');
  const [email, setEmail] = useState(emailGuardado());
  const [igreja, setIgreja] = useState('');
  const [cidade, setCidade] = useState('');
  const [novidades, setNovidades] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [erroEntrada, setErroEntrada] = useState('');
  const [meusCultos, setMeusCultos] = useState<CultoSalvo[]>([]);
  const [carregandoCultos, setCarregandoCultos] = useState(false);
  const [cultoSalvoId, setCultoSalvoId] = useState<string | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [visitanteSalvo, setVisitanteSalvo] = useState(false);
  const [excluirId, setExcluirId] = useState<string | null>(null);
  const [convite, setConvite] = useState<RecursoTravado | null>(null);
  const [compartilhado, setCompartilhado] = useState(false);
  const pendenteProcessado = useRef(false);
  const resultadoRef = useRef<HTMLDivElement>(null);
  const avisoTimer = useRef<number | undefined>(undefined);

  const ordenadas = useMemo(() => ordenarPorMomento(musicas), [musicas]);
  const linkCompartilhavel = useMemo(() => {
    if (typeof window === 'undefined') return '';
    if (cultoSalvoId) return linkCultoSalvo(window.location.origin, cultoSalvoId);
    return montarLinkCompartilhavel(window.location.origin, culto, musicas, dataCulto);
  }, [culto, musicas, cultoSalvoId, dataCulto]);

  // Pixel MillionsNest da página (produto/mercado/página identificados).
  useEffect(() => {
    if (document.querySelector('script[data-product="domingo-escalado"]')) return;
    const script = document.createElement('script');
    script.src = '/mn-pixel.js';
    script.defer = true;
    script.dataset.product = 'domingo-escalado';
    script.dataset.market = 'br';
    script.dataset.page = 'amostra';
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    registrar('domingo_pronto_view', estadoDoLink?.culto ?? 'Santa Ceia', estadoDoLink?.musicas.length ?? 0);
    // Somente na abertura da página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const tituloAnterior = document.title;
    const langAnterior = document.documentElement.lang;
    document.title = 'Domingo Escalado — monte o louvor do culto grátis | MusicScale';
    document.documentElement.lang = 'pt-BR';

    const descricao =
      'Ferramenta gratuita do MusicScale: cole as músicas, organize a ordem e os momentos do culto e compartilhe com a equipe pelo WhatsApp. Sem cadastro.';
    const canonical = 'https://www.millionsnest.com/musicscale/domingo-escalado';
    const alterados: Array<{ elemento: Element; atributo: string; anterior: string | null }> = [];
    const definirMeta = (seletor: string, atributo: string, valor: string) => {
      const elemento = document.head.querySelector(seletor);
      if (!elemento) return;
      alterados.push({ elemento, atributo, anterior: elemento.getAttribute(atributo) });
      elemento.setAttribute(atributo, valor);
    };
    definirMeta('meta[name="description"]', 'content', descricao);
    definirMeta('meta[property="og:title"]', 'content', 'Domingo Escalado — seu culto pronto em 1 minuto');
    definirMeta('meta[property="og:description"]', 'content', descricao);
    definirMeta('meta[name="twitter:title"]', 'content', 'Domingo Escalado — seu culto pronto em 1 minuto');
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

  const marcarEditado = () => setCultoSalvoId(null);

  const trocarCulto = (novoCulto: Culto) => {
    marcarEditado();
    setCulto(novoCulto);
    setGerado(false);
    if (modo === 'sugestoes') setMusicas(SUGESTOES[novoCulto]);
  };

  const usarSugestoes = () => {
    marcarEditado();
    setModo('sugestoes');
    setMusicas(SUGESTOES[culto]);
    setGerado(false);
  };

  const usarListaColada = () => {
    marcarEditado();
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
    marcarEditado();
    const nome = limparNome(novaMusica);
    if (!nome) return;
    if (musicas.length >= LIMITES_GRATUITO.musicasPorCulto) {
      mostrarAviso(
        `No gratuito são até ${LIMITES_GRATUITO.musicasPorCulto} músicas por culto, e você já chegou lá. Dá para concluir e compartilhar assim; no MusicScale não há esse limite.`,
      );
      return;
    }
    setMusicas((atuais) => [...atuais, { nome, momento: novoMomento }]);
    setNovaMusica('');
    setGerado(false);
  };

  const mover = (indice: number, direcao: -1 | 1) => {
    marcarEditado();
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
    setCompartilhado(false);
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
    if (user) registrarCompartilhamento(user.uid);
    const texto = encodeURIComponent(mensagemEquipe(culto, linkCompartilhavel, dataCulto));
    window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener,noreferrer');
  };

  const copiarLink = async () => {
    const copiou = await copiarTexto(linkCompartilhavel);
    if (copiou) {
      registrar('domingo_pronto_shared', culto, musicas.length);
      setCompartilhado(true);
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
        title: `Culto de ${culto} — Domingo Escalado`,
        text: mensagemEquipe(culto, linkCompartilhavel, dataCulto),
        url: linkCompartilhavel,
      });
      registrar('domingo_pronto_shared', culto, musicas.length);
    } catch {
      // A pessoa cancelou o compartilhamento; nada a fazer.
    }
  };


  const compartilharImagem = async (
    alvo: { culto: Culto; musicas: MusicaDomingoPronto[]; dataCulto: string; link: string },
  ) => {
    try {
      const blob = await gerarImagemCulto(alvo);
      const arquivo = new File([blob], 'domingo-escalado-culto.png', { type: 'image/png' });
      const texto = mensagemEquipe(alvo.culto, alvo.link, alvo.dataCulto);
      registrar('domingo_pronto_image_shared', alvo.culto, alvo.musicas.length, 'imagem');
      setCompartilhado(true);
      if (user) registrarCompartilhamento(user.uid);
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: fraseDataCulto(alvo.culto, alvo.dataCulto), text: texto });
        return;
      }
      const url = URL.createObjectURL(blob);
      const baixar = document.createElement('a');
      baixar.href = url;
      baixar.download = 'domingo-escalado-culto.png';
      baixar.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      await copiarTexto(texto);
      mostrarAviso(
        'Imagem baixada e mensagem copiada. Anexe a imagem no WhatsApp e cole a mensagem com o link.',
        'resultado',
      );
      window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
    } catch {
      mostrarAviso('Não consegui gerar a imagem agora. O link continua funcionando para compartilhar.', 'resultado');
    }
  };

  const salvarNoMusicScale = async () => {
    registrar('domingo_pronto_save_clicked', culto, musicas.length);
    try {
      localStorage.removeItem('mn_domingo_pronto_conta_gratis');
    } catch {
      // Segue o fluxo normal de login.
    }
    sessionStorage.setItem(
      'mn_domingo_pronto',
      JSON.stringify({ culto, musicas: ordenadas, criadoEm: new Date().toISOString() }),
    );
    sessionStorage.setItem('mn_musicscale_trial_after_login', '1');
    await copiarTexto(listaFormatada(culto, musicas));
    window.location.assign('/login?next=%2Ftrial');
  };

  const extrasPerfil = () => ({ igreja, cidade, novidades });

  const carregarMeusCultos = async (uid: string) => {
    setCarregandoCultos(true);
    try {
      const [lista, perfil] = await Promise.all([listarMeusCultos(uid), lerPerfil(uid)]);
      setMeusCultos(lista);
      if (perfil) {
        setIgreja(perfil.igreja);
        setCidade(perfil.cidade);
        setNovidades(perfil.novidades);
      }
    } catch {
      mostrarAviso('Não consegui carregar seus cultos agora. Tente de novo em instantes.');
    } finally {
      setCarregandoCultos(false);
    }
  };

  const abrirMeusCultos = async () => {
    if (!user) {
      setVista('entrar');
      return;
    }
    setVista('meus-cultos');
    await carregarMeusCultos(user.uid);
  };

  const abrirConvite = (recurso: RecursoTravado) => {
    registrar('domingo_pronto_locked_feature', culto, musicas.length, recurso);
    setConvite(recurso);
  };

  const usarKitPastor = () => {
    registrar('domingo_pronto_locked_feature', culto, musicas.length, 'kit_pastor');
  };

  // Toque nos cards de anúncio interativos: só qual demonstração foi usada,
  // sem nenhum dado da pessoa ou das músicas dela.
  const tocarDemo = (recurso: RecursoDemo) => {
    registrar('domingo_pronto_locked_feature', culto, musicas.length, recurso);
  };

  const salvarCultoAtual = async (usuario = user) => {
    if (!usuario || musicas.length === 0) return;
    if (musicas.length > LIMITES_GRATUITO.musicasPorCulto) {
      mostrarAviso(
        `No gratuito são até ${LIMITES_GRATUITO.musicasPorCulto} músicas por culto. Tire ${musicas.length - LIMITES_GRATUITO.musicasPorCulto} para salvar aqui, ou teste o MusicScale sem esse limite.`,
        'resultado',
      );
      return;
    }
    if (!editandoId) {
      const existentes = meusCultos.length > 0 ? meusCultos : await listarMeusCultos(usuario.uid).catch(() => []);
      const inicio = inicioDaSemana(new Date()).getTime();
      const destaSemana = existentes.filter((item) => (item.criadoEm?.getTime() ?? 0) >= inicio).length;
      if (destaSemana >= LIMITES_GRATUITO.cultosPorSemana) {
        abrirConvite('limite_semanal');
        return;
      }
    }
    setEntrando(true);
    setErroEntrada('');
    try {
      await garantirPerfil(usuario, extrasPerfil());
      if (editandoId) {
        await atualizarCultoSalvo(editandoId, culto, musicas, dataCulto);
        setCultoSalvoId(editandoId);
      } else {
        const id = await salvarNovoCulto(usuario, culto, musicas, dataCulto);
        setCultoSalvoId(id);
        setEditandoId(id);
      }
      registrar('domingo_pronto_culto_saved', culto, musicas.length);
      setVista('meus-cultos');
      await carregarMeusCultos(usuario.uid);
      mostrarAviso('Culto salvo na sua área gratuita do Domingo Escalado.', 'geral');
    } catch {
      setErroEntrada('Não consegui salvar agora. Confira sua conexão e tente de novo.');
      mostrarAviso('Não consegui salvar agora. Confira sua conexão e tente de novo.', 'resultado');
    } finally {
      setEntrando(false);
    }
  };

  const pedirSalvarGratis = () => {
    registrar('domingo_pronto_save_clicked', culto, musicas.length);
    if (user) {
      void salvarCultoAtual();
      return;
    }
    guardarPendente({ culto, dataCulto, musicas: ordenadas, ...extrasPerfil() });
    setVista('entrar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const enviarLink = async (event: FormEvent) => {
    event.preventDefault();
    const limpo = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo)) {
      setErroEntrada('Confira o e-mail: parece incompleto.');
      return;
    }
    setEntrando(true);
    setErroEntrada('');
    guardarPendente({ culto, dataCulto, musicas: ordenadas, ...extrasPerfil() });
    registrar('domingo_pronto_signup_started', culto, musicas.length);
    try {
      await enviarLinkEmail(limpo);
      setVista('link-enviado');
    } catch (erro) {
      const codigo = (erro as { code?: string })?.code ?? '';
      setErroEntrada(
        codigo === 'domingo/conta-google'
          ? 'Este e-mail já tem conta MillionsNest pelo Google. Toque em “Continuar com o Google” para entrar na mesma conta, sem cadastro duplicado.'
          : codigo === 'auth/operation-not-allowed'
            ? 'O link por e-mail está sendo liberado. Use o Google por enquanto, é grátis do mesmo jeito.'
            : 'Não consegui enviar o link agora. Tente de novo ou entre com o Google.',
      );
    } finally {
      setEntrando(false);
    }
  };

  const entrarGoogle = async () => {
    setEntrando(true);
    setErroEntrada('');
    guardarPendente({ culto, dataCulto, musicas: ordenadas, ...extrasPerfil() });
    registrar('domingo_pronto_signup_started', culto, musicas.length);
    try {
      const usuario = await entrarComGoogle();
      setUsuarioMockQa(sessaoMock());
      registrar('domingo_pronto_signup_completed', culto, musicas.length);
      await salvarCultoAtual(usuario);
    } catch (erro) {
      const codigo = (erro as { code?: string })?.code ?? '';
      setErroEntrada(
        codigo === 'auth/account-exists-with-different-credential'
          ? 'Este e-mail já tem conta MillionsNest por link de e-mail. Peça o link acima para entrar na mesma conta, sem cadastro duplicado.'
          : 'A entrada com o Google não foi concluída. Tente de novo.',
      );
      setEntrando(false);
    }
  };

  const abrirCultoSalvo = (salvo: CultoSalvo) => {
    setCulto(salvo.culto);
    setDataCulto(salvo.dataCulto);
    setMusicas(salvo.musicas);
    setModo('tenho');
    setGerado(true);
    setEditandoId(salvo.id);
    setCultoSalvoId(salvo.id);
    setVisitanteSalvo(false);
    setVista('montar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const duplicar = async (_salvo: CultoSalvo) => {
    abrirConvite('clonar');
  };

  const excluir = async (salvo: CultoSalvo) => {
    try {
      await excluirCultoSalvo(salvo.id);
      setExcluirId(null);
      if (editandoId === salvo.id) {
        setEditandoId(null);
        setCultoSalvoId(null);
      }
      setMeusCultos((atuais) => atuais.filter((item) => item.id !== salvo.id));
      mostrarAviso('Culto excluído da sua área gratuita.');
    } catch {
      mostrarAviso('Não consegui excluir agora. Tente de novo.');
    }
  };

  const compartilharSalvo = async (salvo: CultoSalvo) => {
    const link = linkCultoSalvo(window.location.origin, salvo.id);
    registrar('domingo_pronto_shared', salvo.culto, salvo.musicas.length);
    if (user) registrarCompartilhamento(user.uid);
    const texto = encodeURIComponent(mensagemEquipe(salvo.culto, link, salvo.dataCulto));
    window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener,noreferrer');
  };

  const copiarLinkSalvo = async (salvo: CultoSalvo) => {
    const copiou = await copiarTexto(linkCultoSalvo(window.location.origin, salvo.id));
    if (copiou) {
      registrar('domingo_pronto_shared', salvo.culto, salvo.musicas.length);
      mostrarAviso('Link curto copiado. É só colar no grupo da equipe.');
    }
  };

  const salvarPerfil = async () => {
    if (!user) return;
    try {
      await garantirPerfil(user, extrasPerfil());
      await salvarPerfilLeve(user.uid, extrasPerfil());
      mostrarAviso('Dados salvos. Obrigado por contar da sua igreja.');
    } catch {
      mostrarAviso('Não consegui salvar seus dados agora.');
    }
  };

  const sair = async () => {
    await sairDaContaGratis();
    setUsuarioMockQa(null);
    setMeusCultos([]);
    setEditandoId(null);
    setCultoSalvoId(null);
    setVista('montar');
    mostrarAviso('Você saiu da conta gratuita. Seus cultos continuam salvos para quando voltar.');
  };

  // Link curto de culto salvo (?s=id): leitura pública, sem expor a dona.
  useEffect(() => {
    const id = new URLSearchParams(search).get('s');
    if (!id) return;
    let ativo = true;
    obterCultoCompartilhado(id)
      .then((salvo) => {
        if (!ativo || !salvo) return;
        setCulto(salvo.culto);
        setDataCulto(salvo.dataCulto);
        setMusicas(salvo.musicas);
        setModo('tenho');
        setGerado(true);
        setCultoSalvoId(salvo.id);
        setVisitanteSalvo(true);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [search]);

  // Retorno do link mágico: conclui a entrada e salva o culto pendente.
  useEffect(() => {
    if (!ehLinkDeEntrada(window.location.href) || pendenteProcessado.current) return;
    const emailSalvo = emailGuardado();
    if (!emailSalvo) {
      setVista('entrar');
      setErroEntrada('Abra o link no mesmo aparelho ou informe seu e-mail para concluir.');
      return;
    }
    pendenteProcessado.current = true;
    setEntrando(true);
    concluirLinkEmail(emailSalvo, window.location.href)
      .then(async (usuario) => {
        setUsuarioMockQa(sessaoMock());
        window.history.replaceState(null, '', '/musicscale/domingo-escalado');
        registrar('domingo_pronto_signup_completed', culto, musicas.length);
        const pendente = lerPendente();
        if (pendente) {
          setCulto(pendente.culto);
          setMusicas(pendente.musicas);
          setIgreja(pendente.igreja);
          setCidade(pendente.cidade);
          setNovidades(pendente.novidades);
          await garantirPerfil(usuario, pendente);
          setDataCulto(pendente.dataCulto);
          const id = await salvarNovoCulto(usuario, pendente.culto, pendente.musicas, pendente.dataCulto);
          setCultoSalvoId(id);
          setEditandoId(id);
          setGerado(true);
          registrar('domingo_pronto_culto_saved', pendente.culto, pendente.musicas.length);
          limparPendente();
        }
        setVista('meus-cultos');
        await carregarMeusCultos(usuario.uid);
        mostrarAviso('Pronto: seu culto está salvo na sua área gratuita.');
      })
      .catch((erro) => {
        console.warn('[DomingoPronto] link de entrada recusado:', (erro as { code?: string })?.code ?? 'sem-codigo', erro instanceof Error ? erro.stack : '');
        setVista('entrar');
        setErroEntrada('Esse link expirou ou já foi usado. Peça um novo link abaixo.');
      })
      .finally(() => setEntrando(false));
    // Somente na abertura com link de entrada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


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
              className="h-11 w-11 object-contain"
            />
            <span className="leading-tight">
              <span className="block text-[17px] font-bold tracking-tight">MusicScale</span>
              <span className="block text-[11px] text-[#A7B4CC]">Menos caos. Mais propósito.</span>
            </span>
          </Link>
          <nav aria-label="MusicScale" className="ml-auto flex items-center gap-2 sm:gap-5">
            <span className="hidden text-sm font-medium text-[#CBD5E1] sm:block">Ferramentas gratuitas</span>
            <button
              type="button"
              onClick={() => void abrirMeusCultos()}
              className={`inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-blue-100 transition hover:bg-white/[.07] hover:text-white ${FOCO}`}
            >
              {user ? 'Meus cultos' : 'Entrar grátis'}
            </button>
          </nav>
        </header>

        <main>
          <section className="pt-12 sm:pt-16" aria-labelledby="domingo-escalado-titulo">
            <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-cyan-300">
              Ferramenta gratuita · monte sem cadastro
            </p>
            <h1
              id="domingo-escalado-titulo"
              className="mt-4 max-w-[760px] text-balance text-[clamp(2.35rem,6vw,3.7rem)] font-extrabold leading-[1.04] tracking-[-.045em]"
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
            <p className="mt-4 max-w-[560px] text-[15px] leading-relaxed text-[#A7B4CC] sm:text-base">
              Cole as músicas que você já escolheu e receba a ordem do culto pronta para enviar à equipe.
            </p>
            <p className="mt-3 text-[13px] text-[#7E8CA6]">
              O Domingo Pronto agora é Domingo Escalado: mesma ferramenta gratuita do MusicScale, nome novo.
            </p>
            {(estadoDoLink || visitanteSalvo) && (
              <p className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-400/[.07] px-4 py-2 text-sm text-cyan-100">
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                Culto compartilhado com você. Use como base, edite e monte o seu.
              </p>
            )}
          </section>

          {vista === 'montar' && (
            <>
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

              <div className="mt-5">
                <label htmlFor="data-culto" className="text-sm font-semibold text-blue-50">
                  Data do culto
                </label>
                <input
                  id="data-culto"
                  type="date"
                  value={dataCulto}
                  onChange={(event) => {
                    setDataCulto(event.target.value);
                    marcarEditado();
                  }}
                  className={`mt-2 min-h-12 w-full rounded-2xl border border-sky-200/[.16] bg-[#0B1B2A] px-4 text-[15px] text-white [color-scheme:dark] sm:w-[240px] ${FOCO}`}
                />
                <p className="mt-2 text-xs text-[#8FA1BD]">
                  {fraseDataCulto(culto, dataCulto)} — é essa frase que vai na imagem e na
                  mensagem para a equipe.
                </p>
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
                      <span className="block truncate text-sm font-semibold tracking-[-.01em]">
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
                        marcarEditado();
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
                        marcarEditado();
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
                Monte e compartilhe sem cadastro. Para guardar seus cultos, salve grátis com seu e-mail.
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
                      <h2 className="text-base font-bold tracking-[-.02em]">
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
                        <span className="flex items-start justify-between gap-2">
                          <span className="min-w-0 text-sm font-semibold leading-snug">{musica.nome}</span>
                          <button
                            type="button"
                            onClick={() => abrirConvite('cifra_tom')}
                            aria-label={`Definir tom de ${musica.nome} no MusicScale`}
                            className={`shrink-0 rounded-full border border-dashed border-sky-200/[.25] px-2 py-0.5 text-[10px] font-semibold text-[#8FA1BD] transition hover:border-cyan-300/[.5] hover:text-cyan-100 ${FOCO}`}
                          >
                            tom não definido
                          </button>
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-[#93A5BE]">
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
                      <span className="truncate">{cultoSalvoId ? exibirLinkCultoSalvo(linkCompartilhavel) : exibirLinkCompartilhavel(linkCompartilhavel)}</span>
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#8FA1BD]">
                      Quem tiver o link vê esta lista. Compartilhe só com a sua equipe.
                    </p>
                    <button
                      type="button"
                      onClick={() => void compartilharImagem({ culto, musicas, dataCulto, link: linkCompartilhavel })}
                      className={`mt-4 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-white shadow-[0_14px_34px_rgba(79,70,229,.35)] transition motion-safe:hover:brightness-110 ${FOCO}`}
                      style={{ background: GRADIENTE }}
                    >
                      <ImageDown className="h-4 w-4" aria-hidden="true" />
                      Compartilhar imagem no WhatsApp
                    </button>
                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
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
                  <ProntidaoDomingo quantidadeMusicas={musicas.length} onAbrir={abrirConvite} />
                  <div className="mt-5 rounded-2xl border border-violet-300/[.2] bg-violet-500/[.07] p-4">
                    <h3 className="flex items-center gap-2 text-[15px] font-bold">
                      <Music2 className="h-4 w-4 text-fuchsia-300" aria-hidden="true" />
                      Guarde este culto para a próxima semana
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#B9C4D3]">
                      Salve grátis com seu e-mail, aqui no Domingo Escalado. Sem cartão, sem senha
                      nova e sem mexer na escala ou no repertório da sua igreja no app.
                    </p>
                    <button
                      type="button"
                      disabled={entrando}
                      onClick={pedirSalvarGratis}
                      className={`mt-3 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-white shadow-[0_14px_34px_rgba(79,70,229,.35)] transition motion-safe:hover:brightness-110 disabled:opacity-60 ${FOCO}`}
                      style={{ background: GRADIENTE }}
                    >
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      {entrando ? 'Salvando…' : editandoId ? 'Salvar alterações grátis' : 'Salvar meus cultos grátis'}
                    </button>
                  </div>
                  <VitrineMusicScale compartilhado={compartilhado} onAbrir={abrirConvite} />
                  <KitPastor onUsar={usarKitPastor} />
                  <button
                    type="button"
                    onClick={salvarNoMusicScale}
                    className={`mt-4 flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-sky-200/[.1] bg-white/[.025] px-4 text-left transition hover:bg-white/[.05] ${FOCO}`}
                  >
                    <span className="text-[13px] leading-snug text-[#A7B4CC]">
                      <span className="font-semibold text-blue-50">O domingo sem sobressalto</span>
                      {' '}· equipe cuidada e confirmada, cada voz no seu tom, ensaio na hora
                    </span>
                    <span className="shrink-0 text-[13px] font-semibold text-cyan-200">Teste grátis por 7 dias</span>
                  </button>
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

          {gerado && musicas.length > 0 && (
            <CardsAnuncioMusicScale onDemo={tocarDemo} onTestar={salvarNoMusicScale} />
          )}

          <section
            aria-label="Como funciona"
            className="mt-12 grid gap-3 sm:grid-cols-3"
          >
            {[
              ['1 · Cole ou escolha', 'A lista que já está no seu WhatsApp, ou sugestões pelo tipo de culto.'],
              ['2 · Organize os momentos', 'Abertura, adoração, Ceia, resposta e encerramento na ordem certa.'],
              ['3 · Envie e guarde grátis', 'Link para a equipe e seus cultos salvos com e-mail, sem pagar nada.'],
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

            </>
          )}

          {vista === 'entrar' && (
            <section
              aria-labelledby="entrar-titulo"
              className="mx-auto mt-10 w-full max-w-[560px] rounded-[24px] border border-sky-200/[.16] bg-white/[.045] p-6 shadow-[0_28px_80px_rgba(2,6,23,.42)] backdrop-blur-xl sm:p-8"
            >
              <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-cyan-300">
                Sua conta MillionsNest · grátis, sem cartão
              </p>
              <h2 id="entrar-titulo" className="mt-3 text-2xl font-extrabold tracking-[-.03em]">
                Salve seus cultos com seu e-mail
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#A7B4CC]">
                Cadastre-se aqui mesmo, sem sair desta página: enviamos um link de entrada
                para o seu e-mail e você continua aqui. Por baixo é a sua conta MillionsNest,
                começando pelo Domingo Escalado gratuito — a mesma conta vale depois no painel e
                nos produtos que você assinar. Sem senha nova, sem pagamento e sem mexer na
                escala ou no repertório da sua igreja no app. Seu culto atual é salvo
                automaticamente ao entrar.
              </p>

              {erroEntrada && (
                <p role="alert" className="mt-4 rounded-2xl border border-rose-300/[.3] bg-rose-500/[.08] px-4 py-3 text-sm font-medium text-rose-100">
                  {erroEntrada}
                </p>
              )}

              <form onSubmit={enviarLink} className="mt-6">
                <label htmlFor="email-gratis" className="text-sm font-semibold text-blue-50">
                  Seu e-mail
                </label>
                <input
                  id="email-gratis"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="voce@exemplo.com"
                  className={`mt-2 min-h-[52px] w-full rounded-2xl border border-sky-200/[.16] bg-[#020617]/50 px-4 text-[15px] text-white placeholder:text-[#7C8AA5] ${FOCO}`}
                />
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="igreja-gratis" className="text-sm font-semibold text-blue-50">
                      Sua igreja <span className="font-normal text-[#8FA1BD]">(opcional)</span>
                    </label>
                    <input
                      id="igreja-gratis"
                      value={igreja}
                      onChange={(event) => setIgreja(event.target.value)}
                      maxLength={120}
                      placeholder="Nome da igreja"
                      className={`mt-2 min-h-12 w-full rounded-2xl border border-sky-200/[.16] bg-[#020617]/50 px-4 text-[15px] text-white placeholder:text-[#7C8AA5] ${FOCO}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cidade-gratis" className="text-sm font-semibold text-blue-50">
                      Cidade <span className="font-normal text-[#8FA1BD]">(opcional)</span>
                    </label>
                    <input
                      id="cidade-gratis"
                      value={cidade}
                      onChange={(event) => setCidade(event.target.value)}
                      maxLength={120}
                      placeholder="Sua cidade"
                      className={`mt-2 min-h-12 w-full rounded-2xl border border-sky-200/[.16] bg-[#020617]/50 px-4 text-[15px] text-white placeholder:text-[#7C8AA5] ${FOCO}`}
                    />
                  </div>
                </div>
                <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-[#B9C4D3]">
                  <input
                    type="checkbox"
                    checked={novidades}
                    onChange={(event) => setNovidades(event.target.checked)}
                    className={`mt-1 h-5 w-5 shrink-0 accent-cyan-400 ${FOCO}`}
                  />
                  Quero receber novidades e dicas do MusicScale por e-mail. Opcional, sem spam.
                </label>
                <button
                  type="submit"
                  disabled={entrando}
                  className={`mt-5 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-extrabold text-white shadow-[0_16px_38px_rgba(79,70,229,.38)] transition motion-safe:hover:brightness-110 disabled:opacity-60 ${FOCO}`}
                  style={{ background: GRADIENTE }}
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {entrando ? 'Enviando…' : 'Receber link e salvar grátis'}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-sky-200/[.14]" />
                <span className="text-xs font-bold uppercase tracking-[.14em] text-[#8FA1BD]">ou</span>
                <span className="h-px flex-1 bg-sky-200/[.14]" />
              </div>
              <button
                type="button"
                disabled={entrando}
                onClick={() => void entrarGoogle()}
                className={`inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-sky-200/[.2] bg-white/[.05] px-4 text-sm font-extrabold text-blue-50 transition hover:bg-white/[.09] disabled:opacity-60 ${FOCO}`}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Continuar com o Google
              </button>
              <button
                type="button"
                onClick={() => setVista('montar')}
                className={`mt-4 min-h-11 w-full rounded-2xl px-4 text-sm font-bold text-[#A7B4CC] transition hover:bg-white/[.06] hover:text-white ${FOCO}`}
              >
                Voltar ao culto
              </button>
              <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-[#8FA1BD]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Seus cultos ficam na sua área do Domingo Escalado. Só você edita; quem recebe o
                link só vê a ordem das músicas.
              </p>
            </section>
          )}

          {vista === 'link-enviado' && (
            <section
              aria-labelledby="link-enviado-titulo"
              className="mx-auto mt-10 w-full max-w-[560px] rounded-[24px] border border-cyan-300/[.2] bg-white/[.045] p-6 text-center shadow-[0_28px_80px_rgba(2,6,23,.42)] backdrop-blur-xl sm:p-8"
            >
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-300/[.22] bg-cyan-400/[.08]" aria-hidden="true">
                <Mail className="h-6 w-6 text-cyan-300" />
              </span>
              <h2 id="link-enviado-titulo" className="mt-5 text-2xl font-extrabold tracking-[-.03em]">
                Link enviado para {email}
              </h2>
              <p className="mx-auto mt-3 max-w-[420px] text-sm leading-relaxed text-[#A7B4CC]">
                Abra seu e-mail neste aparelho e toque no link. Seu culto é salvo
                automaticamente e você cai em “Meus cultos”. Se não chegar em alguns minutos,
                confira o spam ou peça um novo link.
              </p>
              <button
                type="button"
                onClick={() => setVista('entrar')}
                className={`mt-6 min-h-12 w-full rounded-2xl border border-sky-200/[.2] bg-white/[.05] px-4 text-sm font-extrabold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
              >
                Usar outro e-mail ou o Google
              </button>
            </section>
          )}

          {vista === 'meus-cultos' && (
            <section aria-labelledby="meus-cultos-titulo" className="mx-auto mt-10 w-full max-w-[860px]">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-cyan-300">
                    Sua área gratuita
                  </p>
                  <h2 id="meus-cultos-titulo" className="mt-2 text-[28px] font-extrabold tracking-[-.035em]">
                    Meus cultos
                  </h2>
                  <p className="mt-2 max-w-[520px] text-sm leading-relaxed text-[#A7B4CC]">
                    {user?.email ? `Salvos em ${user.email}. ` : ''}
                    Ajuste, compartilhe e guarde o culto da semana.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditandoId(null);
                      setCultoSalvoId(null);
                      setGerado(false);
                      setVista('montar');
                    }}
                    className={`inline-flex min-h-12 items-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-white transition motion-safe:hover:brightness-110 ${FOCO}`}
                    style={{ background: GRADIENTE }}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Novo culto
                  </button>
                  <button
                    type="button"
                    onClick={() => void sair()}
                    className={`min-h-12 rounded-2xl border border-sky-200/[.2] bg-white/[.05] px-4 text-sm font-bold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
                  >
                    Sair
                  </button>
                </div>
              </div>

              {avisoInline('geral')}

              {carregandoCultos ? (
                <p className="mt-8 rounded-[20px] border border-sky-200/[.12] bg-white/[.035] p-6 text-sm text-[#A7B4CC]" role="status">
                  Carregando seus cultos…
                </p>
              ) : meusCultos.length === 0 ? (
                <div className="mt-8 rounded-[20px] border border-sky-200/[.12] bg-white/[.035] p-6 text-center">
                  <ListMusic className="mx-auto h-7 w-7 text-cyan-300" aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-bold">Nenhum culto salvo ainda</h3>
                  <p className="mx-auto mt-2 max-w-[420px] text-sm leading-relaxed text-[#A7B4CC]">
                    Monte o culto da semana e salve aqui para duplicar no próximo domingo sem
                    começar do zero.
                  </p>
                </div>
              ) : (
                <ul className="mt-8 grid gap-4 sm:grid-cols-2" aria-label="Cultos salvos">
                  {meusCultos.slice(0, LIMITES_GRATUITO.historicoVisivel).map((salvo) => (
                    <li
                      key={salvo.id}
                      className="min-w-0 overflow-hidden rounded-[22px] border border-sky-200/[.14] bg-white/[.04] p-5 shadow-[0_20px_55px_rgba(2,6,23,.3)] backdrop-blur"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-[15px] font-bold tracking-[-.02em]">{salvo.titulo}</h3>
                          <p className="mt-1 text-[13px] text-[#A7B4CC]">
                            {salvo.musicas.length} {salvo.musicas.length === 1 ? 'música' : 'músicas'} · ≈ {tempoEstimadoMin(salvo.musicas)} min
                            {salvo.atualizadoEm
                              ? ` · ${salvo.atualizadoEm.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}`
                              : ''}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-cyan-300/[.22] px-3 py-1 text-[11px] font-extrabold text-cyan-100">
                          {salvo.culto}
                        </span>
                      </div>
                      <p className="mt-3 line-clamp-2 break-words text-[13px] leading-relaxed text-[#B9C4D3]">
                        {ordenarPorMomento(salvo.musicas).map((musica) => musica.nome).join(' · ')}
                      </p>
                      <p className="mt-3 flex items-center gap-2 truncate rounded-full border border-cyan-300/[.18] bg-[#020617]/45 px-3 py-2 text-[12px] font-semibold text-cyan-200">
                        <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {exibirLinkCultoSalvo(linkCultoSalvo(window.location.origin, salvo.id))}
                        </span>
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => abrirCultoSalvo(salvo)}
                          className={`min-h-11 rounded-xl px-3 text-sm font-extrabold text-white transition motion-safe:hover:brightness-110 ${FOCO}`}
                          style={{ background: GRADIENTE }}
                        >
                          Abrir e editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void duplicar(salvo)}
                          className={`min-h-11 rounded-xl border border-sky-200/[.2] bg-white/[.05] px-3 text-sm font-bold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Lock className="h-3.5 w-3.5 text-fuchsia-300" aria-hidden="true" />
                            Clonar culto
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void compartilharSalvo(salvo)}
                          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-200/[.2] bg-white/[.05] px-3 text-sm font-bold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => void compartilharImagem({
                            culto: salvo.culto,
                            musicas: salvo.musicas,
                            dataCulto: salvo.dataCulto,
                            link: linkCultoSalvo(window.location.origin, salvo.id),
                          })}
                          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-200/[.2] bg-white/[.05] px-3 text-sm font-bold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
                        >
                          <ImageDown className="h-4 w-4" aria-hidden="true" />
                          Imagem
                        </button>
                        <button
                          type="button"
                          onClick={() => void copiarLinkSalvo(salvo)}
                          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-200/[.2] bg-white/[.05] px-3 text-sm font-bold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
                        >
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          Copiar link
                        </button>
                      </div>
                      {excluirId === salvo.id ? (
                        <div className="mt-3 rounded-2xl border border-rose-300/[.28] bg-rose-500/[.07] p-3" role="alert">
                          <p className="text-sm font-semibold text-rose-50">
                            Excluir este culto? O link dele para de funcionar.
                          </p>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => void excluir(salvo)}
                              className={`min-h-11 rounded-xl bg-rose-500 px-3 text-sm font-extrabold text-white transition hover:bg-rose-400 ${FOCO}`}
                            >
                              Excluir
                            </button>
                            <button
                              type="button"
                              onClick={() => setExcluirId(null)}
                              className={`min-h-11 rounded-xl border border-sky-200/[.2] bg-white/[.05] px-3 text-sm font-bold text-blue-50 ${FOCO}`}
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setExcluirId(salvo.id)}
                          className={`mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-[#94A3B8] transition hover:bg-rose-500/[.08] hover:text-rose-200 ${FOCO}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Excluir
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {meusCultos.length > 0 && (
                <div className="mt-8 rounded-[22px] border border-violet-300/[.2] bg-violet-500/[.06] p-5">
                  <h3 className="flex items-center gap-2 text-[15px] font-bold">
                    <Library className="h-4 w-4 text-fuchsia-300" aria-hidden="true" />
                    Sua biblioteca já tem{' '}
                    {new Set(meusCultos.flatMap((salvo) => salvo.musicas.map((m) => m.nome.trim().toLowerCase()))).size}{' '}
                    {new Set(meusCultos.flatMap((salvo) => salvo.musicas.map((m) => m.nome.trim().toLowerCase()))).size === 1 ? 'música' : 'músicas'}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#B9C4D3]">
                    Cada culto salvo guarda um pedaço da história do seu ministério. No MusicScale, sua biblioteca vira a memória da igreja, com cifra, tom de cada vocal e histórico.
                  </p>
                  <button
                    type="button"
                    onClick={() => abrirConvite('biblioteca')}
                    className={`mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-cyan-300/[.3] bg-cyan-400/[.07] px-3.5 text-[13px] font-extrabold text-cyan-50 transition hover:bg-cyan-400/[.13] ${FOCO}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Ver minha biblioteca virar memória da igreja
                  </button>
                  <VitrineMusicScale onAbrir={abrirConvite} />
                </div>
              )}

              <div className="mt-8">
                <KitPastor onUsar={usarKitPastor} />
              </div>

              <p className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#8FA1BD]">
                <span className="font-semibold text-[#B9C4D3]">Sua conta MillionsNest</span>
                <span aria-hidden="true">·</span>
                <span>Domingo Escalado ativo, grátis</span>
              </p>

              <div className="mt-8 rounded-[22px] border border-sky-200/[.12] bg-white/[.035] p-5 backdrop-blur">
                <h3 className="text-[15px] font-bold">Sua igreja, se quiser contar</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#A7B4CC]">
                  Opcional. Ajuda a gente a entender quem o Domingo Escalado está servindo.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="perfil-igreja" className="text-sm font-semibold text-blue-50">Igreja</label>
                    <input
                      id="perfil-igreja"
                      value={igreja}
                      onChange={(event) => setIgreja(event.target.value)}
                      maxLength={120}
                      placeholder="Nome da igreja"
                      className={`mt-2 min-h-12 w-full rounded-2xl border border-sky-200/[.16] bg-[#020617]/50 px-4 text-[15px] text-white placeholder:text-[#7C8AA5] ${FOCO}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="perfil-cidade" className="text-sm font-semibold text-blue-50">Cidade</label>
                    <input
                      id="perfil-cidade"
                      value={cidade}
                      onChange={(event) => setCidade(event.target.value)}
                      maxLength={120}
                      placeholder="Sua cidade"
                      className={`mt-2 min-h-12 w-full rounded-2xl border border-sky-200/[.16] bg-[#020617]/50 px-4 text-[15px] text-white placeholder:text-[#7C8AA5] ${FOCO}`}
                    />
                  </div>
                </div>
                <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-[#B9C4D3]">
                  <input
                    type="checkbox"
                    checked={novidades}
                    onChange={(event) => setNovidades(event.target.checked)}
                    className={`mt-1 h-5 w-5 shrink-0 accent-cyan-400 ${FOCO}`}
                  />
                  Quero receber novidades e dicas do MusicScale por e-mail.
                </label>
                <button
                  type="button"
                  onClick={() => void salvarPerfil()}
                  className={`mt-4 min-h-11 rounded-xl border border-cyan-300/[.3] bg-cyan-400/[.07] px-4 text-sm font-extrabold text-cyan-50 transition hover:bg-cyan-400/[.13] ${FOCO}`}
                >
                  Salvar dados
                </button>
              </div>
            </section>
          )}

          <footer className="mt-14 flex flex-col items-center gap-3 border-t border-sky-200/[.1] pt-7 text-center">
            <img src="/brand/musicscale/v1/mark-192.png" alt="" className="h-9 w-9 object-contain" />
            <p className="text-sm text-[#A7B4CC]">
              Domingo Escalado é uma ferramenta gratuita do{' '}
              <Link to="/musicscale" className={`font-semibold text-cyan-200 hover:text-white ${FOCO} rounded`}>
                MusicScale
              </Link>
              . Menos caos. Mais propósito.
            </p>
          </footer>
        </main>
      </div>

      {convite && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#020617]/70 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="convite-titulo"
          onClick={() => setConvite(null)}
        >
          <div
            className="w-full max-w-[480px] rounded-[24px] border border-violet-300/[.25] bg-[#0B1220] p-6 shadow-[0_32px_90px_rgba(2,6,23,.6)]"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-fuchsia-300">
              Recurso do MusicScale
            </p>
            <h2 id="convite-titulo" className="mt-3 text-xl font-extrabold tracking-[-.025em]">
              {CONVITE_TRAVADO[convite].titulo}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#B9C4D3]">
              {CONVITE_TRAVADO[convite].texto}
              {convite === 'limite_semanal'
                ? ` Liberação em ${proximaLiberacao().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}.`
                : ''}
            </p>
            <button
              type="button"
              onClick={salvarNoMusicScale}
              className={`mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-white shadow-[0_14px_34px_rgba(79,70,229,.35)] transition motion-safe:hover:brightness-110 ${FOCO}`}
              style={{ background: GRADIENTE }}
            >
              Testar o MusicScale grátis
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="mt-2 text-center text-xs text-[#8FA1BD]">7 dias grátis, sem cartão.</p>
            <button
              type="button"
              onClick={() => setConvite(null)}
              className={`mt-3 min-h-12 w-full rounded-2xl border border-sky-200/[.2] bg-white/[.05] px-4 text-sm font-extrabold text-blue-50 transition hover:bg-white/[.09] ${FOCO}`}
            >
              Continuar no gratuito
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
