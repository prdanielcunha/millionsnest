(function () {
  function feedback(btn, text) {
    var old = btn.getAttribute("data-label") || btn.textContent;
    btn.setAttribute("data-label", old);
    btn.textContent = text;
    setTimeout(function () { btn.textContent = old; }, 2200);
  }
  function copyText(text, btn) {
    function done() { feedback(btn, "Copiado"); }
    function fail() { feedback(btn, "Selecione e copie o texto"); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy") ? done() : fail(); }
      catch (e) { fail(); }
      document.body.removeChild(ta);
    }
  }
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var el = document.getElementById(btn.getAttribute("data-copy"));
      if (el) copyText(el.innerText.trim(), btn);
    });
  });
  document.querySelectorAll("[data-share]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var data = { title: document.title, text: btn.getAttribute("data-share"), url: location.href };
      if (navigator.share) { navigator.share(data).catch(function () {}); }
      else { copyText(location.href, btn); }
    });
  });
  document.querySelectorAll("[data-print]").forEach(function (btn) {
    btn.addEventListener("click", function () { window.print(); });
  });

  // Card compacto da Aventura em Casa: 3 chamadas da dor, troca a cada visita.
  // A variante 1 já vem no HTML (funciona sem JavaScript); aqui só rotaciona.
  var CARDS = {
    dor1: { chamada: "Sem ideia do que fazer com seu filho hoje?",
      apoio: "A Aventura em Casa entrega a brincadeira pronta: 2 aventuras guiadas pela casa, 7 histórias para só ler e 20 atividades passo a passo. Você conduz, ele brinca longe da tela." },
    dor2: { chamada: "Cansado de inventar história e brincadeira na hora?",
      apoio: "Na Aventura em Casa nada fica por sua conta inventar: falas, pistas, perguntas e etapas ilustradas vêm prontos no aplicativo dos pais e no guia em PDF de 215 páginas." },
    dor3: { chamada: "Quer tirar seu filho da tela sem transformar em briga?",
      apoio: "Troque a tela por uma missão: caçadas de pistas, fortes, experimentos e historias para crianças de 6 a 10 anos. Compra única, sem assinatura: R$ 47 no lançamento (de R$ 57)." }
  };
  document.querySelectorAll("[data-promo]").forEach(function (promo) {
    var variantes = promo.getAttribute("data-promo").split(",").filter(function (v) { return CARDS[v]; });
    if (variantes.length < 2) return;
    var agora = new Date();
    var dia = Math.floor(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()) / 86400000);
    var visitas = 0;
    try {
      var chave = "guias-promo:" + location.pathname;
      visitas = parseInt(localStorage.getItem(chave) || "0", 10) || 0;
      localStorage.setItem(chave, String(visitas + 1));
    } catch (e) { /* sem armazenamento, gira so pelo dia */ }
    var escolhida = variantes[(dia + visitas) % variantes.length];
    promo.querySelector("[data-promo-chamada]").textContent = CARDS[escolhida].chamada;
    promo.querySelector("[data-promo-apoio]").textContent = CARDS[escolhida].apoio;
    promo.setAttribute("data-promo-variant", escolhida);
  });
})();
