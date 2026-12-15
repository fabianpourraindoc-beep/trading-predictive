/* QTE V150 · interfaz común (cada producto es independiente: sin enlaces cruzados). Sin JS en línea (CSP).
   Modos: inicial (guía + cursos) · intermedio · profesional (clientes con wallets virtuales). Todo es virtual. */
(function () {
  "use strict";
  var V = document.body.getAttribute("data-v");
  var BASE = "../api/demo/v150/" + V + "/";
  var NOMBRES = {trading: "Trading Predictive", lithium: "LITHIUM", cereales: "Cereales by QTE.AR", apostando: "APOSTANDO"};
  var TIT = {DMT: "Tres variables · Dirección, Magnitud y Tiempo", DM: "Dos variables · Dirección y Magnitud", DT: "Dos variables · Dirección y Tiempo",
    MT: "Dos variables · Magnitud y Tiempo", D: "Una variable · Dirección", M: "Una variable · Magnitud", T: "Una variable · Tiempo"};
  var VAR = {D: "Dirección", M: "Magnitud", T: "Tiempo"};
  var COMBOS = ["DMT", "DM", "DT", "MT", "D", "M", "T"];
  var AP = V === "apostando";
  var PESTANAS = {
    vigentes: "Detecciones vigentes", recomendacion: "Recomendación", wallet: AP ? "Mis participaciones" : "Mi wallet", alertas: "Alertas",
    observados: "Observados", historicos: "Aciertos históricos", cursos: "Cursos", clientes: "Clientes"};
  var MODOS = {
    inicial: ["cursos", "vigentes", "wallet", "alertas", "observados"],
    intermedio: ["vigentes", "recomendacion", "wallet", "alertas", "observados", "historicos", "cursos"],
    profesional: ["clientes", "vigentes", "recomendacion", "wallet", "alertas", "observados", "historicos"]};
  var guardado = {};
  try { guardado = JSON.parse(localStorage.getItem("qte150") || "{}"); } catch (e) { guardado = {}; }
  var estado = {modo: guardado.modo || "intermedio", tab: null, tablero: null, ficha: null, cliente: null, cursos: null, vistas: {}};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function guardar() { try { localStorage.setItem("qte150", JSON.stringify(guardado)); } catch (e) { /* sin almacenamiento */ } }

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]; }); }
  function pct(x, d) { return x == null ? "s/d" : (100 * x).toFixed(d == null ? 1 : d).replace(".", ",") + " %"; }
  function pS(x) { return x == null ? "(por profundización)" : pct(x, 0); }
  function num(x, d) { return x == null ? "s/d" : Number(x).toLocaleString("es-AR", {maximumFractionDigits: d == null ? 2 : d}); }
  function toast(t) { var x = $("#toast"); x.textContent = t; x.classList.add("on"); setTimeout(function () { x.classList.remove("on"); }, 3600); }
  function api(path, body) {
    var o = {credentials: "same-origin", headers: {"Content-Type": "application/json"}};
    if (body) { o.method = "POST"; o.body = JSON.stringify(body); }
    return fetch(path.indexOf("../") === 0 ? path : BASE + path, o).then(function (r) {
      if (r.status === 401) { mostrarLogin(); throw new Error("sin sesion"); }
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || j.detail || ("HTTP " + r.status)); return j; });
    });
  }

  /* ---------------------------------------------------------------- sesión, modo y pestañas */
  function mostrarLogin() { $("#app").classList.add("oculto"); $("#login").classList.remove("oculto"); }
  function iniciar() {
    $("#login").classList.add("oculto"); $("#app").classList.remove("oculto");
    api("../api/demo/sesion").then(function (s) { $("#usuario").textContent = s.usuario || ""; }).catch(function () {});
    $("#modo").value = estado.modo; armarTabs(); ir(location.hash === "#alertas" ? "alertas" : MODOS[estado.modo][estado.modo === "inicial" ? 1 : 0]);
    vigilar(); setInterval(vigilar, 60000);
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
  $("#modo").addEventListener("change", function () {
    estado.modo = $("#modo").value; guardado.modo = estado.modo; guardar(); armarTabs();
    toast({inicial: "Modo inicial: te guío paso a paso y tenés cursos.", intermedio: "Modo intermedio.", profesional: "Modo profesional: clientes con wallets virtuales."}[estado.modo]);
    ir(MODOS[estado.modo].indexOf(estado.tab) >= 0 ? estado.tab : MODOS[estado.modo][0]);
  });
  function barraModos() {
    var b = $("#modos"); if (!b) return;
    var T = {inicial: ["🎓 Inicial", "Te guía paso a paso + biblioteca de cursos"], intermedio: ["📈 Intermedio", "Detecciones, wallet, alertas y recomendación"],
      profesional: ["💼 Profesional", "Agente: wallets de varios clientes + contratos en escrow con WorkLoom"]};
    b.innerHTML = Object.keys(T).map(function (k) { return "<button data-m='" + k + "' class='" + (estado.modo === k ? "on" : "") + "'><b>" + T[k][0] + "</b><small>" + T[k][1] + "</small></button>"; }).join("");
    b.querySelectorAll("button").forEach(function (x) { x.addEventListener("click", function () { $("#modo").value = x.getAttribute("data-m"); $("#modo").dispatchEvent(new Event("change")); }); });
  }
  function armarTabs() {
    barraModos();
    var n = $("#tabs"); n.innerHTML = "";
    MODOS[estado.modo].filter(function (t) { return !(AP && t === "recomendacion"); }).forEach(function (t) {
      var b = el("button", {"data-tab": t}, esc(PESTANAS[t]) + (t === "alertas" ? " <b class='nalert'></b>" : ""));
      b.addEventListener("click", function () { ir(t); }); n.appendChild(b);
    });
    if (V === "lithium") {
      /* el mapa mundial interactivo vive en el sistema LITHIUM original (mismo sitio); se abre tal cual, sin copiarlo */
      var url = location.hostname === "lithium.braintechart.com" ? "/index.html#mapa" : "https://lithium.braintechart.com/index.html#mapa";
      var mb = el("a", {href: url, class: "tabmapa", target: "_blank", rel: "noopener"}, "🗺 Mapa interactivo");
      n.appendChild(mb);
    }
    pintarCampana();
  }
  var VISTAS = {};
  function ir(tab) {
    estado.tab = tab;
    document.querySelectorAll("#tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === tab); });
    var c = $("#contenido"); c.innerHTML = "<p class='nota'>Cargando datos reales del motor…</p>";
    guia();
    VISTAS[tab]().catch(function (e) { if (e.message !== "sin sesion") c.innerHTML = "<p class='mal'>Error: " + esc(e.message) + "</p>"; });
    window.scrollTo(0, 0);
  }

  /* ---------------------------------------------------------------- modo inicial: guía y cursos */
  function cargarCursos() {
    if (estado.cursos) return Promise.resolve(estado.cursos);
    return api("cursos").then(function (j) { estado.cursos = j; return j; });
  }
  function guia() {
    var g = $("#guia");
    if (estado.modo !== "inicial") { g.classList.add("oculto"); return; }
    cargarCursos().then(function (cur) {
      var pasos = cur.pasos_guiados, hechos = guardado.pasos || {};
      var aqui = pasos.filter(function (p) { return p.pestana === estado.tab; });
      var prox = pasos.filter(function (p) { return !hechos[p.id]; })[0];
      var p = aqui.filter(function (x) { return !hechos[x.id]; })[0] || prox;
      if (!p) { g.innerHTML = "<b>¡Completaste la guía!</b> <span class='nota'>Seguí aprendiendo en Cursos.</span>"; g.classList.remove("oculto"); return; }
      var n = pasos.indexOf(p) + 1;
      g.innerHTML = "<div class='guia-c'><div><span class='chip sub'>Paso " + n + " de " + pasos.length + "</span> <b>" + esc(p.titulo) + "</b><p>" + esc(p.texto) + "</p><p class='nota'><b>Qué hacer:</b> " + esc(p.accion) + "</p></div>" +
        "<div class='acciones'>" + (p.pestana !== estado.tab && VISTAS[p.pestana] && MODOS.inicial.concat(["recomendacion", "historicos"]).indexOf(p.pestana) >= 0 ? "<button data-g='ir'>Ir a " + esc(PESTANAS[p.pestana] || p.pestana) + "</button>" : "") +
        "<button class='p' data-g='ok'>Entendido, siguiente paso</button></div></div><div class='progreso'><i style='width:" + (100 * Object.keys(hechos).length / pasos.length) + "%'></i></div>";
      g.classList.remove("oculto");
      g.querySelectorAll("button").forEach(function (b) {
        b.addEventListener("click", function () {
          if (b.getAttribute("data-g") === "ir") { if (MODOS.inicial.indexOf(p.pestana) < 0) { estado.modo = "intermedio"; $("#modo").value = "intermedio"; armarTabs(); } ir(p.pestana); return; }
          guardado.pasos = hechos; hechos[p.id] = 1; guardar(); guia();
        });
      });
    }).catch(function () { g.classList.add("oculto"); });
  }
  VISTAS.cursos = function () {
    return cargarCursos().then(function (cur) {
      var c = $("#contenido"), prog = guardado.cursos || {};
      var lst = cur.cursos.filter(function (k) { return !k.productos || k.productos.indexOf(V) >= 0; });
      c.innerHTML = "<h1>Biblioteca de cursos</h1><p class='nota'>Cursos cortos para aprender a usar QTE con criterio. Cada lección termina con una pregunta. Nada de esto es asesoramiento financiero; todo en la demo es virtual.</p>";
      var g = el("div", {class: "grid"});
      lst.forEach(function (k) {
        var hechas = (prog[k.id] || []).length, card = el("article", {class: "card curso"});
        card.innerHTML = "<div class='t'><b>" + esc(k.titulo) + "</b><span class='chip " + (k.nivel === "inicial" ? "det" : "sub") + "'>" + esc(k.nivel) + "</span></div><div class='nota'>" + esc(k.resumen) + "</div>" +
          "<div class='nota'>" + k.lecciones.length + " lecciones · " + k.duracion_min + " min</div><div class='progreso'><i style='width:" + (100 * hechas / k.lecciones.length) + "%'></i></div>" +
          "<div class='acciones'><button class='p'>" + (hechas ? (hechas >= k.lecciones.length ? "Repasar" : "Continuar") : "Empezar") + "</button></div>";
        card.querySelector("button").addEventListener("click", function () { abrirCurso(k, 0); });
        g.appendChild(card);
      });
      c.appendChild(g);
    });
  };
  function abrirCurso(k, i) {
    var l = k.lecciones[i], m = $("#modal"), b = $("#modalCuerpo"), q = l.pregunta;
    b.innerHTML = "<button class='cerrar' id='cerrar'>Cerrar</button><p class='nota'>" + esc(k.titulo) + " · lección " + (i + 1) + " de " + k.lecciones.length + "</p><h2>" + esc(l.titulo) + "</h2>" +
      "<div class='leccion'>" + esc(l.texto).replace(/\n/g, "<br>") + "</div>" +
      (q ? "<h3 style='margin-top:14px'>Pregunta</h3><p>" + esc(q.enunciado) + "</p>" + q.opciones.map(function (o, j) { return "<button class='opcion' data-j='" + j + "'>" + esc(o) + "</button>"; }).join("") + "<p id='expl' class='nota'></p>" : "") +
      "<div class='acciones'>" + (i > 0 ? "<button data-n='-1'>Anterior</button>" : "") + (i < k.lecciones.length - 1 ? "<button class='p' data-n='1'>Siguiente lección</button>" : "<button class='p' data-n='0'>Terminar curso</button>") + "</div>";
    b.querySelectorAll(".opcion").forEach(function (x) {
      x.addEventListener("click", function () {
        var j = +x.getAttribute("data-j"), bien = j === q.correcta;
        b.querySelectorAll(".opcion").forEach(function (y) { y.classList.toggle("bien", +y.getAttribute("data-j") === q.correcta); });
        if (!bien) x.classList.add("malr");
        $("#expl").innerHTML = (bien ? "<b class='ok'>¡Correcto!</b> " : "<b class='mal'>No es esa.</b> ") + esc(q.explicacion);
        var pr = guardado.cursos = guardado.cursos || {}; pr[k.id] = pr[k.id] || []; if (pr[k.id].indexOf(i) < 0) pr[k.id].push(i); guardar();
      });
    });
    b.querySelectorAll("[data-n]").forEach(function (x) {
      x.addEventListener("click", function () {
        var d = +x.getAttribute("data-n");
        if (d === 0) { m.classList.remove("on"); toast("Curso terminado. ¡Bien!"); if (estado.tab === "cursos") ir("cursos"); return; }
        abrirCurso(k, i + d);
      });
    });
    $("#cerrar").addEventListener("click", function () { m.classList.remove("on"); if (estado.tab === "cursos") ir("cursos"); });
    m.classList.add("on"); b.scrollTop = 0;
  }

  /* ---------------------------------------------------------------- gráficos: velas japonesas o línea */
  function explicarVela(fecha, o, h, l, c, prev) {
    /* texto al pasar el mouse sobre una vela (modos inicial e intermedio) */
    var sube = c >= o, cuerpo = Math.abs(c - o), rango = (h - l) || 1, var1 = prev ? (c / prev - 1) * 100 : null;
    var forma = cuerpo / rango < 0.15 ? "Cuerpo muy chico (indecisión): abrió y cerró casi al mismo precio; compradores y vendedores quedaron parejos."
      : (sube ? (h - c) / rango > 0.5 ? "Mecha superior larga: llegó a subir mucho pero lo devolvieron antes del cierre (presión vendedora arriba)." : "Cuerpo verde amplio: los compradores dominaron la sesión."
        : (c - l) / rango > 0.5 ? "Mecha inferior larga: llegó a caer mucho pero se recuperó antes del cierre (presión compradora abajo)." : "Cuerpo rojo amplio: los vendedores dominaron la sesión.");
    return (fecha ? fecha + " · " : "") + (sube ? "Vela VERDE: el precio subió en la sesión" : "Vela ROJA: el precio bajó en la sesión") + "\n" +
      "Apertura " + num(o, 4) + " · Máximo " + num(h, 4) + " · Mínimo " + num(l, 4) + " · Cierre " + num(c, 4) + (var1 != null ? " (" + (var1 >= 0 ? "+" : "") + num(var1, 2) + " % contra el cierre anterior)" : "") + "\n" +
      "Cómo se lee: el cuerpo (rectángulo) va de la apertura al cierre; las líneas finas (mechas) marcan el máximo y el mínimo de la sesión.\n" + forma;
  }
  function niveles(f) {
    if (AP || !f.precio) return null;
    var U = (f.metrica ? f.metrica.U : 2) / 100, p = f.precio, d = f.decision || {}, baja = d.sentido === "baja" && d.origen !== "sin_ventaja", sube = d.sentido === "sube" && d.origen !== "sin_ventaja";
    var compra = baja ? p * (1 - U) : p, venta = baja ? compra * (1 + 2 * U) : p * (1 + U);
    return {compra: compra, venta: venta, stop: p * (1 - 2.5 * U), cuando: baja ? "esperar a que baje" : sube ? "comprar ahora" : "sin dirección: esperar a que baje", baja: baja, sube: sube};
  }
  function planCorto(f) {
    var nv = niveles(f); if (!nv) return "";
    return "<div class='plancorto'>🧭 <b>Plan sugerido:</b> " + esc(nv.cuando) + " · comprar ≈ <b class='ok'>" + num(nv.compra, 4) + "</b> · vender ≈ <b class='aviso'>" + num(nv.venta, 4) + "</b> · pérdida máx. ≈ <b class='mal'>" + num(nv.stop, 4) + "</b></div>";
  }
  function grafico(g, f, alto) {
    var c = (g && g.cierres) || []; if (c.length < 2) return "";
    var velas = (g.velas || []).length === c.length ? g.velas : null;
    var W = 320, H = alto || 120, pad = 6, U = f.metrica ? f.metrica.U / 100 : 0.02, Hs = f.metrica ? f.metrica.H : 5;
    var corte = g.corte != null ? g.corte : c.length - 1, base = c[corte];
    var extra = g.corte != null ? 0 : Math.round(c.length * 0.18);
    var vals = c.concat([base * (1 - U * 1.3), base * (1 + U * 1.3)]);
    var nv = g.corte == null ? niveles(f) : null; if (nv) vals.push(nv.compra, nv.venta, nv.stop);
    if (velas) velas.forEach(function (v) { if (v) { if (v[1] != null) vals.push(v[1]); if (v[2] != null) vals.push(v[2]); } });
    var n = c.length + extra, lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var vd = f.variables || {};
    function X(i) { return pad + (W - 2 * pad) * i / (n - 1); }
    function Y(p) { return H - pad - (H - 2 * pad) * (p - lo) / ((hi - lo) || 1); }
    var s = "<svg class='g' viewBox='0 0 " + W + " " + H + "' role='img' aria-label='" + (velas ? "Gráfico de velas" : "Gráfico de cierres") + "'>";
    s += "<rect x='" + X(corte) + "' y='" + Y(base * (1 + U)) + "' width='" + (X(Math.min(n - 1, corte + (g.corte != null ? Hs : extra))) - X(corte)) + "' height='" + (Y(base * (1 - U)) - Y(base * (1 + U))) + "' fill='rgba(255,255,255,.05)'/>";
    [1 + U, 1 - U].forEach(function (k) { s += "<line x1='" + X(corte) + "' x2='" + X(n - 1) + "' y1='" + Y(base * k) + "' y2='" + Y(base * k) + "' stroke='rgba(255,255,255,.35)' stroke-dasharray='3 3'/>"; });
    if (velas) {
      var w = Math.max(1.2, (W - 2 * pad) / n * 0.62);
      velas.forEach(function (v, i) {
        if (!v || v[0] == null) { return; }
        var o = v[0], h = v[1], l = v[2], cl = v[3] == null ? c[i] : v[3], col = cl >= o ? "var(--ok)" : "var(--mal)", x = X(i);
        if (estado.modo !== "profesional") s += "<g class='vela'><title>" + esc(explicarVela(g.fechas && g.fechas[i], o, h, l, cl, i > 0 ? c[i - 1] : null)) + "</title>" +
          "<rect x='" + (x - Math.max(w, 4) / 2).toFixed(1) + "' y='" + pad + "' width='" + Math.max(w, 4).toFixed(1) + "' height='" + (H - 2 * pad) + "' fill='transparent'/>";
        s += "<line x1='" + x.toFixed(1) + "' x2='" + x.toFixed(1) + "' y1='" + Y(h).toFixed(1) + "' y2='" + Y(l).toFixed(1) + "' stroke='" + col + "' stroke-width='1'/>";
        var y1 = Y(Math.max(o, cl)), y2 = Y(Math.min(o, cl));
        s += "<rect x='" + (x - w / 2).toFixed(1) + "' y='" + y1.toFixed(1) + "' width='" + w.toFixed(1) + "' height='" + Math.max(0.8, y2 - y1).toFixed(1) + "' fill='" + col + "'/>";
        if (estado.modo !== "profesional") s += "</g>";
      });
    } else {
      s += "<path d='" + c.map(function (p, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p).toFixed(1); }).join(" ") + "' fill='none' stroke='var(--acento)' stroke-width='1.8'/>";
    }
    s += "<line x1='" + X(corte) + "' x2='" + X(corte) + "' y1='" + pad + "' y2='" + (H - pad) + "' stroke='rgba(255,255,255,.4)'/>";
    if (nv) [[nv.compra, "COMPRAR " + num(nv.compra, 4), "#4caf50"], [nv.venta, "VENDER " + num(nv.venta, 4), "#ffb74d"], [nv.stop, "PÉRDIDA MÁX. " + num(nv.stop, 4), "#ef5350"]].forEach(function (z) {
      s += "<g class='nivel'><title>" + esc(z[1] + " (sugerido por el Modo Piloto; lo ajustás vos)") + "</title><line x1='" + pad + "' x2='" + (W - pad) + "' y1='" + Y(z[0]).toFixed(1) + "' y2='" + Y(z[0]).toFixed(1) + "' stroke='" + z[2] + "' stroke-width='1.2' stroke-dasharray='6 3'/>" +
        "<text x='" + (pad + 2) + "' y='" + (Y(z[0]) - 2).toFixed(1) + "' fill='" + z[2] + "' font-size='8' font-weight='700'>" + esc(z[1]) + "</text></g>";
    });
    if (g.corte == null) {
      var dv = efv(f, "D"), mv = efv(f, "M"), tv = efv(f, "T");
      var xt = tv ? X(corte + extra * ((tv[0] + tv[1]) / 2) / Hs) : X(n - 1);
      if (tv) s += "<rect x='" + X(corte + extra * (tv[0] - 0.5) / Hs) + "' y='" + pad + "' width='" + (extra * (tv[1] - tv[0] + 1) / Hs * (W - 2 * pad) / (n - 1)) + "' height='" + (H - 2 * pad) + "' fill='rgba(247,201,72,.13)'/>";
      if (mv != null) {
        (dv ? [dv] : [1, -1]).forEach(function (k) { s += "<circle cx='" + xt + "' cy='" + Y(base * (1 + k * mv / 100)) + "' r='4' fill='" + (k > 0 ? "var(--ok)" : "var(--mal)") + "'/>"; });
      } else if (dv) {
        s += "<path d='M" + X(corte) + " " + Y(base) + " L" + xt + " " + Y(base * (1 + dv * U)) + "' stroke='" + (dv > 0 ? "var(--ok)" : "var(--mal)") + "' stroke-width='2.4' fill='none'/>";
      }
    } else if (g.desenlace && g.desenlace[0]) {
      var k = corte + g.desenlace[0]; if (k < c.length) s += "<circle cx='" + X(k) + "' cy='" + Y(c[k]) + "' r='4.5' fill='var(--aviso)'/>";
    }
    return s + "</svg>" + (velas ? "" : (g.corte == null && !AP ? "<div class='nota'>Línea de cierres (esta fuente no trae velas para este activo).</div>" : ""));
  }
  function sub(f, v) { var s = (f.subalertas || []).filter(function (x) { return x.variable === v; }); return s.length ? s[s.length - 1] : null; }
  function efv(f, v) { var x = (f.variables || {})[v]; if (!x) return null; var s = sub(f, v); return s ? s.valor : (x.determinada ? x.valor : null); }
  function barrasApuesta(f) {
    var n = [f.local, "Empate", f.visita], s = "<div class='barras'>";
    for (var k = 0; k < 3; k++) {
      s += "<span>" + esc(n[k]).slice(0, 12) + "</span><div><div class='barra'><i style='width:" + (100 * f.qte.p[k]).toFixed(1) + "%'></i></div>" +
        (f.casa ? "<div class='barra casa'><i style='width:" + (100 * f.casa.p[k]).toFixed(1) + "%'></i></div>" : "") + "</div><span>" +
        pct(f.qte.p[k], 0) + (f.casa ? "<br><em class='nota'>" + pct(f.casa.p[k], 0) + "</em>" : "") + "</span>";
    }
    return s + "</div><div class='nota'>Barra de color: QTE (modelo propio) · gris: casa sin margen</div>";
  }

  /* ---------------------------------------------------------------- piezas: chips con color, porcentajes para decidir, variables desplegables */
  function colorD(f, v, val) {
    if (AP || v !== "D" || val == null) return "";
    return val > 0 ? " sube" : " baja";
  }
  function chips(f) {
    return "DMT".split("").map(function (v) {
      var x = f.variables[v], s = sub(f, v);
      if (x.determinada) return "<span class='chip det" + colorD(f, v, x.valor) + "' title='Determinada'>" + v + " · " + esc(x.texto) + (v === "D" && !AP ? (x.valor > 0 ? " ▲" : " ▼") : "") + "</span>";
      if (s) return "<span class='chip sub" + colorD(f, v, s.valor) + "' title='Resuelta por profundización (subalerta)'>" + v + " · " + esc(s.texto) + (v === "D" && !AP ? (s.valor > 0 ? " ▲" : " ▼") : "") + "</span>";
      if (x.estado === "emitida_sin_ventaja") return "<span class='chip emi' title='La fórmula emite pero no supera a su control'>" + v + " · sin ventaja</span>";
      return "<span class='chip no'>" + v + " · pendiente</span>";
    }).join("");
  }
  function decision(f) {
    /* porcentajes que ayudan a decidir: probabilidad del sentido, probabilidad de que el movimiento ocurra y acierto cuando ocurrió */
    if (AP) return "";
    var d = f.decision || {}, m = f.metrica || {};
    var out = "";
    if (d.sentido && (d.origen === "determinada" || d.origen === "subalerta")) {
      var baja = d.sentido === "baja";
      var fm = d.fuente_p === "fuera_de_muestra";
      var mov = "±" + num(m.U, 1) + " % en " + m.H + " sesiones";
      out += "<div class='dec " + (baja ? "baja" : "sube") + "'><div class='big'>" + (baja ? "▼ BAJA" : "▲ SUBE") +
        (d.p_sentido != null ? " · <b>" + pct(d.p_sentido, 0) + "</b> <small>de probabilidad de que el sentido sea " + (baja ? "a la baja" : "al alza") + "</small>" : "") + "</div>" +
        "<div class='nota'>" + (d.p_sentido == null ? "Dirección resuelta por profundización (sin porcentaje propio del estado actual)."
          : "<b>No es cuánto " + (baja ? "baja" : "sube") + " el precio.</b> Es la probabilidad de que, si el precio se mueve " + mov + ", lo haga " + (baja ? "hacia abajo" : "hacia arriba") + ". " +
            (fm ? "Medido fuera de muestra: acertó el sentido " + pct(d.p_sentido, 0) + " de las veces en " + num(d.casos_con_movimiento, 0) + " casos con movimiento (el control, que siempre elige el sentido más frecuente, acertó " + pct(d.control_si_hay_movimiento, 0) + ")."
              : "Medido en " + num(d.n_situacion, 0) + " situaciones parecidas a la de hoy.")) + "</div>" +
        (fm && d.p_situacion != null ? "<div class='nota'>Otra medición: en " + num(d.n_situacion, 0) + " situaciones parecidas a la de hoy, " + pct(d.p_situacion, 0) + " de los movimientos de " + mov + " fueron " + (baja ? "a la baja" : "al alza") + ".</div>" : "") +
        (d.subalerta ? "<div class='nota'>Resuelta por profundización: " + d.subalerta.aciertos + " aciertos vs " + d.subalerta.control + " del control en " + d.subalerta.n + " casos</div>" : "") + "</div>";
    } else if (d.sentido) {
      out += "<div class='dec neutro'><div class='big'>Dirección sin ventaja comprobada</div><div class='nota'>la fórmula apunta " + (d.sentido === "baja" ? "a la baja" : "al alza") + " (" + pct(d.p_sentido, 0) + ") pero todavía no superó a su control</div></div>";
    }
    if (f.p_movimiento != null) out += "<div class='lin'>Probabilidad de que el precio se mueva al menos ±" + num(m.U, 1) + " % en " + m.H + " sesiones (en cualquier sentido): <b>" + pct(f.p_movimiento, 0) + "</b></div>";
    return out;
  }
  function contexto(f) {
    /* brief: qué espera el motor, por qué (evidencia medida), contexto de mercado, qué lo haría fallar y cuándo se invalida */
    if (AP) return "";
    var d = f.decision || {}, m = f.metrica || {}, U = m.U, H = m.H, vD = (f.variables || {}).D || {}, e = vD.efectividad_historica || {}, ad = vD.admision || {};
    var c = ((f.grafico || {}).cierres || []), n = c.length, ult = n ? c[n - 1] : f.precio;
    function varN(k) { return n > k ? (ult / c[n - 1 - k] - 1) * 100 : null; }
    var v5 = varN(5), v20 = varN(20), r = f.riesgometro || {};
    var CL = {ACCION: "acción", ETF: "ETF", BONO: "bono / fondo de bonos", CRIPTO: "criptomoneda", INDICE: "índice", DIVISA: "divisa", MATERIA: "materia prima"};
    var sim = esc(f.simbolo), baja = d.sentido === "baja", det = d.origen === "determinada" || d.origen === "subalerta";
    var p = [];
    if (d.sentido && det) {
      p.push("<b>Qué esperamos.</b> QTE determinó que " + sim + " tiene más chances de <b class='" + (baja ? "mal" : "ok") + "'>" + (baja ? "bajar" : "subir") + "</b>: si en las próximas " + H + " sesiones el precio se mueve al menos ±" + num(U, 1) + " %, la probabilidad de que sea " + (baja ? "hacia abajo" : "hacia arriba") + " es " + pS(d.p_sentido) + ".");
      var ev = [];
      if (d.n_situacion) ev.push("el precio está hoy en un estado que se repitió " + num(d.n_situacion, 0) + " veces en su historia, y en esas ocasiones " + pct(d.p_situacion, 0) + " de los movimientos fueron " + (baja ? "a la baja" : "al alza"));
      if (e.con_movimiento) ev.push("medido fuera de muestra (sin mirar el futuro), cuando el precio se movió el motor acertó el sentido " + pct(e.tasa_si_hay_movimiento, 0) + " de las veces en " + num(e.con_movimiento, 0) + " casos, contra " + pct(e.control_si_hay_movimiento, 0) + " de un control que siempre elige el sentido más frecuente");
      if (ad.casos) ev.push("en sus últimos " + num(ad.casos, 0) + " casos la fórmula acertó " + ad.aciertos + " veces contra " + ad.control + " del control: por eso quedó habilitada (determinada)");
      if (d.subalerta) ev.push("la dirección se resolvió por profundización: " + d.subalerta.aciertos + " aciertos contra " + d.subalerta.control + " del control en " + d.subalerta.n + " casos");
      p.push("<b>Por qué lo creemos.</b> " + ev.map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); }).join(". ") + ".");
      var vent = (e.tasa_si_hay_movimiento != null && e.control_si_hay_movimiento != null) ? 100 * (e.tasa_si_hay_movimiento - e.control_si_hay_movimiento) : null;
      if (vent != null) p.push("<b>Qué tan fuerte es la señal.</b> La ventaja sobre el control es de " + num(vent, 1) + " puntos: " + (vent >= 8 ? "clara" : vent >= 3 ? "moderada" : "chica; tomala como una inclinación, no como una certeza") + "." +
        (f.p_movimiento != null ? " Además, la probabilidad de que el precio se mueva ±" + num(U, 1) + " % en " + H + " sesiones es " + pct(f.p_movimiento, 0) + (f.p_movimiento < 0.4 ? ": lo más probable es que se quede dentro de esa banda." : ".") : ""));
    } else if (d.sentido) {
      p.push("<b>Qué esperamos.</b> La fórmula de dirección apunta " + (baja ? "a la baja" : "al alza") + ", pero todavía no superó a su control en los casos previos: no hay una dirección determinada para " + sim + ". El motor la sigue investigando.");
    } else {
      p.push("<b>Qué esperamos.</b> Hoy el motor no ve una dirección para " + sim + " con ventaja comprobada. No se fuerza una predicción.");
    }
    p.push("<b>Contexto de mercado.</b> " + sim + " (" + esc(CL[f.clase] || f.clase || "activo") + ") cerró en " + num(f.precio, 4) + " " + esc(f.moneda || "") + " el " + esc(f.fecha_datos) + "." +
      (v5 != null ? " Últimas 5 sesiones: " + (v5 >= 0 ? "+" : "") + num(v5, 2) + " %." : "") + (v20 != null ? " Últimas 20 sesiones: " + (v20 >= 0 ? "+" : "") + num(v20, 2) + " %." : "") +
      (r.sigma20_pct != null ? " Oscilación diaria típica: " + num(r.sigma20_pct, 2) + " % (volatilidad " + (r.nivel === "alto" ? "alta" : r.nivel === "bajo" ? "baja" : "media") + " para su historia)." : ""));
    if (f.motor_vigente && f.motor_vigente.accion_5 && f.motor_vigente.accion_5 !== "SIN_DATOS") p.push("<b>Segunda opinión.</b> El motor vigente (m124) da P(sube en 5 sesiones) " + pct(f.motor_vigente.p_subir_5) + " frente a " + pct(f.motor_vigente.azar) + " del azar.");
    if ((f.fuerzas_contrarias || []).length) p.push("<b>Qué podría hacerlo fallar.</b> " + f.fuerzas_contrarias.map(esc).join(" "));
    if (d.sentido && det) p.push("<b>Cuándo deja de valer.</b> Si el precio cruza primero " + (baja ? "+" : "−") + num(U, 1) + " % (" + num(f.precio * (1 + (baja ? 1 : -1) * U / 100), 4) + "), la predicción falló; si pasan " + H + " sesiones sin cruzar ±" + num(U, 1) + " %, no hubo movimiento y se reevalúa. Los acontecimientos y noticias del activo todavía no están integrados en este producto.");
    return "<details class='contexto'><summary>📋 Contexto · por qué creemos que va a pasar <span class='nota'>(tocá para desplegar)</span></summary>" + p.map(function (x) { return "<p>" + x + "</p>"; }).join("") + "</details>";
  }
  function riesgo(f) {
    var r = f.riesgometro; if (!r) return "";
    var pos = {bajo: 15, medio: 50, alto: 85}[r.nivel]; if (pos == null) pos = 50;
    var t = "";
    if (r.sigma20_pct != null && !AP) t = " <em>· oscilación diaria típica " + num(r.sigma20_pct, 2) + " %</em>";
    if (r.incertidumbre != null) t += " <em>· incertidumbre " + pct(r.incertidumbre, 0) + "</em>";
    return "<div class='lin'>Volatilidad: <b>" + esc(r.nivel) + "</b>" + t + "</div><div class='medidor'><i style='left:" + pos + "%'></i></div>";
  }
  function tablaVars(f) {
    return "<table class='vars'><tr><th>Variable</th><th>Estado</th><th>Valor</th><th>Acierto histórico</th><th>Si hubo movimiento</th></tr>" + "DMT".split("").map(function (v) {
      var x = f.variables[v], e = x.efectividad_historica || {}, s = sub(f, v), val = s && !x.determinada ? s.valor : x.valor;
      var cls = (x.determinada || s) && v === "D" && !AP ? (val > 0 ? "ok" : "mal") : "";
      return "<tr><td>" + VAR[v] + "</td><td>" + (x.determinada ? "<b class='ok'>determinada</b>" : s ? "<b style='color:var(--sub)'>subalerta nivel " + s.nivel + "</b>" : x.estado === "emitida_sin_ventaja" ? "sin ventaja" : "sin emisión") + "</td><td class='" + cls + "'><b>" +
        esc(s && !x.determinada ? s.texto : (x.texto || "—")) + "</b></td><td>" + (e.determinadas ? pct(e.tasa, 0) + " <em class='nota'>vs " + pct(e.tasa_control, 0) + "</em>" : "—") + "</td><td>" +
        (e.tasa_si_hay_movimiento != null ? pct(e.tasa_si_hay_movimiento, 0) + " <em class='nota'>vs " + pct(e.control_si_hay_movimiento, 0) + "</em>" : "—") + "</td></tr>"; }).join("") + "</table>" +
      (AP ? "" : "<p class='nota'>«Acierto histórico» cuenta como error los casos en los que el precio no llegó a moverse ±" + num((f.metrica || {}).U, 1) + " %; «si hubo movimiento» mide sólo los casos en que se movió.</p>");
  }
  function recomendacion(f) {
    if (f.motor_vigente && f.motor_vigente.accion_5 !== "SIN_DATOS") return "<div class='rec'>Recomendación automática (motor vigente, 5 sesiones): " + esc(f.motor_vigente.accion_5) + " — tu decisión es independiente.</div>";
    if (AP) return "<div class='rec'>Situación frente a la casa: <span class='sit " + f.situacion + "'>" + ({A: "🟢 COINCIDE", B: "🟡 DUDA", C: "🔴 DISCREPA"}[f.situacion] || "sin cuotas") + "</span></div>";
    return "";
  }
  function tarjeta(f) {
    var d = f.decision || {}, c = el("article", {class: "card" + (d.sentido === "baja" && d.origen !== "sin_ventaja" ? " cbaja" : d.sentido === "sube" && d.origen !== "sin_ventaja" ? " csube" : "")});
    var cab = AP ? "<div class='t'><b>" + esc(f.local) + " – " + esc(f.visita) + "</b><span class='precio'>" + esc(f.fecha) + " " + esc(f.hora || "") + "</span></div><div class='precio'>" + esc(f.liga) + "</div>"
      : "<div class='t'><b>" + esc(f.simbolo) + "</b><span class='precio'>" + num(f.precio, 4) + " " + esc(f.moneda || "") + " · " + esc(f.fecha_datos) + "</span></div><div class='precio'>" + esc(f.nombre) + (f.estudio_a_pedido ? " · <span class='chip sub'>estudio a pedido</span>" : "") + "</div>";
    c.innerHTML = cab + "<div>" + chips(f) + "</div>" + (AP ? barrasApuesta(f) : grafico(f.grafico, f)) + (AP ? "" : planCorto(f) + "<div class='acciones accesos'><button data-a='contexto'>📋 Contexto: por qué</button><button class='piloto-b' data-a='piloto'>🧭 Modo Piloto</button></div>") + decision(f) + riesgo(f) + recomendacion(f) +
      "<details class='desp'><summary>Ver variables</summary>" + tablaVars(f) + "</details>" +
      "<div class='acciones'><button class='p" + (!AP && (f.decision || {}).sentido === "sube" ? " sug" : "") + "' data-a='comprar'>" + (AP ? "Participar (virtual)" : "Comprar") + "</button>" +
        (AP ? "" : "<button class='vend" + ((f.decision || {}).sentido === "baja" ? " sug" : "") + "' data-a='vender'>Vender</button>") + "<button data-a='observar'>Observar</button><button data-a='ver'>Abrir y conversar</button><button data-a='pdf' class='pdf-b'>📄 Ficha PDF</button>" + (AP ? "" : "<button class='op-b' data-a='op_comprar'>🏦 COMPRAR en mi plataforma</button><button class='op-b v' data-a='op_vender'>🏦 VENDER en mi plataforma</button>") + "</div>";
    c.querySelectorAll(".acciones button").forEach(function (b) { b.addEventListener("click", function () { accion(b.getAttribute("data-a"), f); }); });
    return c;
  }
  function accion(a, f, extra) {
    if (a === "ver") return abrir(f.id);
    if (a === "pdf") { if (window.QTE150_PDF) window.QTE150_PDF.alternar(f); return; }
    if (a === "op_comprar" || a === "op_vender") { if (window.QTE150_PLAT) window.QTE150_PLAT.orden(f, a === "op_comprar" ? "compra" : "venta"); return; }
    if (a === "contexto" || a === "piloto") { estado.abrirEn = a; return abrir(f.id); }
    if (a === "comprar") return comprar(f);
    if (a === "vender") return extra != null ? vender(extra, f) : venderNuevo(f);
    if (a === "notif") return notificar(f, extra);
    return api("decidir", {id: f.id, accion: a}).then(function () {
      toast({observar: "Agregado a Observados. Activá las notificaciones desde su ficha.", dejar_de_observar: "Quitado de Observados.", profundizar: "Pedido de profundización registrado: el caso pasa al frente de la cola.", avisar: "Aviso activado."}[a] || "Listo.");
      if (estado.ficha && estado.ficha.id === f.id && $("#modal").classList.contains("on")) abrir(f.id);
    }).catch(function (e) { toast("Error: " + e.message); });
  }
  function comprar(f) {
    /* formulario propio (sin window.prompt): monto y, en Apostando, la opción elegida por el cliente */
    var viejo = document.getElementById("formCompra"); if (viejo) viejo.remove();
    var caja = el("div", {class: "modal on", id: "formCompra"}), html;
    if (AP) {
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
      if (AP) { var r = caja.querySelector("input[name=opc]:checked"); cuerpo.opcion = r ? parseInt(r.value, 10) : 0; }
      if (estado.cliente) cuerpo.cliente = estado.cliente.n;
      api("decidir", cuerpo).then(function (r) { caja.remove(); toast("Operación virtual registrada. La ves en " + PESTANAS.wallet + "."); vigilar(); if ($("#modal").classList.contains("on") && estado.ficha && estado.ficha.id === f.id) abrir(f.id); if (estado.tab === "wallet") ir("wallet"); })
        .catch(function (e) { toast("Error: " + e.message); });
    });
  }
  function venderNuevo(f) {
    var viejo = document.getElementById("formCompra"); if (viejo) viejo.remove();
    var caja = el("div", {class: "modal on", id: "formCompra"});
    caja.innerHTML = "<div class='caja chica'><h3>Venta virtual · " + esc(f.simbolo) + "</h3><p class='nota'>No tenés este activo en tu wallet: se abre una <b>posición vendida simulada</b> a " + num(f.precio, 4) + " " + esc(f.moneda || "") +
      " (cierre del " + esc(f.fecha_datos) + "). Gana si el precio baja y pierde si sube. Sin dinero, sin apalancamiento y sin órdenes reales.</p>" +
      "<label>Monto en USD virtuales <input id='montoCompra' type='number' min='1' max='1000000' value='1000'></label>" +
      "<div class='acciones'><button class='vend' data-c='ok'>Registrar venta virtual</button><button data-c='no'>Cancelar</button></div></div>";
    document.body.appendChild(caja);
    caja.addEventListener("click", function (ev) {
      var c = ev.target.getAttribute("data-c"); if (!c && ev.target !== caja) return;
      if (c !== "ok") { caja.remove(); return; }
      var cuerpo = {id: f.id, accion: "vender", monto: parseFloat(String(document.getElementById("montoCompra").value).replace(",", "."))};
      if (estado.cliente) cuerpo.cliente = estado.cliente.n;
      api("decidir", cuerpo).then(function () { caja.remove(); toast("Venta virtual registrada. La ves en " + PESTANAS.wallet + "."); vigilar(); if ($("#modal").classList.contains("on") && estado.ficha && estado.ficha.id === f.id) abrir(f.id); if (estado.tab === "wallet") ir("wallet"); })
        .catch(function (e) { toast("Error: " + e.message); });
    });
  }
  function vender(n, f) {
    if (!confirm("¿Vender (virtual) " + (f.simbolo || "") + " al último cierre disponible?")) return;
    api("vender", {n: n}).then(function (r) {
      var d = r.detalle; toast("Venta virtual registrada" + (d ? ": " + num(d.resultado_pct, 2) + " % (" + num(d.resultado_usd) + " USD)" : "") + ".");
      if ($("#modal").classList.contains("on") && estado.ficha && estado.ficha.id === f.id) abrir(f.id);
      if (estado.tab === "wallet" || estado.tab === "alertas") ir(estado.tab);
    }).catch(function (e) { toast("Error: " + e.message); });
  }
  function notificar(f, activo) {
    if (activo && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
    return api("notificar", {id: f.id, activo: !!activo}).then(function () {
      toast(activo ? "Notificaciones activadas para " + (f.simbolo || f.id) + ". Te aviso cuando el motor vea que puede subir o bajar." : "Notificaciones desactivadas.");
      if (activo && PUSH_OK) estadoPush().then(function (st) { if (st.clave && !st.suscripto) activarPush().then(function () { toast("También te llegarán con la página cerrada."); }).catch(function () {}); }).catch(function () {});
      if ($("#modal").classList.contains("on")) abrir(f.id);
      vigilar();
    }).catch(function (e) { toast("Error: " + e.message); });
  }

  /* ---------------------------------------------------------------- alertas constantes: campana, notificaciones del navegador */
  var vistas = {};
  try { vistas = JSON.parse(localStorage.getItem("qte150_notif_" + V) || "{}"); } catch (e) { vistas = {}; }
  function vigilar() {
    return api("alertas").then(function (a) {
      estado.alertas = a; pintarCampana();
      if ("Notification" in window && Notification.permission === "granted") {
        a.alertas.filter(function (x) { return !x.leida && x.notificar && !vistas[x.n]; }).slice(0, 3).forEach(function (x) {
          try { new Notification(NOMBRES[V] + " · alerta", {body: x.texto.slice(0, 180), tag: "qte150-" + x.n}); } catch (e) { /* sin notificaciones */ }
          vistas[x.n] = 1;
        });
        try { localStorage.setItem("qte150_notif_" + V, JSON.stringify(vistas)); } catch (e) { /* nada */ }
      }
      return a;
    }).catch(function () {});
  }
  function pintarCampana() {
    var n = estado.alertas ? estado.alertas.sin_leer : 0;
    $("#nalertas").textContent = n ? n : "";
    document.querySelectorAll(".nalert").forEach(function (x) { x.textContent = n ? n : ""; });
  }
  /* avisos con la página cerrada (Web Push estándar, VAPID): el servidor solo conoce la dirección cifrada que da el navegador */
  var PUSH_OK = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  function b64u(s) { var p = "=".repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
  function registroSW() { return navigator.serviceWorker.register("../assets/qte150_sw.js", {scope: "../assets/"}); }
  function estadoPush() {
    if (!PUSH_OK) return Promise.resolve({soporte: false});
    return Promise.all([api("push/clave"), navigator.serviceWorker.getRegistration("../assets/").then(function (r) { return r ? r.pushManager.getSubscription() : null; })])
      .then(function (x) { return {soporte: true, clave: x[0].clave, dispositivos: x[0].dispositivos, suscripto: !!x[1], sub: x[1]}; });
  }
  function activarPush() {
    return api("push/clave").then(function (k) {
      if (!k.clave) throw new Error("los avisos con la página cerrada no están configurados en el servidor");
      return Notification.requestPermission().then(function (perm) {
        if (perm !== "granted") throw new Error("el navegador no dio permiso para notificaciones");
        return registroSW().then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
          return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64u(k.clave)}); });
        }).then(function (s) { var j = s.toJSON(); return api("push/suscribir", {endpoint: j.endpoint, keys: j.keys}); });
      });
    });
  }
  function desactivarPush(st) {
    return st.sub.unsubscribe().then(function () { return api("push/baja", {endpoint: st.sub.endpoint}); });
  }
  $("#campana").addEventListener("click", function () { if (MODOS[estado.modo].indexOf("alertas") >= 0) ir("alertas"); });
  VISTAS.alertas = function () {
    return api("alertas").then(function (a) {
      estado.alertas = a; pintarCampana();
      var c = $("#contenido"), perm = "Notification" in window ? Notification.permission : "no";
      c.innerHTML = "<h1>Alertas</h1><p class='nota'>" + esc(a.nota) + " Se recalculan con cada corrida diaria del motor; esta pantalla se actualiza sola cada minuto.</p>" +
        "<div class='resumen'><div class='kpi'><b>" + a.wallet + "</b><small>posiciones vigiladas en tu wallet</small></div><div class='kpi'><b>" + a.observados + "</b><small>observados vigilados</small></div>" +
        "<div class='kpi'><b class='mal'>" + a.alertas.filter(function (x) { return x.nivel === "alto"; }).length + "</b><small>alertas de nivel alto</small></div>" +
        "<div class='kpi'><small>Notificaciones del navegador: <span class='av'>" + ({granted: "activadas", denied: "bloqueadas (habilitalas en tu navegador)", "default": "sin activar", no: "no disponibles"}[perm]) + "</span></small>" +
        (perm === "default" ? "<div class='acciones'><button class='p' id='permNotif'>Activar notificaciones</button></div>" : "") + "</div></div>";
      var p = $("#permNotif"); if (p) p.addEventListener("click", function () { Notification.requestPermission().then(function () { ir("alertas"); }); });
      var caja = el("section", {class: "seccion push"}, "<header><h2>🔔 Avisos con la página cerrada</h2></header><p class='nota'>Cargando…</p>");
      c.appendChild(caja);
      estadoPush().then(function (st) {
        if (!st.soporte) { caja.innerHTML = "<header><h2>🔔 Avisos con la página cerrada</h2></header><p class='nota'>Este navegador no admite avisos push. En iPhone funcionan si agregás esta página a la pantalla de inicio (Compartir → Agregar a inicio) y la abrís desde ahí.</p>"; return; }
        if (!st.clave) { caja.innerHTML = "<header><h2>🔔 Avisos con la página cerrada</h2></header><p class='nota'>No configurados en este servidor.</p>"; return; }
        caja.innerHTML = "<header><h2>🔔 Avisos con la página cerrada</h2><span class='nota'>" + (st.dispositivos || 0) + " dispositivo(s) activos en tu usuario</span></header>" +
          "<p class='nota'>Te llegan como notificación del sistema aunque cierres la página: riesgo de baja en tu wallet y movimientos posibles de los observados con aviso activado. El motor los revisa cada 10 minutos y cada aviso se manda una sola vez.</p>" +
          "<div class='acciones'>" + (st.suscripto ? "<b class='ok'>Activados en este dispositivo.</b> <button id='pushPrueba' class='p'>Enviar aviso de prueba</button><button id='pushNo'>Desactivar en este dispositivo</button>"
            : "<button id='pushSi' class='p'>Activar avisos en este dispositivo</button>") + "</div><p id='pushEstado' class='nota'></p>";
        var e = $("#pushEstado");
        var si = $("#pushSi"); if (si) si.addEventListener("click", function () { e.textContent = "Activando…"; activarPush().then(function () { toast("Avisos activados en este dispositivo."); ir("alertas"); }).catch(function (er) { e.textContent = "No se pudo: " + er.message; }); });
        var no = $("#pushNo"); if (no) no.addEventListener("click", function () { desactivarPush(st).then(function () { toast("Avisos desactivados en este dispositivo."); ir("alertas"); }); });
        var pr = $("#pushPrueba"); if (pr) pr.addEventListener("click", function () { e.textContent = "Enviando…"; api("push/prueba", {}).then(function (x) { e.textContent = "Enviado. Debería llegarte en unos segundos" + (x.alertas_encoladas ? " (más " + x.alertas_encoladas + " alertas pendientes)." : "."); }).catch(function (er) { e.textContent = "Error: " + er.message; }); });
      }).catch(function () { caja.innerHTML = "<p class='nota'>No se pudo consultar el estado de los avisos.</p>"; });
      if (!a.alertas.length) {
        c.appendChild(el("section", {class: "seccion"}, "<p class='vacio'>Sin alertas por ahora. " + (a.wallet ? "" : "Agregá activos a tu wallet (podés cargar una wallet de ejemplo) ") + (a.observados ? "" : "u observá activos para recibir avisos de suba o baja.") + "</p>"));
        return;
      }
      var grupos = [["wallet", "Tu wallet: riesgo de baja"], ["obs", "Tus observados: pueden subir o bajar"]];
      grupos.forEach(function (gp) {
        var ord = {alto: 0, medio: 1, info: 2}, lst = a.alertas.filter(function (x) { return x.tipo.indexOf(gp[0]) === 0; }).sort(function (p, q) { return (ord[p.nivel] - ord[q.nivel]) || (q.n - p.n); }), sec = el("section", {class: "seccion"});
        sec.innerHTML = "<header><h2>" + gp[1] + "</h2><span class='nota'>" + lst.length + " alertas</span></header>" + (lst.length ? "" : "<p class='vacio'>Nada por ahora.</p>");
        lst.forEach(function (x) {
          var it = el("div", {class: "alerta " + x.nivel + (x.leida ? "" : " nueva") + (x.tipo.indexOf("sube") > 0 ? " sube" : "")});
          it.innerHTML = "<div><b>" + ({alto: "⚠ Alta", medio: "● Media", info: "ℹ Info"}[x.nivel] || x.nivel) + "</b> <span class='nota'>" + esc(x.fecha_datos) + (x.leida ? "" : " · nueva") + "</span></div><div>" + esc(x.texto) + "</div>" +
            "<div class='acciones'><button data-x='ver'>Abrir ficha</button>" + (x.tipo.indexOf("wallet") === 0 ? "<button data-x='wallet'>Ir a mi wallet</button>" : "") + "</div>";
          it.querySelector("[data-x=ver]").addEventListener("click", function () { abrir(x.id); });
          var w = it.querySelector("[data-x=wallet]"); if (w) w.addEventListener("click", function () { ir("wallet"); });
          sec.appendChild(it);
        });
        c.appendChild(sec);
      });
      api("alertas_leidas", {}).then(function () { if (estado.alertas) { estado.alertas.sin_leer = 0; pintarCampana(); } });
    });
  };

  /* ---------------------------------------------------------------- vistas */
  VISTAS.vigentes = function () {
    return api("tablero").then(function (t) {
      estado.tablero = t; var c = $("#contenido"); c.innerHTML = "";
      $("#metaMotor").textContent = "Motor " + t.version_motor + " · datos al " + t.fecha_datos;
      c.appendChild(el("div", null, "<h1>Detecciones vigentes</h1><p class='nota'>" + esc(t.nota) + " Una variable está <b>determinada</b> cuando su fórmula emite y, en al menos 30 casos previos, acertó más que su control (walk-forward, solo con datos pasados). " +
        (AP ? "" : "<span class='ok'>▲ verde = sube</span> · <span class='mal'>▼ rojo = baja</span>.") + "</p>"));
      var r = el("div", {class: "resumen"});
      r.innerHTML = "<div class='kpi'><b>" + num(t.total_entidades, 0) + "</b><small>" + (AP ? "partidos analizados" : "activos analizados") + "</small></div>" +
        COMBOS.map(function (k) { return "<div class='kpi'><b>" + t.combinaciones[k].total + "</b><small>" + k + "</small></div>"; }).join("") +
        "<div class='kpi'><b>" + t.sin_determinacion + "</b><small>en investigación</small></div>";
      c.appendChild(r);
      if (t.emision_original) c.appendChild(el("details", {class: "nota desp"}, "<summary>Emisión original y subalertas</summary>" + esc(t.emision_original.nota) + " Emisión original: " + COMBOS.map(function (k) { return k + " " + t.emision_original.combinaciones[k]; }).join(" · ") + " · sin determinar " + t.emision_original.sin_determinacion + "." +
        (t.metrica ? " Métrica: primer cierre que cruza ±" + t.metrica.U + " % dentro de " + t.metrica.H + " sesiones." : "")));
      if (AP) {
        [["C", "🔴 DISCREPA · QTE considera que la casa puede estar valorando mal el partido"], ["B", "🟡 DUDA · QTE ve incertidumbre o diferencias relevantes"], ["A", "🟢 COINCIDE · QTE coincide con la casa"]].forEach(function (p) {
          var lst = (t.situaciones || {})[p[0]] || [], sec = el("section", {class: "seccion"});
          sec.innerHTML = "<header><h2>" + p[1] + "</h2><span class='nota'>" + lst.length + " partidos del fixture vigente</span></header>";
          var g = el("div", {class: "grid"});
          if (!lst.length) g.innerHTML = "<p class='vacio'>Ningún partido del fixture vigente está en esta situación.</p>";
          lst.forEach(function (f) { g.appendChild(tarjeta(f)); });
          sec.appendChild(g); c.appendChild(sec);
        });
      }
      COMBOS.forEach(function (k) {
        var s = t.combinaciones[k], sec = el("section", {class: "seccion"});
        sec.innerHTML = "<header><h2>" + k + " · " + TIT[k] + "</h2><span class='nota'>" + s.total + " vigentes</span></header>";
        var g = el("div", {class: "grid"});
        if (!s.destacados.length) g.innerHTML = "<p class='vacio'>Hoy el motor no determinó esta combinación en ningún " + (AP ? "partido" : "activo") + ". No se fuerza: los casos siguen en investigación.</p>";
        s.destacados.forEach(function (f) { g.appendChild(tarjeta(f)); });
        sec.appendChild(g); c.appendChild(sec);
      });
      if (t.excluidos_calidad && t.excluidos_calidad.n) c.appendChild(el("p", {class: "nota"}, "Excluidos por calidad de datos: " + t.excluidos_calidad.n + " (" + esc(t.excluidos_calidad.criterio) + ")."));
    });
  };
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
      "<details><summary class='nota'>Detalle por liga</summary><table><tr><th>Liga</th><th>Partidos</th><th>Favorito QTE</th><th>Favorito casa</th><th>Brier QTE</th><th>Brier casa</th></tr>" + filas + "</table></details>";
    return s;
  }
  VISTAS.historicos = historicos;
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
              "<div>" + Object.keys(x.det).map(function (v) { var val = x.det[v]; return "<span class='chip det" + (v === "D" ? (val > 0 ? " sube" : " baja") : "") + "'>" + v + " · " + esc(v === "D" ? (val > 0 ? "sube" : "baja") : v === "T" ? "sesión " + val[0] + "–" + val[1] : num(val, 2) + " %") + " ✓</span>"; }).join("") + "</div>" +
              "<div class='lin'><em>Desenlace real: " + (x.desenlace[1] > 0 ? "subió" : "bajó") + " " + num(x.desenlace[2], 2) + " % en la sesión " + x.desenlace[0] + "</em></div>";
          }
          g.appendChild(card);
        });
        sec.appendChild(g); c.appendChild(sec);
      });
    });
  }
  VISTAS.observados = function () {
    return api("observados").then(function (o) {
      var c = $("#contenido");
      c.innerHTML = "<h1>Observados</h1><p class='nota'>Tocá un activo observado para abrirlo, activar sus notificaciones y decidir vos cuándo comprar o vender.</p>";
      var mis = el("section", {class: "seccion"}, "<header><h2>Mis observados</h2><span class='nota'>" + o.mis_observados.length + " activos</span></header>");
      var g = el("div", {class: "grid"});
      if (!o.mis_observados.length) g.innerHTML = "<p class='vacio'>Todavía no observás ningún " + (AP ? "partido" : "activo") + ". Usá «Observar» en una tarjeta o buscá uno arriba.</p>";
      c.appendChild(mis); mis.appendChild(g);
      var pedidos = o.mis_observados.map(function (id) {
        return api("ficha?id=" + encodeURIComponent(id)).then(function (f) {
          var card = el("article", {class: "card clic", tabindex: "0", role: "button"}), d = f.decision || {};
          card.innerHTML = "<div class='t'><b>" + esc(AP ? f.local + " – " + f.visita : f.simbolo) + "</b><span class='precio'>" + (AP ? esc(f.fecha) : num(f.precio, 4) + " · " + esc(f.fecha_datos)) + "</span></div><div class='precio'>" + esc(AP ? f.liga : f.nombre) + "</div>" +
            "<div>" + chips(f) + "</div>" + (d.sentido && d.origen !== "sin_ventaja" ? "<div class='lin " + (d.sentido === "baja" ? "mal" : "ok") + "'><b>" + (d.sentido === "baja" ? "▼ puede bajar" : "▲ puede subir") + " · " + pS(d.p_sentido) + "</b></div>" : "") +
            "<div class='lin'>" + (f.notificar ? "🔔 <b class='ok'>notificaciones activadas</b>" : "🔕 <span class='nota'>notificaciones desactivadas</span>") + "</div><div class='nota'>Tocá para abrir</div>";
          function abre() { abrir(f.id); }
          card.addEventListener("click", abre); card.addEventListener("keydown", function (e) { if (e.key === "Enter") abre(); });
          g.appendChild(card);
        }).catch(function () {});
      });
      return Promise.all(pedidos).then(function () {
        var t = "<table><tr><th>#</th><th>Caso</th><th>Faltan</th><th>Pedidos</th><th>Niveles</th><th>Subalertas</th><th></th></tr>";
        o.cola.slice(0, 30).forEach(function (x) {
          t += "<tr class='clic' data-id='" + esc(x.id) + "'><td>" + x.prioridad + "</td><td><b>" + esc(x.simbolo) + "</b>" + (x.mio ? " <span class='chip det'>mío</span>" : "") + "<br><span class='nota'>" + esc(x.nombre) + "</span></td><td>" + (x.faltan.join(", ") || "—") + "</td><td>" + x.solicitudes + "</td><td>" + (x.niveles_investigados.join(", ") || "pendiente") + "</td><td>" +
            (x.subalertas.map(function (s) { return "<span class='chip sub'>" + s.variable + " · " + esc(s.texto) + "</span>"; }).join("") || "—") + "</td><td><button>Abrir</button></td></tr>";
        });
        var sec = el("details", {class: "seccion desp"}, "<summary><b>Investigación automática</b> <span class='nota'>· " + o.en_cola + " casos incompletos en cola · " + esc(o.nota) + "</span></summary>" + t + "</table>");
        c.appendChild(sec);
        sec.querySelectorAll("tr.clic").forEach(function (r) { r.addEventListener("click", function () { abrir(r.getAttribute("data-id")); }); });
      });
    });
  };
  VISTAS.wallet = function () {
    var q = estado.cliente ? "?cliente=" + estado.cliente.n : "";
    return api("cartera" + q).then(function (k) {
      var c = $("#contenido"), ab = k.operaciones.filter(function (x) { return x.estado === "abierta"; }), ce = k.operaciones.filter(function (x) { return x.estado !== "abierta"; });
      c.innerHTML = "<h1>" + (AP ? "Mis participaciones" : "Mi wallet") + (estado.cliente ? " · cliente " + esc(estado.cliente.nombre) : "") + "</h1><p class='nota'>Operaciones exclusivamente virtuales: sin dinero, órdenes ni apuestas reales. " +
        (AP ? "" : "Cada posición muestra qué ve hoy el motor; si ve <b class='mal'>baja</b>, te avisa en Alertas.") + "</p>" +
        (estado.cliente ? "<div class='acciones'><button id='volverCli'>← Volver a clientes</button></div>" : "");
      var vc = $("#volverCli"); if (vc) vc.addEventListener("click", function () { estado.cliente = null; ir("clientes"); });
      if (!AP) c.appendChild(el("div", {class: "resumen"}, "<div class='kpi'><b>" + k.resumen.abiertas + "</b><small>posiciones abiertas</small></div><div class='kpi'><b>" + num(k.resumen.invertido) + "</b><small>USD virtuales invertidos</small></div>" +
        "<div class='kpi'><b class='" + (k.resumen.resultado_abiertas_usd >= 0 ? "ok" : "mal") + "'>" + num(k.resumen.resultado_abiertas_usd) + "</b><small>resultado abierto (USD)</small></div><div class='kpi'><b class='" + (k.resumen.resultado_cerradas_usd >= 0 ? "ok" : "mal") + "'>" + num(k.resumen.resultado_cerradas_usd) + "</b><small>resultado de ventas (USD)</small></div>"));
      if (!AP) {
        var bar = el("div", {class: "acciones"}, "<button class='p' id='ejemplo'>Agregar activos de ejemplo (simulado)</button><span class='nota'>Para agregar uno puntual, buscalo arriba y tocá «Comprar (virtual)».</span>");
        c.appendChild(bar);
        $("#ejemplo").addEventListener("click", function () {
          api("wallet_ejemplo", estado.cliente ? {cliente: estado.cliente.n} : {}).then(function (r) { toast("Agregados (simulado): " + r.agregados.join(", ")); vigilar(); ir("wallet"); }).catch(function (e) { toast("Error: " + e.message); });
        });
      }
      var t = "<table><tr><th>Activo</th><th>Monto</th><th>" + (AP ? "Opción · cuota" : "Entrada → actual") + "</th><th>Resultado</th>" + (AP ? "" : "<th>Qué ve hoy el motor</th>") + "<th></th></tr>" + ab.map(function (x) {
        var d = x.decision || {};
        return "<tr><td><b>" + esc(x.simbolo) + "</b><br><span class='nota'>" + esc(x.nombre || "") + (x.origen === "ejemplo" ? " · ejemplo" : "") + "</span></td><td>" + num(x.monto) + "</td><td>" + (AP ? esc(x.opcion) + " · " + num(x.cuota) : num(x.precio_entrada, 4) + " → " + num(x.precio_actual, 4)) + "</td><td>" +
          (AP ? esc(x.resultado) : "<b class='" + ((x.resultado_pct || 0) >= 0 ? "ok" : "mal") + "'>" + num(x.resultado_pct, 2) + " % (" + num(x.resultado_usd) + " USD)</b>") + "</td>" +
          (AP ? "" : "<td>" + (d.sentido ? "<b class='" + (d.sentido === "baja" ? "mal" : "ok") + "'>" + (d.sentido === "baja" ? "▼ baja " : "▲ sube ") + pS(d.p_sentido) + "</b>" + (d.origen === "sin_ventaja" ? " <span class='nota'>(sin ventaja)</span>" : "") : "<span class='nota'>sin dirección determinada</span>") + "</td>") +
          "<td><button class='vender' data-n='" + x.n + "'>Vender</button> <button class='ver' data-id='" + esc(x.id) + "'>Abrir</button></td></tr>"; }).join("") + "</table>";
      c.appendChild(el("section", {class: "seccion"}, "<header><h2>Posiciones abiertas</h2></header>" + (ab.length ? t : "<p class='vacio'>No tenés posiciones abiertas.</p>")));
      if (ce.length) c.appendChild(el("details", {class: "seccion desp"}, "<summary><b>Vendidas / cerradas</b> <span class='nota'>· " + ce.length + "</span></summary><table><tr><th>Activo</th><th>Monto</th><th>Entrada → salida</th><th>Resultado</th></tr>" + ce.map(function (x) {
        return "<tr><td>" + esc(x.simbolo) + "</td><td>" + num(x.monto) + "</td><td>" + (AP ? "—" : num(x.precio_entrada, 4) + " → " + num(x.precio_salida, 4) + " (" + esc(x.fecha_actual) + ")") + "</td><td><b class='" + ((x.resultado_pct || 0) >= 0 ? "ok" : "mal") + "'>" + (AP ? "cerrada" : num(x.resultado_pct, 2) + " % (" + num(x.resultado_usd) + " USD)") + "</b></td></tr>"; }).join("") + "</table>"));
      c.querySelectorAll("button.vender").forEach(function (b) { b.addEventListener("click", function () { var x = ab.filter(function (o) { return o.n === +b.getAttribute("data-n"); })[0]; vender(x.n, x); }); });
      c.querySelectorAll("button.ver").forEach(function (b) { b.addEventListener("click", function () { abrir(b.getAttribute("data-id")); }); });
      if (k.avisos.length) c.appendChild(el("section", {class: "seccion"}, "<header><h3>Avisos de profundización</h3></header><ul class='ev'>" + k.avisos.map(function (a) { return "<li>" + esc(a.id) + ": " + (a.entregado ? "<b class='ok'>" + esc(a.texto) + "</b>" : "pendiente (pedido " + esc(a.pedido) + ")") + "</li>"; }).join("") + "</ul>"));
    });
  };
  VISTAS.recomendacion = function () {
    var c = $("#contenido");
    c.innerHTML = "<h1>Recomendación por objetivo</h1><p class='nota'>Contale a QTE cuánto tenés, cuánto querés ganar y en cuántas sesiones. El motor analiza con la historia real de precios qué probabilidad hubo de lograrlo con los activos que hoy ve al alza, y qué conviene vender de tu wallet si ve baja. " +
      "<b>Es análisis matemático, no asesoramiento ni promesa. La decisión es tuya. Todo es virtual.</b></p>" +
      "<form id='frec' class='seccion formrec'><label>Capital disponible (USD)<input id='rcap' type='number' min='100' max='10000000' value='10000' required></label>" +
      "<label>Ganancia que buscás (USD)<input id='robj' type='number' min='1' value='300' required></label><label>Plazo (sesiones de mercado, hasta 60)<input id='rdias' type='number' min='1' max='60' value='10' required></label>" +
      "<button class='p'>Analizar</button></form><div id='rres'></div>";
    $("#frec").addEventListener("submit", function (e) {
      e.preventDefault(); var r = $("#rres"); r.innerHTML = "<p class='nota'>Calculando con la historia real…</p>";
      api("recomendar", {capital: +$("#rcap").value, objetivo: +$("#robj").value, dias: +$("#rdias").value}).then(function (x) {
        var h = "";
        if (!x.posible) h += "<section class='seccion'><p>" + esc(x.mensaje) + "</p></section>";
        else {
          var k = x.canasta;
          h += "<section class='seccion'><header><h2>Probabilidad histórica de llegar a tu objetivo: <span class='" + (k.p_objetivo >= 0.5 ? "ok" : k.p_objetivo >= 0.3 ? "av" : "mal") + "'>" + pct(k.p_objetivo, 0) + "</span></h2></header>" +
            "<p>Buscás " + num(x.objetivo) + " USD sobre " + num(x.capital) + " (" + num(x.objetivo_pct, 2) + " %) en " + x.dias + " sesiones. En " + num(k.ventanas_historicas, 0) + " ventanas reales de " + x.dias + " sesiones, una canasta igual de estos activos rindió: " +
            "mediana <b>" + num(k.mediana_pct, 2) + " %</b> · caso malo (1 de cada 10) <b class='mal'>" + num(k.malo_10_pct, 2) + " %</b> · caso bueno (1 de cada 10) <b class='ok'>" + num(k.bueno_90_pct, 2) + " %</b>.</p>" +
            (k.p_objetivo < 0.3 ? "<p class='av'>Tu objetivo fue difícil de alcanzar en ese plazo: considerá un objetivo menor, un plazo mayor o no operar.</p>" : "") + "</section>";
          h += "<section class='seccion'><header><h2>Qué analizar para comprar</h2></header><table><tr><th>Activo</th><th>Monto sugerido</th><th>Prob. de suba</th><th>Prob. de movimiento</th><th>Logró tu % solo</th><th></th></tr>" + x.comprar.map(function (a) {
            return "<tr><td><b>" + esc(a.simbolo) + "</b><br><span class='nota'>" + esc(a.nombre) + "</span></td><td>" + num(a.monto) + " (" + num(a.peso_pct, 1) + " %)</td><td class='ok'>" + pct(a.p_sentido, 0) + "</td><td>" + pct(a.p_movimiento, 0) + "</td><td>" + pct(a.p_objetivo_individual, 0) + "</td><td><button class='ver' data-id='" + esc(a.id) + "'>Abrir</button></td></tr>"; }).join("") + "</table></section>";
        }
        h += "<section class='seccion'><header><h2>Qué analizar para vender de tu wallet</h2></header>" + (x.vender.length ? "<table><tr><th>Activo</th><th>Monto</th><th>Motivo</th><th></th></tr>" + x.vender.map(function (a) {
          return "<tr><td><b>" + esc(a.simbolo) + "</b></td><td>" + num(a.monto) + "</td><td class='mal'>" + esc(a.motivo) + " · " + pS(a.p_baja) + "</td><td><button class='vend' data-n='" + a.n + "'>Vender</button></td></tr>"; }).join("") + "</table>" : "<p class='vacio'>El motor no ve baja en tus posiciones abiertas (o tu wallet está vacía).</p>") + "</section>";
        h += "<p class='nota'>" + esc(x.nota || "") + " " + esc(x.alternativa || "") + "</p>";
        r.innerHTML = h;
        r.querySelectorAll("button.ver").forEach(function (b) { b.addEventListener("click", function () { abrir(b.getAttribute("data-id")); }); });
        r.querySelectorAll("button.vend").forEach(function (b) { b.addEventListener("click", function () { var a = x.vender.filter(function (o) { return o.n === +b.getAttribute("data-n"); })[0]; vender(a.n, a); }); });
      }).catch(function (e) { r.innerHTML = "<p class='mal'>Error: " + esc(e.message) + "</p>"; });
    });
    return Promise.resolve();
  };
  VISTAS.clientes = function () {
    return api("clientes").then(function (k) {
      var c = $("#contenido");
      c.innerHTML = "<h1>Clientes</h1><p class='nota'>Modo profesional para agentes: cada cliente tiene su wallet virtual y sus alertas. " + esc(k.nota) + "</p>" +
        "<form id='fcli' class='seccion formrec'><label>Nombre del cliente (ficticio)<input id='cnom' maxlength='40' required placeholder='Ej.: Cliente A'></label><label>Nota<input id='cnota' maxlength='120' placeholder='Perfil, objetivo…'></label><button class='p'>Agregar cliente</button></form>";
      var t = "<table><tr><th>Cliente</th><th>Posiciones</th><th>Invertido</th><th>Resultado</th><th>En riesgo de baja</th><th></th></tr>" + k.clientes.map(function (x) {
        return "<tr><td><b>" + esc(x.nombre) + "</b><br><span class='nota'>" + esc(x.nota) + "</span></td><td>" + x.posiciones + "</td><td>" + num(x.invertido) + "</td><td class='" + (x.resultado_usd >= 0 ? "ok" : "mal") + "'>" + num(x.resultado_usd) + "</td><td>" + (x.en_riesgo ? "<b class='mal'>" + x.en_riesgo + " ▼</b>" : "0") + "</td>" +
          "<td><button class='p wal' data-n='" + x.n + "'>Gestionar wallet</button></td></tr>"; }).join("") + "</table>";
      c.appendChild(el("section", {class: "seccion"}, k.clientes.length ? t : "<p class='vacio'>Todavía no cargaste clientes.</p>"));
      $("#fcli").addEventListener("submit", function (e) {
        e.preventDefault(); api("clientes", {nombre: $("#cnom").value, nota: $("#cnota").value}).then(function () { toast("Cliente agregado."); ir("clientes"); }).catch(function (er) { toast("Error: " + er.message); });
      });
      c.querySelectorAll("button.wal").forEach(function (b) { b.addEventListener("click", function () { estado.cliente = k.clientes.filter(function (x) { return x.n === +b.getAttribute("data-n"); })[0]; ir("wallet"); }); });
      if (k.clientes.length) c.appendChild(contratosEscrow(k.clientes));
    });
  };
  var EST_C = {pendiente_envio_workloom: "⏳ Pendiente de envío a WorkLoom", enviado_workloom: "📨 En WorkLoom: esperando la firma del cliente", firmado_fondos_en_escrow: "🔒 Firmado · fondos en escrow",
    liberado: "✅ Liberado", cancelado: "✖ Cancelado", cancelado_fondos_devueltos: "↩ Cancelado · fondos devueltos"};
  function contratosEscrow(clis) {
    var sec = el("section", {class: "seccion"}, "<header><h2>Contratos tokenizados con dinero en escrow · WorkLoom</h2></header><p class='nota'>Cargando…</p>");
    api("contratos").then(function (k) {
      sec.innerHTML = "<header><h2>Contratos tokenizados con dinero en escrow · WorkLoom</h2><span class='" + (k.workloom.conectado ? "ok" : "nota") + "'>" + (k.workloom.conectado ? "WorkLoom conectado" : "WorkLoom sin conectar") + "</span></header>" +
        "<p class='nota'>" + esc(k.workloom.nota) + " " + esc(k.aviso) + "</p>" +
        "<form id='fesc' class='formrec'><label>Cliente <select id='ecli'>" + clis.map(function (x) { return "<option value='" + x.n + "'>" + esc(x.nombre) + "</option>"; }).join("") + "</select></label>" +
        "<label>Monto en escrow (USD virtuales) <input id='emonto' type='number' min='1' max='1000000' value='10000'></label><label>Comisión del agente (%) <input id='ecom' type='number' min='0' max='50' step='0.5' value='10'></label>" +
        "<label>Plazo (días) <input id='edias' type='number' min='1' max='365' value='30'></label><label>Objetivo <input id='eobj' maxlength='200' placeholder='Ej.: crecer con riesgo bajo'></label><button class='p'>Crear contrato tokenizado</button></form>" +
        (k.contratos.length ? "<table><tr><th>Token</th><th>Cliente</th><th>Escrow</th><th>Comisión</th><th>Plazo</th><th>Estado</th><th></th></tr>" + k.contratos.map(function (x) {
          var cli = clis.filter(function (c) { return c.n === x.cliente; })[0];
          var acc = x.estado === "pendiente_envio_workloom" ? "<button data-n='" + x.n + "' data-c='firma_cliente_demo'>Firma del cliente (demo)</button><button data-n='" + x.n + "' data-c='cancelar'>Cancelar</button>"
            : x.estado === "firmado_fondos_en_escrow" ? "<button data-n='" + x.n + "' data-c='liberar' class='p'>Liberar escrow</button><button data-n='" + x.n + "' data-c='cancelar'>Cancelar y devolver</button>"
            : x.estado === "enviado_workloom" ? "<button data-n='" + x.n + "' data-c='cancelar'>Cancelar</button>" : "";
          return "<tr><td><b>" + esc(x.token) + "</b><br><span class='nota' title='" + esc(x.documento_sha256) + "'>sha256 " + esc(x.documento_sha256.slice(0, 12)) + "…</span></td><td>" + esc(cli ? cli.nombre : x.cliente) + "</td><td>" + num(x.monto, 2) + "</td><td>" + num(x.comision_pct, 1) + " %</td><td>" + x.dias + " días</td><td>" + esc(EST_C[x.estado] || x.estado) + "</td><td>" + acc + "</td></tr>";
        }).join("") + "</table>" : "<p class='vacio'>Todavía no hay contratos.</p>");
      $("#fesc").addEventListener("submit", function (e) {
        e.preventDefault();
        api("contratos", {cliente: +$("#ecli").value, monto: parseFloat($("#emonto").value), comision_pct: parseFloat($("#ecom").value), dias: parseInt($("#edias").value, 10), objetivo: $("#eobj").value})
          .then(function (r) { toast("Contrato " + r.token + " creado y sellado."); ir("clientes"); }).catch(function (er) { toast("Error: " + er.message); });
      });
      sec.querySelectorAll("button[data-c]").forEach(function (b) { b.addEventListener("click", function () {
        api("contratos/accion", {n: +b.getAttribute("data-n"), accion: b.getAttribute("data-c")}).then(function (r) { toast("Estado: " + (EST_C[r.estado] || r.estado)); ir("clientes"); }).catch(function (er) { toast("Error: " + er.message); });
      }); });
    }).catch(function (e) { sec.innerHTML = "<p class='mal'>Error: " + esc(e.message) + "</p>"; });
    return sec;
  }

  /* ---------------------------------------------------------------- buscador y estudio a pedido */
  $("#fbuscar").addEventListener("submit", function (e) {
    e.preventDefault(); var q = $("#ibuscar").value.trim(); if (!q) return;
    var c = $("#contenido"); document.querySelectorAll("#tabs button").forEach(function (b) { b.classList.remove("on"); });
    c.innerHTML = "<p class='nota'>Buscando…</p>";
    api("buscar?q=" + encodeURIComponent(q)).then(function (r) {
      c.innerHTML = "<h1>Resultados para «" + esc(q) + "»</h1>";
      if (r.resultados.length) {
        var t = "<table>" + r.resultados.map(function (x) { return "<tr class='clic' data-id='" + esc(x.id) + "'><td><b>" + esc(x.simbolo) + "</b></td><td>" + esc(x.nombre) + "</td><td>" + (x.combinacion ? "<span class='chip det'>" + x.combinacion + "</span>" : "<span class='nota'>sin determinación hoy</span>") + (x.estudio_a_pedido ? " <span class='chip sub'>estudio a pedido</span>" : "") + "</td><td><button>Ver evaluación</button></td></tr>"; }).join("") + "</table>";
        c.appendChild(el("section", {class: "seccion"}, t));
        c.querySelectorAll("tr.clic").forEach(function (x) { x.addEventListener("click", function () { abrir(x.getAttribute("data-id")); }); });
        if (r.resultados.length === 1) abrir(r.resultados[0].id);
      }
      if (r.excluido_por_calidad) c.appendChild(el("p", {class: "nota"}, "Este activo está en la base pero se excluyó por calidad de datos (precio menor a 1 o demasiadas sesiones sin movimiento)."));
      if (r.estudiable) {
        var s = el("section", {class: "seccion"}, "<h2>No lo tenemos todavía</h2><p>Podemos estudiarlo: QTE descarga su historia pública (Yahoo Finance) y lo pasa por el mismo motor. Escribí el símbolo exacto (por ejemplo <b>KO</b>, <b>MELI</b>, <b>ETH-USD</b>).</p><div class='acciones'><button class='p' id='estudiar'>Estudiar " + esc(q.toUpperCase()) + "</button></div><p id='estEstado' class='nota'></p>");
        c.appendChild(s);
        $("#estudiar").addEventListener("click", function () { estudiar(q.toUpperCase()); });
      } else if (!r.resultados.length) c.appendChild(el("p", {class: "vacio"}, AP ? "No hay partidos que coincidan en el fixture vigente." : "Sin coincidencias."));
    }).catch(function (er) { c.innerHTML = "<p class='mal'>Error: " + esc(er.message) + "</p>"; });
  });
  function estudiar(sim) {
    var e = $("#estEstado"); e.textContent = "Pedido enviado. Estudiando " + sim + "… (puede tardar un minuto)";
    api("estudiar", {simbolo: sim}).then(function (r) {
      if (r.estado === "simbolo_invalido") { e.textContent = "Símbolo inválido."; return; }
      if (r.estado === "limite_diario") { e.textContent = "Llegaste al límite de estudios a pedido por hoy."; return; }
      var vueltas = 0;
      (function esperar() {
        api("estudio?simbolo=" + encodeURIComponent(sim)).then(function (s) {
          if (s.estado === "listo") { e.innerHTML = "<b class='ok'>Listo.</b> Abriendo la evaluación…"; abrir(s.id); return; }
          if (s.estado === "error") { e.innerHTML = "<span class='mal'>No se pudo estudiar: " + esc(s.detalle) + "</span>"; return; }
          if (++vueltas > 60) { e.textContent = "Sigue en estudio; volvé a buscarlo en unos minutos."; return; }
          setTimeout(esperar, 4000);
        });
      })();
    }).catch(function (er) { e.textContent = "Error: " + er.message; });
  }

  /* ---------------------------------------------------------------- ficha y conversación */
  function abrir(id) {
    if (AP && window.AP150 && window.AP150.abrir) return window.AP150.abrir(id);
    api("ficha?id=" + encodeURIComponent(id)).then(function (f) {
      estado.ficha = f; var m = $("#modal"), b = $("#modalCuerpo");
      var fund = "";
      if (f.motor_vigente && f.motor_vigente.accion_5 !== "SIN_DATOS") { var mv = f.motor_vigente; fund += "<p class='lin'>Motor vigente (m124, 5 sesiones): P(sube) <b>" + pct(mv.p_subir_5) + "</b> vs azar " + pct(mv.azar) + " · recomendación <b>" + esc(mv.accion_5) + "</b></p>"; }
      if (f.explicacion) fund += "<p class='lin'>" + esc(f.explicacion) + "</p>";
      if (f.estudio_a_pedido) fund += "<p class='lin'>Estudio a pedido · " + esc(f.fuente) + ".</p>";
      var ev = (f.acontecimientos || []).map(function (e) { return "<li>" + esc(e.fecha) + " · " + (e.url ? "<a href='" + esc(e.url) + "' target='_blank' rel='noopener noreferrer'>" + esc(e.titulo) + "</a>" : esc(e.titulo)) + " <span class='nota'>(" + esc(e.fuente) + ")</span></li>"; }).join("");
      var fz = (f.fuerzas_contrarias || f.fuerzas || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
      var subs = (f.subalertas || []).map(function (s) { return "<li>" + esc(s.ts) + " · " + s.variable + " → " + esc(s.texto) + " (nivel " + s.nivel + ", " + esc(s.metodo) + ", " + s.aciertos + " vs " + s.control + " en " + s.n + ")</li>"; }).join("");
      var titulo = AP ? esc(f.local) + " – " + esc(f.visita) + " <span class='nota'>" + esc(f.liga) + " · " + esc(f.fecha) + "</span>" : esc(f.simbolo) + " <span class='nota'>" + esc(f.nombre) + " · " + num(f.precio, 4) + " " + esc(f.moneda || "") + " al " + esc(f.fecha_datos) + "</span>";
      var enW = f.en_wallet || [];
      var botones = "<button class='p" + (!AP && (f.decision || {}).sentido === "sube" ? " sug" : "") + "' data-a='comprar'>" + (AP ? "Participar (virtual)" : "Comprar (virtual)") + "</button>" +
        (!AP ? "<button class='vend" + ((f.decision || {}).sentido === "baja" ? " sug" : "") + "' data-a='vender'>" + (enW.length ? "Vender lo que tengo (virtual)" : "Vender (virtual)") + "</button>" : "") +
        (f.observado ? "<button data-a='dejar_de_observar'>Dejar de observar</button>" : "<button data-a='observar'>Observar</button>") +
        "<button data-a='profundizar'>Profundizar</button><button data-a='pdf' class='pdf-b'>📄 Ficha PDF</button>" + (AP ? "" : "<button class='piloto-b' data-a='irpiloto'>🧭 Modo Piloto</button>") + (AP ? "" : "<button class='op-b' data-a='op_comprar'>🏦 COMPRAR en mi plataforma</button><button class='op-b v' data-a='op_vender'>🏦 VENDER en mi plataforma</button>");
      var notif = "<label class='switch'><input type='checkbox' id='swNotif'" + (f.notificar ? " checked" : "") + "> <span>🔔 Notificarme cuando " + (AP ? "QTE resuelva este partido" : "pueda subir o bajar") + "</span></label>";
      b.innerHTML = "<button class='cerrar' id='cerrar'>Cerrar</button><h2>" + titulo + "</h2><div>" + chips(f) + "</div>" +
        "<div class='ctxpil'>" + contexto(f) + (AP ? "" : "<details class='contexto piloto' id='piloto'><summary>🧭 Modo Piloto · plan de acción conmigo <span class='nota'>(tocá para desplegar)</span></summary><div id='pilcuerpo'><p class='nota'>Cargando…</p></div></details>") + "</div>" +
        "<div class='dos'><div>" + (AP ? barrasApuesta(f) : grafico(f.grafico, f, 190) + planCorto(f)) + decision(f) + riesgo(f) + recomendacion(f) +
        "<div class='acciones'>" + botones + "</div>" + notif +
        "<details class='desp' open><summary>Variables D · M · T</summary>" + tablaVars(f) + "</details>" +
        "<details class='desp'><summary>Fundamentos y acontecimientos</summary>" + (fund || "") + (ev ? "<ul class='ev'>" + ev + "</ul>" : "<p class='nota'>Sin acontecimientos fechados en la ventana.</p>") + "</details>" +
        "<details class='desp'><summary>Fuerzas " + (AP ? "participantes" : "contrarias") + "</summary>" + (fz ? "<ul class='ev'>" + fz + "</ul>" : "<p class='nota'>—</p>") + "</details>" +
        "<details class='desp'><summary>Subalertas de este caso (" + (f.subalertas || []).length + ")</summary>" + (subs ? "<ul class='ev'>" + subs + "</ul>" : "<p class='nota'>Ninguna todavía.</p>") + "</details></div>" +
        "<div><h3>Conversar con QTE</h3><div class='chat' id='chat'></div><div class='preg'>" +
        ["¿Cuándo estimás que ocurrirá?", "¿Qué magnitud podría alcanzar?", "¿Por qué todavía desconocés la dirección?", "¿Qué fuerzas contrarias existen?", "¿Qué efectividad tuvo históricamente?", "¿Podés profundizar esta investigación?"]
          .concat(AP ? ["¿Por qué discrepás con la casa?"] : []).map(function (q) { return "<button>" + esc(q) + "</button>"; }).join("") +
        "</div><form class='escribir' id='fchat'><input id='ichat' maxlength='500' placeholder='Escribí tu pregunta…' aria-label='Pregunta para QTE'><button>Enviar</button></form></div></div>";
      var chat = $("#chat");
      (f.conversacion || []).forEach(function (x) { burbuja(x.pregunta, "yo"); burbuja(x.respuesta, "qte"); });
      if (!(f.conversacion || []).length) burbuja("Hola. Soy QTE. Te respondo con lo que mi motor calculó para este caso. Preguntame lo que quieras.", "qte");
      b.querySelectorAll(".preg button").forEach(function (x) { x.addEventListener("click", function () { preguntar(x.textContent); }); });
      $("#fchat").addEventListener("submit", function (e) { e.preventDefault(); var q = $("#ichat").value.trim(); if (q) { preguntar(q); $("#ichat").value = ""; } });
      b.querySelectorAll(".acciones button").forEach(function (x) { if (x.getAttribute("data-a") === "irpiloto") return x.addEventListener("click", function () { irSeccion("piloto", f); }); x.addEventListener("click", function () { accion(x.getAttribute("data-a"), f, x.getAttribute("data-a") === "vender" ? enW[0] : undefined); }); });
      $("#swNotif").addEventListener("change", function (e) { notificar(f, e.target.checked); });
      if (!AP) $("#piloto").addEventListener("toggle", function (e) { if (e.target.open) pilotoCargar(f); });
      $("#cerrar").addEventListener("click", function () { m.classList.remove("on"); });
      m.classList.add("on"); chat.scrollTop = chat.scrollHeight;
      if (estado.abrirEn) { irSeccion(estado.abrirEn, f); estado.abrirEn = null; }
    }).catch(function (e) { toast("Error: " + e.message); });
  }
  function irSeccion(cual, f) {
    var d = cual === "piloto" ? $("#piloto") : document.querySelector("#modal details.contexto:not(.piloto)");
    if (!d) return; d.open = true; if (cual === "piloto") pilotoCargar(f);
    setTimeout(function () { d.scrollIntoView({behavior: "smooth", block: "start"}); }, 60);
  }
  var EST_P = {esperando_compra: "⏳ Esperando tu precio de compra", comprado: "📈 Comprado · esperando tu precio de venta", cerrado: "✅ Cerrado", cancelado: "✖ Cancelado", reemplazado: "↺ Reemplazado"};
  function pilotoCargar(f) {
    var c = $("#pilcuerpo");
    api("piloto?id=" + encodeURIComponent(f.id)).then(function (k) {
      var L = k.lectura, sg = L.sugerido, act = k.planes.filter(function (x) { return x.estado === "esperando_compra" || x.estado === "comprado"; })[0];
      var paso = function (n, t, h) { return "<li class='" + (h ? "hecho" : "") + "'><b>Paso " + n + ".</b> " + t + "</li>"; };
      var h = "<p><b>Lectura del piloto.</b> " + esc(L.texto) + "</p>";
      if (L.p_baja_umbral != null) h += "<div class='kpis'><div><span>Prob. de baja ≥" + num(L.U, 1) + " % en " + L.H + " sesiones</span><b class='mal'>≈ " + pct(L.p_baja_umbral, 0) + "</b></div>" +
        "<div><span>Prob. de fuga (suba ≥" + num(L.U, 1) + " % sin bajar)</span><b class='ok'>≈ " + pct(L.p_fuga_suba, 0) + "</b></div>" +
        "<div><span>Prob. de que quede en la banda ±" + num(L.U, 1) + " %</span><b>≈ " + pct(1 - (L.p_movimiento || 0), 0) + "</b></div></div>";
      h += "<p class='nota'>" + esc(L.nota) + "</p>";
      if ((L.evaluacion || []).length) h += "<h4>1 · Evaluación de la situación</h4><dl class='evalp'>" + L.evaluacion.map(function (x) { return "<dt>" + esc(x.pregunta) + "</dt><dd>" + esc(x.respuesta) + "</dd>"; }).join("") + "</dl>";
      if (act) {
        var gs = act.gestion;
        h += "<h4>2 · Tu plan</h4><table class='comp'><tr><td>Precio actual</td><td><b>" + num(L.precio, 4) + "</b></td></tr><tr><td>Entrada deseada</td><td>" + num(act.precio_compra, 4) + "</td></tr><tr><td>Objetivo de venta</td><td>" + (act.precio_venta ? num(act.precio_venta, 4) : "—") +
          "</td></tr><tr><td>Capital asignado</td><td>" + num(act.monto, 0) + " USD virtuales</td></tr><tr><td>Horizonte</td><td>" + (act.horizonte || 30) + " días</td></tr><tr><td>Riesgo máximo aceptado</td><td>" + (act.stop ? num(act.stop, 4) : "—") +
          "</td></tr><tr><td>Riesgo de fuga (QTE)</td><td>" + (L.p_fuga_suba != null ? "≈ " + pct(L.p_fuga_suba, 0) : "sin medida") + "</td></tr><tr><td>Estado</td><td><b>" + esc(EST_P[act.estado]) + "</b></td></tr></table>" +
          (gs ? "<h4>4 · Gestión de la posición</h4><p>Compraste a " + num(gs.precio_entrada, 4) + ". Resultado: <b class='" + (gs.resultado_pct >= 0 ? "ok" : "mal") + "'>" + num(gs.resultado_pct, 2) + " % (" + num(gs.resultado_usd, 2) + " USD)</b>. " + esc(gs.sugerencia) + "</p>" : "") +
          "<h4>3 · Vigilancia</h4><p class='nota'>Te aviso cuando: se acerque o llegue a tu entrada, se profundice la caída, aparezca una recuperación anticipada (riesgo de perder la oportunidad), cambie la lectura del motor, se acerque o llegue a tu objetivo de venta, o toque tu pérdida máxima.</p><ol class='pasos'>" +
          paso(1, "Observar " + esc(f.simbolo) + " (activo).", true) +
          paso(2, "Comprar " + num(act.monto, 0) + " USD virtuales cuando llegue a <b>" + num(act.precio_compra, 4) + "</b> (hoy " + num(L.precio, 4) + "). Te aviso; vos confirmás.", act.estado !== "esperando_compra") +
          paso(3, act.precio_venta ? "Vender cuando llegue a <b>" + num(act.precio_venta, 4) + "</b>" + (act.stop ? " o si cae a tu pérdida máxima <b>" + num(act.stop, 4) + "</b>" : "") + ". Te aviso; vos confirmás." : "Sin precio de venta: te aviso si el motor pasa a BAJA.", act.estado === "cerrado") +
          "</ol><p>Estado: <b>" + esc(EST_P[act.estado]) + "</b></p><div class='acciones'>" +
          (act.estado === "esperando_compra" ? "<button class='p' data-pa='compre'>Ya quiero comprar (virtual, a " + num(L.precio, 4) + ")</button>" : "<button class='vend' data-pa='vendi'>Vender ahora (virtual, a " + num(L.precio, 4) + ")</button>") +
          "<button data-pa='cancelar'>Cancelar plan</button></div>";
      } else {
        h += "<h4>2 · Armemos el plan juntos</h4><ol class='pasos'>" +
          paso(1, "Pongo " + esc(f.simbolo) + " en observación.") +
          paso(2, "Vos elegís a cuánto querés comprar (te sugiero <b>" + num(sg.precio_compra, 4) + "</b>) y con cuánto. Cuando llegue, te aviso.") +
          paso(3, "Después de comprar, te aviso cuándo vender: en tu precio objetivo (sugerido <b>" + num(sg.precio_venta, 4) + "</b>) o en tu pérdida máxima (sugerido <b>" + num(sg.stop, 4) + "</b>).") +
          "</ol><form id='fpil' class='formrec'><label>Comprar a <input id='ppc' type='number' step='any' value='" + sg.precio_compra + "'></label>" +
          "<label>Monto (USD virtuales) <input id='pmo' type='number' min='1' value='1000'></label><label>Vender a <input id='ppv' type='number' step='any' value='" + sg.precio_venta + "'></label>" +
          "<label>Pérdida máxima <input id='pst' type='number' step='any' value='" + sg.stop + "'></label><label>Horizonte (días) <input id='phz' type='number' min='1' max='365' value='30'></label><button class='p'>Activar Piloto</button></form>" +
          "<p class='nota'>Los avisos llegan a Alertas y, si activaste las notificaciones, también con la página cerrada. El piloto no compra ni vende solo: cada paso lo confirmás vos.</p>";
      }
      var hist = k.planes.filter(function (x) { return x !== act; });
      if (hist.length) h += "<details><summary>Planes anteriores (" + hist.length + ")</summary><ul class='ev'>" + hist.map(function (x) { return "<li>" + esc(x.ts) + " · compra " + num(x.precio_compra, 4) + " · " + esc(EST_P[x.estado] || x.estado) + "</li>"; }).join("") + "</ul></details>";
      c.innerHTML = h;
      var fp = $("#fpil");
      if (fp) fp.addEventListener("submit", function (e) {
        e.preventDefault(); var pv = parseFloat($("#ppv").value), st = parseFloat($("#pst").value);
        api("piloto", {id: f.id, precio_compra: parseFloat($("#ppc").value), monto: parseFloat($("#pmo").value), precio_venta: isNaN(pv) ? null : pv, stop: isNaN(st) ? null : st, horizonte: parseInt($("#phz").value, 10) || 30})
          .then(function (r) { toast(r.nota); pilotoCargar(f); }).catch(function (er) { toast("Error: " + er.message); });
      });
      c.querySelectorAll("button[data-pa]").forEach(function (b) { b.addEventListener("click", function () {
        api("piloto/accion", {n: act.n, accion: b.getAttribute("data-pa")}).then(function (r) { toast(EST_P[r.estado] + (r.resultado_usd != null ? " · resultado " + num(r.resultado_usd, 2) + " USD" : "")); pilotoCargar(f); }).catch(function (er) { toast("Error: " + er.message); });
      }); });
    }).catch(function (e) { c.innerHTML = "<p class='mal'>Error: " + esc(e.message) + "</p>"; });
  }
  function burbuja(t, quien) { var c = $("#chat"); c.appendChild(el("div", {class: "msg " + quien}, esc(t))); c.scrollTop = c.scrollHeight; }
  function preguntar(q) {
    burbuja(q, "yo");
    api("conversar", {id: estado.ficha.id, mensaje: q}).then(function (r) { burbuja(r.respuesta, "qte"); if (r.accion) toast("Acción registrada: " + r.accion); })
      .catch(function (e) { burbuja("Error: " + e.message, "qte"); });
  }
  $("#modal").addEventListener("click", function (e) { if (e.target.id === "modal") $("#modal").classList.remove("on"); });

  document.title = NOMBRES[V] + " · QTE V150";
  window.QTE150 = {V: V, AP: AP, VISTAS: VISTAS, PESTANAS: PESTANAS, MODOS: MODOS, api: api, el: el, esc: esc, pct: pct, num: num, toast: toast, ir: ir,
    estado: estado, accion: accion, resumenCasa: resumenCasa, vigilar: vigilar, $: $};
  Object.assign(window.QTE150, {chips: chips, decision: decision, contexto: contexto, riesgo: riesgo, tablaVars: tablaVars, recomendacion: recomendacion,
    grafico: grafico, planCorto: planCorto, niveles: niveles, pS: pS, barrasApuesta: barrasApuesta});
  api("../api/demo/sesion").then(iniciar).catch(function () {});
})();
