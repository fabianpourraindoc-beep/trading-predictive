/* QTE V150 · interfaz común de Trading Predictive, Lithium, Cereales by QTE.AR y Apostando. Sin JS en línea (CSP). */
(function () {
  "use strict";
  var V = document.body.getAttribute("data-v");
  var BASE = "../api/demo/v150/" + V + "/";
  var NOMBRES = {trading: "Trading Predictive", lithium: "LITHIUM", cereales: "Cereales by QTE.AR", apostando: "APOSTANDO"};
  var TIT = {DMT: "Tres variables · Dirección, Magnitud y Tiempo", DM: "Dos variables · Dirección y Magnitud", DT: "Dos variables · Dirección y Tiempo",
    MT: "Dos variables · Magnitud y Tiempo", D: "Una variable · Dirección", M: "Una variable · Magnitud", T: "Una variable · Tiempo"};
  var VAR = {D: "Dirección", M: "Magnitud", T: "Tiempo"};
  var COMBOS = ["DMT", "DM", "DT", "MT", "D", "M", "T"];
  var estado = {tab: "vigentes", tablero: null, ficha: null};
  var $ = function (s, r) { return (r || document).querySelector(s); };

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]; }); }
  function pct(x, d) { return x == null ? "s/d" : (100 * x).toFixed(d == null ? 1 : d).replace(".", ",") + " %"; }
  function num(x, d) { return x == null ? "s/d" : Number(x).toLocaleString("es-AR", {maximumFractionDigits: d == null ? 2 : d}); }
  function toast(t) { var x = $("#toast"); x.textContent = t; x.classList.add("on"); setTimeout(function () { x.classList.remove("on"); }, 3200); }

  function api(path, body) {
    var o = {credentials: "same-origin", headers: {"Content-Type": "application/json"}};
    if (body) { o.method = "POST"; o.body = JSON.stringify(body); }
    return fetch(path.indexOf("../") === 0 ? path : BASE + path, o).then(function (r) {
      if (r.status === 401) { mostrarLogin(); throw new Error("sin sesion"); }
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || j.detail || ("HTTP " + r.status)); return j; });
    });
  }

  /* ---------------------------------------------------------------- sesión */
  function mostrarLogin() { $("#app").classList.add("oculto"); $("#login").classList.remove("oculto"); }
  function iniciar() {
    $("#login").classList.add("oculto"); $("#app").classList.remove("oculto");
    api("../api/demo/sesion").then(function (s) { $("#usuario").textContent = s.usuario || ""; }).catch(function () {});
    ir(estado.tab);
  }
  $("#formLogin").addEventListener("submit", function (ev) {
    ev.preventDefault();
    fetch("../api/demo/login", {method: "POST", credentials: "same-origin", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({usuario: $("#lu").value, contrasena: $("#lc").value})})
      .then(function (r) { return r.json().then(function (j) { return {r: r, j: j}; }); })
      .then(function (x) { if (x.r.ok && x.j.ok !== false) iniciar(); else $("#lerr").textContent = "Usuario o contraseña incorrectos."; })
      .catch(function () { $("#lerr").textContent = "No se pudo conectar."; });
  });
  $("#salir").addEventListener("click", function () { fetch("../api/demo/logout", {method: "POST", credentials: "same-origin"}).then(mostrarLogin); });

  /* ---------------------------------------------------------------- navegación */
  document.querySelectorAll("nav.tabs button").forEach(function (b) { b.addEventListener("click", function () { ir(b.getAttribute("data-tab")); }); });
  function ir(tab) {
    estado.tab = tab;
    document.querySelectorAll("nav.tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === tab); });
    var c = $("#contenido"); c.innerHTML = "<p class='nota'>Cargando datos reales del motor…</p>";
    ({vigentes: vigentes, historicos: historicos, observados: observados, cartera: cartera})[tab]().catch(function (e) {
      if (e.message !== "sin sesion") c.innerHTML = "<p class='mal'>Error: " + esc(e.message) + "</p>";
    });
  }

  /* ---------------------------------------------------------------- gráficos */
  function grafico(g, f, alto) {
    var c = (g && g.cierres) || []; if (c.length < 2) return "";
    var W = 300, H = alto || 110, pad = 6, U = f.metrica ? f.metrica.U / 100 : 0.02, Hs = f.metrica ? f.metrica.H : 5;
    var corte = g.corte != null ? g.corte : c.length - 1, base = c[corte];
    var extra = g.corte != null ? 0 : Math.round(c.length * 0.18);
    var n = c.length + extra, lo = Math.min.apply(null, c.concat([base * (1 - U * 1.3)])), hi = Math.max.apply(null, c.concat([base * (1 + U * 1.3)]));
    var vd = f.variables || {};
    function X(i) { return pad + (W - 2 * pad) * i / (n - 1); }
    function Y(p) { return H - pad - (H - 2 * pad) * (p - lo) / ((hi - lo) || 1); }
    var s = "<svg class='g' viewBox='0 0 " + W + " " + H + "' role='img' aria-label='Gráfico de cierres'>";
    s += "<rect x='" + X(corte) + "' y='" + Y(base * (1 + U)) + "' width='" + (X(Math.min(n - 1, corte + (g.corte != null ? Hs : extra))) - X(corte)) + "' height='" + (Y(base * (1 - U)) - Y(base * (1 + U))) + "' fill='rgba(255,255,255,.05)'/>";
    [1 + U, 1 - U].forEach(function (k) { s += "<line x1='" + X(corte) + "' x2='" + X(n - 1) + "' y1='" + Y(base * k) + "' y2='" + Y(base * k) + "' stroke='rgba(255,255,255,.35)' stroke-dasharray='3 3'/>"; });
    var d = c.map(function (p, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p).toFixed(1); }).join(" ");
    s += "<path d='" + d + "' fill='none' stroke='var(--acento)' stroke-width='1.8'/>";
    s += "<line x1='" + X(corte) + "' x2='" + X(corte) + "' y1='" + pad + "' y2='" + (H - pad) + "' stroke='rgba(255,255,255,.4)'/>";
    if (g.corte == null) {
      var dv = vd.D && (vd.D.determinada || sub(f, "D")) ? (sub(f, "D") ? sub(f, "D").valor : vd.D.valor) : null;
      var mv = vd.M && (vd.M.determinada || sub(f, "M")) ? (sub(f, "M") ? sub(f, "M").valor : vd.M.valor) : null;
      var tv = vd.T && (vd.T.determinada || sub(f, "T")) ? (sub(f, "T") ? sub(f, "T").valor : vd.T.valor) : null;
      var xt = tv ? X(corte + extra * ((tv[0] + tv[1]) / 2) / Hs) : X(n - 1);
      if (tv) s += "<rect x='" + X(corte + extra * (tv[0] - 0.5) / Hs) + "' y='" + pad + "' width='" + (extra * (tv[1] - tv[0] + 1) / Hs * (W - 2 * pad) / (n - 1)) + "' height='" + (H - 2 * pad) + "' fill='rgba(247,201,72,.13)'/>";
      if (mv != null) {
        var ks = dv ? [dv] : [1, -1];
        ks.forEach(function (k) { s += "<circle cx='" + xt + "' cy='" + Y(base * (1 + k * mv / 100)) + "' r='4' fill='" + (k > 0 ? "var(--ok)" : "var(--mal)") + "'/>"; });
      } else if (dv) {
        s += "<path d='M" + X(corte) + " " + Y(base) + " L" + xt + " " + Y(base * (1 + dv * U)) + "' stroke='" + (dv > 0 ? "var(--ok)" : "var(--mal)") + "' stroke-width='2' marker-end='' fill='none'/>";
      }
    } else if (g.desenlace && g.desenlace[0]) {
      var k = corte + g.desenlace[0]; if (k < c.length) s += "<circle cx='" + X(k) + "' cy='" + Y(c[k]) + "' r='4.5' fill='var(--aviso)'/>";
    }
    return s + "</svg>";
  }
  function sub(f, v) { var s = (f.subalertas || []).filter(function (x) { return x.variable === v; }); return s.length ? s[s.length - 1] : null; }
  function barrasApuesta(f) {
    var n = [f.local, "Empate", f.visita], s = "<div class='barras'>";
    for (var k = 0; k < 3; k++) {
      s += "<span>" + esc(n[k]).slice(0, 12) + "</span><div><div class='barra'><i style='width:" + (100 * f.qte.p[k]).toFixed(1) + "%'></i></div>" +
        (f.casa ? "<div class='barra casa'><i style='width:" + (100 * f.casa.p[k]).toFixed(1) + "%'></i></div>" : "") + "</div><span>" +
        pct(f.qte.p[k], 0) + (f.casa ? "<br><em class='nota'>" + pct(f.casa.p[k], 0) + "</em>" : "") + "</span>";
    }
    return s + "</div><div class='nota'>Barra de color: QTE (modelo propio) · gris: casa sin margen</div>";
  }

  /* ---------------------------------------------------------------- piezas */
  function chips(f) {
    return "DMT".split("").map(function (v) {
      var x = f.variables[v], s = sub(f, v);
      if (x.determinada) return "<span class='chip det' title='Determinada'>" + v + " · " + esc(x.texto) + "</span>";
      if (s) return "<span class='chip sub' title='Resuelta por profundización (subalerta)'>" + v + " · " + esc(s.texto) + "</span>";
      if (x.estado === "emitida_sin_ventaja") return "<span class='chip emi' title='La fórmula emite pero no supera a su control'>" + v + " · sin ventaja</span>";
      return "<span class='chip no'>" + v + " · pendiente</span>";
    }).join("");
  }
  function efectividadVars(f) {
    return "DMT".split("").filter(function (v) { return f.variables[v].determinada; }).map(function (v) {
      var e = f.variables[v].efectividad_historica || {};
      return "<div class='lin'>" + VAR[v] + ": <b>" + pct(e.tasa) + "</b> <em>vs control " + pct(e.tasa_control) + " · " + num(e.determinadas, 0) + " casos</em></div>";
    }).join("");
  }
  function medidor(r) {
    if (!r) return "";
    var pos = {bajo: 15, medio: 50, alto: 85}[r.nivel]; if (pos == null) pos = 50;
    return "<div class='lin'>Riesgómetro: <b>" + esc(r.nivel) + "</b>" + (r.cruce_en_contra != null ? " <em>· cruce en contra " + pct(r.cruce_en_contra, 0) + "</em>" : "") +
      (r.incertidumbre != null ? " <em>· incertidumbre " + pct(r.incertidumbre, 0) + "</em>" : "") + "</div><div class='medidor'><i style='left:" + pos + "%'></i></div>";
  }
  function recomendacion(f) {
    if (f.motor_vigente) return "<div class='rec'>Recomendación automática (motor vigente, 5 sesiones): " + esc(f.motor_vigente.accion_5) + " — no bloquea la publicación.</div>";
    if (V === "apostando") return "<div class='rec'>Situación frente a la casa: <span class='sit " + f.situacion + "'>" + ({A: "A · coincide", B: "B · dudas", C: "C · discrepa"}[f.situacion] || "sin cuotas") + "</span></div>";
    return "";
  }
  function tarjeta(f) {
    var c = el("article", {class: "card"});
    var cab = V === "apostando" ? "<div class='t'><b>" + esc(f.local) + " – " + esc(f.visita) + "</b><span class='precio'>" + esc(f.fecha) + " " + esc(f.hora || "") + "</span></div><div class='precio'>" + esc(f.liga) + "</div>"
      : "<div class='t'><b>" + esc(f.simbolo) + "</b><span class='precio'>" + num(f.precio, 4) + " " + esc(f.moneda || "") + " · " + esc(f.fecha_datos) + "</span></div><div class='precio'>" + esc(f.nombre) + "</div>";
    c.innerHTML = cab + "<div>" + chips(f) + "</div>" + (V === "apostando" ? barrasApuesta(f) : grafico(f.grafico, f)) + efectividadVars(f) + medidor(f.riesgometro) + recomendacion(f) +
      "<div class='acciones'><button class='p' data-a='comprar'>" + (V === "apostando" ? "Participar (virtual)" : "Comprar (virtual)") + "</button><button data-a='observar'>Observar</button><button data-a='profundizar'>Profundizar</button><button data-a='ver'>Conversar con QTE</button></div>";
    c.querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { accion(b.getAttribute("data-a"), f); }); });
    return c;
  }
  function accion(a, f) {
    if (a === "ver") return abrir(f.id);
    if (a === "comprar") return comprar(f);
    api("decidir", {id: f.id, accion: a}).then(function () {
      toast(a === "observar" ? "Agregado a Observados." : a === "profundizar" ? "Pedido de profundización registrado: el caso pasa al frente de la cola." : "Aviso activado.");
    }).catch(function (e) { toast("Error: " + e.message); });
  }
  function comprar(f) {
    /* formulario propio (sin window.prompt): monto y, en Apostando, la opción elegida por el cliente */
    var viejo = document.getElementById("formCompra"); if (viejo) viejo.remove();
    var caja = el("div", {class: "modal on", id: "formCompra"}), html;
    if (V === "apostando") {
      var fav = f.qte.p.indexOf(Math.max.apply(null, f.qte.p)), ops = [f.local, "empate", f.visita];
      html = "<h3>Participación virtual · " + esc(f.local) + " – " + esc(f.visita) + "</h3><p class='nota'>Vos elegís; podés ir contra el favorito. QTE favorece: <b>" + esc(ops[fav]) + "</b>. Sin dinero real.</p>" +
        ops.map(function (o, k) { return "<label class='op'><input type='radio' name='opc' value='" + k + "'" + (k === fav ? " checked" : "") + "> " + esc(o) + ((f.casa && f.casa.cuotas) ? " · cuota " + num(f.casa.cuotas[k], 2) : "") + "</label>"; }).join("") +
        "<label>Unidades virtuales <input id='montoCompra' type='number' min='1' max='1000' value='10'></label>";
    } else {
      html = "<h3>Compra virtual · " + esc(f.simbolo) + "</h3><p class='nota'>Precio de referencia " + num(f.precio, 4) + " " + esc(f.moneda || "") + " al " + esc(f.fecha_datos) + ". Sin dinero ni órdenes reales.</p>" +
        "<label>Monto en USD virtuales <input id='montoCompra' type='number' min='1' max='1000000' value='1000'></label>";
    }
    caja.innerHTML = "<div class='caja chica'>" + html + "<div class='acciones'><button class='p' data-c='ok'>Registrar operación virtual</button><button data-c='no'>Cancelar</button></div></div>";
    document.body.appendChild(caja);
    caja.addEventListener("click", function (ev) {
      var c = ev.target.getAttribute("data-c"); if (!c && ev.target !== caja) return;
      if (c !== "ok") { caja.remove(); return; }
      var cuerpo = {id: f.id, accion: "comprar", monto: parseFloat(String(document.getElementById("montoCompra").value).replace(",", "."))};
      if (V === "apostando") { var r = caja.querySelector("input[name=opc]:checked"); cuerpo.opcion = r ? parseInt(r.value, 10) : 0; }
      api("decidir", cuerpo).then(function (r) { caja.remove(); toast("Operación virtual registrada. Ver Cartera virtual."); })
        .catch(function (e) { toast("Error: " + e.message); });
    });
  }

  /* ---------------------------------------------------------------- vistas */
  function vigentes() {
    return api("tablero").then(function (t) {
      estado.tablero = t; var c = $("#contenido"); c.innerHTML = "";
      $("#metaMotor").textContent = "Motor " + t.version_motor + " · datos al " + t.fecha_datos;
      c.appendChild(el("div", null, "<h1>Detecciones vigentes</h1><p class='nota'>" + esc(t.nota) + " Una variable está <b>determinada</b> cuando su fórmula emite y, en al menos 30 casos previos, acertó más que su control (walk-forward, solo con datos pasados).</p>"));
      var r = el("div", {class: "resumen"});
      r.innerHTML = "<div class='kpi'><b>" + num(t.total_entidades, 0) + "</b><small>" + (V === "apostando" ? "partidos analizados" : "activos analizados") + "</small></div>" +
        COMBOS.map(function (k) { var o = (t.emision_original || {}).combinaciones || {}; return "<div class='kpi'><b>" + t.combinaciones[k].total + "</b><small>" + k + (o[k] !== undefined && o[k] !== t.combinaciones[k].total ? " · original " + o[k] : "") + "</small></div>"; }).join("") +
        "<div class='kpi'><b>" + t.sin_determinacion + "</b><small>sin variable determinada (en investigación)</small></div>";
      c.appendChild(r);
      if (t.emision_original) c.appendChild(el("p", {class: "nota"}, esc(t.emision_original.nota) + " Emisión original: " + COMBOS.map(function (k) { return k + " " + t.emision_original.combinaciones[k]; }).join(" · ") + " · sin determinar " + t.emision_original.sin_determinacion + "."));
      var ev = el("div", {class: "seccion"});
      ev.innerHTML = "<header><h3>Efectividad histórica de cada variable determinada (fuera de muestra)</h3></header><table><tr><th>Variable</th><th>Determinadas</th><th>Aciertos</th><th>Control en los mismos casos</th></tr>" +
        "DMT".split("").map(function (v) { var e = t.efectividad_variables[v]; return "<tr><td>" + VAR[v] + "</td><td>" + num(e.determinadas, 0) + "</td><td><b>" + pct(e.tasa) + "</b></td><td>" + pct(e.tasa_control) + "</td></tr>"; }).join("") + "</table>" +
        (t.metrica ? "<p class='nota'>Métrica: primer cierre que cruza ±" + t.metrica.U + " % dentro de " + t.metrica.H + " sesiones. D = sentido, T = sesión, M = tamaño en el cruce (tolerancia " + t.metrica.tol_M + " pp).</p>" : "<p class='nota'>D = resultado (1X2), M = más/menos de 2,5 goles, T = gol antes del descanso.</p>");
      c.appendChild(ev);
      if (V === "apostando") {
        c.appendChild(resumenCasa(t));
        [["C", "QTE discrepa con la casa"], ["B", "QTE tiene dudas"], ["A", "QTE coincide con la casa"]].forEach(function (p) {
          var lst = (t.situaciones || {})[p[0]] || [], sec = el("section", {class: "seccion"});
          sec.innerHTML = "<header><h2><span class='sit " + p[0] + "'>" + p[0] + "</span> " + p[1] + "</h2><span class='nota'>" + lst.length + " partidos del fixture vigente</span></header>";
          var g = el("div", {class: "grid"});
          if (!lst.length) g.innerHTML = "<p class='vacio'>Ningún partido del fixture vigente está en esta situación.</p>";
          lst.forEach(function (f) { g.appendChild(tarjeta(f)); });
          sec.appendChild(g); c.appendChild(sec);
        });
      }
      if (t.excluidos_calidad && t.excluidos_calidad.n) c.appendChild(el("p", {class: "nota"}, "Excluidos por calidad de datos: " + t.excluidos_calidad.n + " (" + esc(t.excluidos_calidad.criterio) + "). Ejemplos: " + esc(t.excluidos_calidad.ejemplos.slice(0, 12).join(", ")) + "."));
      COMBOS.forEach(function (k) {
        var s = t.combinaciones[k], sec = el("section", {class: "seccion"}), e = s.efectividad_historica || {};
        sec.innerHTML = "<header><h2>" + k + " · " + TIT[k] + "</h2><span class='nota'>" + s.total + " vigentes · histórico de la combinación: " +
          (e.casos ? num(e.aciertos, 0) + " aciertos completos de " + num(e.casos, 0) + " (" + pct(e.tasa) + ")" : "sin casos") + "</span></header>";
        var g = el("div", {class: "grid"});
        if (!s.destacados.length) g.innerHTML = "<p class='vacio'>Hoy el motor no determinó esta combinación en ningún " + (V === "apostando" ? "partido" : "activo") + ". No se fuerza: los casos siguen en investigación.</p>";
        s.destacados.forEach(function (f) { g.appendChild(tarjeta(f)); });
        sec.appendChild(g); c.appendChild(sec);
      });
    });
  }
  function resumenCasa(t) {
    var s = el("section", {class: "seccion"}), filas = "", tot = {n: 0, q: 0, c: 0, A: [0, 0, 0], B: [0, 0, 0], C: [0, 0, 0]};
    Object.keys(t.casa_por_liga || {}).forEach(function (l) {
      var x = t.casa_por_liga[l]; if (!x.n) return;
      tot.n += x.n; tot.q += x.fav_qte; tot.c += x.fav_casa;
      ["A", "B", "C"].forEach(function (k) { tot[k][0] += x.sit[k].casos; tot[k][1] += x.sit[k].acierta_qte; tot[k][2] += x.sit[k].resultado_virtual_unidades; });
      filas += "<tr><td>" + esc(l) + "</td><td>" + num(x.n, 0) + "</td><td>" + pct(x.fav_qte / x.n) + "</td><td>" + pct(x.fav_casa / x.n) + "</td><td>" + num(x.brier_qte, 3) + "</td><td>" + num(x.brier_casa, 3) + "</td></tr>";
    });
    s.innerHTML = "<header><h2>QTE frente a la casa · evaluación histórica (2023/24 en adelante, walk-forward)</h2></header>" +
      "<p class='nota'>QTE calcula su propia probabilidad sin mirar las cuotas y recién después la compara con la casa. Brier: menor es mejor.</p>" +
      "<div class='resumen'><div class='kpi'><b>" + pct(tot.q / tot.n) + "</b><small>acierto del favorito de QTE</small></div><div class='kpi'><b>" + pct(tot.c / tot.n) + "</b><small>acierto del favorito de la casa</small></div>" +
      ["A", "B", "C"].map(function (k) { var x = tot[k]; return "<div class='kpi'><b>" + num(x[0], 0) + "</b><small>situación " + k + " · QTE acierta " + pct(x[1] / (x[0] || 1)) + " · resultado virtual " + num(x[2], 1) + " u. (" + pct(x[2] / (x[0] || 1)) + ")</small></div>"; }).join("") + "</div>" +
      "<details><summary class='nota'>Detalle por liga</summary><table><tr><th>Liga</th><th>Partidos</th><th>Favorito QTE</th><th>Favorito casa</th><th>Brier QTE</th><th>Brier casa</th></tr>" + filas + "</table></details>" +
      "<p class='nota'>Lectura honesta: hoy la casa calibra mejor que QTE en el agregado y apostar virtualmente a las discrepancias no dio ganancia. Se publica igual para que el usuario evalúe; sin promesas de ganancia.</p>";
    return s;
  }
  function historicos() {
    return api("historicos").then(function (h) {
      var c = $("#contenido"); c.innerHTML = "<h1>Aciertos históricos comprobados</h1><p class='nota'>" + esc(h.nota) + " Están separados de las predicciones vigentes.</p>";
      var tb = "<table><tr><th>Combinación</th><th>Casos determinados</th><th>Aciertos completos</th><th>Tasa</th></tr>" + COMBOS.map(function (k) {
        var e = h.efectividad[k]; return "<tr><td>" + k + "</td><td>" + num(e.casos, 0) + "</td><td>" + num(e.aciertos, 0) + "</td><td>" + pct(e.tasa) + "</td></tr>"; }).join("") + "</table>";
      c.appendChild(el("section", {class: "seccion"}, "<header><h3>Efectividad por combinación (todas las determinaciones históricas)</h3></header>" + tb));
      COMBOS.forEach(function (k) {
        var lst = h.historicos[k] || [], sec = el("section", {class: "seccion"}, "<header><h2>" + k + " · " + TIT[k] + "</h2><span class='nota'>ejemplos recientes verificados</span></header>");
        var g = el("div", {class: "grid"});
        if (!lst.length) g.innerHTML = "<p class='vacio'>Sin aciertos completos registrados para esta combinación.</p>";
        lst.slice(0, 10).forEach(function (x) {
          var card = el("article", {class: "card"});
          if (V === "apostando") {
            card.innerHTML = "<div class='t'><b>" + esc(x.local) + " " + x.marcador[0] + "–" + x.marcador[1] + " " + esc(x.visita) + "</b><span class='precio'>" + esc(x.fecha) + "</span></div><div class='precio'>" + esc(x.liga) +
              " · descanso " + (x.descanso[0] == null ? "s/d" : x.descanso[0] + "–" + x.descanso[1]) + "</div><div class='lin'>QTE había estimado " + x.p_qte.map(function (p) { return pct(p, 0); }).join(" / ") + "</div><div>" +
              Object.keys(x.det).map(function (v) { return "<span class='chip det'>" + v + " ✓</span>"; }).join("") + "</div>";
          } else {
            var f = {metrica: (estado.tablero || {}).metrica || h.metrica, variables: {}};
            card.innerHTML = "<div class='t'><b>" + esc(x.simbolo) + "</b><span class='precio'>corte " + esc(x.fecha) + "</span></div><div class='precio'>" + esc(x.nombre) + "</div>" +
              grafico({fechas: x.grafico.fechas, cierres: x.grafico.cierres, corte: x.grafico.corte, desenlace: x.desenlace}, f) +
              "<div>" + Object.keys(x.det).map(function (v) { var val = x.det[v]; return "<span class='chip det'>" + v + " · " + esc(v === "D" ? (val > 0 ? "sube" : "baja") : v === "T" ? "sesión " + val[0] + "–" + val[1] : num(val, 2) + " %") + " ✓</span>"; }).join("") + "</div>" +
              "<div class='lin'><em>Desenlace real: " + (x.desenlace[1] > 0 ? "subió" : "bajó") + " " + num(x.desenlace[2], 2) + " % en la sesión " + x.desenlace[0] + "</em></div>";
          }
          g.appendChild(card);
        });
        sec.appendChild(g); c.appendChild(sec);
      });
    });
  }
  function observados() {
    return api("observados").then(function (o) {
      var c = $("#contenido");
      c.innerHTML = "<h1>Observados e investigación automática</h1><p class='nota'>" + esc(o.nota) + "</p><div class='resumen'><div class='kpi'><b>" + o.en_cola + "</b><small>casos incompletos en investigación</small></div><div class='kpi'><b>" + o.mis_observados.length + "</b><small>mis Observados</small></div><div class='kpi'><b>" + (o.investigador.procesados || 0) + "</b><small>investigados desde el arranque</small></div><div class='kpi'><small>Último: " + esc(o.investigador.ultimo || "—") + "</small></div></div>";
      var t = "<table><tr><th>#</th><th>Caso</th><th>Faltan</th><th>Pedidos</th><th>Niveles investigados</th><th>Subalertas</th><th></th></tr>";
      o.cola.forEach(function (x) {
        t += "<tr><td>" + x.prioridad + "</td><td><b>" + esc(x.simbolo) + "</b>" + (x.mio ? " <span class='chip det'>mío</span>" : "") + "<br><span class='nota'>" + esc(x.nombre) + "</span></td><td>" + (x.faltan.join(", ") || "—") + "</td><td>" + x.solicitudes + "</td><td>" + (x.niveles_investigados.join(", ") || "pendiente") + "</td><td>" +
          (x.subalertas.map(function (s) { return "<span class='chip sub'>" + s.variable + " · " + esc(s.texto) + "</span>"; }).join("") || "—") + "</td><td><button class='ver' data-id='" + esc(x.id) + "'>Abrir</button></td></tr>";
      });
      c.appendChild(el("section", {class: "seccion"}, "<header><h3>Cola de investigación (pedidos de clientes primero)</h3></header>" + t + "</table>"));
      var h = "<table><tr><th>Fecha</th><th>Caso</th><th>Variable resuelta</th><th>Nivel y método</th><th>Huella</th></tr>" + o.subalertas_recientes.map(function (s) {
        return "<tr><td>" + esc(s.ts) + "</td><td>" + esc(s.id) + "</td><td>" + s.variable + " · " + esc(s.texto) + "</td><td>" + s.nivel + " · " + esc(s.metodo) + "</td><td><code>" + esc(s.huella) + "</code></td></tr>"; }).join("") + "</table>";
      c.appendChild(el("section", {class: "seccion"}, "<header><h3>Historial de subalertas (encadenado por huella, nunca modifica la predicción original)</h3></header>" + (o.subalertas_recientes.length ? h : "<p class='vacio'>Todavía no hay subalertas.</p>")));
      c.querySelectorAll("button.ver").forEach(function (b) { b.addEventListener("click", function () { abrir(b.getAttribute("data-id")); }); });
    });
  }
  function cartera() {
    return api("cartera").then(function (k) {
      var c = $("#contenido");
      c.innerHTML = "<h1>Cartera virtual</h1><p class='nota'>Operaciones exclusivamente virtuales: sin dinero, órdenes ni apuestas reales.</p>";
      var t = "<table><tr><th>Fecha</th><th>Caso</th><th>Opción</th><th>Monto</th><th>" + (V === "apostando" ? "Cuota" : "Entrada → actual") + "</th><th>Resultado</th></tr>" + k.operaciones.map(function (x) {
        return "<tr><td>" + esc(x.ts) + "</td><td>" + esc(x.simbolo) + "</td><td>" + esc(x.opcion) + "</td><td>" + num(x.monto) + "</td><td>" + (V === "apostando" ? num(x.cuota) : num(x.precio_entrada, 4) + " → " + num(x.precio_actual, 4)) + "</td><td>" +
          (V === "apostando" ? esc(x.resultado) : "<b class='" + ((x.resultado_pct || 0) >= 0 ? "ok" : "mal") + "'>" + num(x.resultado_pct, 2) + " % (" + num(x.resultado_usd) + " USD)</b>") + "</td></tr>"; }).join("") + "</table>";
      c.appendChild(el("section", {class: "seccion"}, k.operaciones.length ? t : "<p class='vacio'>Todavía no registraste operaciones virtuales.</p>"));
      c.appendChild(el("section", {class: "seccion"}, "<header><h3>Avisos</h3></header>" + (k.avisos.length ? "<ul class='ev'>" + k.avisos.map(function (a) { return "<li>" + esc(a.id) + ": " + (a.entregado ? "<b class='ok'>" + esc(a.texto) + "</b>" : "pendiente (pedido " + esc(a.pedido) + ")") + "</li>"; }).join("") + "</ul>" : "<p class='vacio'>Sin avisos pedidos.</p>")));
    });
  }

  /* ---------------------------------------------------------------- ficha y conversación */
  function abrir(id) {
    api("ficha?id=" + encodeURIComponent(id)).then(function (f) {
      estado.ficha = f; var m = $("#modal"), b = $("#modalCuerpo");
      var vars = "<table><tr><th>Variable</th><th>Estado</th><th>Valor</th><th>Efectividad histórica</th><th>Admisión (casos previos)</th></tr>" + "DMT".split("").map(function (v) {
        var x = f.variables[v], e = x.efectividad_historica || {}, a = x.admision || {}, s = sub(f, v);
        return "<tr><td>" + VAR[v] + "</td><td>" + (x.determinada ? "<b class='ok'>determinada</b>" : s ? "<b style='color:var(--sub)'>subalerta nivel " + s.nivel + "</b>" : x.estado === "emitida_sin_ventaja" ? "emitida sin ventaja" : "sin emisión") + "</td><td>" +
          esc(s && !x.determinada ? s.texto : (x.texto || "—")) + "</td><td>" + (e.determinadas ? pct(e.tasa) + " vs " + pct(e.tasa_control) + " · " + num(e.determinadas, 0) : "—") + "</td><td>" + (a.casos ? a.aciertos + " vs " + a.control + " en " + a.casos : "—") + "</td></tr>"; }).join("") + "</table>";
      var fund = "";
      if (f.motor_vigente) { var mv = f.motor_vigente; fund += "<p class='lin'>Motor vigente (m124, 5 sesiones): P(sube) <b>" + pct(mv.p_subir_5) + "</b> vs azar " + pct(mv.azar) + " · objetivo " + num(mv.precio_objetivo_5, 4) + " · recomendación <b>" + esc(mv.accion_5) + "</b>" + ((mv.motivos || []).length ? " (" + esc(mv.motivos.join(", ").replace(/_/g, " ")) + ")" : (mv.accion_5 === "SIN_DATOS" ? " (este activo no está en el contrato m124 del motor vigente)" : "")) + "</p>"; }
      if (f.explicacion) fund += "<p class='lin'>" + esc(f.explicacion) + "</p>";
      var ev = (f.acontecimientos || []).map(function (e) { return "<li>" + esc(e.fecha) + " · " + (e.url ? "<a href='" + esc(e.url) + "' target='_blank' rel='noopener noreferrer'>" + esc(e.titulo) + "</a>" : esc(e.titulo)) + " <span class='nota'>(" + esc(e.fuente) + ")</span></li>"; }).join("");
      var fz = (f.fuerzas_contrarias || f.fuerzas || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
      var subs = (f.subalertas || []).map(function (s) { return "<li>" + esc(s.ts) + " · " + s.variable + " → " + esc(s.texto) + " (nivel " + s.nivel + ", " + esc(s.metodo) + ", " + s.aciertos + " vs " + s.control + " en " + s.n + ") <code>" + esc(s.huella) + "</code></li>"; }).join("");
      var titulo = V === "apostando" ? esc(f.local) + " – " + esc(f.visita) + " <span class='nota'>" + esc(f.liga) + " · " + esc(f.fecha) + "</span>" : esc(f.simbolo) + " <span class='nota'>" + esc(f.nombre) + " · " + num(f.precio, 4) + " " + esc(f.moneda || "") + " al " + esc(f.fecha_datos) + "</span>";
      b.innerHTML = "<button class='cerrar' id='cerrar'>Cerrar</button><h2>" + titulo + "</h2><div>" + chips(f) + " <span class='nota'>combinación efectiva: " + (f.combinacion_efectiva || "ninguna todavía") + " · huella " + esc(f.huella) + "</span></div>" +
        "<div class='dos'><div>" + (V === "apostando" ? barrasApuesta(f) : grafico(f.grafico, f, 170)) + vars + medidor(f.riesgometro) + recomendacion(f) +
        "<h3 style='margin-top:12px'>Fundamentos</h3>" + (fund || "<p class='nota'>—</p>") + "<h3>Acontecimientos</h3>" + (ev ? "<ul class='ev'>" + ev + "</ul>" : "<p class='nota'>Sin acontecimientos fechados en la ventana.</p>") +
        "<h3>Fuerzas " + (V === "apostando" ? "participantes" : "contrarias") + "</h3>" + (fz ? "<ul class='ev'>" + fz + "</ul>" : "<p class='nota'>—</p>") +
        "<h3>Subalertas de este caso</h3>" + (subs ? "<ul class='ev'>" + subs + "</ul>" : "<p class='nota'>Ninguna todavía.</p>") +
        "<div class='acciones'><button class='p' data-a='comprar'>" + (V === "apostando" ? "Participar (virtual)" : "Comprar (virtual)") + "</button><button data-a='observar'>Observar</button><button data-a='profundizar'>Profundizar</button><button data-a='avisar'>Avisame</button></div></div>" +
        "<div><h3>Conversar con QTE</h3><div class='chat' id='chat'></div><div class='preg'>" +
        ["¿Cuándo estimás que ocurrirá?", "¿Qué magnitud podría alcanzar?", "¿Por qué todavía desconocés la dirección?", "¿Qué acontecimientos están impidiendo determinarla?", "¿Qué fuerzas contrarias existen?", "¿Qué efectividad tuvo históricamente?", "¿Podés profundizar esta investigación?", "Avisame cuando resuelvas la variable pendiente."]
          .concat(V === "apostando" ? ["¿Por qué discrepás con la casa?"] : []).map(function (q) { return "<button>" + esc(q) + "</button>"; }).join("") +
        "</div><form class='escribir' id='fchat'><input id='ichat' maxlength='500' placeholder='Escribí tu pregunta…' aria-label='Pregunta para QTE'><button>Enviar</button></form></div></div>";
      var chat = $("#chat");
      (f.conversacion || []).forEach(function (x) { burbuja(x.pregunta, "yo"); burbuja(x.respuesta, "qte"); });
      if (!(f.conversacion || []).length) burbuja("Hola. Soy QTE. Te respondo con lo que mi motor calculó para este caso. Preguntame lo que quieras.", "qte");
      b.querySelectorAll(".preg button").forEach(function (x) { x.addEventListener("click", function () { preguntar(x.textContent); }); });
      $("#fchat").addEventListener("submit", function (e) { e.preventDefault(); var q = $("#ichat").value.trim(); if (q) { preguntar(q); $("#ichat").value = ""; } });
      b.querySelectorAll(".acciones button").forEach(function (x) { x.addEventListener("click", function () { accion(x.getAttribute("data-a"), f); }); });
      $("#cerrar").addEventListener("click", function () { m.classList.remove("on"); });
      m.classList.add("on"); chat.scrollTop = chat.scrollHeight;
    }).catch(function (e) { toast("Error: " + e.message); });
  }
  function burbuja(t, quien) { var c = $("#chat"); c.appendChild(el("div", {class: "msg " + quien}, esc(t))); c.scrollTop = c.scrollHeight; }
  function preguntar(q) {
    burbuja(q, "yo");
    api("conversar", {id: estado.ficha.id, mensaje: q}).then(function (r) { burbuja(r.respuesta, "qte"); if (r.accion) toast("Acción registrada: " + r.accion); })
      .catch(function (e) { burbuja("Error: " + e.message, "qte"); });
  }
  $("#modal").addEventListener("click", function (e) { if (e.target.id === "modal") $("#modal").classList.remove("on"); });

  document.title = NOMBRES[V] + " · QTE V150";
  api("../api/demo/sesion").then(iniciar).catch(function () {});
})();
