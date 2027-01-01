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
  // Card compacto para a amostra gratuita: 3 chamadas da dor do guia,
  // a rodar entre visitas. A variante 1 ja vem no HTML (funciona sem JS).
  var CARDS = {
    preco1: { chamada: "O cliente pergunta o preço e desaparece?",
      apoio: "Mensagens prontas para esta situação, na amostra gratuita: preço com o que está incluído, marcações e cobranças. Copie, troque nome e valor e envie." },
    preco2: { chamada: "Cansado de improvisar a resposta do preço?",
      apoio: "Na amostra gratuita vê 15 mensagens reais do kit, incluindo a de preço e a do «está caro». Sem registo e sem cartão." },
    preco3: { chamada: "Responder depressa sem parecer que está a despachar?",
      apoio: "A frase já escrita, com o próximo passo incluído. Comece pela amostra gratuita e use hoje no seu atendimento." },
    falta1: { chamada: "Marcações que faltam e horários perdidos?",
      apoio: "Mensagens prontas para esta situação, na amostra gratuita: propor horários, remarcar e responder a cancelamentos em cima da hora." },
    falta2: { chamada: "Confirmar sem parecer que desconfia do cliente?",
      apoio: "Na amostra gratuita vê 15 mensagens reais do kit, incluindo marcação e remarcação. Sem registo e sem cartão." },
    falta3: { chamada: "A agenda cheia no papel e vazia na prática?",
      apoio: "Confirmação na véspera, lembrete no dia e frase certa depois da falta. Comece pela amostra gratuita." },
    cobranca1: { chamada: "Cobrar sem perder a relação com o cliente?",
      apoio: "Mensagens prontas para esta situação, na amostra gratuita: dados de pagamento, lembrete e preço sem constrangimento." },
    cobranca2: { chamada: "A fatura vencida fica sempre para depois?",
      apoio: "Na amostra gratuita vê 15 mensagens reais do kit, incluindo pagamento e lembrete. Sem registo e sem cartão." },
    cobranca3: { chamada: "Não sabe como escrever o lembrete de pagamento?",
      apoio: "A frase educada, com valor, data e próximo passo. Comece pela amostra gratuita e use hoje." }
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
    } catch (e) { /* sem armazenamento, roda so pelo dia */ }
    var escolhida = variantes[(dia + visitas) % variantes.length];
    promo.querySelector("[data-promo-chamada]").textContent = CARDS[escolhida].chamada;
    promo.querySelector("[data-promo-apoio]").textContent = CARDS[escolhida].apoio;
    promo.setAttribute("data-promo-variant", escolhida);
  });
})();
