// Domingo Escalado — lógica pura da ferramenta gratuita pública.
// Zero backend: o estado compartilhável viaja codificado na própria URL.

export const CULTOS = ['Domingo', 'Santa Ceia', 'Jovens', 'Família', 'Missões'] as const;
export type Culto = (typeof CULTOS)[number];

export const CULTOS_CODIGO: Record<Culto, string> = {
  Domingo: 'domingo',
  'Santa Ceia': 'santa-ceia',
  Jovens: 'jovens',
  Família: 'familia',
  Missões: 'missoes',
};

export const MOMENTOS = ['Abertura', 'Adoração', 'Ceia', 'Resposta', 'Encerramento'] as const;
export type Momento = (typeof MOMENTOS)[number];

export interface MusicaDomingoPronto {
  nome: string;
  momento: Momento;
}

export const MAX_MUSICAS = 12;

/**
 * Limites do gratuito (decisão de Daniel, 27/12/2026). Único lugar
 * configurável: 1 culto novo por semana, 6 músicas por culto,
 * histórico visível dos últimos 8. Compartilhar nunca tem limite.
 */
export const LIMITES_GRATUITO = {
  cultosPorSemana: 1,
  musicasPorCulto: 6,
  historicoVisivel: 8,
} as const;

/** Segunda-feira da semana da data (semana do culto: seg a dom). */
export function inicioDaSemana(data: Date): Date {
  const copia = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  const dia = copia.getDay();
  copia.setDate(copia.getDate() - ((dia + 6) % 7));
  return copia;
}

export function proximaLiberacao(agora = new Date()): Date {
  const inicio = inicioDaSemana(agora);
  inicio.setDate(inicio.getDate() + 7);
  return inicio;
}
export const MAX_NOME = 80;
export const MINUTOS_POR_MUSICA = 5;

export const DICA_TRANSICAO: Record<Momento, string> = {
  Abertura: 'Igreja de pé, energia alta e começo claro.',
  Adoração: 'Baixa a energia sem quebrar o ambiente.',
  Ceia: 'Sem pressa: cruz, comunhão e reverência.',
  Resposta: 'Espaço para oração, entrega e resposta à Palavra.',
  Encerramento: 'Envia a igreja com alegria e direção.',
};

// Sugestões curadas: só títulos e momento. Sem letra, sem cifra.
export const SUGESTOES: Record<Culto, MusicaDomingoPronto[]> = {
  Domingo: [
    { nome: 'Grandes Coisas', momento: 'Abertura' },
    { nome: 'Santo', momento: 'Adoração' },
    { nome: 'Bondade de Deus', momento: 'Adoração' },
    { nome: 'Quero Conhecer Jesus', momento: 'Resposta' },
    { nome: 'A Bênção', momento: 'Encerramento' },
  ],
  'Santa Ceia': [
    { nome: 'A Mensagem da Cruz', momento: 'Ceia' },
    { nome: 'Vem Cear', momento: 'Ceia' },
    { nome: 'Porque Ele Vive', momento: 'Resposta' },
    { nome: 'Bondade de Deus', momento: 'Resposta' },
    { nome: 'Consagração', momento: 'Encerramento' },
  ],
  Jovens: [
    { nome: 'Ele Vem', momento: 'Abertura' },
    { nome: 'O Encontro', momento: 'Adoração' },
    { nome: 'Digno de Tudo', momento: 'Adoração' },
    { nome: 'A Casa É Sua', momento: 'Resposta' },
  ],
  Família: [
    { nome: 'A Bênção', momento: 'Abertura' },
    { nome: 'Teu Amor Não Falha', momento: 'Adoração' },
    { nome: 'Corpo e Família', momento: 'Resposta' },
    { nome: 'Grandes Coisas', momento: 'Encerramento' },
  ],
  Missões: [
    { nome: 'Grandes Coisas', momento: 'Abertura' },
    { nome: 'Maranata', momento: 'Adoração' },
    { nome: 'Consagração', momento: 'Resposta' },
    { nome: 'Vitória no Deserto', momento: 'Encerramento' },
  ],
};

const ORDEM_MOMENTO: Record<Momento, number> = {
  Abertura: 1,
  Adoração: 2,
  Ceia: 3,
  Resposta: 4,
  Encerramento: 5,
};

