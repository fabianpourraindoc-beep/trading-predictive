/* QTE V150 · AUTODEMO: recorrido automático, narrado y paso a paso por la demo real (datos reales del motor, operaciones virtuales).
   Se inicia con el botón «▶ Autodemo» o entrando con ?autodemo=1. Sin JS inline (CSP script-src 'self'). */
(function () {
  "use strict";
  var Q = window.QTE150; if (!Q) return;
  var V = Q.V, AP = Q.AP, $ = function (s, r) { return (r || document).querySelector(s); };
  var NOMBRE = {trading: "Trading Predictive", lithium: "LITHIUM", cereales: "Cereales by QTE.AR", apostando: "APOSTANDO"}[V] || "QTE";
  var st = {on: false, i: 0, pausa: false, voz: true, timer: null, gen: 0};

  /* ---------------------------------------------------------------- utilidades */
  function dormir(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function esperar(sel, ms) {
    var t0 = Date.now();
    return new Promise(function (ok) {
      (function mirar() {
        var e = typeof sel === "function" ? sel() : $(sel);
        if (e) return ok(e);
        if (Date.now() - t0 > (ms || 7000)) return ok(null);
        setTimeout(mirar, 150);
      })();
    });
  }
  function porTexto(sel, txt) { return [].slice.call(document.querySelectorAll(sel)).filter(function (e) { return e.textContent.indexOf(txt) >= 0; })[0] || null; }
  function clic(sel) { return esperar(sel).then(function (e) { if (e) e.click(); return dormir(700).then(function () { return e; }); }); }
  function ir(tab) { Q.ir(tab); return esperar(function () { var c = $("#contenido"); return c && c.textContent.indexOf("Cargando") < 0 ? c : null; }, 9000).then(function () { return dormir(500); }); }
  function modo(m) { var b = $("#modos button[data-m='" + m + "']"); if (b && !b.classList.contains("on")) b.click(); return dormir(600); }
  function cerrarFicha() { var m = $("#modal"); if (m && m.classList.contains("on")) { var c = $("#modal #cerrar"); if (c) c.click(); else m.classList.remove("on"); } return dormir(400); }
  function foco(e) {
    document.querySelectorAll(".ad-foco").forEach(function (x) { x.classList.remove("ad-foco"); });
    if (!e) return;
    e.classList.add("ad-foco");
    try { e.scrollIntoView({behavior: "smooth", block: "center"}); } catch (er) { e.scrollIntoView(); }
  }

  /* ---------------------------------------------------------------- guiones */
  function guionProducto() {
    var p = [
      {t: "Bienvenido a la demostración automática de " + NOMBRE + ". Voy a mostrarte, paso a paso, cómo el motor QTE detecta oportunidades, explica por qué y te acompaña a decidir. Todo lo que ves son datos reales del motor; las operaciones son virtuales.",
        a: function () { return modo("intermedio").then(function () { return ir("vigentes"); }).then(function () { return $("header.top"); }); }},
      {t: "Arriba elegís tu nivel de acceso. Inicial te guía paso a paso y tiene una biblioteca de cursos. Intermedio es la vista completa de detecciones. Profesional es para un agente que maneja las wallets de varios clientes.",
        a: function () { return $("#modos"); }},
      {t: "Estas son las detecciones vigentes. Cada tarjeta es un activo donde el motor encontró algo para estudiar hoy. Las etiquetas D, M y T son las tres variables: Dirección, Magnitud y Tiempo. En color, las que el motor ya determinó con ventaja comprobada sobre su control.",
        a: function () { return esperar("article.card"); }},
      {t: "El gráfico muestra las velas de las últimas sesiones. Al pasar el mouse por una vela, te explica qué significa. Las líneas punteadas son el plan sugerido: verde, a cuánto comprar; naranja, a cuánto vender; roja, la pérdida máxima.",
        a: function () { return esperar("article.card svg.g"); }},
      {t: "Debajo, el plan sugerido en una línea: qué hacer ahora y los tres precios. Si el motor ve baja, sugiere esperar y comprar más abajo; si ve suba, comprar ahora; y si no ve dirección, lo dice.",
        a: function () { return esperar("article.card .plancorto"); }},
      {t: "Acá está la lectura del motor. Ojo: el porcentaje no es cuánto sube o baja el precio, sino la probabilidad de que, si se mueve, lo haga en ese sentido. Siempre se muestra contra el azar y contra un control.",
        a: function () { return esperar("article.card .dec"); }},
      {t: "Con estos botones operás en forma virtual: comprar, vender u observar. El botón resaltado coincide con lo que ve el motor, pero la decisión siempre es tuya.",
        a: function () { return esperar("article.card .acciones:not(.accesos)"); }},
      {t: "Ahora abro el contexto: el brief de por qué creemos que va a pasar lo que decimos.",
        a: function () { return clic("article.card button[data-a='contexto']").then(function () { return esperar("#modal.on details.contexto:not(.piloto)"); }).then(function (d) { if (d) d.open = true; return d; }); }},
      {t: "El contexto explica qué esperamos, por qué lo creemos con evidencia medida fuera de muestra, qué tan fuerte es la señal, el contexto de mercado, qué podría hacerlo fallar y en qué precio deja de valer la predicción.",
        a: function () { return $("#modal details.contexto:not(.piloto)"); }},
      {t: "Al lado está el Modo Piloto: un plan de acción en conjunto con el cliente. Evalúa la situación, calcula la probabilidad de la baja y el riesgo de que el precio se escape antes de tu entrada.",
        a: function () { return clic("#modal button[data-a='irpiloto']").then(function () { return esperar(function () { var b = $("#pilcuerpo"); return b && b.textContent.indexOf("Cargando") < 0 ? $("#piloto") : null; }); }); }},
      {t: "El cliente fija a cuánto quiere comprar, a cuánto vender, su pérdida máxima, el monto y el horizonte. El piloto vigila y avisa cuándo comprar y cuándo vender, aunque la página esté cerrada. Nunca ejecuta solo: cada paso lo confirma el cliente.",
        a: function () { return esperar("#fpil") .then(function (f) { return f || $("#piloto"); }); }},
      {t: "También podés conversar con QTE. Le pregunto si conviene esperar a que baje más.",
        a: function () {
          var i = $("#ichat"), f = $("#fchat"); if (!i || !f) return $("#chat");
          i.value = "¿Me conviene esperar que baje más, comprar y vender más adelante?";
          f.dispatchEvent(new Event("submit", {cancelable: true, bubbles: true}));
          return dormir(2500).then(function () { var c = $("#chat"); if (c) c.scrollTop = c.scrollHeight; return c; });
        }},
      {t: "QTE responde con el plan: propone un precio de entrada, uno de salida y la pérdida máxima, y te invita a activarlo en el Modo Piloto.",
        a: function () { return $("#chat"); }},
      {t: "En Mi wallet ves tus posiciones virtuales, el resultado de cada una y qué ve hoy el motor sobre cada activo.",
        a: function () { return cerrarFicha().then(function () { return ir("wallet"); }).then(function () { return $("#contenido"); }); }},
      {t: "En Alertas llegan los avisos: cuando el precio se acerca a tu entrada, cuando cambia la lectura del motor, cuando llega a tu objetivo o a tu pérdida máxima. Se pueden recibir también con la página cerrada.",
        a: function () { return ir("alertas").then(function () { return $("#contenido"); }); }},
      {t: "En Observados quedan los activos que seguís, y la cola de investigación automática del motor.",
        a: function () { return ir("observados").then(function () { return $("#contenido"); }); }}
    ];
    function quitar(id) { var m = document.getElementById(id); if (m) m.remove(); return dormir(300); }
    p.push(
      {t: "Este es AVISADO, junto a la campana. Acá cada cliente arma sus propios informes sin depender de nadie: elige qué recibir, como oportunidades de compra y venta, riesgo en su wallet o cambios del Modo Piloto; cada cuánto, desde inmediato hasta semanal; y por dónde: dentro del sitio, con avisos push o por correo.",
        a: function () { if (window.QTE150_AVISADO) window.QTE150_AVISADO.abrir("config"); return esperar("#avDlg .caja"); }},
      {t: "La configuración se guarda en el servidor, en la cuenta del cliente: es la misma en todos los productos y en cualquier dispositivo. Puede pedir un informe de prueba, ver el historial de cada envío con su estado, y pausar los avisos.",
        a: function () { return esperar("#avDlg .av-acc"); }},
      {t: "Ahora Mis plataformas de inversión. El cliente conecta sus cuentas en intermediarios externos, ve saldos, posiciones, órdenes y movimientos de todas juntas, y elige su preferida. El dinero queda siempre en el intermediario, y QTE nunca pide permisos de retiro.",
        a: function () { return quitar("avDlg").then(function () { if (window.QTE150_PLAT) window.QTE150_PLAT.abrir("resumen"); return esperar("#plDlg .caja"); }); }},
      {t: "Hay tres modos separados: aprendizaje, simulación o sandbox, e inversión real, que está bloqueada hasta tener la autorización y las aprobaciones correspondientes.",
        a: function () { return esperar("#plDlg .pl-modos"); }},
      {t: "Desde cualquier ficha se puede comprar o vender en la plataforma elegida. Antes de enviar nada, una pantalla de revisión muestra la comisión, el riesgómetro, la lectura de QTE y las advertencias, y permite activar el Modo Piloto.",
        a: function () {
          return quitar("plDlg").then(function () { var b = $("article.card button[data-a='op_comprar']"); if (!b) return ir(window.QTE150.MODOS[window.QTE150.estado.modo][0]); })
            .then(function () { return clic("article.card button[data-a='op_comprar']"); }).then(function () { return esperar("#orDlg #orRev"); })
            .then(function (b) { if (b) b.click(); return esperar("#orDlg .pl-rev"); });
        }}
    );
    if (V === "lithium") p.push(
      {t: "LITHIUM agrega Instrumentos y acontecimientos: para cada mercado, litio, petróleo, gas o minerales, responde siete preguntas: qué acontecimiento se forma, qué mercado afecta, qué instrumentos tienen exposición comprobable, qué dirección ve el motor, qué alternativas hay, dónde se operan y con qué riesgo.",
        a: function () { return quitar("orDlg").then(function () { return ir("instrumentos"); }).then(function () { return esperar(".li-7"); }); }},
      {t: "Nunca confunde la materia prima con la empresa que la produce: mide cuánto se mueven juntas y muestra la divergencia reciente. Y desde cada instrumento se puede comprar, vender, observar, profundizar, activar el Modo Piloto o sumarlo a AVISADO.",
        a: function () { return esperar(".li-div").then(function (x) { return x ? x.closest("article") : $(".li-ins"); }); }});
    else p.push({t: "Cierro la revisión sin confirmar: en la demo las órdenes van al Simulador QTE o al sandbox del intermediario.", a: function () { return quitar("orDlg").then(function () { return $("#contenido"); }); }});
    if (V === "lithium") p.push({t: "LITHIUM suma el mapa mundial interactivo de acontecimientos del sector energético, que se abre desde esta pestaña.", a: function () { return $("a.tabmapa"); }});
    p.push(
      {t: "En el nivel profesional, un agente administra las wallets de varios clientes y puede crear contratos tokenizados con dinero en escrow, preparados para WorkLoom. En la demo, el dinero es virtual.",
        a: function () { return modo("profesional").then(function () { return ir("clientes"); }).then(function () { return $("#contenido"); }); }},
      {t: "Y en el nivel inicial, la plataforma guía paso a paso y ofrece una biblioteca de cursos para aprender a leer el mercado.",
        a: function () { return modo("inicial").then(function () { return ir("cursos"); }).then(function () { return $("#contenido"); }); }},
      {t: "Eso es " + NOMBRE + ": detecta, explica por qué, sugiere a cuánto comprar y vender, y acompaña al cliente con el Modo Piloto. Gracias por ver la demostración.",
        a: function () { return modo("intermedio").then(function () { return ir("vigentes"); }).then(function () { return $("header.top"); }); }}
    );
    return p;
  }
  function guionApostando() {
    return [
      {t: "Bienvenido a la demostración automática de APOSTANDO. El motor QTE calcula su propia probabilidad para cada resultado y la compara con lo que pagan las casas de apuestas, con cuotas actuales. No se hacen apuestas reales.",
        a: function () { return modo("intermedio").then(function () { return ir("recomienda"); }).then(function () { return $("header.top"); }); }},
      {t: "APOSTANDO recomienda: los partidos ordenados por valor, donde QTE ve más que la casa, o por lo más probable. Podés cambiar el orden con estos botones.",
        a: function () { return esperar("#contenido [data-o]").then(function (b) { return b ? b.parentNode : $("#contenido"); }); }},
      {t: "Cada tarjeta muestra el partido, la opción, la probabilidad de QTE, la mejor cuota y en qué casa está. Abro la primera.",
        a: function () { return esperar("#contenido [data-a='ver']").then(function (b) { return b ? (b.closest("article") || b) : $("#contenido"); }); }},
      {t: "Esta es la ficha del partido. Los mercados están agrupados: resultado, goles, tiempos, hándicap, córners, tarjetas y goleadores. Arriba se indica si el mercado tiene capacidad predictiva medida o es solo informativo.",
        a: function () { return clic("#contenido [data-a='ver']").then(function () { return esperar("#tablaComp"); }).then(function () { return esperar(".evalmk") ; }); }},
      {t: "La tabla muestra cada opción con la probabilidad de QTE, su cuota justa, el riesgo real de perder y la mejor cuota disponible, con el enlace a la casa.",
        a: function () { return $("#tablaComp"); }},
      {t: "Al costado, el riesgómetro: muestra dónde se ubica QTE entre ganar, empatar o perder, y dónde se ubican las casas. Si las dos agujas están lejos, ahí está la diferencia a estudiar.",
        a: function () { return $(".rmcaja"); }},
      {t: "Elijo una opción para comparar casa por casa: cuota, probabilidad implícita, ajustada por margen, la diferencia con QTE y el grado de coincidencia: coincide, duda o discrepa.",
        a: function () { return clic("#tablaComp button[data-op]").then(function () { return esperar(function () { return porTexto("#modal h3", "comparación por casa"); }); }); }},
      {t: "Con el simulador ingresás un importe y ves cuánto cobrarías en cada casa, la ganancia neta, la pérdida posible y el valor esperado según QTE. El usuario después apuesta, si quiere, desde la aplicación de su casa.",
        a: function () { return esperar("#simTabla").then(function (e) { return e || $("#simMonto"); }); }},
      {t: "El comparador de casas lista las casas con cuotas actuales, cuántos partidos cubre cada una y su territorio.",
        a: function () { return cerrarFicha().then(function () { return ir("comparador"); }).then(function () { return $("#contenido"); }); }},
      {t: "En Yo quiero apostar, el usuario escribe cualquier partido. Si está en la base, QTE lo evalúa en el momento; si no, queda como pedido de investigación.",
        a: function () { return ir("quiero").then(function () { return $("#iquiero") || $("#contenido"); }); }},
      {t: "Transparencia y metodología muestra los resultados reales, mercado por mercado, contra el control y contra la casa, incluidas las pérdidas. No ocultamos nada.",
        a: function () { return ir("transparencia").then(function () { return $("#contenido"); }); }},
      {t: "Eso es APOSTANDO: la probabilidad propia de QTE, comparada con todas las casas, con el riesgo a la vista. Gracias por ver la demostración.",
        a: function () { return ir("recomienda").then(function () { return $("header.top"); }); }}
    ];
  }
  var PASOS = AP ? guionApostando() : guionProducto();

  /* ---------------------------------------------------------------- voz */
  var VOZ = null;
  function elegirVoz() {
    if (!window.speechSynthesis) return;
    var vs = speechSynthesis.getVoices();
    VOZ = vs.filter(function (v) { return /^es[-_](AR|419|US|MX)/i.test(v.lang); })[0] || vs.filter(function (v) { return /^es/i.test(v.lang); })[0] || null;
  }
  if (window.speechSynthesis) { elegirVoz(); speechSynthesis.onvoiceschanged = elegirVoz; }
  function decir(t, fin) {
    var ms = Math.max(4500, t.split(/\s+/).length * 380);
    if (!st.voz || !window.speechSynthesis) { st.timer = setTimeout(fin, ms); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(t); u.lang = VOZ ? VOZ.lang : "es-AR"; if (VOZ) u.voice = VOZ; u.rate = 1.02;
    var hecho = false; function ok() { if (!hecho) { hecho = true; st.timer = setTimeout(fin, 1300); } }
    u.onend = ok; u.onerror = ok;
    st.timer = setTimeout(ok, ms + 6000);   // respaldo si el navegador no avisa el final
    speechSynthesis.speak(u);
  }

  /* ---------------------------------------------------------------- panel */
  var panel = null;
  function armarPanel() {
    if (panel) return;
    panel = document.createElement("div"); panel.className = "ad-panel";
    panel.innerHTML = "<div class='ad-cab'><b>▶ Autodemo · " + NOMBRE + "</b><span class='ad-n'></span></div><div class='ad-bar'><i></i></div><p class='ad-t'></p>" +
      "<div class='ad-ctl'><button data-c='ant' title='Paso anterior'>⏮</button><button data-c='pausa' title='Pausa / seguir'>⏸</button><button data-c='sig' title='Paso siguiente'>⏭</button>" +
      "<button data-c='voz' title='Voz'>🔊</button><button data-c='fin' title='Salir de la autodemo'>✖ Salir</button></div>";
    document.body.appendChild(panel);
    panel.querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { control(b.getAttribute("data-c")); }); });
  }
  function control(c) {
    if (c === "fin") return terminar();
    if (c === "voz") { st.voz = !st.voz; panel.querySelector("[data-c=voz]").textContent = st.voz ? "🔊" : "🔇"; if (!st.voz && window.speechSynthesis) speechSynthesis.cancel(); return; }
    if (c === "pausa") {
      st.pausa = !st.pausa; panel.querySelector("[data-c=pausa]").textContent = st.pausa ? "▶" : "⏸";
      if (st.pausa) { clearTimeout(st.timer); if (window.speechSynthesis) speechSynthesis.cancel(); } else paso(st.i);
      return;
    }
    if (c === "sig") return paso(Math.min(PASOS.length - 1, st.i + 1));
    if (c === "ant") return paso(Math.max(0, st.i - 1));
  }
  function paso(i) {
    clearTimeout(st.timer); if (window.speechSynthesis) speechSynthesis.cancel();
    st.i = i; var g = ++st.gen, p = PASOS[i];
    panel.querySelector(".ad-n").textContent = "Paso " + (i + 1) + " de " + PASOS.length;
    panel.querySelector(".ad-bar i").style.width = (100 * (i + 1) / PASOS.length) + "%";
    panel.querySelector(".ad-t").textContent = p.t;
    Promise.resolve().then(p.a).catch(function () { return null; }).then(function (e) {
      if (g !== st.gen) return;
      foco(e && e.nodeType === 1 ? e : null);
      if (st.pausa) return;
      decir(p.t, function () { if (g !== st.gen || st.pausa) return; if (i + 1 < PASOS.length) paso(i + 1); else terminar(true); });
    });
  }
  function iniciar() {
    if (st.on) return; st.on = true; st.pausa = false; armarPanel(); panel.classList.remove("oculto");
    document.body.classList.add("ad-activa"); paso(0);
  }
  function terminar(completa) {
    st.on = false; st.gen++; clearTimeout(st.timer); if (window.speechSynthesis) speechSynthesis.cancel();
    foco(null); document.body.classList.remove("ad-activa"); if (panel) panel.classList.add("oculto");
    Q.toast(completa ? "Autodemo terminada. Podés volver a verla con «▶ Autodemo»." : "Autodemo detenida.");
  }

  /* ---------------------------------------------------------------- botones de inicio */
  var b = document.createElement("button"); b.className = "ad-boton"; b.type = "button"; b.textContent = "▶ Autodemo"; b.title = "Recorrido automático y narrado de la demo";
  b.addEventListener("click", iniciar);
  var salir = $("#salir"); if (salir && salir.parentNode) salir.parentNode.insertBefore(b, salir);
  var pedida = /[?&]autodemo=1\b/.test(location.search) || location.hash === "#autodemo";
  if (pedida) {
    var lg = $("#login form"); if (lg) lg.insertAdjacentHTML("beforeend", "<p class='nota'>Al ingresar, arranca la autodemo.</p>");
    esperar(function () { var a = $("#app"); return a && !a.classList.contains("oculto") && document.querySelector("#tabs button") ? a : null; }, 600000).then(function (a) {
      if (!a) return;
      /* la voz necesita un toque del usuario: un botón grande para comenzar */
      var cta = document.createElement("div"); cta.className = "ad-cta";
      cta.innerHTML = "<button type='button'>▶ Comenzar la autodemo de " + NOMBRE + "</button><small>Recorrido automático y narrado · podés pausarlo cuando quieras</small>";
      document.body.appendChild(cta);
      cta.querySelector("button").addEventListener("click", function () { cta.remove(); iniciar(); });
    });
  }
  window.QTE150_AUTODEMO = {iniciar: iniciar, terminar: terminar, pasos: PASOS.length};
})();
