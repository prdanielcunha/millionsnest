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
})();

// Gerador de escala do mês (guia modelo) — roda só se os elementos existirem.
(function () {
  var btn = document.getElementById("gerar-escala");
  if (!btn) return;
  var out = document.getElementById("escala-gerada");
  var rows = [];
  function fmt(d) { return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"); }
  btn.addEventListener("click", function () {
    var mesInput = document.getElementById("mes-escala").value;
    var cultos = [];
    document.querySelectorAll("[data-culto]:checked").forEach(function (c) {
      cultos.push({ dia: Number(c.getAttribute("data-dia")), nome: c.value });
    });
    if (!mesInput || !cultos.length) { out.innerHTML = "<p>Escolha o mês e ao menos um culto da semana.</p>"; return; }
    var parts = mesInput.split("-"); var ano = Number(parts[0]); var mes = Number(parts[1]) - 1;
    rows = [];
    var d = new Date(ano, mes, 1);
    while (d.getMonth() === mes) {
      cultos.forEach(function (c) { if (d.getDay() === c.dia) rows.push([fmt(d), c.nome]); });
      d.setDate(d.getDate() + 1);
    }
    var funcoes = ["Ministro(a)", "Vocais", "Violão", "Teclado", "Baixo", "Bateria", "Som/Mídia", "Reserva", "Confirmado"];
    var html = '<div class="table-scroll" tabindex="0" role="region" aria-label="Escala gerada com rolagem horizontal"><table><caption>Escala gerada — clique nas células para preencher os nomes</caption><thead><tr><th>Data</th><th>Culto</th>' +
      funcoes.map(function (f) { return "<th>" + f + "</th>"; }).join("") + "</tr></thead><tbody>";
    rows.forEach(function (r) {
      html += "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td>" +
        funcoes.map(function () { return '<td contenteditable="true" aria-label="Nome"></td>'; }).join("") + "</tr>";
    });
    html += "</tbody></table></div><p>Preencha os nomes na tabela e baixe em CSV ou copie o texto para o WhatsApp. Nada sai do seu aparelho.</p>";
    out.innerHTML = html;
    document.getElementById("baixar-gerada").disabled = false;
    document.getElementById("copiar-gerada").disabled = false;
  });
  function lerGrade() {
    var trs = out.querySelectorAll("tbody tr"); var dados = [];
    trs.forEach(function (tr) {
      dados.push([].map.call(tr.querySelectorAll("td"), function (td) { return td.innerText.trim(); }));
    });
    return dados;
  }
  document.getElementById("baixar-gerada").addEventListener("click", function () {
    var cab = "Data;Culto;Ministro(a);Vocais;Violão;Teclado;Baixo;Bateria;Som/Mídia;Reserva;Confirmado";
    var csv = "\ufeff" + cab + "\n" + lerGrade().map(function (r) { return r.join(";"); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "escala-de-louvor.csv"; a.click(); URL.revokeObjectURL(a.href);
  });
  document.getElementById("copiar-gerada").addEventListener("click", function (ev) {
    var funcoes = ["Ministro(a)", "Vocais", "Violão", "Teclado", "Baixo", "Bateria", "Som/Mídia", "Reserva"];
    var texto = lerGrade().map(function (r) {
      var linhas = [r[0] + " — " + r[1]];
      funcoes.forEach(function (f, i) { if (r[i + 2]) linhas.push(f + ": " + r[i + 2]); });
      return linhas.join("\n");
    }).join("\n\n");
    if (navigator.clipboard) navigator.clipboard.writeText(texto);
    ev.target.textContent = "Copiado";
    setTimeout(function () { ev.target.textContent = "Copiar texto para WhatsApp"; }, 2200);
  });
})();

// Card rotativo no meio do artigo: revezamento determinístico por dia e visita.
// Quem volta outro dia (ou numa nova visita) vê outra chamada da dor daquele guia;
// nada troca enquanto a pessoa está lendo. Sem JS, vale a variante padrão do HTML.
(function () {
  var CARDS = {
  "1": {
    "marca": "MusicScale · Biblioteca Viva",
    "chamada": "Uma biblioteca de louvor que nunca para de crescer.",
    "apoio": "Mais de 200 músicas para começar, e o repertório da sua igreja crescendo culto após culto, com cifra e tom guardados.",
    "botao": "Conhecer a Biblioteca Viva",
    "href": "https://www.millionsnest.com/musicscale"
  },
  "2": {
    "marca": "MusicScale · Cifra e tom",
    "chamada": "Mudou o tom? A cifra muda junto, na hora.",
    "apoio": "Transponha a música enquanto ensaia ou toca, sem reescrever acorde por acorde. Teste 7 dias grátis.",
    "botao": "Testar por 7 dias",
    "href": "https://www.millionsnest.com/musicscale"
  },
  "3": {
    "marca": "MusicScale · Ferramentas do músico",
    "chamada": "Afinador, metrônomo e pads no mesmo app da escala.",
    "apoio": "Tudo que o músico abre no ensaio, sem trocar de aplicativo. Teste 7 dias grátis, sem cartão.",
    "botao": "Conhecer",
    "href": "https://www.millionsnest.com/musicscale"
  },
  "4": {
    "marca": "MusicScale · Escala da equipe",
    "chamada": "E se a equipe confirmasse presença sem você cobrar no grupo?",
    "apoio": "Escala, confirmação e repertório num lugar só. Teste 7 dias grátis, sem cartão.",
    "botao": "Conhecer",
    "href": "https://www.millionsnest.com/musicscale"
  },
  "5": {
    "marca": "MusicScale · Direção ao vivo",
    "chamada": "A equipe inteira na mesma música, no mesmo tom, ao vivo.",
    "apoio": "Direção ao vivo para ninguém se perder na transição entre uma música e outra.",
    "botao": "Ver como funciona",
    "href": "https://www.millionsnest.com/musicscale"
  },
  "6": {
    "marca": "MusicScale · Assistente",
    "chamada": "Monte a escala conversando, sem preencher planilha.",
    "apoio": "O assistente cria a escala com você, com prévia e confirmação antes de gravar.",
    "botao": "Conhecer",
    "href": "https://www.millionsnest.com/musicscale"
  },
  "7": {
    "marca": "Domingo Escalado · Grátis",
    "chamada": "Monte a ordem deste culto em minutos e envie para a equipe.",
    "apoio": "Sem cadastro para montar. Para guardar, salve grátis com Google ou e-mail.",
    "botao": "Montar grátis",
    "href": "https://www.millionsnest.com/musicscale/domingo-escalado"
  },
  "ordem": {
    "marca": "Domingo Escalado · Grátis",
    "chamada": "E se essa ordem se montasse sozinha?",
    "apoio": "Cole as músicas no Domingo Escalado e receba a sequência do culto pronta para enviar à equipe. Grátis, sem cadastro para montar.",
    "botao": "Montar meu culto grátis",
    "href": "https://www.millionsnest.com/musicscale/domingo-escalado"
  },
  "repertorio": {
    "marca": "MusicScale · Repertório da igreja",
    "chamada": "E se cada música já guardasse o tom de cada ministro?",
    "apoio": "No MusicScale, o repertório da igreja fica com cifra, tom e histórico num lugar só — sem depender da memória de ninguém. Teste 7 dias, sem cartão.",
    "botao": "Testar o MusicScale por 7 dias",
    "href": "https://www.millionsnest.com/musicscale"
  },
  "ensaio": {
    "marca": "MusicScale · Ensaio da equipe",
    "chamada": "O ensaio começa antes de a equipe chegar.",
    "apoio": "No MusicScale, escala, repertório com cifra e tom e confirmação de presença chegam à equipe num lugar só — sem depender de print no grupo. Teste 7 dias, sem cartão.",
    "botao": "Testar o MusicScale por 7 dias",
    "href": "https://www.millionsnest.com/musicscale"
  },
  "domingo": {
    "marca": "Domingo Escalado · Grátis",
    "chamada": "Já escolheu as músicas de domingo?",
    "apoio": "Cole a lista no Domingo Escalado e receba a ordem do culto pronta para enviar à equipe pelo WhatsApp. Grátis, sem cadastro para montar.",
    "botao": "Montar meu culto grátis",
    "href": "https://www.millionsnest.com/musicscale/domingo-escalado"
  },
  "mensagens": {
    "marca": "MusicScale · Escala da equipe",
    "chamada": "E se a equipe confirmasse sem você cobrar?",
    "apoio": "No MusicScale, cada pessoa confirma presença na própria escala — e você enxerga quem falta responder sem caçar no grupo. Teste 7 dias, sem cartão.",
    "botao": "Testar o MusicScale por 7 dias",
    "href": "https://www.millionsnest.com/musicscale"
  }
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
    } catch (e) { /* sem armazenamento, gira só pelo dia */ }
    var card = CARDS[variantes[(dia + visitas) % variantes.length]];
    promo.href = card.href;
    promo.querySelector("[data-promo-marca]").textContent = card.marca;
    promo.querySelector("[data-promo-chamada]").textContent = card.chamada;
    promo.querySelector("[data-promo-apoio]").textContent = card.apoio;
    promo.querySelector("[data-promo-botao]").textContent = card.botao;
  });
})();