export function limparNome(valor: string): string {
  return valor.replace(/\s+/g, ' ').trim().slice(0, MAX_NOME);
}

/**
 * Momentos sugeridos pela posição na lista colada e pelo tipo de culto.
 * É só um ponto de partida honesto: a pessoa troca qualquer momento na lista.
 * Santa Ceia concentra o meio na Ceia; os demais seguem o arco
 * abertura → adoração → resposta → encerramento.
 */
export function distribuirMomentos(culto: Culto, total: number): Momento[] {
  if (total <= 0) return [];
  if (culto === 'Santa Ceia') {
    if (total === 1) return ['Ceia'];
    if (total === 2) return ['Ceia', 'Resposta'];
    if (total === 3) return ['Ceia', 'Ceia', 'Resposta'];
    if (total === 4) return ['Ceia', 'Ceia', 'Resposta', 'Encerramento'];
    if (total === 5) return ['Adoração', 'Ceia', 'Ceia', 'Resposta', 'Encerramento'];
    return Array.from({ length: total }, (_, indice) => {
      if (indice === 0) return 'Abertura';
      if (indice === 1) return 'Adoração';
      if (indice === total - 1) return 'Encerramento';
      if (indice === total - 2) return 'Resposta';
      return 'Ceia';
    });
  }
  if (total === 1) return ['Adoração'];
  if (total === 2) return ['Abertura', 'Resposta'];
  if (total === 3) return ['Abertura', 'Adoração', 'Resposta'];
  if (total === 4) return ['Abertura', 'Adoração', 'Resposta', 'Encerramento'];
  return Array.from({ length: total }, (_, indice) => {
    if (indice === 0) return 'Abertura';
    if (indice === total - 1) return 'Encerramento';
    if (indice === total - 2) return 'Resposta';
    return 'Adoração';
  });
}

/** Converte uma lista colada (uma música por linha) em músicas, limpando numeração e bullets. */
export function parseListaColada(texto: string, culto: Culto = 'Domingo'): MusicaDomingoPronto[] {
  const vistas = new Set<string>();
  const nomes: string[] = [];
  for (const linhaBruta of texto.split(/\r?\n/)) {
    const semMarcador = linhaBruta
      .replace(/^\s*(?:[-–—*•·>]|\d{1,2}\s*[.)\-–—:])\s*/u, '')
      .replace(/^\s*[-–—*•·>]\s*/u, '');
    const nome = limparNome(semMarcador);
    if (!nome) continue;
    const chave = nome.toLocaleLowerCase('pt-BR');
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    nomes.push(nome);
    if (nomes.length >= MAX_MUSICAS) break;
  }
  const momentos = distribuirMomentos(culto, nomes.length);
  return nomes.map((nome, indice) => ({ nome, momento: momentos[indice] }));
}

/** Ordem estável por momento: preserva a ordem do usuário dentro do mesmo momento. */
export function ordenarPorMomento(musicas: MusicaDomingoPronto[]): MusicaDomingoPronto[] {
  return musicas
    .map((musica, indice) => ({ musica, indice }))
    .sort((a, b) => ORDEM_MOMENTO[a.musica.momento] - ORDEM_MOMENTO[b.musica.momento] || a.indice - b.indice)
    .map(({ musica }) => musica);
}

export function tempoEstimadoMin(musicas: MusicaDomingoPronto[]): number {
  return musicas.length * MINUTOS_POR_MUSICA;
}

export function faixaQuantidade(quantidade: number): string {
  if (quantidade <= 0) return '0';
  if (quantidade <= 3) return '1-3';
  if (quantidade <= 6) return '4-6';
  if (quantidade <= 9) return '7-9';
  return '10-12';
}

interface PayloadCompartilhado {
  v: 1;
  t: Culto;
  s: Array<[string, Momento]>;
  d?: string;
}

export function proximoDomingo(agora = new Date()): string {
  const data = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const faltam = (7 - data.getDay()) % 7;
  data.setDate(data.getDate() + (faltam === 0 ? 7 : faltam));
  return data.toISOString().slice(0, 10);
}

