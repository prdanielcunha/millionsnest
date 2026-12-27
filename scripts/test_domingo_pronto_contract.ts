import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_MUSICAS,
  SUGESTOES,
  codificarEstado,
  decodificarEstado,
  distribuirMomentos,
  exibirLinkCompartilhavel,
  faixaQuantidade,
  listaFormatada,
  mensagemEquipe,
  montarLinkCompartilhavel,
  ordenarPorMomento,
  parseListaColada,
  tempoEstimadoMin,
} from '../src/lib/domingoPronto.js';

const ler = (caminho: string) => readFileSync(caminho, 'utf8');

// --- Lógica pura ---
const coladas = parseListaColada(
  ['1. A Mensagem da Cruz', '- Vem Cear', '• Porque Ele Vive', '2) vem cear', '', '   ', '* Consagração'].join('\n'),
  'Santa Ceia',
);
assert.deepEqual(
  coladas.map((musica) => musica.nome),
  ['A Mensagem da Cruz', 'Vem Cear', 'Porque Ele Vive', 'Consagração'],
  'lista colada limpa numeração/bullets e deduplica sem diferenciar caixa',
);
assert.deepEqual(
  coladas.map((musica) => musica.momento),
  ['Ceia', 'Ceia', 'Resposta', 'Encerramento'],
  'lista colada na Santa Ceia distribui momentos pela posição, sem tudo virar Adoração',
);
assert.deepEqual(distribuirMomentos('Domingo', 4), ['Abertura', 'Adoração', 'Resposta', 'Encerramento']);
assert.deepEqual(distribuirMomentos('Santa Ceia', 6), [
  'Abertura',
  'Adoração',
  'Ceia',
  'Ceia',
  'Resposta',
  'Encerramento',
]);
assert.deepEqual(
  parseListaColada('A\nB\nC\nD', 'Domingo').map((musica) => musica.momento),
  ['Abertura', 'Adoração', 'Resposta', 'Encerramento'],
);

const muitas = parseListaColada(Array.from({ length: 30 }, (_, i) => `Música ${i + 1}`).join('\n'));
assert.equal(muitas.length, MAX_MUSICAS, 'teto de músicas respeitado');

const ordenadas = ordenarPorMomento([
  { nome: 'Encerramento A', momento: 'Encerramento' },
  { nome: 'Ceia A', momento: 'Ceia' },
  { nome: 'Abertura A', momento: 'Abertura' },
  { nome: 'Ceia B', momento: 'Ceia' },
  { nome: 'Adoração A', momento: 'Adoração' },
]);
assert.deepEqual(
  ordenadas.map((musica) => musica.nome),
  ['Abertura A', 'Adoração A', 'Ceia A', 'Ceia B', 'Encerramento A'],
  'ordem estável por momento preserva a ordem do usuário dentro do momento',
);
assert.equal(tempoEstimadoMin(ordenadas), 25);
assert.equal(faixaQuantidade(0), '0');
assert.equal(faixaQuantidade(4), '4-6');
assert.equal(faixaQuantidade(12), '10-12');

// Link compartilhável: ida e volta, inclusive com acentos.
const musicas = SUGESTOES['Santa Ceia'];
const codigo = codificarEstado('Santa Ceia', musicas);
assert.match(codigo, /^[A-Za-z0-9_-]+$/, 'código do link é base64url');
assert.deepEqual(decodificarEstado(codigo), { culto: 'Santa Ceia', musicas });
assert.equal(
  montarLinkCompartilhavel('https://www.millionsnest.com', 'Santa Ceia', musicas),
  `https://www.millionsnest.com/musicscale/domingo-pronto?c=${codigo}`,
);

// Payload inválido é descartado, nunca quebra a página.
for (const invalido of [null, undefined, '', '!!!', 'aGVsbG8', codificarEstado('Domingo', []).slice(0, 3)]) {
  assert.equal(decodificarEstado(invalido as string | null), null, `payload inválido descartado: ${invalido}`);
}
const forjado = Buffer.from(JSON.stringify({ v: 1, t: 'Domingo', s: [['X', 'MomentoInventado']] }), 'utf8')
  .toString('base64url');
assert.equal(decodificarEstado(forjado), null, 'momento inventado é rejeitado');
const nomeLongo = decodificarEstado(codificarEstado('Domingo', [{ nome: 'A'.repeat(200), momento: 'Abertura' }]));
assert.equal(nomeLongo?.musicas[0].nome.length, 80, 'nome é limitado a 80 caracteres');

