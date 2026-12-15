/* APOSTANDO · capa propia sobre QTE V150: recomienda, yo quiero apostar, comparador por casa, simulador, transparencia.
   Sin JS en línea (CSP). Todo es virtual: no se ejecutan apuestas reales. */
(function () {
  "use strict";
  var Q = window.QTE150; if (!Q || !Q.AP) return;
  var api = Q.api, el = Q.el, esc = Q.esc, pct = Q.pct, num = Q.num, toast = Q.toast, $ = Q.$;
  var B = "../api/demo/v150/apostando/";
  var SIT = {COINCIDE: "🟢 COINCIDE", DUDA: "🟡 DUDA", DISCREPA: "🔴 DISCREPA"};
  var SITF = {A: "🟢 COINCIDE", B: "🟡 DUDA", C: "🔴 DISCREPA"};
  var GRUPOS = ["Resultado", "Goles", "Tiempos", "Hándicap", "Córners", "Tarjetas", "Goleadores"];
  var CASAS = null, LINKS = {};

  /* ---------------------------------------------------------------- perfiles y pestañas propias */
  Object.assign(Q.PESTANAS, {recomienda: "APOSTANDO recomienda", quiero: "Yo quiero apostar", comparador: "Comparador de casas", vigentes: "Partidos analizados",
    transparencia: "Transparencia y metodología", wallet: "Mis participaciones"});
  Q.MODOS.inicial.splice(0, 99, "cursos", "recomienda", "quiero", "wallet", "alertas", "observados");
  Q.MODOS.intermedio.splice(0, 99, "recomienda", "quiero", "comparador", "vigentes", "wallet", "alertas", "observados", "transparencia", "cursos");
  Q.MODOS.profesional.splice(0, 99, "clientes", "recomienda", "quiero", "comparador", "vigentes", "wallet", "alertas", "observados", "historicos", "transparencia");

  function casas() {
    if (CASAS) return Promise.resolve(CASAS);
    return api(B + "casas").then(function (c) { CASAS = c; (c.casas || []).forEach(function (x) { LINKS[x.nombre] = x; }); return c; });
  }
  function linkCasa(n, txt) {
    var c = LINKS[n]; if (!c) return esc(n);
    return "<a href='" + esc(c.sitio) + "' target='_blank' rel='noopener noreferrer' title='Abrir el sitio oficial de " + esc(n) + "'>" + esc(txt || n) + " ↗</a>";
  }
  function sitBadge(s) { return s ? "<span class='sitb " + s.toLowerCase() + "'>" + SIT[s] + "</span>" : ""; }
  function riesgoBadge(r) { return r ? "<span class='riesgo " + r.nivel + "'>riesgo real " + r.nivel + " · " + num(r.perder_pct, 0) + " % de perder</span>" : ""; }
  function fechaAct(iso) { return iso ? iso.replace("T", " ").replace("Z", " UTC") : "s/d"; }

  /* ---------------------------------------------------------------- APOSTANDO RECOMIENDA */
  Q.VISTAS.recomienda = function () {
    var orden = Q.estado.apOrden || "valor";
    return Promise.all([api(B + "recomienda?orden=" + orden), casas()]).then(function (x) {
      var r = x[0], c = $("#contenido"); c.innerHTML = "";
      c.appendChild(el("div", null, "<h1>APOSTANDO recomienda</h1><p class='nota'>" + esc(r.nota) + "</p>" +
        "<div class='acciones'><button data-o='valor' class='" + (orden === "valor" ? "p" : "") + "'>Mayor valor esperado</button><button data-o='probable' class='" + (orden === "probable" ? "p" : "") + "'>Más probables</button></div>"));
      c.querySelectorAll("[data-o]").forEach(function (b) { b.addEventListener("click", function () { Q.estado.apOrden = b.getAttribute("data-o"); Q.ir("recomienda"); }); });
      if (!r.oportunidades.length) { c.appendChild(el("p", {class: "vacio"}, "Hoy el motor no encuentra oportunidades con este criterio en el fixture vigente. No se fuerzan.")); return; }
      var g = el("div", {class: "grid"});
      r.oportunidades.forEach(function (o, k) {
        var h = o.historico_banda, card = el("article", {class: "card ap"});
        card.innerHTML = "<div class='t'><b>" + (k + 1) + ". " + esc(o.partido) + "</b><span class='precio'>" + esc(o.fecha) + " " + esc(o.hora || "") + "</span></div>" +
          "<div class='precio'>" + esc(o.liga) + " · " + esc(o.mercado_nombre) + "</div>" +
          "<div class='sel'>" + esc(o.texto) + "</div>" +
          "<div class='kp'><div><b>" + pct(o.q, 0) + "</b><small>probabilidad QTE</small></div>" +
          (o.mejor_cuota ? "<div><b>" + num(o.mejor_cuota, 2) + "</b><small>mejor cuota · " + esc(o.mejor_casa) + "</small></div><div><b class='" + (o.valor_esperado_por_100 > 0 ? "ok" : "mal") + "'>" + (o.valor_esperado_por_100 > 0 ? "+" : "") + num(o.valor_esperado_por_100, 1) + "</b><small>valor esperado por cada 100</small></div>" : "<div><b>—</b><small>sin cuota en la fuente</small></div>") + "</div>" +
          "<div>" + sitBadge(o.situacion) + " " + riesgoBadge(o.riesgo) + "</div>" +
          (h ? "<div class='nota'>Históricamente, en esta misma situación: " + num(h.selecciones, 0) + " selecciones, rendimiento " + num(h.rendimiento_promedio_pct, 1) + " % con la cuota promedio y " + num(h.rendimiento_mejor_cuota_pct, 1) + " % con la mejor cuota.</div>" : "") +
          "<div class='acciones'><button class='p' data-a='ver'>Evaluar y comparar casas</button></div>";
        card.querySelector("[data-a=ver]").addEventListener("click", function () { abrir(o.id, o.mercado, o.opcion); });
        g.appendChild(card);
      });
      c.appendChild(g);
    });
  };

  /* ---------------------------------------------------------------- YO QUIERO APOSTAR */
  Q.VISTAS.quiero = function () {
    return Promise.all([api(B + "eventos"), api(B + "pedidos"), casas()]).then(function (x) {
      var ev = x[0], ped = x[1], c = $("#contenido"); c.innerHTML = "";
      c.appendChild(el("div", null, "<h1>Yo quiero apostar</h1><p class='nota'>Elegí cualquier partido del fixture o escribí el que quieras (por ejemplo «Arsenal vs Chelsea»). Si no está analizado, QTE lo evalúa con su modelo; si no hay datos de esos equipos, queda como pedido de investigación en tus Observados.</p>"));
      var f = el("form", {class: "escribir", id: "fquiero"}, "<input id='iquiero' maxlength='120' placeholder='Equipo local vs equipo visitante' aria-label='Partido a evaluar'><button class='p'>Evaluar</button>");
      c.appendChild(f); var res = el("div", {id: "rquiero"}); c.appendChild(res);
      f.addEventListener("submit", function (e) {
        e.preventDefault(); var t = $("#iquiero").value.trim(); if (!t) return; res.innerHTML = "<p class='nota'>Evaluando…</p>";
        api(B + "evaluar", {texto: t}).then(function (r) {
          if (r.estado === "analizado") { res.innerHTML = ""; abrir(r.id); return; }
          if (r.estado === "pedido") { res.innerHTML = "<section class='seccion'><p>" + esc(r.nota) + "</p></section>"; return; }
          res.innerHTML = "<section class='seccion'><header><h2>" + esc(r.partido) + "</h2><span class='nota'>" + esc(r.liga) + "</span></header><p class='nota'>" + esc(r.nota) + "</p>" +
            r.mercados.filter(function (m) { return m.opciones.length; }).map(function (m) {
              return "<details class='desp'><summary>" + esc(m.nombre) + (m.capacidad_predictiva ? " <span class='ok'>· con capacidad predictiva</span>" : " <span class='nota'>· solo informativo</span>") + "</summary><table><tr><th>Opción</th><th>QTE</th><th>Cuota justa</th><th>Riesgo real</th></tr>" +
                m.opciones.map(function (o) { return "<tr><td>" + esc(o.texto) + "</td><td>" + pct(o.q, 1) + "</td><td>" + (o.q > 0 ? num(1 / o.q, 2) : "—") + "</td><td>" + riesgoBadge(o.riesgo) + "</td></tr>"; }).join("") + "</table></details>";
            }).join("") + "<h3>Fundamentos</h3><ul class='ev'>" + r.fundamentos.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
            "<h3>Acontecimientos determinantes</h3><ul class='ev'>" + r.determinantes.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></section>";
        }).catch(function (er) { res.innerHTML = "<p class='mal'>Error: " + esc(er.message) + "</p>"; });
      });
      if (ped.pedidos.length) c.appendChild(el("section", {class: "seccion"}, "<header><h2>Mis pedidos de investigación</h2></header><ul class='ev'>" +
        ped.pedidos.map(function (p) { return "<li>" + esc(p.ts.slice(0, 10)) + " · " + esc(p.texto) + " · <span class='nota'>" + esc(p.estado) + "</span></li>"; }).join("") + "</ul>"));
      c.appendChild(listaEventos(ev, "Partidos del fixture con evaluación de QTE"));
    });
  };
  function listaEventos(ev, titulo) {
    var sec = el("section", {class: "seccion"});
    sec.innerHTML = "<header><h2>" + esc(titulo) + "</h2><span class='nota'>" + ev.eventos.length + " partidos · cuotas actualizadas " + esc(fechaAct(ev.cuotas_actualizadas_utc)) + "</span></header>" +
      "<table class='comp'><tr><th>Partido</th><th>Fecha</th><th>Local</th><th>Empate</th><th>Visitante</th><th>QTE vs casa</th><th></th></tr>" +
      ev.eventos.map(function (e, k) {
        return "<tr><td><b>" + esc(e.partido) + "</b><br><span class='nota'>" + esc(e.liga) + "</span></td><td>" + esc(e.fecha) + " " + esc(e.hora || "") + "</td>" +
          e.opciones.map(function (o) { return "<td>" + pct(o.q, 0) + "<br>" + (o.mejor_cuota ? "<b>" + num(o.mejor_cuota, 2) + "</b> <span class='nota'>" + esc(o.mejor_casa) + "</span>" : "<span class='nota'>sin cuota</span>") + "</td>"; }).join("") +
          "<td>" + (SITF[e.situacion] || "—") + "</td><td><button data-k='" + k + "'>Abrir</button></td></tr>";
      }).join("") + "</table>";
    sec.querySelectorAll("button[data-k]").forEach(function (b) { b.addEventListener("click", function () { abrir(ev.eventos[+b.getAttribute("data-k")].id); }); });
    return sec;
  }

  /* ---------------------------------------------------------------- COMPARADOR */
  Q.VISTAS.comparador = function () {
    return Promise.all([api(B + "eventos"), casas()]).then(function (x) {
      var c = $("#contenido"), cs = x[1]; c.innerHTML = "<h1>Comparador de casas</h1><p class='nota'>" + esc(cs.nota) + "</p>";
      c.appendChild(listaEventos(x[0], "Mejor cuota por resultado (ganador del encuentro)"));
      c.appendChild(tablaCasas(cs));
    });
  };
  function tablaCasas(cs) {
    return el("section", {class: "seccion"}, "<header><h2>Casas de apuestas</h2><span class='nota'>cuotas al " + esc(fechaAct(cs.cuotas_actualizadas_utc)) + "</span></header>" +
      "<p class='nota'>Cuotas actuales de varias casas: " + esc(cs.fuente_vivo || "") + (cs.cuotas_vivo_utc ? " · última descarga " + esc(fechaAct(cs.cuotas_vivo_utc)) : "") + "</p><table><tr><th>Casa</th><th>Partidos con cuota actual</th><th>Partidos con cuota de referencia</th><th>Fuente de cuotas</th><th>Disponibilidad territorial</th><th>Integración</th></tr>" +
      (cs.casas || []).map(function (k) { return "<tr><td><b>" + (k.sitio ? linkCasa(k.nombre, k.nombre) : esc(k.nombre)) + "</b></td><td>" + num(k.partidos_en_vivo || 0, 0) + "</td><td>" + num(k.partidos_con_cuota, 0) + "</td><td>" + esc(k.fuente || "sin fuente todavía") + "</td><td>" + esc(k.territorio) + "</td><td class='nota'>" + esc(k.integracion) + "</td></tr>"; }).join("") +
      "</table><p class='nota'>«↗» abre el sitio oficial de la casa: ahí, con tu propia cuenta, decidís si apostás. APOSTANDO no ejecuta apuestas.</p>");
  }

  /* ---------------------------------------------------------------- TRANSPARENCIA */
  var NOMBRE_MK = {"1x2": "Ganador del encuentro", empate: "Empate", exacto: "Resultado exacto", "goles_1.5": "Goles 1,5", "goles_2.5": "Goles 2,5", "goles_3.5": "Goles 3,5",
    ambos: "Ambos convierten", "1t_1x2": "1.er tiempo · resultado", "1t_goles_0.5": "1.er tiempo · gol", "1t_goles_1.5": "1.er tiempo · 1,5", "2t_1x2": "2.º tiempo · resultado",
    "2t_goles_0.5": "2.º tiempo · gol", "2t_goles_1.5": "2.º tiempo · 1,5", handicap: "Hándicap asiático", "corners_8.5": "Córners 8,5", "corners_9.5": "Córners 9,5",
    "corners_10.5": "Córners 10,5", corners_quien: "Córners · quién saca más", "tarjetas_3.5": "Tarjetas 3,5", "tarjetas_4.5": "Tarjetas 4,5", "tarjetas_5.5": "Tarjetas 5,5"};
  Q.VISTAS.transparencia = function () {
    return api(B + "transparencia").then(function (t) {
      var c = $("#contenido"); c.innerHTML = "<h1>Transparencia, estadísticas y metodología</h1><p class='nota'>Resultados reales medidos fuera de muestra (temporadas 2023/24 en adelante). Se muestran ganancias y pérdidas tal cual.</p>";
      var mk = t.mercados || {};
      c.appendChild(el("section", {class: "seccion"}, "<header><h2>Capacidad predictiva por mercado</h2></header><table><tr><th>Mercado</th><th>Partidos</th><th>Acierto QTE</th><th>Acierto control</th><th>Brier QTE</th><th>Brier control</th><th>Brier casa / QTE (mismos partidos)</th><th>Lectura</th></tr>" +
        Object.keys(NOMBRE_MK).filter(function (k) { return mk[k]; }).map(function (k) { var m = mk[k]; return "<tr><td>" + esc(NOMBRE_MK[k]) + "</td><td>" + num(m.casos, 0) + "</td><td>" + pct(m.acierto_qte) + "</td><td>" + pct(m.acierto_control) + "</td><td>" + num(m.brier_qte, 4) + "</td><td>" + num(m.brier_control, 4) + "</td><td>" + (m.brier_casa != null ? num(m.brier_casa, 4) + " / " + num(m.brier_qte_mismos, 4) : "sin cuotas históricas") + "</td><td class='" + (m.capacidad_predictiva ? "ok" : "nota") + "'>" + esc(m.lectura) + "</td></tr>"; }).join("") +
        "</table><p class='nota'>Brier: error cuadrático de la probabilidad (menor es mejor). Control: la frecuencia histórica de la liga hasta ese día. Goleadores: sin datos de jugadores, no se evalúa.</p>"));
      var filas = "";
      ["1x2", "goles_2.5", "handicap"].forEach(function (k) { var v = (mk[k] || {}).virtual || {}; ["coincide", "duda", "discrepa"].forEach(function (b) { var x = v[b]; if (x) filas += "<tr><td>" + esc(NOMBRE_MK[k]) + "</td><td>" + b + "</td><td>" + num(x.selecciones, 0) + "</td><td>" + pct(x.aciertos / x.selecciones) + "</td><td class='" + (x.rendimiento_promedio_pct > 0 ? "ok" : "mal") + "'>" + num(x.rendimiento_promedio_pct, 2) + " %</td><td class='" + (x.rendimiento_mejor_cuota_pct > 0 ? "ok" : "mal") + "'>" + num(x.rendimiento_mejor_cuota_pct, 2) + " %</td></tr>"; }); });
      c.appendChild(el("section", {class: "seccion"}, "<header><h2>Rendimiento virtual histórico</h2></header><p class='nota'>1 unidad virtual en cada selección donde QTE veía más probabilidad que la casa, según la diferencia (coincide ≤ 5 pp · duda 5–10 · discrepa &gt; 10).</p><table><tr><th>Mercado</th><th>Situación</th><th>Selecciones</th><th>Acierto</th><th>Rendimiento (cuota promedio)</th><th>Rendimiento (mejor cuota)</th></tr>" + filas + "</table>" +
        "<p class='nota'>La «mejor cuota» es la más alta entre las casas publicadas en ese momento: en la práctica puede no estar disponible para todos los usuarios ni por el mismo importe.</p>"));
      c.appendChild(Q.resumenCasa({casa_por_liga: t.casa_por_liga}));
      c.appendChild(el("section", {class: "seccion"}, "<header><h2>Metodología</h2></header><ul class='ev'>" + (t.metodologia || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"));
      if (t.casas) { casas().then(function () { c.appendChild(tablaCasas(t.casas)); }); }
    });
  };

  /* ---------------------------------------------------------------- FICHA DEL PARTIDO */
  var F = null, MK = null, OP = null;
  function abrir(id, mk, op) {
    return Promise.all([api("ficha?id=" + encodeURIComponent(id)), casas()]).then(function (x) {
      F = x[0]; Q.estado.ficha = F;
      var ms = (F.mercados || []);
      MK = ms.filter(function (m) { return m.clave === mk; })[0] || ms[0]; OP = op || null;
      pintar(); $("#modal").classList.add("on");
    }).catch(function (e) { toast("Error: " + e.message); });
  }
  function pintar() {
    var f = F, b = $("#modalCuerpo"), ms = f.mercados || [];
    var grupos = GRUPOS.filter(function (g) { return ms.some(function (m) { return m.grupo === g; }); });
    var g0 = MK ? MK.grupo : grupos[0];
    b.innerHTML = "<button class='cerrar' id='cerrar'>Cerrar</button>" +
      "<h2>" + esc(f.local) + " – " + esc(f.visita) + " <span class='nota'>" + esc(f.liga) + " · " + esc(f.fecha) + " " + esc(f.hora || "") + "</span></h2>" +
      "<div class='nota'>Cuotas pre-partido actualizadas " + esc(fechaAct(f.cuotas_actualizadas_utc)) + " · situación general frente a la casa: <b>" + (SITF[f.situacion] || "sin cuotas") + "</b></div>" +
      "<div class='acciones'>" + (f.observado ? "<button data-g='dejar_de_observar'>Dejar de observar</button>" : "<button data-g='observar'>Observar</button>") +
      "<button data-g='profundizar'>Profundizar</button><button data-g='comparar'>Comparar cuotas</button><button data-g='chat'>Conversar con QTE</button><button data-g='pdf' class='pdf-b'>📄 Ficha PDF</button>" +
      "<details class='plat'><summary class='chip'>Ver plataforma ▾</summary><div>" + (CASAS.casas || []).map(function (c) { return linkCasa(c.nombre); }).join("<br>") + "</div></details></div>" +
      "<nav class='tabs gr'>" + grupos.map(function (g) { return "<button data-gr='" + esc(g) + "' class='" + (g === g0 ? "on" : "") + "'>" + esc(g) + "</button>"; }).join("") + "</nav>" +
      "<div class='mks'>" + ms.filter(function (m) { return m.grupo === g0; }).map(function (m) { return "<button data-mk='" + esc(m.clave) + "' class='chip" + (m === MK ? " on" : "") + "'>" + esc(m.nombre) + "</button>"; }).join(" ") + "</div>" +
      "<div id='mkCuerpo'>" + mercado(MK) + "</div>" +
      "<div class='dos'><div><details class='desp' open><summary>Fundamentos</summary><ul class='ev'>" + (f.fundamentos || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></details>" +
      "<details class='desp' open><summary>Acontecimientos determinantes</summary><ul class='ev'>" + (f.determinantes || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></details>" +
      "<details class='desp'><summary>Fuerzas contrarias</summary><ul class='ev'>" + (f.contrarias || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></details></div>" +
      "<div id='apchat'><h3>Conversar con QTE</h3><div class='chat' id='chat'></div><form class='escribir' id='fchat'><input id='ichat' maxlength='500' placeholder='Preguntá por este partido…' aria-label='Pregunta para QTE'><button>Enviar</button></form></div></div>" +
      "<p class='nota'>Solo mayores de edad. APOSTANDO no ejecuta apuestas: compará, simulá y, si decidís, apostá desde la aplicación de tu casa.</p>";
    var chat = $("#chat");
    (f.conversacion || []).forEach(function (x) { burbuja(x.pregunta, "yo"); burbuja(x.respuesta, "qte"); });
    if (!(f.conversacion || []).length) burbuja("Hola. Soy QTE. Preguntame por este partido: por qué discrepo con la casa, qué fuerzas contrarias hay o qué tan seguro estoy.", "qte");
    $("#fchat").addEventListener("submit", function (e) { e.preventDefault(); var q = $("#ichat").value.trim(); if (!q) return; $("#ichat").value = ""; burbuja(q, "yo");
      api("conversar", {id: f.id, mensaje: q}).then(function (r) { burbuja(r.respuesta, "qte"); }).catch(function (er) { burbuja("Error: " + er.message, "qte"); }); });
    $("#cerrar").addEventListener("click", function () { $("#modal").classList.remove("on"); });
    b.querySelectorAll("[data-gr]").forEach(function (x) { x.addEventListener("click", function () { MK = ms.filter(function (m) { return m.grupo === x.getAttribute("data-gr"); })[0]; OP = null; pintar(); }); });
    b.querySelectorAll("[data-mk]").forEach(function (x) { x.addEventListener("click", function () { MK = ms.filter(function (m) { return m.clave === x.getAttribute("data-mk"); })[0]; OP = null; pintar(); }); });
    b.querySelectorAll("[data-g]").forEach(function (x) { x.addEventListener("click", function () {
      var a = x.getAttribute("data-g");
      if (a === "comparar") { var t = $("#tablaComp"); if (t) t.scrollIntoView({behavior: "smooth"}); return; }
      if (a === "pdf") { if (window.QTE150_PDF) window.QTE150_PDF.alternar(f); return; }
      if (a === "chat") { $("#ichat").focus(); $("#apchat").scrollIntoView({behavior: "smooth"}); return; }
      api("decidir", {id: f.id, accion: a}).then(function () { toast({observar: "Agregado a Observados.", dejar_de_observar: "Quitado de Observados.", profundizar: "Pedido de profundización registrado."}[a]); abrir(f.id, MK && MK.clave); });
    }); });
    enlazarMercado();
    chat.scrollTop = chat.scrollHeight;
  }
  function burbuja(t, quien) { var c = $("#chat"); c.appendChild(el("div", {class: "msg " + quien}, esc(t))); c.scrollTop = c.scrollHeight; }

  function mercado(m) {
    if (!m) return "<p class='vacio'>Sin mercados para este partido.</p>";
    if (m.sin_datos) return "<section class='seccion'><p class='vacio'>" + esc(m.nota) + "</p></section>";
    var e = m.evaluacion || {};
    var cab = "<div class='evalmk " + (m.capacidad_predictiva ? "si" : "no") + "'>" + (m.capacidad_predictiva ? "✔ Mercado con capacidad predictiva medida" : "ℹ Mercado solo informativo: QTE todavía no supera a su control") +
      (e.casos ? " · " + num(e.casos, 0) + " partidos fuera de muestra · Brier QTE " + num(e.brier_qte, 3) + " vs control " + num(e.brier_control, 3) + (e.brier_casa != null ? " · casa " + num(e.brier_casa, 3) : "") : "") +
      (m.incertidumbre != null ? " · incertidumbre " + pct(m.incertidumbre, 0) : "") + "</div>" + (m.nota ? "<p class='nota'>" + esc(m.nota) + "</p>" : "");
    var ops = m.opciones;
    var tabla = "<table class='comp' id='tablaComp'><tr><th>Opción</th><th>QTE</th><th>Riesgo real</th><th>Mejor cuota</th><th></th></tr>" + ops.map(function (o, i) {
      return "<tr class='" + (OP === o.clave ? "sel" : "") + "'><td><b>" + esc(o.texto) + "</b></td><td><b>" + pct(o.q, 1) + "</b><br><span class='nota'>cuota justa " + (o.q > 0 ? num(1 / o.q, 2) : "—") + "</span></td><td>" + riesgoBadge(o.riesgo) + "</td>" +
        "<td>" + (o.mejor_cuota ? "<b>" + num(o.mejor_cuota, 2) + "</b> " + linkCasa(o.mejor_casa) : "<span class='nota'>sin cuota en la fuente</span>") + "</td><td><button data-op='" + i + "' class='" + (OP === o.clave ? "p" : "") + "'>Ver casas y simular</button></td></tr>";
    }).join("") + "</table>";
    var o = ops.filter(function (x) { return x.clave === OP; })[0];
    var rm = riesgometro(ops);
    if (rm) tabla = "<div class='tablarm'><div>" + tabla + "</div>" + rm + "</div>";
    return cab + tabla + (o ? detalleOpcion(m, o) : "<p class='nota'>Elegí una opción para ver cada casa, la diferencia con QTE y simular tu importe.</p>");
  }
  function riesgometro(ops) {
    /* eje fijo: primera opción a la izquierda, última a la derecha (y el empate al centro si hay 3). La aguja es el promedio ponderado de la posición de cada resultado. */
    if (!ops || ops.length < 2 || ops.length > 3) return "";
    var pos = ops.length === 3 ? [0, 0.5, 1] : [0, 1];
    function aguja(ps) { var t = 0, sm = 0; ps.forEach(function (p, i) { if (p != null) { t += p * pos[i]; sm += p; } }); return sm ? t / sm : null; }
    var q = ops.map(function (o) { return o.q; });
    var casa = ops.map(function (o) { var c = (o.casas || []).map(function (x) { return x.ajustada; }).filter(function (x) { return x != null; }); return c.length ? c.reduce(function (a, b) { return a + b; }, 0) / c.length : null; });
    if (ops.length === 2 && (casa[0] == null) !== (casa[1] == null)) { if (casa[0] == null) casa[0] = 1 - casa[1]; else casa[1] = 1 - casa[0]; }
    var nCasas = Math.max.apply(null, ops.map(function (o) { return (o.casas || []).length; }));
    var aq = aguja(q), ac = casa.every(function (x) { return x != null; }) ? aguja(casa) : null;
    var W = 300, x = function (v) { return 10 + (W - 20) * v; };
    var zonas = ops.length === 3 ? [[0, 1 / 3, "#2e7d32"], [1 / 3, 2 / 3, "#616161"], [2 / 3, 1, "#1565c0"]] : [[0, 0.5, "#2e7d32"], [0.5, 1, "#1565c0"]];
    var svg = "<svg viewBox='0 0 " + W + " 94' class='rmetro' role='img' aria-label='Riesgómetro: dónde se ubica QTE entre los resultados'>" +
      zonas.map(function (z, i) { return "<rect x='" + x(z[0]) + "' y='34' width='" + (x(z[1]) - x(z[0])) + "' height='16' fill='" + z[2] + "' opacity='.85'/><text x='" + ((x(z[0]) + x(z[1])) / 2) + "' y='64' text-anchor='middle' font-size='9' fill='#ddd'>" + esc(ops[i].texto).slice(0, 18) + "</text><text x='" + ((x(z[0]) + x(z[1])) / 2) + "' y='76' text-anchor='middle' font-size='9' fill='#ffb74d'>QTE " + pct(q[i], 0) + "</text><text x='" + ((x(z[0]) + x(z[1])) / 2) + "' y='87' text-anchor='middle' font-size='9' fill='#bbb'>" + (casa[i] != null ? "casas " + pct(casa[i], 0) : "casas s/d") + "</text>"; }).join("");
    if (ac != null) svg += "<line x1='" + x(ac) + "' x2='" + x(ac) + "' y1='30' y2='54' stroke='#bbb' stroke-width='2' stroke-dasharray='3 2'/><path d='M" + (x(ac) - 6) + " 54 L" + (x(ac) + 6) + " 54 L" + x(ac) + " 40 Z' fill='#bbb'/><text x='" + x(ac) + "' y='26' text-anchor='middle' font-size='9' font-weight='700' fill='#bbb'>CASAS</text>";
    svg += "<path d='M" + (x(aq) - 7) + " 14 L" + (x(aq) + 7) + " 14 L" + x(aq) + " 32 Z' fill='#ffb74d'/><line x1='" + x(aq) + "' x2='" + x(aq) + "' y1='30' y2='54' stroke='#ffb74d' stroke-width='3'/><text x='" + x(aq) + "' y='10' text-anchor='middle' font-size='10' font-weight='700' fill='#ffb74d'>QTE</text></svg>";
    var lado = function (v) { var k = ops.length === 3 ? (v < 0.4 ? 0 : v > 0.6 ? 2 : 1) : (v < 0.5 ? 0 : 1); return ops[k].texto; };
    var fuerza = function (v) { var d = Math.abs(v - 0.5); return d < 0.07 ? "parejo, sin un lado claro" : d < 0.18 ? "inclinado hacia «" + lado(v) + "»" : "claramente hacia «" + lado(v) + "»"; };
    var txt = "QTE se ubica <b>" + esc(fuerza(aq)) + "</b>." + (ac != null ? " Las casas, <b>" + esc(fuerza(ac)) + "</b>." + (Math.abs(aq - ac) > 0.1 ? " <span class='aviso'>QTE y las casas no están en el mismo lugar: ahí está la diferencia a estudiar.</span>" : " QTE y las casas están cerca.") :
      " <span class='aviso'>Las casas no publican cuota para este mercado en nuestras fuentes" + (nCasas ? " (solo para una parte de las opciones)" : "") + ", así que no puedo ubicarlas: no lo invento. Las cuotas de goles en vivo llegan solo para la línea 2,5.</span>");
    return "<aside class='rmcaja'><h4>Riesgómetro · dónde nos ubicamos</h4>" + svg + "<p class='nota'>" + txt + "</p><p class='nota'>La aguja naranja es QTE; la gris punteada, el promedio de las casas sin su margen. Cuanto más al centro, más incierto el resultado.</p></aside>";
  }
  function detalleOpcion(m, o) {
    var cs = (o.casas || []).slice().sort(function (a, b) { return b.cuota - a.cuota; });
    var comp = cs.length ? "<h3>" + esc(o.texto) + " · comparación por casa</h3><table class='comp'><tr><th>Casa</th><th>Cuota</th><th>Prob. implícita</th><th>Ajustada por margen</th><th>QTE</th><th>Diferencia</th><th>Grado de coincidencia</th><th>Valor esperado QTE /100</th><th>Margen de la casa</th></tr>" +
      cs.map(function (c) { return "<tr class='" + (c.mejor ? "mejor" : "") + "'><td><b>" + linkCasa(c.casa) + "</b>" + (c.mejor ? " <span class='ok'>★ mayor cobro</span>" : "") + "</td><td><b>" + num(c.cuota, 2) + "</b>" + (c.en_vivo ? " <span class='vivo'>● actual</span>" : " <span class='nota'>ref.</span>") + "<br><span class='nota'>" + esc(fechaAct(c.actualizado)) + "</span></td><td>" + pct(c.implicita, 1) + "</td><td>" + pct(c.ajustada, 1) + "</td><td>" + pct(o.q, 1) + "</td><td>" + (c.dif_pp > 0 ? "+" : "") + num(c.dif_pp, 1) + " pp</td><td>" + sitBadge(c.situacion) + "</td><td class='" + (c.valor_esperado_por_100 > 0 ? "ok" : "mal") + "'>" + num(c.valor_esperado_por_100, 1) + "</td><td>" + num(c.margen_pct, 1) + " %</td></tr>"; }).join("") + "</table>" +
      "<p class='nota'>El grado de coincidencia compara la probabilidad de QTE con la de cada casa. El riesgo real de la apuesta es aparte: probabilidad de perder según QTE, " + num(o.riesgo.perder_pct, 0) + " %.</p>"
      : "<p class='nota'>Para este mercado todavía no hay cuotas en la fuente integrada. Igual podés simular con la cuota que veas en tu casa.</p>";
    var sim = "<section class='seccion sim'><h3>Simulador de rendimiento</h3><div class='acciones'><label>Importe a apostar <input id='simMonto' type='number' min='1' max='1000000' value='" + (Q.estado.apMonto || 100) + "'></label>" +
      (cs.length ? "" : "<label>Cuota de tu casa <input id='simCuota' type='number' min='1.01' step='0.01' value='" + (o.q > 0 ? (1 / o.q).toFixed(2) : "2.00") + "'></label>") + "</div><div id='simTabla'></div>" +
      "<div class='acciones'><button class='p' id='simPart'>Simular participación (virtual)</button><button id='avCuota'" + (cs.length ? "" : " disabled") + ">🔔 Avisarme si mejora la cuota</button><button id='avPred'>🔔 Avisarme si cambia la predicción</button></div></section>";
    return comp + sim;
  }
  function simular(m, o) {
    var monto = parseFloat(String(($("#simMonto") || {}).value || "0").replace(",", ".")) || 0; Q.estado.apMonto = monto;
    var cs = (o.casas || []).slice().sort(function (a, b) { return b.cuota - a.cuota; });
    if (!cs.length) { var cu = parseFloat(String(($("#simCuota") || {}).value || "0").replace(",", ".")) || 0; if (cu > 1) cs = [{casa: "Tu casa", cuota: cu, mejor: true}]; }
    if (!cs.length || monto <= 0) { $("#simTabla").innerHTML = ""; return; }
    var max = cs[0].cuota, min = cs[cs.length - 1].cuota;
    $("#simTabla").innerHTML = "<table class='comp'><tr><th>Casa</th><th>Importe comprometido</th><th>Cobro total potencial</th><th>Ganancia neta potencial</th><th>Pérdida posible</th><th>Prob. de equilibrio</th><th>Valor esperado según QTE</th><th>Diferencia con la peor casa</th></tr>" +
      cs.map(function (c) {
        var cobro = monto * c.cuota, ve = monto * (o.q * c.cuota - 1);
        if (m.clave === "handicap" && m.peso_activo) ve = ve * m.peso_activo[m.opciones.indexOf(o)];
        return "<tr class='" + (c.cuota === max ? "mejor" : "") + "'><td><b>" + (LINKS[c.casa] ? linkCasa(c.casa) : esc(c.casa)) + "</b>" + (c.cuota === max && cs.length > 1 ? " <span class='ok'>★ mayor cobro</span>" : "") + "</td><td>" + num(monto, 2) + "</td><td><b>" + num(cobro, 2) + "</b></td><td class='ok'>+" + num(cobro - monto, 2) + "</td><td class='mal'>−" + num(monto, 2) + "</td><td>" + pct(1 / c.cuota, 1) + "</td><td class='" + (ve > 0 ? "ok" : "mal") + "'>" + (ve > 0 ? "+" : "") + num(ve, 2) + "</td><td>" + (c.cuota > min ? "+" + num(monto * (c.cuota - min), 2) : "—") + "</td></tr>";
      }).join("") + "</table><p class='nota'>Probabilidad de equilibrio: la que necesitás para no perder plata a esa cuota (1 / cuota). QTE estima " + pct(o.q, 1) + ". Valor esperado = importe × (probabilidad QTE × cuota − 1)" + (m.clave === "handicap" ? ", descontando la devolución" : "") + ". No es una promesa de ganancia.</p>";
  }
  function enlazarMercado() {
    var b = $("#mkCuerpo"); if (!b || !MK) return;
    b.querySelectorAll("[data-op]").forEach(function (x) { x.addEventListener("click", function () { OP = MK.opciones[+x.getAttribute("data-op")].clave; $("#mkCuerpo").innerHTML = mercado(MK); enlazarMercado(); $("#simTabla") && $("#simTabla").scrollIntoView({behavior: "smooth", block: "center"}); }); });
    var o = MK.opciones.filter(function (x) { return x.clave === OP; })[0]; if (!o) return;
    ["simMonto", "simCuota"].forEach(function (k) { var i = $("#" + k); if (i) i.addEventListener("input", function () { simular(MK, o); }); });
    simular(MK, o);
    $("#simPart").addEventListener("click", function () {
      var cs = (o.casas || []).slice().sort(function (a, c) { return c.cuota - a.cuota; });
      var cuerpo = {id: F.id, accion: "comprar", mercado: MK.clave, opcion: o.clave, casa: cs.length ? cs[0].casa : null, monto: Q.estado.apMonto || 100};
      if (Q.estado.cliente) cuerpo.cliente = Q.estado.cliente.n;
      api("decidir", cuerpo).then(function (r) { toast("Participación virtual registrada" + (r.detalle && r.detalle.cobro_potencial ? ": cobro potencial " + num(r.detalle.cobro_potencial, 2) : "") + ". La ves en Mis participaciones."); Q.vigilar(); })
        .catch(function (e) { toast("Error: " + e.message); });
    });
    [["avCuota", "cuota"], ["avPred", "prediccion"]].forEach(function (p) {
      var x = $("#" + p[0]); if (!x || x.disabled) return;
      x.addEventListener("click", function () { api(B + "avisar_ap", {id: F.id, mercado: MK.clave, opcion: o.clave, tipo: p[1]}).then(function (r) { toast(r.nota + " También llega con la página cerrada si activaste los avisos."); }).catch(function (e) { toast("Error: " + e.message); }); });
    });
  }

  window.AP150 = {abrir: abrir, riesgometro: riesgometro, NOMBRE_MK: NOMBRE_MK, sitBadge: sitBadge, riesgoBadge: riesgoBadge};
})();
