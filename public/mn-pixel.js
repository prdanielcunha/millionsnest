/* MillionsNest-Pixel (1145149864797117) — páginas públicas de venda.
   Uso: <script src="/mn-pixel.js" defer data-product="respostas-prontas"
              data-market="br" data-page="venda"></script>
   data-page: venda | amostra | guia
   Eventos: PageView sempre; ViewContent em venda/amostra;
   InitiateCheckout no clique para pay.cakto.com.br (sem valor: o Purchase
   da Cakto carrega o valor real; preço promocional muda em 01/02/2027).
   Sem banner próprio: respeita uma recusa já registrada no domínio
   (chave de consentimento do MusicScale) e nunca duplica o fbq. */
(function () {
  'use strict';
  var PIXEL_ID = '1145149864797117';
  var script = document.currentScript;
  var product = (script && script.dataset.product) || 'millionsnest';
  var market = (script && script.dataset.market) || 'br';
  var page = (script && script.dataset.page) || 'venda';
  try {
    if (localStorage.getItem('mn_meta_musicscale_consent_v3') === 'no') return;
  } catch (e) { /* sem storage, segue sem consentimento registrado */ }
  if (window.__mnPixelLoaded) return;
  window.__mnPixelLoaded = true;
  if (!window.fbq) {
    var fbq = function () {
      if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
      else fbq.queue.push(arguments);
    };
    fbq.queue = []; fbq.loaded = true; fbq.version = '2.0'; fbq.push = fbq;
    window.fbq = window._fbq = fbq;
    var sdk = document.createElement('script');
    sdk.async = true;
    sdk.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(sdk);
  }
  var contentId = product + '-' + market;
  var base = {
    content_name: product,
    content_ids: [contentId],
    content_type: 'product',
    content_category: page
  };
  window.fbq('init', PIXEL_ID);
  window.fbq('track', 'PageView');
  if (page === 'venda' || page === 'amostra') {
    window.fbq('track', 'ViewContent', base);
  }
  document.addEventListener('click', function (event) {
    var link = event.target && event.target.closest
      ? event.target.closest('a[href*="pay.cakto.com.br"]') : null;
    if (!link) return;
    window.fbq('track', 'InitiateCheckout', base);
  }, true);
})();
