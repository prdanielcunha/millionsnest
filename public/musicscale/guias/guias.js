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
