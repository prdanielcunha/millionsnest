import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
const base = process.env.CANDIDATE_URL || 'http://127.0.0.1:4173';
const output = process.env.SMOKE_ARTIFACT_DIR || 'browser-access-artifacts';
await mkdir(output,{recursive:true});
const locales = {
  pt: { title:'Já utiliza nossos aplicativos?', enter:'Entrar no MusicScale', apps:'Acessar meus aplicativos', explore:'Explorar produtos' },
  en: { title:'Already using our apps?', enter:'Sign in to MusicScale', apps:'Access my apps', explore:'Explore products' },
  es: { title:'¿Ya utilizas nuestras aplicaciones?', enter:'Entrar en MusicScale', apps:'Acceder a mis aplicaciones', explore:'Explorar productos' }
};
const profiles = [
  ...[320,390,430,768,834,1024,1280,1440].map(width => ({engine:chromium, name:'chromium-'+width, width, mobile:width<500, locale:'pt'})),
  ...['pt','en','es'].map(locale => ({engine:webkit,name:'webkit-390-'+locale,width:390,mobile:true,locale})),
  ...['en','es'].map(locale => ({engine:chromium,name:'chromium-1440-'+locale,width:1440,mobile:false,locale}))
];
const selectedProfiles = process.env.LIVE_ACCESS_SMOKE === '1' ? profiles.filter(p=>['chromium-1440','chromium-390','webkit-390-pt'].includes(p.name)) : profiles;
for (const profile of selectedProfiles) {
  let browser;
  let page;
  // Independent browser processes for independent entry journeys. In particular,
  // WebKit on Linux must not retain the long home page's raster/back-forward cache.
  const freshPage=async()=>{
    if(browser)await browser.close();
    browser=await profile.engine.launch({headless:true});
    const ctx=await browser.newContext({locale:profile.locale,viewport:{width:profile.width,height:profile.mobile?844:1000},deviceScaleFactor:1,isMobile:profile.mobile,hasTouch:profile.mobile,reducedMotion:'reduce'});
    await ctx.addInitScript(locale=>localStorage.setItem('mn_locale',locale),profile.locale);
    // Read-only candidate; do not send analytics or requests to production.
    await ctx.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      return url.origin===new URL(base).origin && !url.pathname.startsWith('/api/') && ['GET','HEAD'].includes(req.method()) ? route.continue() : route.abort();
    });
    page=await ctx.newPage();
    page.setDefaultTimeout(30000);
    page.on('crash',()=>console.error(profile.name+' browser page crashed at '+page.url()));
    page.on('pageerror',err=>console.error(profile.name+' page error: '+err.message));
  };
  try {
    await freshPage();
    const copy=locales[profile.locale];
    const go=async path=>{const response=await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.ok(response?.ok(),profile.name+' '+path)};
    const checkWidth=async()=>{const width=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,viewport:innerWidth}));assert.ok(width.doc<=width.viewport+2,profile.name+' overflow '+JSON.stringify(width))};
    const checkAction=async locator=>{
      await locator.waitFor({state:'visible'});
      await locator.scrollIntoViewIfNeeded();
      const box=await locator.boundingBox();assert.ok(box&&box.height>=43&&box.width>=44,profile.name+' touch target '+JSON.stringify(box));
      assert.ok(box.x>=-2&&box.x+box.width<=profile.width+2,profile.name+' clipped action '+JSON.stringify(box));
      await locator.click({trial:true});
    };
    // WebKit can stall on full-page rasterization of long lazy-loaded pages.
    // Keep the same functional assertions; capture viewport evidence on WebKit,
    // full-page evidence on Chromium, and a separate studio viewport on WebKit.
    const shot=async name=>{
      await page.screenshot({path:output+'/'+profile.name+'-'+name+'.png',fullPage:profile.engine!==webkit,animations:'disabled',timeout:45000});
    };
    await go('/');
    const access=page.locator('#acessar-apps');
    await access.getByRole('heading',{name:copy.title,exact:true}).waitFor();
    const enter=access.getByRole('link',{name:copy.enter,exact:true});
    const apps=access.getByRole('link',{name:copy.apps,exact:true});
    await checkAction(enter);await checkAction(apps);
    await page.locator('a[href="#ecossistema"]').first().waitFor();
    await page.locator('#ecossistema').getByRole('link',{name:copy.enter,exact:true}).waitFor();
    const studio=page.getByTestId('public-lumevia-showcase');
    {
      await studio.waitFor();
      const visit=studio.getByTestId('lumevia-visit'), quote=studio.getByTestId('lumevia-quote');
      await checkAction(visit);await checkAction(quote);
      assert.equal(new URL(await visit.getAttribute('href')).origin,'https://lumevia.millionsnest.com');
      assert.equal(new URL(await quote.getAttribute('href')).hash,'#orcamento');
      await studio.locator('img').last().scrollIntoViewIfNeeded();
      await studio.locator('img').last().evaluate(img=>img.decode());
      assert.ok(await studio.locator('img').last().evaluate(img=>img.naturalWidth>0));
      if(profile.engine===webkit){await studio.getByTestId('lumevia-visit').scrollIntoViewIfNeeded();await shot('lumevia');}
    }
    await checkWidth();await page.evaluate(()=>window.scrollTo(0,0));await shot('home');
    await enter.click();
    await page.waitForURL(url=>url.pathname==='/login'&&url.searchParams.get('next')==='/apps/musicscale/launch');
    await page.locator('input[type=email]').waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('purchase_intent')),null);
    await checkWidth();await shot('login');
    await freshPage();
    await go('/');await page.locator('#acessar-apps').getByRole('link',{name:copy.apps,exact:true}).click();
    await page.waitForURL(url=>url.pathname==='/login'&&!url.searchParams.has('next'));
    await freshPage();
    await go('/musicscale');
    // Locate the actual secure launch anchor, not a browser-dependent computed
    // accessible name containing its secondary explanatory text.
    const landingEnter=page.locator('section[aria-labelledby="music-hero-title"] a[href="/apps/musicscale/launch"]');
    try {
      await landingEnter.waitFor({state:'visible',timeout:45000});
      assert.ok((await landingEnter.innerText()).includes(copy.enter),profile.name+' translated secure entry label');
      await checkAction(landingEnter);await checkWidth();await shot('music');
    } catch(error) {
      console.error(profile.name+' landing diagnosis',JSON.stringify({url:page.url(),title:await page.title().catch(()=>'(unavailable)'),body:(await page.locator('body').innerText({timeout:3000}).catch(()=>'' )).slice(0,1200)}));
      throw error;
    }
    await landingEnter.click();await page.waitForURL(url=>url.pathname==='/login'&&url.searchParams.get('next')==='/apps/musicscale/launch');
    console.log('PASS '+profile.name+': public home, catalog, direct launch, ordinary login, landing, no purchase intent, no clipped action or horizontal overflow');
  }finally{if(browser)await browser.close()}
}
