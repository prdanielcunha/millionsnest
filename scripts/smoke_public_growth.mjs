import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = process.env.CANDIDATE_URL || 'https://www.millionsnest.com';
const requireConversion = process.env.VERIFY_CONVERSION_LANDING === '1';
const verifyAuthentic = process.env.VERIFY_AUTHENTIC_PREVIEWS === '1';
const verifyAuxiliary = process.env.VERIFY_AUTHENTIC_AUXILIARY === '1';
const verifyDomingoPronto = process.env.VERIFY_DOMINGO_PRONTO === '1';
const output = process.env.SMOKE_ARTIFACT_DIR || 'artifacts';
await mkdir(output,{recursive:true});
const profiles = [
  {name:'desktop-chromium', engine:chromium, viewport:{width:1440,height:900},mobile:false},
  {name:'mobile-chromium', engine:chromium, viewport:{width:390,height:844},mobile:true},
  {name:'mobile-webkit', engine:webkit, viewport:{width:390,height:844},mobile:true}
];
for (const profile of profiles) {
  const browser = await profile.engine.launch({headless:true});
  try {
    const context=await browser.newContext({locale:'pt-BR',viewport:profile.viewport,isMobile:profile.mobile,hasTouch:profile.mobile,deviceScaleFactor:1});
    await context.addInitScript(()=>{try{localStorage.setItem('mn_locale','pt')}catch{}});
    const page=await context.newPage();
    page.setDefaultTimeout(30000);
    const paymentNavigations=[];
    page.on('request',request=>{
      if(request.isNavigationRequest()&&/checkout\.stripe\.com|buy\.stripe\.com/.test(new URL(request.url()).hostname))paymentNavigations.push(request.url());
    });
    const go=async path=>{
      const response=await page.goto(base+path,{waitUntil:'domcontentloaded'});
      assert.ok(response?.ok(),profile.name+' HTTP '+path);
    };
    const visible=async locator=>{await locator.waitFor({state:'visible'});assert.ok(await locator.isVisible())};
    const checkWidth=async()=>{const size=await page.evaluate(()=>({actual:document.documentElement.scrollWidth,screen:window.innerWidth}));assert.ok(size.actual<=size.screen+2,'horizontal overflow: '+JSON.stringify(size))};
    const shot=async name=>page.screenshot({path:output+'/'+profile.name+'-'+name+'.png',fullPage:true,animations:'disabled'});
    await go('/');
    await visible(page.getByRole('heading',{name:/Tecnologia (que simplifica a gestão|para transformar ideias)/}));
    await visible(page.getByRole('link',{name:/NestTuner/}));
    if(verifyAuthentic) await visible(page.getByTestId('public-ms-dashboard').first());
    await checkWidth(); await shot('home');
    await go('/musicscale');
    const heading = page.locator('#music-hero-title');
    await visible(heading);
    const headingText = await heading.innerText();
    const hasConversionMarker = await page.getByTestId('musicscale-conversion-hero').count() > 0;
    const isConversion = hasConversionMarker || /Sábado, ensaio marcado/.test(headingText);
    if(requireConversion) assert.ok(isConversion, 'The approved conversion landing must be live');
    else assert.match(headingText, /Sábado, ensaio marcado|Organize seu louvor/);
    const hero=page.getByRole('button',{name:'Testar por 7 dias, sem cartão',exact:true}).first();
    await visible(hero);
    await checkWidth(); await shot('landing');
    if(verifyDomingoPronto) {
      await go('/musicscale/domingo-escalado');
      await visible(page.getByRole('heading',{name:/Seu domingo/}));
      await visible(page.getByRole('button',{name:'Santa Ceia',exact:true}));
      await page.getByRole('button',{name:'Montar a ordem do culto',exact:true}).click();
      await visible(page.getByRole('heading',{name:'Culto de Santa Ceia organizado',exact:true}));
      await visible(page.getByRole('button',{name:'WhatsApp',exact:true}));
      await visible(page.getByRole('button',{name:/Salvar este culto no MusicScale/}));
      await checkWidth(); await shot('domingo-escalado');
      await go('/musicscale');
      await visible(page.locator('#music-hero-title'));
    }
    if(verifyAuthentic) {
    const repertoire=page.getByTestId('public-ms-repertoire').first();
    await visible(repertoire); await visible(repertoire.getByText('Vitória No Deserto',{exact:true}));
    await visible(repertoire.getByText('Digno de Tudo / Te Exaltamos',{exact:true}));
    const demo=page.locator('#musicscale-demo');
    const selectStep=async (name, marker)=>{
      const button=demo.getByRole(profile.mobile?'tab':'button',{name}).first();
      await button.click();
      await visible(demo.getByTestId(marker));
      await checkWidth();
    };
    if(verifyAuxiliary){
    await selectStep(/crie a escala/i,'public-ms-create-scale'); await shot('create-scale');
    await selectStep(/notifique a equipe/i,'public-ms-notification');
    const notification=demo.getByTestId('public-ms-notification');
    await notification.getByRole('button',{name:'Confirmo',exact:true}).click();
    assert.equal(await notification.getByRole('button',{name:'Confirmo',exact:true}).getAttribute('aria-pressed'),'true');
    await shot('notification');
    }
    await selectStep(/confirmações/i,'public-ms-team'); await shot('team');
    await selectStep(/performance/i,'public-ms-performance'); await shot('performance');
    await selectStep(/conheça o painel/i,'public-ms-dashboard'); await shot('dashboard');
    }
    const toolkit=page.locator('#music-toolkit');
    await visible(toolkit);
    await visible(toolkit.getByRole('heading',{name:'Partituras e solos'}));
    const note=toolkit.locator('[data-testid="public-ms-demo-key"], output:not([data-testid])').first();
    assert.equal(await note.textContent(),'G');
    await toolkit.getByRole('button',{name:'Subir um semitom'}).click();
    assert.equal(await note.textContent(),'A♭');
    await toolkit.getByRole('button',{name:'Restaurar tom'}).click();
    assert.equal(await note.textContent(),'G');
    await hero.click();
    if(isConversion) {
      await page.waitForURL(url=>url.pathname==='/login'&&url.searchParams.get('next')==='/trial');
      await visible(page.locator('input[type=email]'));
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('mn_musicscale_trial_after_login')),'1');
    } else {
      await page.waitForURL('**/trial');
      await visible(page.getByRole('heading',{name:/Conheça o MusicScale por 7 dias/}));
      await visible(page.getByText('Grátis para começar. Sem cartão.',{exact:true}));
      await shot('trial');
      await page.getByRole('button',{name:'Começar meus 7 dias grátis',exact:true}).click();
    }
    await page.waitForURL(url=>url.pathname==='/login'&&url.searchParams.get('next')==='/trial');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('purchase_intent')),null);
    await shot('login');
    await go('/musicscale#pricing-section');
    const plans=page.locator('#pricing-section').getByRole('button',{name:'Começar 7 dias grátis',exact:true});
    await visible(plans.first());
    assert.equal(await plans.count(),3);
    if(isConversion) {
      const pricing = page.locator('#pricing-section');
      assert.deepEqual((await pricing.getByRole('heading',{name:/^(Pro|Starter|Advanced)$/i}).allTextContents()).map(t=>t.trim().toLowerCase()),['pro','starter','advanced']);
      await visible(pricing.getByText('Recomendado',{exact:true}));
      const contact = page.locator('a[href*="connect.millionsnest.com/api/core/support/contact"]').first();
      const destination = new URL(await contact.getAttribute('href'));
      assert.equal(destination.searchParams.get('product'),'musicscale');
      assert.equal(destination.searchParams.get('topic'),'sales');
      assert.equal(destination.searchParams.get('open'),'1');
    }
    for(let i=0;i<3;i++){
      await plans.nth(i).click();await page.waitForURL('**/trial');
      await visible(page.getByRole('heading',{name:/Conheça o MusicScale por 7 dias/}));
      if(i<2)await go('/musicscale#pricing-section');
    }
    assert.equal(paymentNavigations.length,0,'Free entry must never navigate to Stripe');
    console.log('PASS '+profile.name+': home, landing, toolkit, trial/login, all 3 plan CTAs, no Stripe, viewport width');
  }finally{await browser.close()}
}
