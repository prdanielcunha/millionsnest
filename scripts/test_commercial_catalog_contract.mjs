import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('../public/commercial/lumevia.json',import.meta.url),'utf8'));
assert.equal(d.schemaVersion,1);assert.equal(d.appId,'lumevia');assert.equal(d.currency,'BRL');assert.match(d.version,/^\d{4}-\d{2}-\d{2}\.\d+$/);
assert.deepEqual(d.products.map(p=>p.priceInCents),[2990,4490,5990,9990,14990,18990]);
for(const rows of [d.products,d.extras]){assert.equal(new Set(rows.map(p=>p.id)).size,rows.length);for(const p of rows){assert.match(p.id,/^[a-z0-9-]+$/);assert.ok(Number.isSafeInteger(p.priceInCents)&&p.priceInCents>0);assert.equal(typeof p.active,'boolean');assert.ok(!('regularCents' in p));if(p.maxPriceInCents!==undefined)assert.ok(Number.isSafeInteger(p.maxPriceInCents)&&p.maxPriceInCents>=p.priceInCents);}}
assert.ok(d.products.every(p=>p.billing==='quote'&&p.interval==='one_time'));assert.equal(d.policy.depositPercent+d.policy.approvalBalancePercent,100);assert.equal(d.policy.minorRevisionRounds,1);console.log('Commercial catalog Lumévia contract: PASS');
