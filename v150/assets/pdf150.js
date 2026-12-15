/* QTE V150 · FICHA PDF: el usuario elige activos (o partidos) y la plataforma arma un informe completo para guardar como PDF
   (diálogo de impresión del navegador → «Guardar como PDF») y compartirlo. Solo datos reales del motor; sin JS inline (CSP). */
(function () {
  "use strict";
  var Q = window.QTE150; if (!Q) return;
  var V = Q.V, AP = Q.AP, esc = Q.esc, pct = Q.pct, num = Q.num, $ = function (s, r) { return (r || document).querySelector(s); };
  var NOMBRE = {trading: "Trading Predictive", lithium: "LITHIUM", cereales: "Cereales by QTE.AR", apostando: "APOSTANDO"}[V] || "QTE";
  var CLAVE = "qte150_pdf_" + V, sel = [];
  try { sel = JSON.parse(localStorage.getItem(CLAVE) || "[]"); } catch (e) { sel = []; }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(sel)); } catch (e) { /* sin almacenamiento */ } pintarBoton(); }
  function etiqueta(f) { return AP ? (f.local + " – " + f.visita) : (f.simbolo + " · " + (f.nombre || "")); }
  function alternar(f) {
    var k = sel.map(function (x) { return x.id; }).indexOf(f.id);
    if (k >= 0) { sel.splice(k, 1); Q.toast("Quitado de la ficha PDF: " + etiqueta(f)); }
    else { sel.push({id: f.id, txt: etiqueta(f)}); Q.toast("Agregado a la ficha PDF (" + sel.length + "): " + etiqueta(f) + ". Generala desde «📄 Ficha PDF» arriba."); }
    guardar();
  }

  /* ---------------------------------------------------------------- botón de cabecera y diálogo */
  var bt = document.createElement("button"); bt.type = "button"; bt.className = "pdf-cab";
  var salir = $("#salir"); if (salir && salir.parentNode) salir.parentNode.insertBefore(bt, salir);
  function pintarBoton() { bt.textContent = "📄 Ficha PDF" + (sel.length ? " (" + sel.length + ")" : ""); }
  pintarBoton();
  bt.addEventListener("click", dialogo);
  function dialogo() {
    var viejo = $("#pdfDlg"); if (viejo) viejo.remove();
    var d = document.createElement("div"); d.id = "pdfDlg"; d.className = "modal on";
    d.innerHTML = "<div class='caja chica'><h3>📄 Ficha PDF · " + NOMBRE + "</h3><p class='nota'>Elegí " + (AP ? "los partidos" : "los activos") + " y generá un informe completo para guardar como PDF y compartir. " +
      "Se agregan con el botón «📄 Ficha PDF» de cada tarjeta o ficha, o buscándolos acá.</p>" +
      "<form id='pdfBus' class='escribir'><input id='pdfQ' maxlength='60' placeholder='" + (AP ? "Buscá un equipo…" : "Buscá un activo (ej. AAPL, oro, TLT)…") + "'><button>Buscar</button></form><div id='pdfRes'></div>" +
      "<h4>Seleccionados (" + sel.length + ")</h4>" + (sel.length ? "<ul class='ev'>" + sel.map(function (x, i) { return "<li>" + esc(x.txt) + " <button data-q='" + i + "'>Quitar</button></li>"; }).join("") + "</ul>" : "<p class='vacio'>Todavía no elegiste ninguno.</p>") +
      "<div class='acciones'><button class='p' id='pdfGen'" + (sel.length ? "" : " disabled") + ">Generar PDF</button>" + (sel.length ? "<button id='pdfVac'>Vaciar selección</button>" : "") + "<button id='pdfCer'>Cerrar</button></div>" +
      "<p class='nota'>Se abre el diálogo de impresión: elegí <b>«Guardar como PDF»</b> como destino.</p></div>";
    document.body.appendChild(d);
    d.addEventListener("click", function (e) { if (e.target === d) d.remove(); });
    $("#pdfCer").addEventListener("click", function () { d.remove(); });
    var vac = $("#pdfVac"); if (vac) vac.addEventListener("click", function () { sel = []; guardar(); dialogo(); });
    d.querySelectorAll("button[data-q]").forEach(function (b) { b.addEventListener("click", function () { sel.splice(+b.getAttribute("data-q"), 1); guardar(); dialogo(); }); });
    $("#pdfGen").addEventListener("click", function () { d.remove(); generar(); });
    $("#pdfBus").addEventListener("submit", function (e) {
      e.preventDefault(); var q = $("#pdfQ").value.trim(); if (!q) return;
      Q.api("buscar?q=" + encodeURIComponent(q)).then(function (r) {
        var res = r.resultados || [];
        $("#pdfRes").innerHTML = res.length ? "<ul class='ev'>" + res.slice(0, 10).map(function (x, i) { return "<li>" + esc(x.simbolo || x.id) + " · " + esc(x.nombre || "") + " <button data-ag='" + i + "'>Agregar</button></li>"; }).join("") + "</ul>" : "<p class='vacio'>Sin coincidencias.</p>";
        $("#pdfRes").querySelectorAll("button[data-ag]").forEach(function (b) { b.addEventListener("click", function () {
          var x = res[+b.getAttribute("data-ag")];
          if (sel.every(function (s) { return s.id !== x.id; })) { sel.push({id: x.id, txt: (x.simbolo || x.id) + " · " + (x.nombre || "")}); guardar(); }
          dialogo();
        }); });
      }).catch(function (er) { $("#pdfRes").innerHTML = "<p class='mal'>Error: " + esc(er.message) + "</p>"; });
    });
  }

  /* ---------------------------------------------------------------- informe */
  function lista(t, xs) { return xs && xs.length ? "<h3>" + t + "</h3><ul class='ev'>" + xs.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" : ""; }
  function abrirDetalles(h) { return String(h).replace(/<details(?![^>]*\bopen\b)/g, "<details open").replace(/ <span class=.nota.>\(tocá para desplegar\)<\/span>/g, ""); }
  function seccionActivo(f, pil) {
    var h = "<section class='pdf-hoja'><header class='pdf-cab-h'><div><b>" + esc(NOMBRE) + "</b> · Ficha del activo</div><div class='nota'>Datos al " + esc(f.fecha_datos) + " · generada " + esc(new Date().toLocaleString("es-AR")) + "</div></header>" +
      "<h1>" + esc(f.simbolo) + " <small>" + esc(f.nombre || "") + "</small></h1><p class='big'>" + num(f.precio, 4) + " " + esc(f.moneda || "") + " <span class='nota'>· " + esc(f.clase || "") + (f.mercado ? " · " + esc(f.mercado) : "") + "</span></p>" +
      "<div>" + Q.chips(f) + "</div><div class='pdf-graf'>" + Q.grafico(f.grafico, f, 220) + "</div>" + Q.planCorto(f) + Q.decision(f) + Q.riesgo(f) + Q.recomendacion(f) +
      abrirDetalles(Q.contexto(f));
    if (pil && pil.lectura) {
      var L = pil.lectura, sg = L.sugerido || {};
      h += "<div class='contexto piloto'><h3>🧭 Modo Piloto · plan de acción</h3><p>" + esc(L.texto) + "</p>" +
        (L.p_baja_umbral != null ? "<p>Prob. de baja ≥" + num(L.U, 1) + " % en " + L.H + " sesiones ≈ <b>" + pct(L.p_baja_umbral, 0) + "</b> · prob. de fuga (suba ≥" + num(L.U, 1) + " % antes) ≈ <b>" + pct(L.p_fuga_suba, 0) + "</b> · quedar en la banda ≈ <b>" + pct(1 - (L.p_movimiento || 0), 0) + "</b></p>" : "") +
        "<p>Plan sugerido: comprar en <b>" + num(sg.precio_compra, 4) + "</b> · vender en <b>" + num(sg.precio_venta, 4) + "</b> · pérdida máxima <b>" + num(sg.stop, 4) + "</b>.</p>" +
        ((L.evaluacion || []).length ? "<dl class='evalp'>" + L.evaluacion.map(function (x) { return "<dt>" + esc(x.pregunta) + "</dt><dd>" + esc(x.respuesta) + "</dd>"; }).join("") + "</dl>" : "") +
        "<p class='nota'>" + esc(L.nota || "") + "</p></div>";
    }
    h += "<h3>Variables D · M · T</h3>" + Q.tablaVars(f);
    var mv = f.motor_vigente, fund = [];
    if (mv && mv.accion_5 && mv.accion_5 !== "SIN_DATOS") fund.push("Motor vigente (m124, 5 sesiones): P(sube) " + pct(mv.p_subir_5) + " vs azar " + pct(mv.azar) + " · recomendación " + esc(mv.accion_5));
    if (f.explicacion) fund.push(esc(f.explicacion));
    h += lista("Fundamentos", fund);
    h += lista("Acontecimientos", (f.acontecimientos || []).map(function (e) { return esc(e.fecha) + " · " + esc(e.titulo) + " (" + esc(e.fuente) + ")" + (e.url ? " — " + esc(e.url) : ""); }));
    h += lista("Fuerzas contrarias", (f.fuerzas_contrarias || f.fuerzas || []).map(esc));
    h += lista("Subalertas (profundización)", (f.subalertas || []).map(function (s) { return esc(s.ts) + " · " + s.variable + " → " + esc(s.texto) + " (nivel " + s.nivel + ", " + s.aciertos + " vs " + s.control + " en " + s.n + ")"; }));
    return h + pie() + "</section>";
  }
  function seccionPartido(f) {
    var A = window.AP150 || {}, h = "<section class='pdf-hoja'><header class='pdf-cab-h'><div><b>APOSTANDO</b> · Ficha del partido</div><div class='nota'>Cuotas actualizadas " + esc((f.cuotas_actualizadas_utc || "s/d").replace("T", " ").replace("Z", " UTC")) + " · generada " + esc(new Date().toLocaleString("es-AR")) + "</div></header>" +
      "<h1>" + esc(f.local) + " – " + esc(f.visita) + "</h1><p class='nota'>" + esc(f.liga) + " · " + esc(f.fecha) + " " + esc(f.hora || "") + "</p>";
    (f.mercados || []).forEach(function (m) {
      if (m.sin_datos || !(m.opciones || []).length) return;
      var e = m.evaluacion || {};
      h += "<div class='pdf-mk'><h3>" + esc(m.grupo || "") + " · " + esc(m.nombre) + "</h3><p class='nota'>" + (m.capacidad_predictiva ? "✔ Mercado con capacidad predictiva medida" : "ℹ Solo informativo: QTE todavía no supera a su control") +
        (e.casos ? " · " + num(e.casos, 0) + " partidos fuera de muestra · Brier QTE " + num(e.brier_qte, 3) + " vs control " + num(e.brier_control, 3) : "") + "</p>" +
        "<div class='tablarm'><div><table class='comp'><tr><th>Opción</th><th>QTE</th><th>Cuota justa</th><th>Riesgo real</th><th>Mejor cuota</th></tr>" +
        m.opciones.map(function (o) { return "<tr><td><b>" + esc(o.texto) + "</b></td><td>" + pct(o.q, 1) + "</td><td>" + (o.q > 0 ? num(1 / o.q, 2) : "—") + "</td><td>" + (A.riesgoBadge ? A.riesgoBadge(o.riesgo) : "") + "</td><td>" + (o.mejor_cuota ? num(o.mejor_cuota, 2) + " · " + esc(o.mejor_casa) : "sin cuota") + "</td></tr>"; }).join("") +
        "</table></div>" + (A.riesgometro ? A.riesgometro(m.opciones) : "") + "</div>";
      if (m.clave === "1x2") m.opciones.forEach(function (o) {
        var cs = (o.casas || []).slice().sort(function (a, b) { return b.cuota - a.cuota; });
        if (!cs.length) return;
        h += "<h4>" + esc(o.texto) + " · comparación por casa</h4><table class='comp'><tr><th>Casa</th><th>Cuota</th><th>Implícita</th><th>Ajustada</th><th>QTE</th><th>Diferencia</th><th>Coincidencia</th><th>VE QTE /100</th></tr>" +
          cs.map(function (c) { return "<tr><td>" + esc(c.casa) + (c.mejor ? " ★" : "") + "</td><td>" + num(c.cuota, 2) + (c.en_vivo ? " ●" : "") + "</td><td>" + pct(c.implicita, 1) + "</td><td>" + pct(c.ajustada, 1) + "</td><td>" + pct(o.q, 1) + "</td><td>" + (c.dif_pp > 0 ? "+" : "") + num(c.dif_pp, 1) + " pp</td><td>" + (A.sitBadge ? A.sitBadge(c.situacion) : esc(c.situacion || "")) + "</td><td>" + num(c.valor_esperado_por_100, 1) + "</td></tr>"; }).join("") + "</table>";
      });
      h += "</div>";
    });
    h += lista("Fundamentos", (f.fundamentos || []).map(esc)) + lista("Acontecimientos determinantes", (f.determinantes || []).map(esc)) + lista("Fuerzas contrarias", (f.contrarias || []).map(esc));
    return h + pie() + "</section>";
  }
  function pie() {
    return "<footer class='pdf-pie'>Documento informativo generado por QTE V150 (" + esc(NOMBRE) + "). Las probabilidades se miden fuera de muestra y se comparan contra un control; no son certezas ni promesas de ganancia. " +
      (AP ? "Solo mayores de edad. APOSTANDO no ejecuta apuestas." : "No es una recomendación de inversión personalizada. Las operaciones de la demo son virtuales.") + " La decisión es siempre de quien lo lee.</footer>";
  }
  function generar() {
    if (!sel.length) return;
    Q.toast("Armando la ficha PDF de " + sel.length + (AP ? " partido(s)" : " activo(s)") + "…");
    var pedidos = sel.map(function (x) {
      var pf = Q.api("ficha?id=" + encodeURIComponent(x.id));
      var pp = AP ? Promise.resolve(null) : Q.api("piloto?id=" + encodeURIComponent(x.id)).catch(function () { return null; });
      return Promise.all([pf, pp]).then(function (r) { return AP ? seccionPartido(r[0]) : seccionActivo(r[0], r[1]); })
        .catch(function (e) { return "<section class='pdf-hoja'><h2>" + esc(x.txt) + "</h2><p class='mal'>No se pudo cargar: " + esc(e.message) + "</p></section>"; });
    });
    Promise.all(pedidos).then(function (hojas) {
      var viejo = $("#pdfImp"); if (viejo) viejo.remove();
      var d = document.createElement("div"); d.id = "pdfImp";
      d.innerHTML = "<div class='pdf-portada'><h1>" + esc(NOMBRE) + "</h1><p>Ficha de " + (AP ? "partidos" : "activos") + " seleccionados · " + esc(new Date().toLocaleDateString("es-AR")) + "</p><ol>" +
        sel.map(function (x) { return "<li>" + esc(x.txt) + "</li>"; }).join("") + "</ol><p class='nota'>Motor QTE V150 · datos reales del motor · probabilidades medidas fuera de muestra.</p></div>" + hojas.join("");
      document.body.appendChild(d); document.body.classList.add("imprimiendo");
      var fin = function () { document.body.classList.remove("imprimiendo"); d.remove(); window.removeEventListener("afterprint", fin); };
      window.addEventListener("afterprint", fin);
      setTimeout(function () { window.print(); }, 400);
    });
  }
  window.QTE150_PDF = {alternar: alternar, generar: generar, seleccion: function () { return sel.slice(); }, _html: function () { return Promise.all(sel.map(function (x) { return Q.api("ficha?id=" + encodeURIComponent(x.id)).then(function (f) { return AP ? seccionPartido(f) : seccionActivo(f, null); }); })); }};
})();
