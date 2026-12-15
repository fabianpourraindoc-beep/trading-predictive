/* QTE V150 · LITHIUM · «Instrumentos y acontecimientos»: del acontecimiento material a los instrumentos operables (7 preguntas),
   con COMPRAR / VENDER (Mis plataformas), OBSERVAR, PROFUNDIZAR, MODO PILOTO y AVISADO. Sin JS inline (CSP). */
(function () {
  "use strict";
  var Q = window.QTE150; if (!Q || Q.V !== "lithium") return;
  var esc = Q.esc, num = Q.num, $ = function (s, r) { return (r || document).querySelector(s); };
  Q.PESTANAS.instrumentos = "⚡ Instrumentos y acontecimientos";
  ["inicial", "intermedio", "profesional"].forEach(function (m) { if (Q.MODOS[m] && Q.MODOS[m].indexOf("instrumentos") < 0) Q.MODOS[m].splice(1, 0, "instrumentos"); });
  var datos = null;
  var P = function (x) { return x == null ? "s/d" : Math.round(100 * x) + " %"; };
  var PREG = [["1_acontecimiento", "1 · Qué acontecimiento se está formando"], ["2_mercado", "2 · Qué mercado podría resultar afectado"],
    ["3_exposicion", "3 · Instrumentos con exposición comprobable"], ["4_direccion", "4 · Dirección, magnitud y tiempo (motor QTE)"],
    ["5_alternativas", "5 · Alternativas de inversión"], ["6_plataformas", "6 · Dónde se pueden operar"], ["7_riesgo", "7 · Riesgo de cada alternativa"]];

  function lectura(L) {
    if (!L.sentido) return "<span class='nota'>sin dirección</span>";
    var det = L.origen === "determinada" || L.origen === "subalerta";
    return "<b class='" + (L.sentido === "sube" ? "bien" : "mal") + "'>" + (L.sentido === "sube" ? "▲ SUBE" : "▼ BAJA") + "</b> " + (det ? "determinada" : "<span class='nota'>sin ventaja comprobada</span>") +
      "<div class='nota'>p. sentido " + P(L.p_sentido) + " · ±" + esc(String(L.U)) + " % en " + esc(String(L.H)) + " ses.: " + P(L.p_movimiento) + "</div>";
  }

  Q.VISTAS.instrumentos = function () {
    var c = $("#contenido"); c.innerHTML = "<p class='nota'>Cargando instrumentos…</p>";
    return Q.api("instrumentos").then(function (d) {
      datos = d;
      c.innerHTML = "<h2>⚡ Instrumentos y acontecimientos</h2><p class='nota'>" + esc(d.nota) + "</p><p class='nota'>Método: " + esc(d.metodo) + "</p>" +
        "<nav class='av-tabs' id='liGr'>" + d.grupos.map(function (g, i) { return "<button data-g='" + i + "'" + (i ? "" : " class='on'") + ">" + esc(g.nombre) + "</button>"; }).join("") + "</nav><div id='liCuerpo'></div>";
      c.querySelectorAll("#liGr button").forEach(function (b) { b.addEventListener("click", function () {
        c.querySelectorAll("#liGr button").forEach(function (x) { x.classList.remove("on"); }); b.classList.add("on"); grupo(+b.getAttribute("data-g")); }); });
      grupo(0);
    });
  };

  function grupo(i) {
    var g = datos.grupos[i];
    var h = "<section class='pl-card'><h3>" + esc(g.nombre) + " <small class='nota'>referencia " + esc(g.referencia) + "</small></h3><p class='nota'>⚠ " + esc(g.nota_materia) + "</p>" +
      "<table class='comp li-7'>" + PREG.map(function (p) { return "<tr><th>" + p[1] + "</th><td>" + esc(g.siete[p[0]]) + "</td></tr>"; }).join("") + "</table></section>" +
      "<h3>Acontecimientos materiales</h3>" + (g.acontecimientos.length ? "<ul class='ev'>" + g.acontecimientos.map(function (e) {
        return "<li><b>" + esc(e.fecha || "") + "</b> · " + esc(e.titulo) + " <span class='nota'>(" + esc(e.fuente) + ")</span></li>"; }).join("") + "</ul>" : "<p class='vacio'>Ninguno en las últimas sesiones.</p>") +
      "<h3>Instrumentos</h3><div class='li-ins'>" + g.instrumentos.map(function (r, k) {
        if (!r.disponible) return "<article class='card'><b>" + esc(r.simbolo) + "</b> <span class='chip sub'>" + esc(r.tipo) + "</span><p class='nota'>" + esc(r.relacion) + "</p><p class='vacio'>" + esc(r.nota) + "</p></article>";
        return "<article class='card'><div class='t'><b>" + esc(r.simbolo) + "</b><span class='precio'>" + num(r.precio, 4) + " " + esc(r.moneda || "") + " · " + esc(r.fecha_datos) + "</span></div>" +
          "<div class='precio'>" + esc(r.nombre || "") + "</div><div><span class='chip'>" + esc(r.tipo) + "</span> <span class='chip " + (r.riesgo === "alto" ? "mal" : "") + "'>riesgo " + esc(r.riesgo || "s/d") + "</span>" +
          (r.ret20 != null ? " <span class='chip sub'>20 ses. " + (r.ret20 > 0 ? "+" : "") + num(r.ret20, 1) + " %</span>" : "") + "</div>" +
          "<p class='nota'>" + esc(r.relacion) + "</p>" + lectura(r.lectura) + (r.divergencia ? "<p class='nota li-div'>↔ " + esc(r.divergencia) + "</p>" : "") +
          "<p class='nota'>Plataformas: " + r.plataformas.map(function (p) { return (p.disponible ? "✔ " : "✖ ") + esc(p.nombre) + (p.nota ? " (" + esc(p.nota) + ")" : ""); }).join(" · ") + "</p>" +
          "<div class='acciones'><button class='op-b' data-li='comprar' data-k='" + k + "'>🏦 COMPRAR</button><button class='op-b v' data-li='vender' data-k='" + k + "'>🏦 VENDER</button>" +
          "<button data-li='observar' data-k='" + k + "'>👁 OBSERVAR</button><button data-li='profundizar' data-k='" + k + "'>🔬 PROFUNDIZAR</button>" +
          "<button class='piloto-b' data-li='piloto' data-k='" + k + "'>🧭 MODO PILOTO</button><button data-li='avisado' data-k='" + k + "'>📣 AVISADO</button>" +
          (r.vertical === "lithium" ? "<button data-li='ver' data-k='" + k + "'>Abrir ficha</button>" : "<a class='chip' href='../producto/trading' target='_blank' rel='noopener'>Ficha en Trading Predictive</a>") + "</div></article>";
      }).join("") + "</div>";
    $("#liCuerpo").innerHTML = h;
    $("#liCuerpo").querySelectorAll("[data-li]").forEach(function (b) { b.addEventListener("click", function () { accion(b.getAttribute("data-li"), g.instrumentos[+b.getAttribute("data-k")], b); }); });
  }

  function ficha(r) { return Q.api("../api/demo/v150/" + r.vertical + "/ficha?id=" + encodeURIComponent(r.id)); }
  function accion(a, r, b) {
    var base = "../api/demo/v150/" + r.vertical + "/";
    if (a === "comprar" || a === "vender") return ficha(r).then(function (f) { if (window.QTE150_PLAT) window.QTE150_PLAT.orden(f, a === "comprar" ? "compra" : "venta"); }).catch(function (e) { Q.toast(e.message); });
    if (a === "ver") return ficha(r).then(function (f) { Q.accion("ver", f); });
    if (a === "observar" || a === "profundizar")
      return Q.api(base + "decidir", {id: r.id, accion: a}).then(function (x) { Q.toast(r.simbolo + ": " + (a === "observar" ? "agregado a tus Observados." : (x.nota || "pedido de profundización registrado."))); b.disabled = true; })
        .catch(function (e) { Q.toast(e.message); });
    if (a === "piloto")
      return Q.api(base + "piloto?id=" + encodeURIComponent(r.id)).then(function (p) {
        var s = (p.lectura || {}).sugerido || {};
        if (!s.precio_compra) throw new Error("El motor no tiene un plan sugerido para " + r.simbolo + ".");
        var t = "Modo Piloto para " + r.simbolo + "\n" + ((p.lectura || {}).texto || "") + "\n\nPlan sugerido: comprar a " + num(s.precio_compra, 4) + ", vender a " + num(s.precio_venta, 4) + ", pérdida máxima " + num(s.stop, 4) +
          ".\nCapital de la simulación: 1.000 USD. ¿Activar el plan? (podés ajustarlo después desde la ficha)";
        if (!window.confirm(t)) return;
        return Q.api(base + "piloto", {id: r.id, precio_compra: s.precio_compra, monto: 1000, precio_venta: s.precio_venta, stop: s.stop}).then(function (x) { Q.toast("🧭 " + x.nota); });
      }).catch(function (e) { Q.toast(e.message); });
    if (a === "avisado")
      return Q.api("avisado").then(function (d) {
        var p = d.preferencias, act = p.activos || [];
        if (act.indexOf(r.simbolo) < 0) act.push(r.simbolo);
        return Q.api("avisado", {activos: act, verticales: p.verticales.indexOf(r.vertical) < 0 ? p.verticales.concat([r.vertical]) : p.verticales});
      }).then(function () { Q.toast("📣 " + r.simbolo + " quedó en tus activos de AVISADO. Elegí «Activos específicos» si querés recibir solo estos."); if (window.QTE150_AVISADO) window.QTE150_AVISADO.abrir("config"); })
        .catch(function (e) { Q.toast(e.message); });
  }
})();