export function dataValida(valor: unknown): valor is string {
  return typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
    !Number.isNaN(new Date(`${valor}T12:00:00`).getTime());
}

export function fraseDataCulto(culto: Culto, dataISO: string): string {
  const data = new Date(`${dataISO}T12:00:00`);
  const extenso = data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  return `Culto de ${culto === 'Domingo' ? 'domingo' : culto}, ${extenso}`;
}

function paraBase64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = '';
  bytes.forEach((byte) => {
    binario += String.fromCharCode(byte);
  });
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function deBase64Url(valor: string): string | null {
  try {
    const base64 = valor.replace(/-/g, '+').replace(/_/g, '/');
    const preenchido = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binario = atob(preenchido);
    const bytes = Uint8Array.from(binario, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function codificarEstado(culto: Culto, musicas: MusicaDomingoPronto[], dataCulto?: string): string {
  const payload: PayloadCompartilhado = {
    v: 1,
    t: culto,
    ...(dataValida(dataCulto) ? { d: dataCulto } : {}),
    s: musicas.slice(0, MAX_MUSICAS).map((musica) => [limparNome(musica.nome), musica.momento]),
  };
  return paraBase64Url(JSON.stringify(payload));
}

/** Decodifica o estado do link. Payload inválido é descartado silenciosamente (null). */
export function decodificarEstado(
  valor: string | null | undefined,
): { culto: Culto; musicas: MusicaDomingoPronto[]; dataCulto: string } | null {
  if (!valor || valor.length > 4000) return null;
  const texto = deBase64Url(valor);
  if (!texto) return null;
  try {
    const payload = JSON.parse(texto) as Partial<PayloadCompartilhado>;
    if (payload.v !== 1) return null;
    if (!CULTOS.includes(payload.t as Culto)) return null;
    if (!Array.isArray(payload.s)) return null;
    const musicas: MusicaDomingoPronto[] = [];
    for (const item of payload.s.slice(0, MAX_MUSICAS)) {
      if (!Array.isArray(item) || item.length !== 2) return null;
      const [nomeBruto, momento] = item;
      if (typeof nomeBruto !== 'string' || !MOMENTOS.includes(momento as Momento)) return null;
      const nome = limparNome(nomeBruto);
      if (!nome) return null;
      musicas.push({ nome, momento: momento as Momento });
    }
    if (musicas.length === 0) return null;
    return { culto: payload.t as Culto, musicas, dataCulto: dataValida(payload.d) ? payload.d : proximoDomingo() };
  } catch {
    return null;
  }
}

export function montarLinkCompartilhavel(origem: string, culto: Culto, musicas: MusicaDomingoPronto[], dataCulto?: string): string {
  return `${origem}/musicscale/domingo-escalado?c=${codificarEstado(culto, musicas, dataCulto)}`;
}

/**
 * Versão curta e elegante do link para exibição na interface.
 * O link real completo continua sendo o copiado/compartilhado.
 * Em desenvolvimento (localhost), exibe o domínio de produção.
 */
export function exibirLinkCompartilhavel(link: string): string {
  try {
    const url = new URL(link);
    const host =
      url.hostname === 'localhost' || url.hostname === '127.0.0.1'
        ? 'millionsnest.com'
        : url.host;
    return `${host}${url.pathname}?c=…`;
  } catch {
    return 'millionsnest.com/musicscale/domingo-escalado?c=…';
  }
}

export function mensagemEquipe(culto: Culto, link: string, dataCulto?: string): string {
  const frase = dataValida(dataCulto) ? fraseDataCulto(culto, dataCulto) : `Culto de ${culto}`;
  return [
    `Equipe, ${frase.charAt(0).toLowerCase()}${frase.slice(1)} já está organizado.`,
    'Abram o link para ver a ordem das músicas e o momento de cada uma:',
    link,
  ].join('\n');
}

export function listaFormatada(culto: Culto, musicas: MusicaDomingoPronto[]): string {
  const ordenadas = ordenarPorMomento(musicas);
  return [
    `Culto de ${culto} — montado no Domingo Escalado do MusicScale`,
    ...ordenadas.map((musica, indice) => `${indice + 1}. ${musica.nome} (${musica.momento})`),
  ].join('\n');
}
