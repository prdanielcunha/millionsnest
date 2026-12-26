// Local candidate only. Build with the configured public ID and VITE_META_PIXEL_ENABLED=true.
// All remote requests (including Meta and WhatsApp) mocked; no live dataset receives events.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.CANDIDATE_URL || 'http://127.0.0.1:4173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Local QA only');
const out = process.env.SMOKE_ARTIFACT_DIR || 'browser-conversion-artifacts';
await mkdir(out,{recursive:true});
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try {
  for (const [locale, width, hero, accept, decline, prefs] of [
    ['pt',390,'Sua equipe pronta','Aceitar','Recusar','Preferências de cookies'],
    ['en',1440,'Your team ready','Accept','Decline','Cookie preferences'],
    ['es',320,'Tu equipo listo','Aceptar','Rechazar','Preferencias de cookies'],
  ]) {
    const context = await browser.newContext({locale,viewport:{width,height:860},reducedMotion:'reduce'});
    await context.addInitScript(l=>{if(!localStorage.getItem('mn_locale'))localStorage.setItem('mn_locale',l)},locale);
    let pixelRequests=0, contactRequests=0;
    await context.route('**/*', route=>{
      const url = new URL(route.request().url());
      if (url.href==='https://connect.facebook.net/en_US/fbevents.js'){
        pixelRequests++;
        return route.fulfill({contentType:'application/javascript',body:'window.fbq.callMethod = (...args) => window.fbq.queue.push(args); window.__pixelStub = true;'});
      }
      if (url.origin==='https://connect.millionsnest.com' && url.pathname==='/api/core/support/contact'){
        contactRequests++;
        assert.equal(url.searchParams.get('product'),'musicscale');
        assert.equal(url.searchParams.get('locale'),{pt:'pt-BR',en:'en-US',es:'es-ES'}[locale]);
        assert.equal(url.searchParams.get('open'),'1');
        assert.equal(url.searchParams.get('topic'),'sales');
        return route.fulfill({contentType:'text/html',body:'<!doctype html><title>WhatsApp destination test</title>'});
      }
      if(url.origin===new URL(base).origin&&!url.pathname.startsWith('/api/')&&['GET','HEAD'].includes(route.request().method())) return route.continue();
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(base+'/musicscale');
    await page.locator('#music-hero-title').waitFor();
    assert.ok((await page.locator('#music-hero-title').innerText()).includes(hero));
    const dialog=page.getByRole('dialog');
    await dialog.waitFor();
    assert.equal(pixelRequests,0);
    assert.equal(await page.evaluate(()=>typeof window.fbq),'undefined');
    const heroAccess=page.locator('section[aria-labelledby="music-hero-title"] a[href="/apps/musicscale/launch"]');
    await heroAccess.waitFor();
    const contacts=page.locator('a[href*="connect.millionsnest.com/api/core/support/contact"]');
    assert.ok(await contacts.count()>=4);
    await dialog.getByRole('button',{name:decline,exact:true}).click();
    await page.reload();
    await page.locator('#music-hero-title').waitFor();
    assert.equal(await page.getByRole('dialog').count(),0);
    assert.equal(pixelRequests,0);
    // Reach every contact CTA (including floating) via actual new tab navigation.
    await page.evaluate(()=>window.scrollTo(0,1000));
    await page.locator('div.fixed a[href*="connect.millionsnest.com/api/core/support/contact"]').waitFor();
    const count=await contacts.count();
    for(let i=0;i<count;i++){
      const contact=contacts.nth(i);
      assert.equal(await contact.getAttribute('target'),'_blank');
      const popupPromise=context.waitForEvent('page');
      await contact.click();
      const popup=await popupPromise;
      await popup.waitForLoadState('domcontentloaded');
      await popup.close();
    }
    assert.equal(contactRequests,count);
    assert.equal(pixelRequests,0);
    await page.getByRole('button',{name:prefs,exact:true}).click();
    await dialog.getByRole('button',{name:accept,exact:true}).click();
    await page.waitForFunction(()=>window.__pixelStub===true);
    assert.equal(pixelRequests,1);
    let queue = await page.evaluate(()=>window.fbq.queue);
    assert.equal(queue.filter(x=>x[0]==='trackSingle'&&x[1]==='1145149864797117'&&x[2]==='PageView').length,1);
    assert.equal(queue.filter(x=>x[0]==='init').length,1);
    const view = queue.find(x=>x[0]==='trackSingle'&&x[2]==='PageView');
    assert.equal(view[3].product,'musicscale');
    assert.match(view[4].eventID,/^[a-f0-9-]{36}$/);
    const popupPromise=context.waitForEvent('page');await contacts.first().click();
    const popup=await popupPromise;await popup.waitForLoadState('domcontentloaded');await popup.close();
    assert.equal((await page.evaluate(()=>window.fbq.queue)).filter(x=>x[0]==='trackSingle'&&x[1]==='1145149864797117'&&x[2]==='Contact').length,1);
    // Revoke in the same document: the SDK receives revoke and later contact clicks are not tracked.
    await page.getByRole('button',{name:prefs,exact:true}).click();
    await dialog.getByRole('button',{name:decline,exact:true}).click();
    assert.ok((await page.evaluate(()=>window.fbq.queue)).some(x=>x[0]==='consent'&&x[1]==='revoke'));
    const afterRevoke=context.waitForEvent('page');await contacts.first().click();const revokedPopup=await afterRevoke;await revokedPopup.waitForLoadState('domcontentloaded');await revokedPopup.close();
    assert.equal((await page.evaluate(()=>window.fbq.queue)).filter(x=>x[0]==='trackSingle'&&x[1]==='1145149864797117'&&x[2]==='Contact').length,1);
    await page.getByRole('button',{name:prefs,exact:true}).click();
    await dialog.getByRole('button',{name:accept,exact:true}).click();
    assert.equal((await page.evaluate(()=>window.fbq.queue)).filter(x=>x[0]==='trackSingle'&&x[1]==='1145149864797117'&&x[2]==='PageView').length,1);
    // Privacy page has its own opt-out; no reload required.
    await page.goto(base+'/politica-de-privacidade');
    await page.getByRole('button',{name:prefs,exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:decline,exact:true}).click();
    await page.goto(base+'/musicscale');
    await page.locator('#music-hero-title').waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('mn_meta_musicscale_consent_v3')),'no');
    assert.equal(pixelRequests,1);
    assert.equal(await page.evaluate(()=>typeof window.fbq),'undefined');
    const img=page.locator('img[src="/musicscale-telas.webp"]');
    await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode());
    assert.equal(await img.evaluate(el=>el.naturalWidth),1672);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.locator('div.fixed a[href*="connect.millionsnest.com/api/core/support/contact"]').waitFor({state:'hidden'});
    await page.screenshot({path:out+'/'+locale+'-'+width+'-landing.png'});
    const widths=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,viewport:innerWidth}));
    assert.ok(widths.doc<=widths.viewport+2,JSON.stringify(widths));
    // The recommendation must be first in DOM/keyboard order, and comparison columns must align.
    const pricing = page.locator('#pricing-section');
    const planHeadings = pricing.getByRole('heading',{name:/^(Pro|Starter|Advanced)$/i});
    await planHeadings.first().scrollIntoViewIfNeeded();
    assert.deepEqual((await planHeadings.allTextContents()).map(x=>x.trim().toLowerCase()), ['pro','starter','advanced']);
    assert.ok(await pricing.getByText(locale==='en'?'Recommended':'Recomendado',{exact:true}).isVisible());
    await page.screenshot({path:out+'/'+locale+'-'+width+'-pricing.png'});
    await heroAccess.click();
    await page.waitForURL(u=>u.pathname==='/login'&&u.searchParams.get('next')==='/apps/musicscale/launch');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('purchase_intent')),null);
    await page.goto(base+'/musicscale');await page.locator('#music-hero-title').waitFor();
    await page.locator('header button').last().click();
    await page.waitForURL(u=>u.pathname==='/login'&&u.searchParams.get('next')==='/trial');
    await page.locator('input[type=email]').waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('mn_musicscale_trial_after_login')),'1');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('purchase_intent')),null);
    await page.screenshot({path:out+'/'+locale+'-'+width+'-trial-login.png'});
    console.log('PASS '+locale+' '+width+'px: '+count+' WhatsApp buttons (mocked), opt-in/out, direct subscriber entry, trial CTA/login, localized copy, image and layout');
    await context.close();
  }
}finally{await browser.close()}
