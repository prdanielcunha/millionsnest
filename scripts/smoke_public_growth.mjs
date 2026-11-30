import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = 'https://www.millionsnest.com';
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
    await visible(page.getByRole('heading',{name:/Tecnologia que simplifica a gestão/}));
    await visible(page.getByRole('link',{name:/NestTuner/}));
    if(process.env.SMOKE_EXPECT_SOURCE_PREVIEWS==='1'){
      await visible(page.getByText('O que você vai cuidar hoje?',{exact:true}));
      await visible(page.getByText('Journey / Follow-up',{exact:true}));
      assert.equal(await page.getByText('NestLocal',{exact:true}).count(),0);
      const repertoire=page.locator('#produto-musicscale');
      await repertoire.getByRole('button',{name:'Mover música para baixo'}).first().click();
      assert.match(await repertoire.locator('article').first().innerText(),/Graça sobre graça/);
    }
    await checkWidth(); await shot('home');
    await go('/musicscale');
    await visible(page.getByRole('heading',{name:/Organize seu louvor/}));
    const hero=page.getByRole('button',{name:'Começar meus 7 dias grátis',exact:true}).first();
    await visible(hero);
    await checkWidth(); await shot('landing');
    const toolkit=page.locator('#music-toolkit');
    await visible(toolkit);
    await visible(toolkit.getByText('Partituras e solos',{exact:true}));
    const note=toolkit.locator('output');
    assert.equal(await note.textContent(),'G');
    await toolkit.getByRole('button',{name:'Subir um semitom'}).click();
    const raised=await note.textContent();
    if(process.env.SMOKE_EXPECT_SOURCE_PREVIEWS==='1') assert.equal(raised,'G♯');
    else assert.ok(['G♯','A♭'].includes(raised),'one-semitone result');
    if(process.env.SMOKE_EXPECT_SOURCE_PREVIEWS==='1'){
      await visible(toolkit.getByRole('button',{name:'Materiais da música'}));
      assert.ok(await toolkit.locator('[aria-label]').filter({hasText:'G♯'}).count()>0,'rendered chord should transpose');
      await toolkit.getByRole('button',{name:'Materiais da música'}).click();
      await visible(toolkit.getByText('Exercício de guitarra.txt',{exact:true}));
      await toolkit.getByRole('button',{name:'Fechar',exact:true}).click();
      const tabs=toolkit.locator('details:has(pre)');
      assert.ok(await tabs.count()>0,'tablature must be available');
      await tabs.first().locator('summary').click();
      await visible(tabs.first().locator('pre'));
    }
    await toolkit.getByRole('button',{name:'Restaurar tom'}).click();
    assert.equal(await note.textContent(),'G');
    await hero.click();await page.waitForURL('**/trial');
    await visible(page.getByRole('heading',{name:/Conheça o MusicScale por 7 dias/}));
    await visible(page.getByText('Grátis para começar. Sem cartão.',{exact:true}));
    await shot('trial');
    await page.getByRole('button',{name:'Começar meus 7 dias grátis',exact:true}).click();
    await page.waitForURL(url=>url.pathname==='/login'&&url.searchParams.get('next')==='/trial');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('purchase_intent')),null);
    await shot('login');
    await go('/musicscale#pricing-section');
    const plans=page.locator('#pricing-section').getByRole('button',{name:'Começar 7 dias grátis',exact:true});
    await visible(plans.first());
    assert.equal(await plans.count(),3);
    for(let i=0;i<3;i++){
      await plans.nth(i).click();await page.waitForURL('**/trial');
      await visible(page.getByRole('heading',{name:/Conheça o MusicScale por 7 dias/}));
      if(i<2)await go('/musicscale#pricing-section');
    }
    assert.equal(paymentNavigations.length,0,'Free entry must never navigate to Stripe');
    console.log('PASS '+profile.name+': home, landing, toolkit, trial/login, all 3 plan CTAs, no Stripe, viewport width');
  }finally{await browser.close()}
}
