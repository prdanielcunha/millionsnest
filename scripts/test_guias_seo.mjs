// Valida os guias SEO estáticos em public/musicscale/guias (sem dependências).
// Uso: node scripts/test_guias_seo.mjs
// Nota: o XLSX do modelo já existe em main/production e não muda neste lote,
// por isso ele fica fora deste pacote; o teste tolera a ausência dele aqui e
// só confere o tamanho quando o arquivo está presente.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guiasDir = path.join(root, 'public', 'musicscale', 'guias');
const slugs = [
  'modelo-de-escala-de-louvor',
  'como-montar-escala-de-louvor',
  'repertorio-para-santa-ceia',
  'como-escolher-musicas-pelo-tema-da-pregacao',
  'como-escolher-o-tom-das-musicas-do-culto',
  'ordem-das-musicas-do-culto',
  'como-organizar-repertorio-do-ministerio-de-louvor',
  'checklist-ensaio-de-louvor',
  'repertorio-para-culto-de-domingo',
  'mensagens-prontas-escala-de-louvor-whatsapp',
];
// Card rotativo esperado por artigo: variantes que giram e destino da padrão (HTML sem JS).
// 1 Biblioteca Viva, 2 cifra/tom, 3 ferramentas, 4 confirmação, 5 direção ao vivo,
// 6 assistente, 7 Domingo Escalado; demais são o texto do card de cada guia do lote 2.
const MS = 'https://www.millionsnest.com/musicscale';
const DP = 'https://www.millionsnest.com/musicscale/domingo-escalado';
const promos = {
  'modelo-de-escala-de-louvor': [['4', '6', '3'], MS],
  'como-montar-escala-de-louvor': [['4', '6', '3'], MS],
  'como-escolher-o-tom-das-musicas-do-culto': [['2', '1', '3'], MS],
  'repertorio-para-santa-ceia': [['7', '1'], DP],
  'como-escolher-musicas-pelo-tema-da-pregacao': [['7', '1'], DP],
  'ordem-das-musicas-do-culto': [['ordem', '7', '5'], DP],
  'como-organizar-repertorio-do-ministerio-de-louvor': [['repertorio', '1', '2'], MS],
  'checklist-ensaio-de-louvor': [['ensaio', '3', '5'], MS],
  'repertorio-para-culto-de-domingo': [['domingo', '7', '1'], DP],
  'mensagens-prontas-escala-de-louvor-whatsapp': [['mensagens', '4', '6'], MS],
};
let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.error('FAIL', msg); } };

const sitemap = fs.readFileSync(path.join(root, 'public', 'sitemap.xml'), 'utf8');
check((sitemap.match(/<url>/g) || []).length === 16, 'sitemap com 16 URLs');
check(sitemap.includes('https://www.millionsnest.com/musicscale/guias</loc><lastmod>2026-12-30</lastmod>'), 'sitemap índice de guias com lastmod');
for (const slug of slugs) {
  check(sitemap.includes(`https://www.millionsnest.com/musicscale/guias/${slug}</loc><lastmod>2026-12-30</lastmod>`), `sitemap sem ${slug} (ou lastmod)`);
}

// Catálogo de variantes no guias.js: toda variante citada precisa existir,
// com destino MusicScale ou Domingo Escalado, e a rotação é por dia/visita (sem timer).
const js = fs.readFileSync(path.join(guiasDir, 'guias.js'), 'utf8');
const catalogo = {};
for (const m of js.matchAll(/"([a-z0-9]+)": \{\s*"marca": "([^"]+)",\s*"chamada": "([^"]+)",\s*"apoio": "([^"]+)",\s*"botao": "([^"]+)",\s*"href": "([^"]+)"/g)) {
  catalogo[m[1]] = { marca: m[2], chamada: m[3], apoio: m[4], botao: m[5], href: m[6] };
}
check(Object.keys(catalogo).length === 12, `catálogo de cards com 12 variantes (${Object.keys(catalogo).length})`);
for (const [id, card] of Object.entries(catalogo)) {
  check([MS, DP].includes(card.href), `card ${id}: destino válido (${card.href})`);
}
check(catalogo['1']?.chamada === 'Uma biblioteca de louvor que nunca para de crescer.', 'variante 1 Biblioteca Viva');
check(catalogo['1']?.apoio.includes('Mais de 200 músicas'), 'variante 1 apoio aprovado');
check(!/setInterval/.test(js), 'rotação sem setInterval (não troca a cada poucos segundos)');
check(js.includes('localStorage') && js.includes('86400000'), 'rotação determinística por dia/visita');

const css = fs.readFileSync(path.join(guiasDir, 'guias.css'), 'utf8');
check(/\.promo\{[^}]*min-height:/.test(css), 'CSS .promo com min-height (mesmo tamanho entre variantes)');
check(!css.includes('.dots'), 'CSS sem dots');

const pages = [['index', path.join(guiasDir, 'index.html'), 'https://www.millionsnest.com/musicscale/guias']];
for (const slug of slugs) {
  pages.push([slug, path.join(guiasDir, slug, 'index.html'), `https://www.millionsnest.com/musicscale/guias/${slug}`]);
}

