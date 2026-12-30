// Valida os guias SEO estáticos em public/musicscale/guias (sem dependências).
// Uso: node scripts/test_guias_seo.mjs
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
];
let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.error('FAIL', msg); } };

const sitemap = fs.readFileSync(path.join(root, 'public', 'sitemap.xml'), 'utf8');
check(sitemap.includes('https://www.millionsnest.com/musicscale/guias</loc>'), 'sitemap sem índice de guias');

const pages = [['index', path.join(guiasDir, 'index.html'), 'https://www.millionsnest.com/musicscale/guias']];
for (const slug of slugs) {
  pages.push([slug, path.join(guiasDir, slug, 'index.html'), `https://www.millionsnest.com/musicscale/guias/${slug}`]);
  check(sitemap.includes(`https://www.millionsnest.com/musicscale/guias/${slug}</loc>`), `sitemap sem ${slug}`);
}

for (const [name, file, canonical] of pages) {
  check(fs.existsSync(file), `arquivo ausente: ${file}`);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  check((html.match(/<h1[ >]/g) || []).length === 1, `${name}: H1 único`);
  check(html.includes(`<link rel="canonical" href="${canonical}">`), `${name}: canonical`);
  check(/<meta name="description" content="[^"]{80,200}">/.test(html), `${name}: meta description 80-200`);
  check(html.includes('property="og:title"') && html.includes('property="og:image"'), `${name}: Open Graph`);
  check(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), `${name}: sem emoji`);
  const ld = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s);
  check(!!ld, `${name}: JSON-LD presente`);
  if (ld) {
    const data = JSON.parse(ld[1]);
    const types = (data['@graph'] || []).map((x) => x['@type']);
    check(types.includes('BreadcrumbList'), `${name}: BreadcrumbList`);
    if (name !== 'index') check(types.includes('Article'), `${name}: Article`);
    check(!types.includes('FAQPage'), `${name}: sem FAQPage (rich result encerrado)`);
  }
  // Links internos relativos precisam existir no disco
  for (const m of html.matchAll(/href="(\.\.?\/[^"#]*)"/g)) {
    const target = path.resolve(path.dirname(file), m[1]);
    const ok = fs.existsSync(target) || fs.existsSync(path.join(target, 'index.html'));
    // brand/ e musicscale/ vivem no repo, fora deste pacote parcial
    if (!ok && !m[1].includes('brand/') && m[1] !== '../') check(false, `${name}: link quebrado ${m[1]}`);
  }
  if (name !== 'index') {
    const words = html.replace(/<script.*?<\/script>/gs, '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    check(words >= 1200, `${name}: profundidade mínima (${words} palavras)`);
    check(html.includes('data-share'), `${name}: botão compartilhar`);
    check(html.includes('Escrito por Daniel'), `${name}: caixa de autor`);
  }
}
const csv = path.join(guiasDir, 'modelo-de-escala-de-louvor', 'modelo-escala-louvor.csv');
check(fs.existsSync(csv) && fs.readFileSync(csv, 'utf8').includes('Ministro'), 'CSV do modelo presente');
const xlsx = path.join(guiasDir, 'modelo-de-escala-de-louvor', 'modelo-escala-louvor.xlsx');
check(fs.existsSync(xlsx) && fs.statSync(xlsx).size > 5000, 'XLSX completo presente');
const modelo = fs.readFileSync(path.join(guiasDir, 'modelo-de-escala-de-louvor', 'index.html'), 'utf8');
check(modelo.includes('id="gerar-escala"') && modelo.includes('id="mes-escala"'), 'gerador de escala presente');

if (failures) { console.error(`${failures} falha(s)`); process.exit(1); }
console.log('OK guias SEO: índice + 5 artigos, metadata, JSON-LD, links, sitemap e CSV validados');
