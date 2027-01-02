import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_MUSICAS,
  SUGESTOES,
  codificarEstado,
  decodificarEstado,
  distribuirMomentos,
  exibirLinkCompartilhavel,
  LIMITES_GRATUITO,
  faixaQuantidade,
  inicioDaSemana,
  proximaLiberacao,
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
assert.equal(decodificarEstado(codigo)?.culto, 'Santa Ceia');
assert.deepEqual(decodificarEstado(codigo)?.musicas, musicas);
assert.equal(decodificarEstado(codificarEstado('Domingo', musicas, '2027-01-04'))?.dataCulto, '2027-01-04', 'data do culto viaja no link');
assert.equal(
  montarLinkCompartilhavel('https://www.millionsnest.com', 'Santa Ceia', musicas),
  `https://www.millionsnest.com/musicscale/domingo-escalado?c=${codigo}`,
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

assert.match(mensagemEquipe('Santa Ceia', 'https://exemplo.test/x', '2027-01-04'), /culto de Santa Ceia, 4 de janeiro/);
assert.equal(
  exibirLinkCompartilhavel(`http://localhost:4173/musicscale/domingo-escalado?c=${codigo}`),
  'millionsnest.com/musicscale/domingo-escalado?c=…',
  'exibição do link é curta e elegante, sem localhost nem código longo',
);
assert.equal(
  exibirLinkCompartilhavel(`https://www.millionsnest.com/musicscale/domingo-escalado?c=${codigo}`),
  'www.millionsnest.com/musicscale/domingo-escalado?c=…',
);
assert.match(listaFormatada('Santa Ceia', musicas), /1\. A Mensagem da Cruz \(Ceia\)/);
for (const [culto, sugestoes] of Object.entries(SUGESTOES)) {
  assert.ok(sugestoes.length >= 4, `sugestões de ${culto}`);
  assert.ok(sugestoes.every((musica) => musica.nome.length <= 28), 'exemplos reais e curtos');
}

// --- Contrato de rota, entradas e identidade ---
const app = ler('src/App.tsx');
const rotaDomingo = app.indexOf('path="/musicscale/domingo-escalado"');
const rotaSlug = app.indexOf('path="/:slug"');
assert.ok(rotaDomingo > -1 && rotaSlug > -1 && rotaDomingo < rotaSlug, 'rota explícita antes do catch-all /:slug');

const pagina = ler('src/pages/DomingoPronto.tsx');
for (const trecho of [
  '/brand/musicscale/v1/mark-192.png',
  'Seu domingo,',
  'pronto em 1 minuto.',
  'Ferramenta gratuita · monte sem cadastro',
  'Já tenho as músicas',
  'Quero sugestões',
  'Montar a ordem do culto',
  'Mensagem pronta para a equipe',
  'Quem tiver o link vê esta lista',
  'Salvar meus cultos grátis',
  'Seu ministério, visto como ele merece',
  'Meus cultos',
  'Receber link e salvar grátis',
  'Continuar com o Google',
  'sem mexer na escala ou no repertório',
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
assert.ok(landing.includes('href="/musicscale/domingo-escalado"'), 'landing liga para a ferramenta');
assert.ok(landing.includes("t('musicscale:domingo_pronto_cta')"), 'CTA do hero na landing');
assert.ok(landing.includes("t('musicscale:domingo_pronto_tools')"), 'Ferramentas gratuitas no header da landing');

const navbar = ler('src/components/Navbar.tsx');
assert.equal(
  navbar.split('to="/musicscale/domingo-escalado"').length - 1,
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
  'domingo_pronto_signup_started',
  'domingo_pronto_signup_completed',
  'domingo_pronto_culto_saved',
]) {
  assert.ok(analytics.includes(acao), `analytics cliente permite ${acao}`);
  assert.ok(rules.includes(acao), `rules permitem ${acao}`);
  assert.ok(pagina.includes(acao), `página registra ${acao}`);
}
assert.ok(rules.includes("data.metadata.keys().hasOnly(['action', 'source', 'culto', 'faixa'])"));

// --- SEO e cache ---
assert.ok(ler('public/sitemap.xml').includes('https://www.millionsnest.com/musicscale/domingo-escalado'));
const robots = ler('public/robots.txt');
for (const trecho of ['Disallow: /admin', 'Disallow: /dashboard', 'Disallow: /login', 'Disallow: /checkout', 'Sitemap:']) {
  assert.ok(robots.includes(trecho), `robots contém ${trecho}`);
}
const firebaseJson = ler('firebase.json');
assert.ok(firebaseJson.includes('musicscale/domingo-escalado$'), 'rota nova com no-cache no Hosting');
assert.ok(firebaseJson.includes('"/musicscale/domingo-pronto"'), 'redirect da rota antiga existe');
assert.ok(firebaseJson.includes('"/musicscale/domingo-escalado"'), 'redirect aponta para a rota nova');
assert.ok(firebaseJson.includes('"type": 301'), 'redirect permanente 301 preserva links compartilhados');
assert.ok(pagina.includes("script.dataset.product = 'domingo-escalado'"), 'pixel identifica o produto domingo-escalado');
assert.ok(pagina.includes("script.dataset.page = 'amostra'"), 'pixel identifica a página amostra');
assert.ok(pagina.includes('O Domingo Pronto agora é Domingo Escalado'), 'aviso de transição do nome');

// --- Conta gratuita separada do app ---
const conta = ler('src/lib/domingoProntoConta.ts');
for (const trecho of [
  'domingo_pronto_leads',
  'domingo_pronto_cultos',
  'sendSignInLinkToEmail',
  'signInWithEmailLink',
  'handleCodeInApp: true',
]) {
  assert.ok(conta.includes(trecho), `conta gratuita contém: ${trecho}`);
}
assert.ok(!conta.includes('organizationId:'), 'conta gratuita não escreve em organização do app');
assert.ok(!/collection\(db, '(organizations|users|subscriptions)'\)/.test(conta), 'sem escrita em coleções do app/hub');
for (const trecho of [
  'match /domingo_pronto_leads/{uid}',
  'match /domingo_pronto_cultos/{cultoId}',
  'd.email == request.auth.token.email',
  'resource.data.compartilhavel == true',
]) {
  assert.ok(rules.includes(trecho), `rules contêm: ${trecho}`);
}
const authContext = ler('src/contexts/AuthContext.tsx');
assert.ok(authContext.includes('mn_domingo_pronto_conta_gratis'), 'hub não cria organização para conta gratuita');
assert.ok(pagina.includes("localStorage.removeItem('mn_domingo_pronto_conta_gratis')"), 'trial limpa a marca e segue o bootstrap normal');
assert.ok(conta.includes("contaEstado: 'pre_cadastro'"), 'pré-cadastro MillionsNest com produto gratuito ativo');
assert.ok(rules.includes("request.resource.data.contaEstado == 'pre_cadastro'"), 'cliente não nasce assinante nas Rules');
assert.ok(pagina.includes('Sua conta MillionsNest'), 'área mostra a conta MillionsNest de forma neutra');
assert.equal(pagina.split('Teste grátis por 7 dias').length - 1, 1, 'uma presença discreta do teste, depois do valor entregue');
assert.ok(pagina.indexOf('Teste grátis por 7 dias') > pagina.indexOf('Mensagem pronta para a equipe'), 'convite só depois de montar e compartilhar');
assert.ok(!pagina.includes('Testar 7 dias grátis'), 'sem cartão de venda em Meus cultos');
assert.ok(pagina.includes('sem cadastro duplicado'), 'colisão Google x e-mail orienta para a mesma conta');

assert.deepEqual(
  { ...LIMITES_GRATUITO },
  { cultosPorSemana: 1, musicasPorCulto: 6, historicoVisivel: 8 },
  'limites do gratuito: 1 culto/semana, 6 músicas, histórico 8',
);
assert.equal(inicioDaSemana(new Date(2026, 11, 27)).getDay(), 1, 'semana começa na segunda');
assert.equal(proximaLiberacao(new Date(2026, 11, 27)).getDate(), 28, 'libera na segunda seguinte');
for (const trecho of [
  'Sábado à noite, sem começar do zero',
  'Cada voz no tom em que ela floresce',
  'Uma equipe cuidada, não cobrada',
  'Testar o MusicScale grátis',
  'Continuar no gratuito',
  'Cadastre-se aqui mesmo, sem sair desta página',
  'domingo_pronto_locked_feature',
]) {
  assert.ok(pagina.includes(trecho), `vitrine/cadastro contém: ${trecho}`);
}
assert.ok(analytics.includes('domingo_pronto_locked_feature'), 'analytics mede função travada');
assert.ok(rules.includes('domingo_pronto_locked_feature'), 'rules permitem medir função travada');
assert.ok(rules.includes("'clonar', 'cifra_tom', 'escala_confirmacoes', 'limite_semanal', 'imagem', 'acervo', 'performance', 'ensaio', 'biblioteca', 'kit_pastor', 'demo_transposicao', 'demo_presenca', 'demo_ia'"), 'recurso travado em whitelist');

const imagem = ler('src/lib/domingoProntoImagem.ts');
assert.ok(imagem.includes("'/brand/musicscale/v1/mark-192.png'"), 'imagem usa logo oficial exata');
for (const trecho of [
  '@musicscaleapp',
  'Quem confirmou? E o tom da cifra?',
  'Escalas, transposição e criação com IA',
  'QR_MUSICSCALE',
  'desenharQr',
  'https://www.millionsnest.com/musicscale',
  "'millionsnest.com/musicscale'",
]) {
  assert.ok(imagem.includes(trecho), `anúncio da imagem contém: ${trecho}`);
}
assert.ok(!imagem.includes('musicscale/domingo-pronto') && !imagem.includes('musicscale/domingo-escalado'), 'QR e endereço da imagem anunciam o app, não a ferramenta');
assert.ok(imagem.includes('DOMINGO ESCALADO · ORDEM DO LOUVOR'), 'imagem desenha o nome novo');
assert.ok(pagina.includes('Compartilhar imagem no WhatsApp'), 'botão de imagem no WhatsApp');
assert.ok(pagina.includes('Data do culto'), 'campo de data do culto');
assert.ok(pagina.includes('object-contain'), 'logo oficial sem caixa/fundo, object-contain');
assert.ok(!/mark-192\.png"[^>]*object-cover/.test(pagina), 'logo nunca com object-cover');
assert.ok(analytics.includes('domingo_pronto_image_shared'), 'analytics mede imagem compartilhada');
assert.ok(rules.includes('domingo_pronto_image_shared'), 'rules permitem medir imagem');

console.log('PASS domingo-escalado: lógica, link, rota, entradas, i18n, analytics, SEO e conta gratuita separada');

// --- Pacote de conversão: lacunas, vitrine de telas reais, biblioteca ---
for (const trecho of [
  'Seu domingo está',
  '% pronto',
  'Equipe sem confirmação',
  'Tons não definidos',
  'Ensaio não marcado',
  'quem vai tocar?',
  'tom não definido',
  'Telas reais do MusicScale',
  'A memória da sua igreja',
  'Equipe cuidada, domingo sem sobressalto',
  'Comece de onde parou',
  'Cada vocal no seu tom',
  'Olhos livres para ministrar',
  '/brand/musicscale/v1/telas/acervo.svg',
  '/brand/musicscale/v1/telas/presenca.svg',
  '/brand/musicscale/v1/telas/clonar.svg',
  '/brand/musicscale/v1/telas/transposicao.svg',
  '/brand/musicscale/v1/telas/performance.svg',
  'Sua biblioteca já tem',
  'Ver minha biblioteca virar memória da igreja',
  'Mensagem enviada. Imagine o domingo sem sobressalto',
]) {
  assert.ok(pagina.includes(trecho), `conversão contém: ${trecho}`);
}
assert.ok(!/14 dias/.test(pagina), 'sem teste de 14 dias: continua 7 dias');
assert.ok(
  pagina.indexOf('<ProntidaoDomingo') > pagina.indexOf('Compartilhar imagem no WhatsApp'),
  'lacunas só depois das ações de compartilhar, sem bloquear o envio',
);
assert.ok(
  pagina.indexOf('<VitrineMusicScale compartilhado') > pagina.indexOf('Salvar meus cultos grátis'),
  'vitrine de telas reais depois de compartilhar/salvar',
);
for (const trecho of [
  'Seu ministério, visto como ele merece',
  'domingo sem sobressalto',
  'equipe cuidada',
  'memória da igreja',
  'Quem decide é o pastor?',
  'Enviar kit para o pastor no WhatsApp',
  'R$ 19,90/mês para a organização toda',
  'testar por 7 dias grátis, sem cartão',
  'kit_pastor',
]) {
  assert.ok(pagina.includes(trecho), `desejo/kit pastor contém: ${trecho}`);
}
assert.equal(pagina.split('<KitPastor').length - 1, 2, 'kit do pastor no resultado e em Meus cultos');
console.log('PASS domingo-escalado conversão: desejo, lacunas, vitrine real, biblioteca e kit do pastor');


// --- Cards de anúncio interativos (depois do valor, sem bloquear) ---
for (const trecho of [
  'O que muda quando a escala vive no app',
  'O tom mudou 5 minutos antes do culto?',
  'Experimente mudar o tom agora',
  'Demonstração interativa com acordes de exemplo, sem cadastro',
  'AuthenticPerformance interactive',
  'Teste de 7 dias, sem cartão',
  'Quem confirmou? E quem só visualizou?',
  'A equipe confirma, você respira',
  'Nomes fictícios, só para você sentir como é saber quem vem',
  'Simular próxima confirmação',
  'Sábado à noite, montando tudo sozinho?',
  'Peça ao assistente, confirme a prévia',
  'Monta o domingo',
  'Troca a música da ceia',
  'Quem ainda não confirmou?',
  'Isto é um exemplo gravado, não a IA ao vivo',
  'sem nenhum bloqueio',
]) {
  assert.ok(pagina.includes(trecho), `card de anúncio contém: ${trecho}`);
}
for (const recurso of ['demo_transposicao', 'demo_presenca', 'demo_ia']) {
  assert.ok(pagina.includes(recurso), `página registra toque no demo: ${recurso}`);
  assert.ok(analytics.includes(recurso), `analytics cliente permite ${recurso}`);
  assert.ok(rules.includes(recurso), `rules permitem ${recurso}`);
}
assert.ok(
  pagina.indexOf('<CardsAnuncioMusicScale') > pagina.indexOf('Compartilhar imagem no WhatsApp'),
  'cards de anúncio só depois do resultado e das ações de compartilhar',
);
assert.ok(
  pagina.indexOf('<CardsAnuncioMusicScale') > pagina.indexOf('<VitrineMusicScale compartilhado'),
  'vitrine de telas reais continua antes dos cards interativos',
);
assert.ok(!/14 dias/.test(pagina), 'cards sem teste de 14 dias: continua 7 dias');
console.log('PASS domingo-escalado cards: transposição, presença e IA interativos depois do valor');
