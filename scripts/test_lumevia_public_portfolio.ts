import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=(p:string)=>readFileSync(p,'utf8');
const showcase=read('src/components/LumeviaShowcase.tsx');
const eco=read('src/components/Ecosystem.tsx');
assert.ok(eco.indexOf('<LumeviaShowcase />')>eco.indexOf('ecosystem_live'));
assert.ok(eco.indexOf('<LumeviaShowcase />')<eco.indexOf('futureProducts.map'));
assert.match(showcase,/https:\/\/lumevia\.millionsnest\.com\//);
assert.match(showcase,/utm_content/);
assert.doesNotMatch(showcase,/firebase|\/trial|\/checkout|\/apps\/lumevia/);
for(const p of ['symbol.webp','wordmark.webp','chegada-lia.webp']) assert.ok(existsSync('public/brand/lumevia/v1/'+p));
for(const l of ['pt','en','es']){const s=read('src/packages/i18n/locales/'+l+'.ts');for(const k of ['lumevia_label','lumevia_title','lumevia_desc','lumevia_cta','lumevia_quote','lumevia_preview','lumevia_feature_1','lumevia_feature_2','lumevia_feature_3','lumevia_teaser','portfolio_music_plans'])assert.ok(s.includes(k+':'),l+' '+k);}
assert.match(read('src/components/Hero.tsx'),/\/apps\/musicscale\/launch/);
assert.match(read('src/components/Navbar.tsx'),/lumevia\.millionsnest\.com/);
assert.match(read('src/components/Footer.tsx'),/lumevia\.millionsnest\.com/);
assert.match(read('index.html'),/Lumévia Studio/);
console.log('PASS public creative brand portfolio; independent funnel and MusicScale access');