for (const [name, file, canonical] of pages) {
  check(fs.existsSync(file), `arquivo ausente: ${file}`);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  check((html.match(/<h1[ >]/g) || []).length === 1, `${name}: H1 único`);
  check(html.includes(`<link rel="canonical" href="${canonical}">`), `${name}: canonical`);
  check(/<meta name="description" content="[^"]{80,200}">/.test(html), `${name}: meta description 80-200`);
  check(html.includes('property="og:title"') && html.includes('property="og:image"') && html.includes('property="og:url"'), `${name}: Open Graph`);
  check(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), `${name}: sem emoji`);
  check(!html.includes('class="dots"'), `${name}: card sem dots`);
  const ld = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s);
  check(!!ld, `${name}: JSON-LD presente`);
  if (ld) {
    const data = JSON.parse(ld[1]);
    const types = (data['@graph'] || []).map((x) => x['@type']);
    check(types.includes('BreadcrumbList'), `${name}: BreadcrumbList`);
    if (name !== 'index') {
      check(types.includes('Article'), `${name}: Article`);
      const article = data['@graph'].find((x) => x['@type'] === 'Article');
      check(article.author?.name === 'Daniel', `${name}: autor Daniel`);
      check(article.dateModified === '2026-12-30', `${name}: dateModified 2026-12-30`);
      check(article.datePublished === '2026-12-30', `${name}: datePublished 2026-12-30`);
    } else {
      const list = data['@graph'].find((x) => x['@type'] === 'ItemList');
      check(list?.itemListElement?.length === 10, 'central: ItemList com 10 guias');
    }
    check(!types.includes('FAQPage'), `${name}: sem FAQPage (rich result encerrado)`);
  }
  for (const m of html.matchAll(/href="(\.\.?\/[^"#]*)"/g)) {
    const target = path.resolve(path.dirname(file), m[1]);
    const ok = fs.existsSync(target) || fs.existsSync(path.join(target, 'index.html'));
    // brand/ e musicscale/ vivem no repo, fora deste pacote parcial
    if (!ok && !m[1].includes('brand/') && m[1] !== '../' && m[1] !== '../../') check(false, `${name}: link quebrado ${m[1]}`);
  }
  for (const m of html.matchAll(/href="https:\/\/www\.millionsnest\.com\/musicscale\/guias\/([a-z0-9-]+)"/g)) {
    check(slugs.includes(m[1]), `${name}: link absoluto para guia inexistente ${m[1]}`);
  }
  for (const m of html.matchAll(/href="#([a-z0-9-]+)"/g)) {
    check(html.includes(`id="${m[1]}"`), `${name}: âncora #${m[1]} sem destino`);
  }
  for (const m of html.matchAll(/data-copy="([^"]+)"/g)) {
    check(html.includes(`id="${m[1]}"`), `${name}: data-copy ${m[1]} sem alvo`);
  }
  if (name === 'index') {
    check((html.match(/class="card"/g) || []).length === 10, 'central: 10 cards de guia');
    for (const slug of slugs) check(html.includes(`href="${slug}/"`), `central: card para ${slug}`);
  } else {
    const words = html.replace(/<script.*?<\/script>/gs, '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    check(words >= 1200, `${name}: profundidade mínima (${words} palavras)`);
    check(html.includes('data-share'), `${name}: botão compartilhar`);
    check(html.includes('data-copy='), `${name}: artefato copiável com botão`);
    check(html.includes('Escrito por Daniel'), `${name}: caixa de autor`);
    check(html.includes('class="answer"'), `${name}: answer box`);
    check(html.includes('class="cta-box"'), `${name}: CTA final`);
    check((html.match(/<details>/g) || []).length >= 3, `${name}: FAQ com 3+ perguntas`);
    check((html.match(/class="card"/g) || []).length === 4, `${name}: continue pelos outros guias (4 cards)`);
    const promo = html.match(/<a class="promo" data-promo="([^"]+)" href="([^"]+)">([\s\S]*?)<\/a>/);
    check(!!promo, `${name}: card rotativo presente`);
    if (promo) {
      const [variantes, destinoPadrao] = promos[name];
      check(promo[1] === variantes.join(','), `${name}: variantes do card (${promo[1]})`);
      check(promo[2] === destinoPadrao, `${name}: destino padrão do card`);
      const padrao = catalogo[variantes[0]];
      check(promo[3].includes(padrao.chamada) && promo[3].includes(padrao.apoio) && promo[3].includes(padrao.botao),
        `${name}: variante padrão legível no HTML sem JS`);
      check(promo[3].includes('brand/musicscale/v1/mark-192.png'), `${name}: logo mark do site no card`);
      for (const v of variantes) check(!!catalogo[v], `${name}: variante ${v} existe no catálogo`);
    }
  }
}
const csv = path.join(guiasDir, 'modelo-de-escala-de-louvor', 'modelo-escala-louvor.csv');
check(fs.existsSync(csv) && fs.readFileSync(csv, 'utf8').includes('Ministro'), 'CSV do modelo presente');
const xlsx = path.join(guiasDir, 'modelo-de-escala-de-louvor', 'modelo-escala-louvor.xlsx');
if (fs.existsSync(xlsx)) {
  check(fs.statSync(xlsx).size > 5000, 'XLSX completo presente');
} else {
  console.log('nota: XLSX fora do pacote (já existe em main/production e não muda neste lote)');
}
const modelo = fs.readFileSync(path.join(guiasDir, 'modelo-de-escala-de-louvor', 'index.html'), 'utf8');
check(modelo.includes('id="gerar-escala"') && modelo.includes('id="mes-escala"'), 'gerador de escala presente');

if (failures) { console.error(`${failures} falha(s)`); process.exit(1); }
console.log('OK guias SEO: central + 10 artigos, cards rotativos, metadata, JSON-LD, links, sitemap e CSV validados');
