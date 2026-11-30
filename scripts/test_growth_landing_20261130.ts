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
assert.match(read('src/components/MusicScaleGrowthShowcase.tsx'),/setOffset/);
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

const preview=read('src/components/product-preview/MusicScalePublicPreview.tsx');
assert.match(preview,/ChordsRenderer parsedContent/);
assert.match(preview,/transposeChordWithPreference\('G',offset,true\)/);
assert.match(preview,/LocalConfirmation/);
assert.doesNotMatch(preview,/firebase|fetch\(|useAuth|useApi|localStorage|sessionStorage/);
assert.match(read('src/components/MusicScaleGuidedDemo.tsx'),/LocalRepertoire/);
assert.match(read('src/components/MusicScaleGrowthShowcase.tsx'),/LocalPerformance offset=\{offset\}/);
console.log('PASS source-based demos use pure renderer and local state');

import { transposeChordDocument, transposeChordWithPreference } from '../src/components/product-preview/musicscale/utils/chordEngine.js';
import { transposeAsciiTab } from '../src/components/product-preview/musicscale/utils/tablatureTranspose.js';
const transposed=transposeChordDocument('G    D/F#\nUma nova canção eu vou cantar\nEm   C','G','A').chords;
assert.match(transposed,/A\s+E\/G#/);
assert.match(transposed,/Uma nova canção eu vou cantar/);
assert.equal(transposeChordWithPreference('G',1,true),'Ab');
assert.equal(transposeAsciiTab('e|--3-5-7--|\nB|----------|\nG|----------|\nD|----------|\nA|----------|\nE|----------|',2,{tuning:['E4','B3','G3','D3','A2','E2']}).status,'transposed');
assert.match(preview,/transposeChordDocument\(text,'G',key\)/);
assert.match(read('src/components/Ecosystem.tsx'),/FinanceProductPreview/);
assert.match(read('src/components/Ecosystem.tsx'),/JourneyProductPreview/);
console.log('PASS app chord and tab engines, original lyrics preserved, source-based portfolio');

assert.match(read('src/components/EscalasMockup.tsx'),/LocalRepertoire/);
assert.match(read('src/components/Ecosystem.tsx'),/id="produto-musicscale"/);
assert.match(read('src/components/ProductMotionStage.tsx'),/#produto-musicscale/);
