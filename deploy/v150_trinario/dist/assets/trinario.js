/* Tablero trinario QTE V150 · sin JS en línea (CSP script-src 'self'); rutas relativas para funcionar bajo un prefijo. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var COMBOS = ["DMT", "DT", "DM", "MT", "D", "M", "T"];
  var NOMBRE = { DMT: "Dirección, Magnitud y Tiempo", DT: "Dirección y Tiempo", DM: "Dirección y Magnitud", MT: "Magnitud y Tiempo", D: "Dirección", M: "Magnitud", T: "Tiempo" };
  var MOTIVO = { exceso_no_cubre_costo: "La ganancia esperada no cubre el costo", senal_debil: "Señal débil (decil bajo)", p_no_supera_azar: "No supera al azar", desventaja_demostrada: "Desventaja demostrada", sin_hecho_propio: "Sin hecho propio del activo", sin_horizonte_5: "Sin estimación a 5 sesiones", precio_atrasado: "Precio atrasado", datos_incompletos: "Datos incompletos" };
  var ACCION = { OBSERVAR: "Observar", COMPRAR: "Comprar", SIN_DATOS: "Sin datos", NO_OPERAR: "No operar", COMPRA_CONDICIONAL: "Compra condicional" };
  var st = { vig: null, his: null, combo: "DMT", obs: null };

  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pct(x, d) { return x == null || isNaN(x) ? "—" : (x * 100).toFixed(d == null ? 1 : d).replace(".", ",") + " %"; }
  function pp(x, d) { return x == null || isNaN(x) ? "—" : Number(x).toFixed(d == null ? 2 : d).replace(".", ","); }
  function miles(n) { return Number(n || 0).toLocaleString("es-AR"); }
  function fecha(f) { if (!f) return "—"; var p = String(f).slice(0, 10).split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }

  function api(ruta, opt) {
    opt = opt || {};
    opt.credentials = "same-origin";
    opt.headers = Object.assign({ "Accept": "application/json" }, opt.headers || {});
    return fetch(ruta, opt).then(function (r) {
      if (r.status === 401) { var e = new Error("401"); e.auth = true; throw e; }
      return r.json().then(function (j) { if (!r.ok || (j && j.ok === false)) { var e2 = new Error((j && (j.error || j.codigo)) || ("HTTP " + r.status)); throw e2; } return j; });
    });
  }

  /* ---------- sesión ---------- */
  function mostrarLogin() { $("#login").hidden = false; $("#app").hidden = true; $("#salir").hidden = true; }
  function mostrarApp() { $("#login").hidden = true; $("#app").hidden = false; $("#salir").hidden = false; }
  $("#flogin").addEventListener("submit", function (ev) {
    ev.preventDefault(); $("#lerr").textContent = "";
    api("api/demo/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario: $("#lu").value, contrasena: $("#lp").value }) })
      .then(function () { $("#lp").value = ""; iniciar(); })
      .catch(function () { $("#lerr").textContent = "Usuario o contraseña incorrectos."; });
  });
  $("#salir").addEventListener("click", function () { api("api/demo/logout", { method: "POST" }).catch(function () {}).then(mostrarLogin); });

  /* ---------- pestañas ---------- */
  $$(".tabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      $$(".tabs button").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
      $$(".tab").forEach(function (t) { t.hidden = t.id !== b.dataset.tab; });
      if (b.dataset.tab === "obs") cargarObservados();
    });
  });

  /* ---------- gráficos ---------- */
  // Episodio histórico: recorrido desde la base, banda ±2 %, banda M, ventana T, cruce.
  function svgEpisodio(e) {
    var W = 330, Hh = 160, L = 34, R = 8, T = 10, B = 24;
    var base = e.base, ser = e.serie.map(function (s) { return s.cierre == null ? null : 100 * (s.cierre / base - 1); });
    var lo = -4, hi = 4;
    ser.forEach(function (v) { if (v != null) { lo = Math.min(lo, v - .5); hi = Math.max(hi, v + .5); } });
    if (e.M) { hi = Math.max(hi, e.M[1] + .5); lo = Math.min(lo, -e.M[1] - .5); }
    var X = function (i) { return L + i * (W - L - R) / 5; }, Y = function (v) { return T + (hi - v) * (Hh - T - B) / (hi - lo); };
    var s = '<svg viewBox="0 0 ' + W + " " + Hh + '" role="img" aria-label="Recorrido de ' + esc(e.activo) + " desde " + fecha(e.origen) + '">';
    if (e.T) {
      var fs = e.serie.map(function (x) { return x.fecha; }), a = fs.indexOf(e.T[0]), z = fs.indexOf(e.T[1]);
      if (a >= 0 && z >= 0) s += '<rect x="' + (X(a) - 9) + '" y="' + T + '" width="' + (X(z) - X(a) + 18) + '" height="' + (Hh - T - B) + '" fill="#2c5aa0" opacity=".10"/>';
    }
    if (e.M) {
      var sg = e.D === "baja" ? -1 : 1, bands = e.D ? [sg] : [1, -1];
      bands.forEach(function (k) { var y1 = Y(k * e.M[1]), y2 = Y(k * e.M[0]); s += '<rect x="' + L + '" y="' + Math.min(y1, y2) + '" width="' + (W - L - R) + '" height="' + Math.abs(y2 - y1) + '" fill="#a05a00" opacity=".16"/>'; });
    }
    [2, -2].forEach(function (u) { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(u) + '" y2="' + Y(u) + '" stroke="#8a97a6" stroke-dasharray="4 3"/>'; s += '<text x="2" y="' + (Y(u) + 4) + '" font-size="10" fill="#5d6b7a">' + (u > 0 ? "+2 %" : "−2 %") + "</text>"; });
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#c9d1da"/>';
    var pts = []; ser.forEach(function (v, i) { if (v != null) pts.push(X(i) + "," + Y(v)); });
    s += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="#00766b" stroke-width="2.2"/>';
    ser.forEach(function (v, i) { if (v != null) s += '<circle cx="' + X(i) + '" cy="' + Y(v) + '" r="2.6" fill="#00766b"/>'; });
    if (e.cruce) s += '<circle cx="' + X(e.cruce.rueda) + '" cy="' + Y(ser[e.cruce.rueda]) + '" r="6" fill="none" stroke="#b3261e" stroke-width="2"/>';
    for (var i = 0; i <= 5; i++) s += '<text x="' + X(i) + '" y="' + (Hh - 7) + '" font-size="10" text-anchor="middle" fill="#5d6b7a">' + (i === 0 ? "origen" : "R" + i) + "</text>";
    if (e.D) s += '<text x="' + (W - R - 2) + '" y="' + (T + 12) + '" font-size="12" text-anchor="end" fill="#17202a">' + (e.D === "sube" ? "▲ sube" : "▼ baja") + "</text>";
    return s + "</svg>";
  }
  // Estimación vigente: rango q10–q90, objetivo y pérdida si falla, relativos al precio de origen.
  function svgEstimacion(f) {
    var W = 330, Hh = 64, L = 10, R = 10, lo = Math.min(f.q10 || -.05, -(f.perdida_si_falla || 0)) * 1.15, hi = Math.max(f.q90 || .05, f.ganancia_si_acierta || 0) * 1.15;
    var X = function (v) { return L + (v - lo) * (W - L - R) / (hi - lo); }, y = 26;
    var s = '<svg viewBox="0 0 ' + W + " " + Hh + '" role="img" aria-label="Rango estimado de ' + esc(f.simbolo) + ' a 5 sesiones">';
    s += '<rect x="' + X(f.q10) + '" y="' + (y - 7) + '" width="' + (X(f.q90) - X(f.q10)) + '" height="14" rx="7" fill="#e6f3f1" stroke="#9fd2c9"/>';
    s += '<line x1="' + X(0) + '" x2="' + X(0) + '" y1="' + (y - 13) + '" y2="' + (y + 13) + '" stroke="#17202a"/>';
    s += '<line x1="' + X(f.ganancia_si_acierta) + '" x2="' + X(f.ganancia_si_acierta) + '" y1="' + (y - 13) + '" y2="' + (y + 13) + '" stroke="#1f7a3f" stroke-width="3"/>';
    s += '<line x1="' + X(-f.perdida_si_falla) + '" x2="' + X(-f.perdida_si_falla) + '" y1="' + (y - 13) + '" y2="' + (y + 13) + '" stroke="#b3261e" stroke-width="3"/>';
    s += '<text x="' + X(0) + '" y="' + (y + 26) + '" font-size="10" text-anchor="middle" fill="#17202a">origen</text>';
    s += '<text x="' + X(f.ganancia_si_acierta) + '" y="10" font-size="10" text-anchor="middle" fill="#1f7a3f">objetivo ' + pct(f.ganancia_si_acierta, 2) + "</text>";
    s += '<text x="' + X(-f.perdida_si_falla) + '" y="' + (y + 26) + '" font-size="10" text-anchor="middle" fill="#b3261e">pérdida ' + pct(-f.perdida_si_falla, 2) + "</text>";
    return s + "</svg>";
  }
  function barras(items, total) {
    return items.map(function (it) { var w = total ? Math.round(100 * it[1] / total) : 0;
      return '<div class="fila" style="align-items:center"><span style="flex:0 0 46%">' + esc(it[0]) + '</span><div class="bar" style="flex:1"><i style="width:' + w + '%"></i></div><span class="num" style="flex:0 0 60px">' + miles(it[1]) + "</span></div>"; }).join("");
  }

  /* ---------- vigentes ---------- */
  function pintarVigentes(v) {
    var a = v.acciones || {}, ex = v.excluidos || {}, mot = v.motivos || {};
    var h = '<h2>Predicciones vigentes · motor actual a 5 sesiones</h2><p class="sub">Catálogo del ' + fecha(v.fecha_datos) + " (generado " + esc(v.generado_catalogo || "") + "). Se leen solo <code>decisiones[\"5\"]</code> y <code>horizontes[\"5\"]</code>; nunca se sustituye por 20 sesiones ni por la decisión principal.</p>";
    h += '<div class="kpis"><div class="kpi"><div class="v">' + miles(v.unicos) + '</div><div class="l">activos del universo</div></div><div class="kpi"><div class="v">' + miles(v.unicos - (a.SIN_DATOS || 0)) + '</div><div class="l">con estimación a 5 sesiones</div></div><div class="kpi"><div class="v">' + miles(v.compras) + '</div><div class="l">compras (regla de inversión sin cambios)</div></div><div class="kpi"><div class="v">' + miles(a.OBSERVAR || 0) + '</div><div class="l">en Observar</div></div><div class="kpi"><div class="v">' + miles((v.alcistas_sobre_azar || []).length) + '</div><div class="l">alcistas sobre el azar</div></div></div>';
    h += '<h3>Siete combinaciones vigentes</h3><div class="combos">' + COMBOS.map(function (c) { return '<div class="combo"><b>' + c + "</b><small>" + NOMBRE[c] + '</small><div style="font-size:20px;font-weight:700">0</div></div>'; }).join("") + "</div>";
    h += '<p class="nota">' + esc(v.nota_ejes) + "</p>";
    h += "<h3>Estimaciones alcistas a 5 sesiones (en el orden del producto)</h3>";
    var al = v.alcistas_sobre_azar || [];
    if (!al.length) h += '<p class="vacio">Hoy no hay estimaciones alcistas sobre el azar.</p>';
    h += '<div class="grid">' + al.map(function (f) {
      return '<article class="card"><h4>' + esc(f.simbolo) + " · " + esc(f.nombre) + '</h4><div class="meta">' + esc(f.clase) + " · " + esc(f.moneda) + " " + pp(f.precio, 4) + " al " + fecha(f.fecha_precio) + "</div>" + svgEstimacion(f) +
        '<table class="tb"><tr><th>Subida si acierta</th><td class="num">' + pct(f.ganancia_si_acierta, 2) + "</td><th>Objetivo</th><td class=num>" + pp(f.precio_objetivo, 4) + "</td></tr>" +
        "<tr><th>Plazo</th><td class=num>5 sesiones</td><th>Vence</th><td class=num>" + fecha(f.vence) + "</td></tr>" +
        "<tr><th>P(sube) calibrada</th><td class=num>" + pct(f.p_subir, 2) + "</td><th>Azar</th><td class=num>" + pct(f.azar, 2) + "</td></tr>" +
        "<tr><th>P(llegar al objetivo)</th><td class=num>" + pct(f.p_objetivo, 1) + "</td><th>Pérdida si falla</th><td class=num>" + pct(-f.perdida_si_falla, 2) + "</td></tr></table>" +
        '<div class="fila"><span class="chip">Acción 5 sesiones: ' + esc(ACCION[f.accion_5] || f.accion_5) + '</span><span class="chip mu">General (' + esc(f.horizonte_general) + " s.): " + esc(ACCION[f.accion_general] || f.accion_general) + "</span>" + (f.cola_bajista_mayor ? '<span class="chip ko">Cola bajista mayor</span>' : "") + "</div>" +
        '<div class="meta">' + (f.motivos_5 || []).map(function (m) { return esc(MOTIVO[m] || m); }).join(" · ") + " · huella " + esc(f.huella) + "</div></article>";
    }).join("") + "</div>";
    var mt = Object.keys(mot).map(function (k) { return [MOTIVO[k] || k, mot[k]]; }).sort(function (x, y) { return y[1] - x[1]; });
    var et = Object.keys(ex).map(function (k) { return [MOTIVO[k] || k, ex[k]]; });
    h += '<div class="grid"><div class="panel"><h3>Bloqueos de compra a 5 sesiones</h3>' + barras(mt, a.OBSERVAR || 1) + '</div><div class="panel"><h3>Sin estimación válida</h3>' + barras(et, v.unicos) + '<p class="meta">Duplicados descartados: ' + miles(v.duplicados) + "</p></div></div>";
    $("#vig").innerHTML = h;
  }

  /* ---------- históricos ---------- */
  function pintarHistorico(d) {
    var c = d.combinaciones || {};
    var h = "<h2>Aciertos históricos comprobados</h2><p class=sub>" + esc(d.alcance) + " · " + esc(d.version) + '</p><p class="nota">' + esc(d.advertencia) + "</p>";
    h += '<div class="combos" id="selcombo">' + COMBOS.map(function (k) { var f = (c[k] || {}).final || {};
      return '<button class="combo" data-c="' + k + '" aria-pressed="' + (k === st.combo) + '"><b>' + k + "</b><small>" + NOMBRE[k] + '</small><div><span style="font-size:18px;font-weight:700">' + miles(f.aciertos) + "</span> / " + miles(f.total) + "</div></button>"; }).join("") + "</div>";
    h += '<div id="detcombo"></div>';
    var dm = d.parciales_dmt_origen || {};
    h += '<div class="panel"><h3>Ternas comprometidas al origen: ejes correctos</h3><p class="sub">Una terna con dos ejes correctos es 2/3 y cuenta como fallo del conjunto.</p>' + barras([["3 de 3", dm["3"] || 0], ["2 de 3", dm["2"] || 0], ["1 de 3", dm["1"] || 0], ["0 de 3", dm["0"] || 0]], Object.keys(dm).reduce(function (s, k) { return s + dm[k]; }, 0)) + "</div>";
    $("#his").innerHTML = h;
    $$("#selcombo .combo").forEach(function (b) { b.addEventListener("click", function () { st.combo = b.dataset.c; $$("#selcombo .combo").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); detalleCombo(); }); });
    detalleCombo();
  }
  function tarjetaEpisodio(e) {
    var ej = ["D", "M", "T"].filter(function (v) { return e[v] != null; });
    return '<article class="card"><h4>' + esc(e.activo) + " · origen " + fecha(e.origen) + '</h4><div class="meta">Base ' + esc(e.moneda) + " " + pp(e.base, 2) + (e.cruce ? " · cruzó ±2 % en R" + e.cruce.rueda + " (" + fecha(e.cruce.fecha) + "), " + pp(e.cruce.magnitud_pct, 2) + " %" : " · sin cruce en 5 ruedas") + "</div>" + svgEpisodio(e) +
      '<div class="fila">' + ej.map(function (v) { var t = v === "D" ? e.D : v === "M" ? pp(e.M[0]) + "–" + pp(e.M[1]) + " %" : fecha(e.T[0]) + (e.T[1] !== e.T[0] ? "–" + fecha(e.T[1]) : "");
        return '<span class="chip ' + (e.ok[v] ? "ok" : "ko") + '">' + v + ": " + esc(t) + (e.ok[v] ? " ✓" : " ✗") + "</span>"; }).join("") + "</div>" +
      '<div class="meta">' + (e.acierto ? "Conjunto acertado" : "Conjunto fallido") + " · " + esc(e.episodio) + "</div></article>";
  }
  function detalleCombo() {
    var x = (st.his.combinaciones || {})[st.combo] || {}, f = x.final || {}, o = x.origen || {};
    var h = '<div class="panel"><h3>' + st.combo + " · " + NOMBRE[st.combo] + '</h3><div class="kpis"><div class="kpi"><div class="v">' + miles(f.total) + '</div><div class="l">fichas finales</div></div><div class="kpi"><div class="v">' + miles(f.aciertos) + '</div><div class="l">conjuntos acertados</div></div><div class="kpi"><div class="v">' + miles(f.fallos) + '</div><div class="l">fallos (incluye ' + miles(f.sin_cruce) + ' sin cruce)</div></div><div class="kpi"><div class="v">' + miles(o.aciertos) + " / " + miles(o.total) + '</div><div class="l">compromisos al origen acertados</div></div></div>';
    var ac = x.ejemplos_aciertos || [];
    h += ac.length ? "<h3>Hasta diez aciertos reales (más recientes)</h3><div class=grid>" + ac.map(tarjetaEpisodio).join("") + "</div>" : '<p class="vacio">Sin aciertos ni muestra para esta combinación.</p>';
    var fa = x.ejemplos_fallos || [];
    if (fa.length) h += "<h3>Fallos recientes (se conservan)</h3><div class=grid>" + fa.map(tarjetaEpisodio).join("") + "</div>";
    $("#detcombo").innerHTML = h + "</div>";
  }

  /* ---------- observados ---------- */
  function cargarObservados() {
    api("api/demo/trinario/observados").then(function (o) { st.obs = o; pintarObservados(); }).catch(errorPanel("#obs"));
  }
  function pintarObservados() {
    var o = st.obs, d = st.his || {}, ob = d.observados || {};
    var h = "<h2>Observados</h2><p class=sub>" + esc(o.nota) + "</p><h3>Cola vigente (las solicitudes suben la prioridad de cálculo)</h3><div class=scroll><table class=tb><tr><th>#</th><th>Activo</th><th>Solicitudes</th><th>Falta</th><th>Mi preferencia</th></tr>" +
      o.cola.map(function (c) { return "<tr><td class=num>" + c.prioridad + "</td><td><b>" + esc(c.simbolo) + "</b> " + esc(c.nombre) + "</td><td class=num>" + c.solicitudes + "</td><td>" + c.falta.join(", ") + "</td><td>" +
        ["seguir", "solo final", "silencio"].map(function (m) { return '<button class="btn mini' + (c.mi_modo === m ? " on" : "") + '" data-id="' + esc(c.id) + '" data-m="' + m + '">' + m + "</button> "; }).join("") + "</td></tr>"; }).join("") + "</table></div>";
    h += "<h3>Mis cambios</h3>" + (o.mis_cambios.length ? "<ul>" + o.mis_cambios.map(function (x) { return "<li>" + esc(x.ts) + " · " + esc(x.id) + " → " + esc(x.modo) + "</li>"; }).join("") + "</ul>" : '<p class="vacio">Todavía no elegiste ningún caso.</p>');
    if (ob.episodios) h += '<div class="panel"><h3>Profundización automática histórica (V150, orden real)</h3><p class=sub>Todo parcial se investiga automáticamente; los faltantes salen de lo comprometido hasta cada rueda, nunca de la combinación final.</p><div class="kpis"><div class="kpi"><div class="v">' + miles(ob.episodios) + '</div><div class="l">episodios</div></div><div class="kpi"><div class="v">' + miles(ob.turnos) + '</div><div class="l">turnos episodio-rueda</div></div><div class="kpi"><div class="v">' + miles(ob.consultas) + '</div><div class="l">consultas por eje</div></div></div><p class="meta">Conciliación con el auditor: ' + miles(ob.auditor.comunes) + " consultas comunes de " + miles(ob.auditor.consultas) + "; V150 agrega " + miles(ob.auditor.extra_v150_D) + " de dirección que antes se acreditaban tarde.</p></div>";
    $("#obs").innerHTML = h;
    $$("#obs [data-m]").forEach(function (b) { b.addEventListener("click", function () {
      api("api/demo/trinario/observar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: b.dataset.id, modo: b.dataset.m }) }).then(cargarObservados).catch(errorPanel("#obs"));
    }); });
  }

  /* ---------- subalertas, ruedas, riesgómetro ---------- */
  function pintarResto(d) {
    var s = d.subalertas || {}, lib = s.libro || [];
    var h = "<h2>Historial de subalertas</h2><p class=sub>Todas las intervenciones quedan en el libro: compromiso, confirmación o revisión. Lo que llega con la ventana abierta, vencida o tras el cruce queda como seguimiento y no acredita anticipación.</p>";
    h += '<div class="scroll"><table class="tb"><tr><th>Eje</th><th>Tipo</th><th class=num>Registros</th></tr>' + lib.map(function (r) { return "<tr><td>" + esc(r.eje) + "</td><td>" + esc(r.tipo) + "</td><td class=num>" + miles(r.n) + "</td></tr>"; }).join("") + "</table></div>";
    var sg = s.seguimiento || {}; h += "<h3>Seguimiento sin acreditar</h3>" + barras(Object.keys(sg).map(function (k) { return [k, sg[k]]; }), Object.keys(sg).reduce(function (a, k) { return a + sg[k]; }, 0));
    h += '<h3>Últimas direcciones por subalerta</h3><div class="scroll"><table class="tb"><tr><th>Episodio</th><th>Rueda</th><th>Tipo</th><th>Valor</th><th>Compromiso vigente</th></tr>' + (s.recientes || []).slice().reverse().map(function (r) { return "<tr><td>" + esc(r.episodio) + "</td><td class=num>" + r.rueda + "</td><td>" + esc(r.tipo) + "</td><td>" + (r.valor === "1" ? "sube" : "baja") + "</td><td>" + (r.compromiso_vigente === "1" ? "sube" : "baja") + "</td></tr>"; }).join("") + "</table></div>";
    $("#sub").innerHTML = h;
    var R = d.ruedas || [], ev = d.evaluacion_ciega || [], cp = d.cero_perdidas || {};
    h = '<h2>Capas y ruedas</h2><p class="nota">Recuperación HISTÓRICA retrospectiva: los aciertos protegidos se congelan, solo los pendientes pasan a la rueda siguiente y ninguna fórmula nueva reemplaza un eje acertado. No es una mejora predictiva: la medida predictiva es la evaluación a ciegas de abajo.</p>';
    h += '<div class="scroll"><table class="tb"><tr><th>Rueda</th><th>Capa / fórmula</th><th class=num>Entran</th><th class=num>Recuperados</th><th class=num>Acumulado</th><th class=num>Pendientes</th></tr>' + R.map(function (r) { return "<tr><td class=num>" + r.rueda + "</td><td>" + esc(r.capa) + " · " + esc(r.formula) + "</td><td class=num>" + miles(r.entran) + "</td><td class=num>" + miles(r.recuperados) + "</td><td class=num>" + miles(r.acumulado) + "</td><td class=num>" + miles(r.pendientes) + "</td></tr>"; }).join("") + "</table></div>";
    h += '<div class="kpis"><div class="kpi"><div class="v">' + miles(cp.protegidos) + '</div><div class="l">aciertos protegidos</div></div><div class="kpi"><div class="v">' + miles(cp.perdidos) + '</div><div class="l">protegidos perdidos</div></div><div class="kpi"><div class="v">' + miles(cp.alterados) + '</div><div class="l">ejes protegidos alterados</div></div></div>';
    h += '<h3>Evaluación a ciegas de cada fórmula complementaria (todos los episodios, mismos casos que su control)</h3><div class="scroll"><table class="tb"><tr><th>Fórmula</th><th>Eje</th><th class=num>Emitidas</th><th class=num>Aciertos</th><th class=num>Errores</th><th class=num>Abstenciones</th><th class=num>Control</th><th class=num>Diferencia</th></tr>' + ev.map(function (r) { return "<tr><td>" + esc(r.formula) + "</td><td>" + esc(r.eje) + "</td><td class=num>" + miles(r.emitidas) + "</td><td class=num>" + miles(r.aciertos) + "</td><td class=num>" + miles(r.errores) + "</td><td class=num>" + miles(r.abstenciones) + "</td><td class=num>" + miles(r.control_mismos_casos) + '</td><td class="num" style="color:' + (r.diferencia < 0 ? "#b3261e" : "#1f7a3f") + '">' + (r.diferencia > 0 ? "+" : "") + r.diferencia + "</td></tr>"; }).join("") + "</table></div>";
    $("#rue").innerHTML = h;
    var rm = (d.riesgometro || {}).niveles || [];
    h = "<h2>Riesgómetro</h2><p class=nota>" + esc((d.riesgometro || {}).nota) + " Mide con qué frecuencia el precio cruzó ±2 % en 5 ruedas según el nivel asignado; no es una probabilidad validada.</p>";
    h += rm.map(function (r) { return '<div class="fila" style="align-items:center"><span style="flex:0 0 30%">' + esc(r.nivel) + " (" + miles(r.n) + ')</span><div class="bar" style="flex:1"><i style="width:' + Math.round(100 * (r.tasa_cruce || 0)) + '%;background:#a05a00"></i></div><span class="num" style="flex:0 0 70px">' + pct(r.tasa_cruce, 1) + "</span></div>"; }).join("");
    $("#rie").innerHTML = h;
  }
  function errorPanel(sel) { return function (e) { if (e && e.auth) return mostrarLogin(); $(sel).innerHTML = '<p class="err">No se pudo cargar: ' + esc(e && e.message) + "</p>"; }; }

  function iniciar() {
    api("api/demo/sesion").then(function () {
      mostrarApp();
      $("#vig").innerHTML = '<p class="vacio">Calculando el contrato a 5 sesiones de todo el universo…</p>';
      api("api/demo/trinario/vigentes").then(function (v) { st.vig = v; pintarVigentes(v); }).catch(errorPanel("#vig"));
      api("api/demo/trinario/historico").then(function (d) { st.his = d; pintarHistorico(d); pintarResto(d); }).catch(errorPanel("#his"));
    }).catch(function (e) { if (e && e.auth) mostrarLogin(); else mostrarLogin(); });
  }
  iniciar();
})();
