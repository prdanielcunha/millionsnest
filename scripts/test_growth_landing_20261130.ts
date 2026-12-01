import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(p:string)=>readFileSync(p,'utf8');
assert.match(read('src/pages/MusicScaleLanding.tsx'),/const handleStartTrial[\s\S]*?navigate\('\/trial'\)/);
assert.match(read('src/components/Pricing.tsx'),/const handlePurchase[\s\S]*?type==='addon'[\s\S]*?intent=paid[\s\S]*?navigate\('\/trial'\)/);
assert.match(read('src/components/Pricing.tsx'),/useState\(false\)/);
assert.match(read('src/components/Ecosystem.tsx'),/activeProducts\.filter/);
assert.match(read('src/components/Ecosystem.tsx'),/https:\/\/nesttuner\.millionsnest\.com/);
assert.match(read('src/components/MillionsNestLogo.tsx'),/brand\/millionsnest\/v1/);
assert.match(read('src/pages/MusicScaleLanding.tsx'),/MusicScaleGrowthShowcase onTrial=\{handleStartTrial\}/);
assert.match(read('src/pages/MusicScaleLanding.tsx'),/action: 'choose_plan', source: 'sales_landing_primary'/);
assert.equal((read('src/components/Navbar.tsx').match(/navigate\('\/trial'\)/g)||[]).length,2);
assert.match(read('src/components/MusicScaleAuthenticPreview.tsx'),/setOffset/);
assert.match(read('src/components/MusicScaleGrowthShowcase.tsx'),/Partituras e solos/);
assert.match(read('src/components/MusicScaleGrowthShowcase.tsx'),/estão em liberação/);
console.log('PASS trial-first growth landing');

// Editorial redesign: one clear hero, no heavy legacy mockup, fewer duplicate sections.
const landing=read('src/pages/MusicScaleLanding.tsx');
const home=read('src/pages/Home.tsx');
const hero=read('src/components/Hero.tsx');
assert.match(landing,/id="music-hero-title"/);
assert.match(landing,/<RepertoireVisual hero \/>/);
assert.equal(landing.includes('src="/telas.png"'),false);
assert.match(landing,/musicscale:editorial_trial/);
assert.match(landing,/<details/);
assert.ok(home.indexOf('<Ecosystem />') < home.indexOf('<Problem />'));
assert.match(hero,/href="#ecossistema"/);
assert.match(read('src/components/ProductMotionStage.tsx'),/MillionsNestLogo markOnly/);
assert.match(read('src/components/Pricing.tsx'),/<details[\s\S]*?pricing_compare_title/);
console.log('PASS compact editorial heroes, catalog-first layout, and optional details');

const authentic=read('src/components/MusicScaleAuthenticPreview.tsx');
for(const marker of ['public-ms-repertoire','public-ms-team','public-ms-performance','public-ms-dashboard','public-ms-create-scale','public-ms-notification','Vitória No Deserto','Digno de Tudo / Te Exaltamos','O Encontro','Ele vem','Demonstração ilustrativa']) assert.ok(authentic.includes(marker), marker);
for(const path of ['src/components/DashboardMockup.tsx','src/components/EscalasMockup.tsx','src/components/Ecosystem.tsx','src/components/MusicScaleGuidedDemo.tsx','src/components/MusicScaleGrowthShowcase.tsx']) assert.match(read(path),/MusicScaleAuthenticPreview/);
assert.doesNotMatch(authentic,/import[^\n]*(firestore|firebase)|<img/i);
assert.doesNotMatch(read('src/components/DashboardMockup.tsx'),/telas\.png/);
console.log('PASS shared code-rendered MusicScale previews');
