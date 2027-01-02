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
  // rodando entre visitas. A variante 1 já vem no HTML (funciona sem JS).
  var CARDS = {
    preco1: { chamada: "O cliente só pergunta o preço e some?",
      apoio: "Mensagens prontas para essa situação, na amostra gratuita: preço com o que está incluído, agendamento e cobrança no Pix. Copie, troque nome e valor e envie." },
    preco2: { chamada: "Cansado de improvisar a resposta do preço?",
      apoio: "Na amostra gratuita você vê 15 mensagens reais do kit, incluindo a de preço e a do “tá caro”. Sem cadastro e sem cartão." },
    preco3: { chamada: "Responder rápido sem parecer que está despachando?",
      apoio: "A frase já escrita, com o próximo passo incluído. Comece pela amostra gratuita e use hoje no seu atendimento." },
    falta1: { chamada: "Agendamentos que faltam e horários perdidos?",
      apoio: "Mensagens prontas para essa situação, na amostra gratuita: propor horários, remarcar e responder ao cancelamento em cima da hora." },
    falta2: { chamada: "Confirmar sem parecer que desconfia do cliente?",
      apoio: "Na amostra gratuita você vê 15 mensagens reais do kit, incluindo agendamento e remarcação. Sem cadastro e sem cartão." },
    falta3: { chamada: "A agenda cheia no papel e vazia na prática?",
      apoio: "Confirmação na véspera, lembrete no dia e a frase certa depois da falta. Comece pela amostra gratuita." },
    cobranca1: { chamada: "Cobrar no Pix sem perder o cliente?",
      apoio: "Mensagens prontas para essa situação, na amostra gratuita: chave Pix, lembrete e preço sem constrangimento." },
    cobranca2: { chamada: "A cobrança vencida fica sempre para depois?",
      apoio: "Na amostra gratuita você vê 15 mensagens reais do kit, incluindo cobrança e lembrete. Sem cadastro e sem cartão." },
    cobranca3: { chamada: "Não sabe como escrever o lembrete de pagamento?",
      apoio: "A frase educada, com valor, data e próximo passo. Comece pela amostra gratuita e use hoje." },
    sumiu1: { chamada: "Pediu orçamento em dezembro e sumiu?",
      apoio: "Mensagens prontas para retomar sem parecer desesperado, na amostra gratuita: orçamento, “tá caro” e cliente que sumiu." },
    sumiu2: { chamada: "Não sabe se insiste ou deixa pra lá?",
      apoio: "Na amostra gratuita você vê 15 mensagens reais do kit, incluindo a retomada de quem parou de responder. Sem cadastro e sem cartão." },
    sumiu3: { chamada: "Orçamento parado na conversa há semanas?",
      apoio: "Três toques com ritmo certo e um encerramento elegante. Comece pela amostra gratuita e retome hoje." }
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
    } catch (e) { /* sem armazenamento, roda só pelo dia */ }
    var escolhida = variantes[(dia + visitas) % variantes.length];
    var c = CARDS[escolhida];
    promo.querySelector("[data-promo-chamada]").textContent = c.chamada;
    promo.querySelector("[data-promo-apoio]").textContent = c.apoio;
    promo.setAttribute("data-promo-variant", escolhida);
  });
})();
