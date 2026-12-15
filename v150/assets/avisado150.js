/* QTE V150 · AVISADO: centro universal de notificaciones. El cliente elige qué recibir, cada cuánto, por qué canal y sobre qué activos.
   Todo se guarda en el SERVIDOR asociado a la cuenta (no en el navegador): igual en los cuatro productos y en cualquier dispositivo.
   Sin JS inline (CSP). */
(function () {
  "use strict";
  var Q = window.QTE150; if (!Q) return;
  var esc = Q.esc, $ = function (s, r) { return (r || document).querySelector(s); };
  var datos = null, pestana = "config";
  var ERR = {frecuencia_invalida: "Frecuencia no válida.", hora_invalida: "Hora no válida (HH:MM).", horarios_invalidos: "Horarios no válidos (HH:MM, hasta 12).",
    zona_invalida: "Zona horaria no válida.", correo_invalido: "La dirección de correo no es válida.", falta_correo: "Para recibir por correo, escribí tu dirección.", whatsapp_invalido: "El número de WhatsApp debe tener formato internacional (+54911…).",
    falta_whatsapp: "Para recibir por WhatsApp, escribí tu número.", zeroph_invalido: "Usuario de ZEROPH no válido.", falta_zeroph: "Para recibir por ZEROPH, escribí tu usuario.",
    limite_pruebas: "Ya pediste 5 informes de prueba en la última hora. Probá más tarde.", horizonte_max_invalido: "Horizonte no válido (1 a 400 sesiones).",
    variacion_min_invalido: "Variación no válida (0 a 100 %)."};

  /* ---------------------------------------------------------------- botón junto a la campana */
  var bt = document.createElement("button"); bt.type = "button"; bt.className = "av-cab"; bt.id = "avisadoBtn";
  bt.title = "AVISADO: configurá tus propios informes y avisos";
  bt.innerHTML = "📣 AVISADO<b id='avN'></b>";
  var camp = $("#campana") || $("#salir");
  if (camp && camp.parentNode) camp.parentNode.insertBefore(bt, camp.nextSibling);
  bt.addEventListener("click", function () { abrir("config"); });

  function cargar() {
    return Q.api("avisado").then(function (d) { datos = d; var n = d.sin_leer || 0; $("#avN").textContent = n ? " " + n : ""; return d; });
  }
  setTimeout(function () { cargar().catch(function () {}); }, 1500);
  setInterval(function () { if (!document.hidden) cargar().catch(function () {}); }, 120000);
  if (/avisado/.test(location.hash)) setTimeout(function () { abrir("bandeja"); }, 1800);

  function abrir(p) {
    pestana = p || pestana;
    cargar().then(pintar).catch(function (e) { Q.toast("AVISADO: " + e.message); });
  }

  function chk(nombre, valor, marcado, texto, deshab, nota) {
    return "<label class='av-chk" + (deshab ? " av-off" : "") + "'><input type='checkbox' name='" + nombre + "' value='" + esc(valor) + "'" + (marcado ? " checked" : "") +
      (deshab ? " disabled" : "") + "> " + esc(texto) + (nota ? " <span class='nota'>" + esc(nota) + "</span>" : "") + "</label>";
  }

  function pintar() {
    var viejo = $("#avDlg"); if (viejo) viejo.remove();
    var d = document.createElement("div"); d.id = "avDlg"; d.className = "modal on";
    var p = datos.preferencias;
    var cab = "<div class='caja av-caja'><div class='av-top'><h3>📣 AVISADO <small class='nota'>centro de notificaciones QTE</small></h3>" +
      "<span class='av-estado " + (p.pausado ? "pausa" : "ok") + "'>" + (p.pausado ? "⏸ En pausa" : "● Activo") + "</span></div>" +
      "<p class='nota'>Tu configuración se guarda en el servidor, en tu cuenta: es la misma en Trading Predictive, LITHIUM, Cereales y APOSTANDO, desde cualquier dispositivo." +
      (datos.ultimo_informe ? " Último informe: " + esc(datos.ultimo_informe.replace("T", " ").replace("Z", " UTC")) + "." : "") + "</p>" +
      "<nav class='av-tabs'><button data-t='config'" + (pestana === "config" ? " class='on'" : "") + ">⚙ Mis preferencias</button>" +
      "<button data-t='bandeja'" + (pestana === "bandeja" ? " class='on'" : "") + ">📥 Historial de avisos" + (datos.sin_leer ? " (" + datos.sin_leer + ")" : "") + "</button>" +
      "<button data-t='previa'" + (pestana === "previa" ? " class='on'" : "") + ">👁 Qué recibiría hoy</button></nav><div id='avCuerpo'></div>" +
      "<div class='acciones av-acc'><button class='p' id='avGuardar'>💾 Guardar configuración</button><button id='avPrueba'>✉ Enviarme un informe de prueba</button>" +
      "<button id='avHist'>📜 Ver historial de avisos</button><button id='avMod'>✏ Modificar preferencias</button>" +
      "<button id='avPausa'>" + (p.pausado ? "▶ Reanudar" : "⏸ Pausar") + "</button><button id='avCerrar'>Cerrar</button></div><p id='avMsg' class='nota'></p></div>";
    d.innerHTML = cab; document.body.appendChild(d);
    d.addEventListener("click", function (e) { if (e.target === d) d.remove(); });
    d.querySelectorAll(".av-tabs button").forEach(function (b) { b.addEventListener("click", function () { pestana = b.getAttribute("data-t"); pintar(); }); });
    $("#avCerrar").addEventListener("click", function () { d.remove(); });
    $("#avGuardar").addEventListener("click", guardar);
    $("#avPrueba").addEventListener("click", prueba);
    $("#avHist").addEventListener("click", function () { pestana = "bandeja"; pintar(); });
    $("#avMod").addEventListener("click", function () { pestana = "config"; pintar(); });
    $("#avPausa").addEventListener("click", function () {
      Q.api("avisado/pausa", {pausado: !p.pausado}).then(function (r) { msg(r.pausado ? "AVISADO quedó en pausa: no se envía nada hasta que lo reanudes." : "AVISADO reanudado."); return cargar(); }).then(pintar)
        .catch(function (e) { msg("Error: " + e.message, true); });
    });
    if (pestana === "config") config(p); else if (pestana === "bandeja") bandeja(); else previa();
    $("#avGuardar").style.display = pestana === "config" ? "" : "none";
  }

  function msg(t, mal) { var m = $("#avMsg"); if (m) { m.textContent = t; m.className = mal ? "mal" : "nota bien"; } }

  function config(p) {
    var c = datos.canales, cats = datos.categorias;
    var h = "<form id='avForm' class='av-form'>";
    h += "<fieldset><legend>1 · Qué quiero recibir</legend><div class='av-grid'>" + cats.map(function (k) {
      return chk("cat", k.clave, p.categorias.indexOf(k.clave) >= 0, k.nombre); }).join("") + "</div>" +
      "<p class='nota'><button type='button' id='avTodas'>Marcar todas</button> <button type='button' id='avNinguna'>Desmarcar todas</button></p></fieldset>";
    h += "<fieldset><legend>2 · Cada cuánto</legend><div class='av-grid'>" + Object.keys(datos.frecuencias).map(function (k) {
      return "<label class='av-chk'><input type='radio' name='frec' value='" + k + "'" + (p.frecuencia === k ? " checked" : "") + "> " + esc(datos.frecuencias[k]) + "</label>"; }).join("") + "</div>" +
      "<div class='av-fila'><label>Hora <input id='avHora' type='time' value='" + esc(p.hora) + "'></label>" +
      "<label>Día (semanal) <select id='avDia'>" + datos.dias.map(function (x) { return "<option" + (p.dia === x ? " selected" : "") + ">" + x + "</option>"; }).join("") + "</select></label>" +
      "<label>Horarios personalizados <input id='avHorarios' value='" + esc((p.horarios || []).join(", ")) + "' placeholder='08:00, 13:00, 18:00'></label>" +
      "<label>Zona horaria <input id='avZona' value='" + esc(p.zona) + "' maxlength='40'></label></div>" +
      "<p class='nota'>" + esc(datos.nota_fuentes) + "</p></fieldset>";
    h += "<fieldset><legend>3 · Por dónde</legend><div class='av-grid'>" +
      chk("canal", "web", p.canales.indexOf("web") >= 0, "Dentro del website", false, c.web.nota) +
      chk("canal", "push", p.canales.indexOf("push") >= 0, "Notificación push (con la página cerrada)", false, c.push.disponible ? c.push.nota : "No configurado en este servidor.") +
      chk("canal", "correo", p.canales.indexOf("correo") >= 0, "Correo electrónico", false, c.correo.nota) +
      chk("canal", "whatsapp", p.canales.indexOf("whatsapp") >= 0, "WhatsApp", false, c.whatsapp.nota) +
      chk("canal", "zeroph", p.canales.indexOf("zeroph") >= 0, "ZEROPH", false, c.zeroph.nota) + "</div>" +
      "<div class='av-fila'><label>Correo de recepción <input id='avCorreo' type='email' maxlength='200' placeholder='" +
      (p.correo_configurado ? "guardado: " + esc(p.correo) + " (escribí uno nuevo para cambiarlo)" : "tu@correo.com") + "'></label>" +
      (p.correo_configurado ? "<label class='av-chk'><input type='checkbox' id='avBorrarCorreo'> Borrar mi correo guardado</label>" : "") + "</div>" +
      "<div class='av-fila'><label>WhatsApp (formato internacional) <input id='avWa' maxlength='20' placeholder='" + (p.whatsapp ? "guardado: " + esc(p.whatsapp) : "+54 9 11 …") + "'></label>" +
      "<label>Usuario de ZEROPH <input id='avZe' maxlength='80' value='" + esc(p.zeroph || "") + "'></label></div>" +
      "<p class='nota'>Por privacidad, el correo y el teléfono guardados se muestran enmascarados.</p></fieldset>";
    h += "<fieldset><legend>4 · Sobre qué</legend><div class='av-fila'><label>Alcance <select id='avAlcance'>" +
      [["todos", "Todos los activos"], ["wallet", "Únicamente mi wallet"], ["observados", "Únicamente mis Observados"], ["especificos", "Activos específicos"]].map(function (o) {
        return "<option value='" + o[0] + "'" + (p.alcance === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>" +
      "<label>Activos específicos <input id='avActivos' value='" + esc((p.activos || []).join(", ")) + "' placeholder='AAPL, GLD, ALB'></label></div>" +
      "<p><b>Productos</b></p><div class='av-grid'>" + [["trading", "Trading Predictive"], ["lithium", "LITHIUM"], ["cereales", "Cereales by QTE.AR"], ["apostando", "APOSTANDO"]].map(function (o) {
        return chk("vert", o[0], p.verticales.indexOf(o[0]) >= 0, o[1]); }).join("") + "</div>" +
      "<p><b>Mercados</b> <span class='nota'>(sin marcar = todos)</span></p><div class='av-grid'>" + datos.mercados_disponibles.map(function (m) {
        return chk("merc", m, p.mercados.indexOf(m) >= 0, m.replace("_", " ").toLowerCase()); }).join("") + "</div>" +
      "<p><b>Países</b> <span class='nota'>(por bolsa de cotización; sin marcar = todos)</span></p><div class='av-grid'>" + datos.paises_disponibles.map(function (m) {
        return chk("pais", m, p.paises.indexOf(m) >= 0, m); }).join("") + "</div>" +
      "<div class='av-fila'><label>Sectores <input id='avSectores' value='" + esc((p.sectores || []).join(", ")) + "' placeholder='energía, minería'></label></div>" +
      "<p class='nota'>" + esc(datos.sectores_nota) + "</p>" +
      "<div class='av-fila'><label>Riesgo máximo <select id='avRiesgo'>" + ["bajo", "medio", "alto"].map(function (x) { return "<option" + (p.riesgo_max === x ? " selected" : "") + ">" + x + "</option>"; }).join("") + "</select></label>" +
      "<label>Horizonte máximo (sesiones) <input id='avHoriz' type='number' min='1' max='400' value='" + (p.horizonte_max || "") + "'></label>" +
      "<label>Variación mínima (%) <input id='avVar' type='number' min='0' max='100' step='0.5' value='" + (p.variacion_min || "") + "'></label></div>" +
      "<p><b>Combinaciones D/M/T determinadas</b> <span class='nota'>(sin marcar = cualquiera)</span></p><div class='av-grid'>" + ["DMT", "DM", "DT", "MT", "D", "M", "T"].map(function (x) {
        return chk("combo", x, p.combinaciones.indexOf(x) >= 0, x); }).join("") + "</div></fieldset></form>";
    $("#avCuerpo").innerHTML = h;
    $("#avTodas").addEventListener("click", function () { document.querySelectorAll("#avForm input[name=cat]").forEach(function (i) { i.checked = true; }); });
    $("#avNinguna").addEventListener("click", function () { document.querySelectorAll("#avForm input[name=cat]").forEach(function (i) { i.checked = false; }); });
  }

  function valores(n) { return Array.prototype.map.call(document.querySelectorAll("#avForm input[name=" + n + "]:checked"), function (i) { return i.value; }); }
  function lista(s) { return String(s || "").split(/[,;\s]+/).map(function (x) { return x.trim(); }).filter(Boolean); }

  function guardar() {
    if (!$("#avForm")) return;
    var b = {categorias: valores("cat"), frecuencia: (document.querySelector("#avForm input[name=frec]:checked") || {}).value, canales: valores("canal"),
      hora: $("#avHora").value, dia: $("#avDia").value, horarios: lista($("#avHorarios").value), zona: $("#avZona").value.trim(),
      alcance: $("#avAlcance").value, activos: lista($("#avActivos").value).map(function (x) { return x.toUpperCase(); }), verticales: valores("vert"),
      mercados: valores("merc"), paises: valores("pais"), sectores: String($("#avSectores").value || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean),
      riesgo_max: $("#avRiesgo").value, horizonte_max: $("#avHoriz").value, variacion_min: $("#avVar").value, combinaciones: valores("combo")};
    var nuevo = $("#avCorreo").value.trim(); if (nuevo) b.correo = nuevo;
    var wa = $("#avWa").value.trim(); if (wa) b.whatsapp = wa;
    b.zeroph = $("#avZe").value.trim();
    if ($("#avBorrarCorreo") && $("#avBorrarCorreo").checked) { b.correo = ""; b.canales = b.canales.filter(function (x) { return x !== "correo"; }); }
    if (!b.categorias.length) { msg("Elegí al menos un tipo de información.", true); return; }
    Q.api("avisado", b).then(function (r) { datos = r; pintar(); msg("✔ Configuración guardada en el servidor, en tu cuenta. Ya rige en todos los productos."); })
      .catch(function (e) { msg("No se guardó: " + (ERR[e.message] || e.message), true); });
  }

  function prueba() {
    msg("Armando el informe de prueba con tu configuración guardada…");
    Q.api("avisado/prueba", {}).then(function (r) {
      var NOM = {web: "Website", push: "Push", correo: "Correo", whatsapp: "WhatsApp", zeroph: "ZEROPH"};
      msg("Informe de prueba (" + r.novedades + " novedades): " + Object.keys(r.canales).map(function (k) { return NOM[k] + " → " + r.canales[k]; }).join(" · "));
      setTimeout(function () { pestana = "bandeja"; cargar().then(pintar).then(function () { msg("Informe de prueba: " + Object.keys(r.canales).map(function (k) { return NOM[k] + " → " + r.canales[k]; }).join(" · ")); }); }, 1200);
    }).catch(function (e) { msg("Error: " + (ERR[e.message] || e.message), true); });
  }

  var EST = {entregado: "✔ entregado", encolado_push: "✔ enviado al servicio push", en_espera: "⏳ en espera (se reintenta)", fallido: "✖ fallido", vencido: "⌛ vencido", omitido: "— omitido"};
  function bandeja() {
    $("#avCuerpo").innerHTML = "<p class='nota'>Cargando…</p>";
    Q.api("avisado/historial").then(function (r) {
      var e = r.envios || [];
      $("#avCuerpo").innerHTML = e.length ? "<p class='nota'>Cada envío queda registrado con su canal, estado, intentos y error. Un mismo informe nunca se repite por el mismo canal.</p>" +
        e.map(function (x) {
          return "<details class='av-env" + (x.canal === "web" && !x.leido ? " nuevo" : "") + "'><summary><b>" + esc(x.asunto) + "</b> · " + esc(x.canal) + " · " + (EST[x.estado] || esc(x.estado)) +
            " · " + esc((x.ts || "").replace("T", " ").replace("Z", " UTC")) + (x.intentos > 1 ? " · " + x.intentos + " intentos" : "") + "</summary>" +
            (x.error ? "<p class='mal'>" + esc(x.error) + "</p>" : "") + (x.ref_proveedor ? "<p class='nota'>Comprobante del proveedor: <code>" + esc(x.ref_proveedor) + "</code></p>" : "") + "<pre class='av-pre'>" + esc(x.texto) + "</pre></details>"; }).join("")
        : "<p class='vacio'>Todavía no hay avisos. Guardá tu configuración y pedí un informe de prueba.</p>";
      if (datos.sin_leer) Q.api("avisado/leidos", {}).then(function () { $("#avN").textContent = ""; datos.sin_leer = 0; }).catch(function () {});
    }).catch(function (er) { $("#avCuerpo").innerHTML = "<p class='mal'>" + esc(er.message) + "</p>"; });
  }

  function previa() {
    $("#avCuerpo").innerHTML = "<p class='nota'>Calculando con los datos actuales del motor…</p>";
    Q.api("avisado/vista_previa").then(function (r) {
      $("#avCuerpo").innerHTML = "<p class='nota'>Novedades que todavía no te informamos, con tu configuración guardada: <b>" + r.total + "</b>. Se envían según la frecuencia elegida.</p>" +
        "<pre class='av-pre'>" + esc(r.texto) + "</pre>";
    }).catch(function (er) { $("#avCuerpo").innerHTML = "<p class='mal'>" + esc(er.message) + "</p>"; });
  }

  window.QTE150_AVISADO = {abrir: abrir};
})();
