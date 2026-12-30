// Valida os guias SEO estáticos em public/aventura-em-casa/guias (sem dependências).
// Uso: node scripts/test_guias_seo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guiasDir = path.join(root, 'public', 'aventura-em-casa', 'guias');
const BASE = 'https://www.millionsnest.com/aventura-em-casa/guias';
const slugs = [
  'atividades-sem-tela-para-criancas-em-casa',
  'o-que-fazer-com-meu-filho-entediado-em-casa',
  'brincadeiras-para-dia-de-chuva-em-casa',
  'caca-ao-tesouro-em-casa-passo-a-passo',
  'historias-curtas-para-contar-para-minha-filha',
  'como-tirar-meu-filho-do-celular-sem-briga',
  'atividades-para-ferias-em-casa-sem-gastar',
  'aniversario-infantil-em-casa-com-brincadeiras',
  'brincadeiras-sem-material-para-fazer-agora',
  'atividades-para-crianca-de-6-a-10-anos-longe-da-tela',
];
let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.error('FAIL', msg); } };

const sitemap = fs.readFileSync(path.join(root, 'public', 'sitemap.xml'), 'utf8');
check(sitemap.includes(`${BASE}</loc>`), 'sitemap sem índice de guias');
check(!sitemap.includes('PROPOSTO'), 'sitemap publicado sem marca de proposto');
check(sitemap.includes('https://www.millionsnest.com/musicscale/guias</loc>'), 'sitemap preserva guias MusicScale');
check(sitemap.includes('https://www.millionsnest.com/aventura-em-casa/amostra</loc>'), 'sitemap com amostra');

const pages = [['index', path.join(guiasDir, 'index.html'), BASE]];
for (const slug of slugs) {
  pages.push([slug, path.join(guiasDir, slug, 'index.html'), `${BASE}/${slug}`]);
  check(sitemap.includes(`${BASE}/${slug}</loc>`), `sitemap sem ${slug}`);
}

const js = fs.readFileSync(path.join(guiasDir, 'guias.js'), 'utf8');
for (const v of ['dor1', 'dor2', 'dor3']) check(js.includes(v), `guias.js sem variante ${v} do card rotativo`);
check(js.includes('data-promo-chamada') && js.includes('localStorage'), 'guias.js: rotação do card por visita');
check(fs.existsSync(path.join(guiasDir, 'guias.css')), 'guias.css presente');

// placeholders fora deste pacote (venda ../ e amostra ../../amostra/ a partir de guias/)
const placeholders = new Set(['../', '../../', '../../amostra/', '../../../amostra/']);

for (const [name, file, canonical] of pages) {
  check(fs.existsSync(file), `arquivo ausente: ${file}`);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  check((html.match(/<h1[ >]/g) || []).length === 1, `${name}: H1 único`);
  check(html.includes(`<link rel="canonical" href="${canonical}">`), `${name}: canonical`);
  check(/<meta name="description" content="[^"]{80,200}">/.test(html), `${name}: meta description 80-200`);
  check(html.includes('property="og:title"') && html.includes('property="og:image"'), `${name}: Open Graph`);
  check(html.includes('TODO-LINK'), `${name}: TODO-LINK marcando onde ligar venda/amostra`);
  check(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), `${name}: sem emoji`);
  check(!/depoimento/i.test(html), `${name}: sem depoimento (nenhum inventado)`);
  const ld = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s);
  check(!!ld, `${name}: JSON-LD presente`);
  if (ld) {
    const data = JSON.parse(ld[1]);
    const types = (data['@graph'] || []).map((x) => x['@type']);
    check(types.includes('BreadcrumbList'), `${name}: BreadcrumbList`);
    if (name !== 'index') check(types.includes('Article'), `${name}: Article`);
    check(!types.includes('FAQPage'), `${name}: sem FAQPage (rich result encerrado)`);
  }
  for (const m of html.matchAll(/(?:href|src)="(\.\.?\/[^"#]*)"/g)) {
    if (placeholders.has(m[1])) continue;
    const target = path.resolve(path.dirname(file), m[1]);
    const ok = fs.existsSync(target) || fs.existsSync(path.join(target, 'index.html'));
    check(ok, `${name}: link/asset quebrado ${m[1]}`);
  }
  for (const m of html.matchAll(/<img [^>]*src="([^"]+)"[^>]*>/g)) {
    check(/alt="[^"]{10,}"/.test(m[0]), `${name}: img com alt descritivo (${m[1]})`);
    const imgFile = path.resolve(path.dirname(file), m[1]);
    if (fs.existsSync(imgFile)) check(fs.statSync(imgFile).size < 120000, `${name}: img leve <120KB (${m[1]})`);
  }
  if (name !== 'index') {
    const article = (html.match(/<article>([\s\S]*?)<\/article>/) || [])[1] || '';
    const words = article.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    check(words >= 1100, `${name}: profundidade mínima (${words} palavras no artigo)`);
    check(html.includes('data-share'), `${name}: botão compartilhar`);
    check(html.includes('Escrito por Daniel'), `${name}: caixa de autor`);
    check(html.includes('data-promo="dor1,dor2,dor3"'), `${name}: card rotativo com 3 chamadas`);
    check(html.includes('href="../../amostra/"') || html.includes('href="../../../amostra/"'), `${name}: link da amostra gratuita`);
    check((html.match(/class="faq"/g) || []).length === 1, `${name}: FAQ presente`);
    check((html.match(/<details>/g) || []).length >= 4, `${name}: FAQ com 4+ perguntas`);
    check((html.match(/href="\.\.\/[a-z0-9-]+\/"/g) || []).length >= 3, `${name}: links para outros guias`);
    check(html.includes('R$ 47') && html.includes('sem assinatura'), `${name}: preço/condição reais no CTA`);
  }
}
const central = fs.readFileSync(path.join(guiasDir, 'index.html'), 'utf8');
for (const slug of slugs) check(central.includes(`href="${slug}/"`), `central linka ${slug}`);

if (failures) { console.error(`${failures} falha(s)`); process.exit(1); }
console.log('OK guias SEO Aventura em Casa: central + 10 artigos, metadata, JSON-LD, card rotativo, imagens, links e sitemap validados');