assert.match(mensagemEquipe('Santa Ceia', 'https://exemplo.test/x'), /louvor de Santa Ceia/);
assert.equal(
  exibirLinkCompartilhavel(`http://localhost:4173/musicscale/domingo-pronto?c=${codigo}`),
  'millionsnest.com/musicscale/domingo-pronto?c=…',
  'exibição do link é curta e elegante, sem localhost nem código longo',
);
assert.equal(
  exibirLinkCompartilhavel(`https://www.millionsnest.com/musicscale/domingo-pronto?c=${codigo}`),
  'www.millionsnest.com/musicscale/domingo-pronto?c=…',
);
assert.match(listaFormatada('Santa Ceia', musicas), /1\. A Mensagem da Cruz \(Ceia\)/);
for (const [culto, sugestoes] of Object.entries(SUGESTOES)) {
  assert.ok(sugestoes.length >= 4, `sugestões de ${culto}`);
  assert.ok(sugestoes.every((musica) => musica.nome.length <= 80));
}

// --- Contrato de rota, entradas e identidade ---
const app = ler('src/App.tsx');
const rotaDomingo = app.indexOf('path="/musicscale/domingo-pronto"');
const rotaSlug = app.indexOf('path="/:slug"');
assert.ok(rotaDomingo > -1 && rotaSlug > -1 && rotaDomingo < rotaSlug, 'rota explícita antes do catch-all /:slug');

const pagina = ler('src/pages/DomingoPronto.tsx');
for (const trecho of [
  '/brand/musicscale/v1/mark-192.png',
  'Seu domingo,',
  'pronto em 1 minuto.',
  'Ferramenta gratuita · sem cadastro',
  'Já tenho as músicas',
  'Quero sugestões',
  'Montar a ordem do culto',
  'Mensagem pronta para a equipe',
  'Quem tiver o link vê esta lista',
  'Salvar este culto no MusicScale',
  'assistente de',
  'mn_domingo_pronto',
  'mn_musicscale_trial_after_login',
  "document.documentElement.lang = 'pt-BR'",
  'aria-pressed',
  'aria-live',
]) {
  assert.ok(pagina.includes(trecho), `página contém: ${trecho}`);
}
assert.ok(!/importa(r|ção) autom/i.test(pagina.replace('sem prometer', '')), 'sem promessa de importação automática');
assert.ok(pagina.includes('exibirLinkCompartilhavel(linkCompartilhavel)'), 'link exibido na versão curta');
assert.ok(!pagina.includes('fixed inset-x-0 bottom-5'), 'sem toast fixo cobrindo conteúdo');
assert.ok(pagina.includes("avisoInline('lista')"), 'aviso inline no fluxo da página');
assert.ok(pagina.includes('Sugerimos o momento de cada música'), 'distribuição de momentos explicada com honestidade');

const landing = ler('src/pages/MusicScaleLanding.tsx');
assert.ok(landing.includes('href="/musicscale/domingo-pronto"'), 'landing liga para a ferramenta');
assert.ok(landing.includes("t('musicscale:domingo_pronto_cta')"), 'CTA do hero na landing');
assert.ok(landing.includes("t('musicscale:domingo_pronto_tools')"), 'Ferramentas gratuitas no header da landing');

const navbar = ler('src/components/Navbar.tsx');
assert.equal(
  navbar.split('to="/musicscale/domingo-pronto"').length - 1,
  2,
  'Navbar desktop e mobile ligam para a ferramenta',
);

for (const locale of ['pt', 'en', 'es']) {
  const texto = ler(`src/packages/i18n/locales/${locale}.ts`);
  for (const chave of ['nav_free_tools', 'domingo_pronto_tools', 'domingo_pronto_cta']) {
    assert.ok(texto.includes(`${chave}:`), `${locale} tem ${chave}`);
  }
}

// --- Analytics sem nomes de músicas ---
const analytics = ler('src/lib/analytics.ts');
const rules = ler('firestore.rules');
for (const acao of [
  'domingo_pronto_view',
  'domingo_pronto_generated',
  'domingo_pronto_shared',
  'domingo_pronto_save_clicked',
]) {
  assert.ok(analytics.includes(acao), `analytics cliente permite ${acao}`);
  assert.ok(rules.includes(acao), `rules permitem ${acao}`);
  assert.ok(pagina.includes(acao), `página registra ${acao}`);
}
assert.ok(rules.includes("data.metadata.keys().hasOnly(['action', 'source', 'culto', 'faixa'])"));

// --- SEO e cache ---
assert.ok(ler('public/sitemap.xml').includes('https://www.millionsnest.com/musicscale/domingo-pronto'));
const robots = ler('public/robots.txt');
for (const trecho of ['Disallow: /admin', 'Disallow: /dashboard', 'Disallow: /login', 'Disallow: /checkout', 'Sitemap:']) {
  assert.ok(robots.includes(trecho), `robots contém ${trecho}`);
}
assert.ok(ler('firebase.json').includes('musicscale/domingo-pronto$'), 'rota com no-cache no Hosting');

console.log('PASS domingo-pronto: lógica, link compartilhável, rota, entradas, i18n, analytics e SEO');
