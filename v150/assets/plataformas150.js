/* QTE V150 · MIS PLATAFORMAS DE INVERSIÓN + COMPRAR / VENDER en el intermediario (sandbox / paper; real deshabilitado).
   El cliente conecta sus cuentas, ve saldos, posiciones, órdenes y movimientos, elige su preferida y consolida sus wallets.
   Toda orden pasa por una pantalla de revisión antes de confirmar. Sin JS inline (CSP). */
(function () {
  "use strict";
  var Q = window.QTE150; if (!Q || Q.AP) return;
  var esc = Q.esc, num = Q.num, $ = function (s, r) { return (r || document).querySelector(s); };
  var est = null, vista = "resumen", sel = null;
  var ERR = {credenciales_invalidas: "Faltan las claves o no tienen el formato esperado.", solo_claves_paper: "Solo se aceptan claves PAPER de Alpaca (empiezan con PK). Nunca cargues claves de dinero real.",
    proveedor_no_conectable: "Este intermediario no se puede conectar todavía (ver motivo en la lista).", falta_capital: "Indicá el capital a invertir.",
    falta_precio_limite: "Para una orden limitada indicá el precio.", cantidad_mayor_que_posicion: "No tenés esa cantidad en esta plataforma.",
    stop_mayor_que_precio: "El stop loss tiene que estar por debajo del precio de compra.", objetivo_menor_que_precio: "El take profit tiene que estar por encima del precio de compra.",
    instrumento_no_disponible_en_plataforma: "Ese instrumento no se opera en la plataforma elegida.", capital_insuficiente_para_una_accion: "Con ese capital no alcanza para una acción entera (las limitadas y bracket de Alpaca requieren acciones enteras).",
    revision_vencida: "La revisión venció (10 minutos). Armala de nuevo.", revision_inexistente: "Esa revisión ya se usó o no existe.", no_se_puede_desconectar: "El Simulador QTE no se desconecta."};
  function err(e) { var m = String(e.message || e); return ERR[m] || m; }
  var ESTADO = {disponible: "✔ disponible", disponible_con_claves: "✔ disponible con tus claves de prueba", bloqueado_ubicacion: "⛔ bloqueado por ubicación",
    sin_sandbox_spot: "⏳ sin entorno de prueba", requiere_aprobacion: "⏳ requiere aprobación del proveedor"};

  var bt = document.createElement("button"); bt.type = "button"; bt.className = "pl-cab"; bt.textContent = "💼 Mis plataformas";
  bt.title = "Conectá tus cuentas de inversión (sandbox) y operá desde QTE";
  var ref = $("#avisadoBtn") || $("#campana");
  if (ref && ref.parentNode) ref.parentNode.insertBefore(bt, ref.nextSibling);
  bt.addEventListener("click", function () { abrir("resumen"); });

  function cargar() { return Q.api("plataformas").then(function (d) { est = d; return d; }); }
  function modal(html, id) {
    var v = $("#" + id); if (v) v.remove();
    var d = document.createElement("div"); d.id = id; d.className = "modal on"; d.innerHTML = "<div class='caja av-caja'>" + html + "</div>";
    document.body.appendChild(d); d.addEventListener("click", function (e) { if (e.target === d) d.remove(); }); return d;
  }
  function msg(id, t, mal) { var m = $("#" + id); if (m) { m.textContent = t; m.className = mal ? "mal" : "nota bien"; } }

  function abrir(v) { vista = v || vista; cargar().then(pintar).catch(function (e) { Q.toast("Plataformas: " + err(e)); }); }

  function pintar() {
    var c = est.conexiones, pref = c.filter(function (x) { return x.preferida; })[0];
    var h = "<div class='av-top'><h3>💼 Mis plataformas de inversión</h3><span class='av-estado ok'>Modo: " + esc(est.modo) + "</span></div>" +
      "<p class='nota'>" + esc(est.nota) + "</p>" +
      "<div class='pl-modos'>" + Object.keys(est.modos).map(function (k) {
        return "<button data-m='" + k + "' class='" + (est.modo === k ? "on" : "") + (k === "real" ? " off" : "") + "' title='" + esc(est.modos[k]) + "'>" +
          {aprendizaje: "🎓 Aprendizaje", simulacion: "🧪 Simulación / sandbox", real: "🔒 Inversión real"}[k] + "</button>"; }).join("") + "</div>" +
      "<p class='nota'>" + esc(est.modos[est.modo]) + "</p>" +
      "<nav class='av-tabs'>" + [["resumen", "📊 Consolidado"], ["cuentas", "🔗 Conectar / desconectar"], ["detalle", "🏦 Una plataforma"], ["ordenes", "🧾 Mis órdenes"]].map(function (t) {
        return "<button data-t='" + t[0] + "'" + (vista === t[0] ? " class='on'" : "") + ">" + t[1] + "</button>"; }).join("") + "</nav><div id='plCuerpo'><p class='nota'>Cargando…</p></div>" +
      "<div class='acciones av-acc'><button id='plConc'>🔄 Conciliar con los proveedores</button><button id='plCerrar'>Cerrar</button></div><p id='plMsg' class='nota'></p>";
    var d = modal(h, "plDlg");
    d.querySelectorAll(".av-tabs button").forEach(function (b) { b.addEventListener("click", function () { vista = b.getAttribute("data-t"); pintar(); }); });
    d.querySelectorAll(".pl-modos button").forEach(function (b) { b.addEventListener("click", function () {
      Q.api("plataformas/modo", {modo: b.getAttribute("data-m")}).then(function () { return cargar(); }).then(pintar).catch(function (e) { msg("plMsg", err(e), true); }); }); });
    $("#plCerrar").addEventListener("click", function () { d.remove(); });
    $("#plConc").addEventListener("click", function () {
      Q.api("plataformas/conciliar", {}).then(function (r) { msg("plMsg", "Conciliación: " + r.revisadas + " órdenes actualizadas" + (r.diferencias.length ? " · " + r.diferencias.map(function (x) { return "orden " + x.orden + ": " + x.tipo; }).join(", ") : " · sin diferencias") + "."); if (vista !== "cuentas") pintar(); })
        .catch(function (e) { msg("plMsg", err(e), true); }); });
    if (vista === "resumen") resumen(); else if (vista === "cuentas") cuentas(); else if (vista === "detalle") detalle(sel || (pref || c[0] || {}).n); else ordenes();
  }

  function tablaPos(pos, n) {
    return pos && pos.length ? "<table class='comp'><tr><th>Activo</th><th>Cantidad</th><th>Precio prom.</th><th>Precio actual</th><th>Valor</th><th>Resultado</th><th></th></tr>" +
      pos.map(function (p) { return "<tr><td><b>" + esc(p.simbolo) + "</b></td><td>" + num(p.cantidad, 6) + "</td><td>" + (p.precio_prom != null ? num(p.precio_prom, 4) : "—") + "</td><td>" +
        (p.precio_actual != null ? num(p.precio_actual, 4) : "—") + "</td><td>" + (p.valor != null ? num(p.valor, 2) : "—") + "</td><td class='" + ((p.resultado || 0) < 0 ? "mal" : "bien") + "'>" +
        (p.resultado != null ? num(p.resultado, 2) : "—") + "</td><td>" + (n ? "<button class='op-b v' data-vs='" + esc(p.simbolo) + "' data-n='" + n + "'>VENDER</button>" : "") + "</td></tr>"; }).join("") + "</table>"
      : "<p class='vacio'>Sin posiciones.</p>";
  }
  function enlazarVentas(cont) {
    cont.querySelectorAll("button[data-vs]").forEach(function (b) { b.addEventListener("click", function () {
      var s = b.getAttribute("data-vs");
      Q.api("buscar?q=" + encodeURIComponent(s.replace("-USD", ""))).then(function (r) {
        var x = (r.resultados || []).filter(function (y) { return y.simbolo === s || y.simbolo === s + "-USD"; })[0] || (r.resultados || [])[0];
        if (!x) throw new Error("No encuentro la ficha de " + s + " en este producto.");
        return Q.api("ficha?id=" + encodeURIComponent(x.id));
      }).then(function (f) { orden(f, "venta", +b.getAttribute("data-n")); }).catch(function (e) { msg("plMsg", err(e), true); });
    }); });
  }

  function resumen() {
    Q.api("plataformas/consolidado").then(function (r) {
      $("#plCuerpo").innerHTML = "<div class='kpis'><div><b>" + num(r.total_usd.valor, 2) + " USD</b><span>valor consolidado</span></div><div><b>" + num(r.total_usd.efectivo, 2) +
        " USD</b><span>efectivo disponible</span></div><div><b>" + r.plataformas.length + "</b><span>plataformas</span></div></div><p class='nota'>" + esc(r.nota) + "</p>" +
        r.plataformas.map(function (p) {
          var c = p.plataforma, s = p.saldos || {};
          return "<section class='pl-card'><h4>" + esc(c.alias) + " <small class='nota'>" + esc(c.nombre) + " · " + esc(c.tipo) + (c.preferida ? " · ⭐ preferida" : "") + "</small></h4>" +
            (p.error ? "<p class='mal'>" + esc(p.error) + "</p>" : "<p>Efectivo <b>" + num(s.efectivo, 2) + " " + esc(s.moneda || "") + "</b> · Poder de compra " + num(s.poder_compra, 2) +
              (s.valor_cartera != null ? " · Valor " + num(s.valor_cartera, 2) : "") + " · Órdenes abiertas " + p.ordenes_abiertas + (s.respuesta_fija ? " · <span class='chip sub'>respuesta fija del sandbox</span>" : "") +
              (s.simulacion ? " · <span class='chip sub'>simulación</span>" : "") + "</p>" + tablaPos(p.posiciones, c.n)) + "</section>"; }).join("");
      enlazarVentas($("#plCuerpo"));
    }).catch(function (e) { $("#plCuerpo").innerHTML = "<p class='mal'>" + esc(err(e)) + "</p>"; });
  }

  function cuentas() {
    var cat = est.catalogo;
    var h = "<h4>Mis conexiones</h4>" + est.conexiones.map(function (c) {
      return "<div class='pl-fila'><b>" + esc(c.alias) + "</b> <span class='nota'>" + esc(c.nombre) + " · " + esc(c.pista || "") + " · verificada " + esc((c.verificado || "").replace("T", " ").replace("Z", " UTC")) +
        "</span> " + (c.preferida ? "<span class='chip'>⭐ preferida</span>" : "<button data-pref='" + c.n + "'>⭐ Hacer preferida</button>") +
        (c.proveedor !== "simulador" ? " <button data-desc='" + c.n + "'>Desconectar</button>" : "") + " <button data-ver='" + c.n + "'>Ver</button></div>"; }).join("") +
      "<h4>Conectar una plataforma</h4><table class='comp'><tr><th>Intermediario</th><th>Mercados</th><th>Estado</th><th>Comisión</th></tr>" + Object.keys(cat).map(function (k) {
        var p = cat[k]; return "<tr><td><b>" + esc(p.nombre) + "</b><div class='nota'>" + esc(p.nota) + "</div></td><td>" + esc(p.mercados.join(", ")) + "</td><td>" + (ESTADO[p.estado] || esc(p.estado)) +
          "</td><td>" + esc(p.comision) + "</td></tr>"; }).join("") + "</table>" +
      "<form id='plCon' class='av-form'><fieldset><legend>Nueva conexión</legend><div class='av-fila'><label>Plataforma <select id='plProv'>" +
      Object.keys(cat).filter(function (k) { return k !== "simulador" && /^disponible/.test(cat[k].estado); }).map(function (k) { return "<option value='" + k + "'>" + esc(cat[k].nombre) + "</option>"; }).join("") +
      "</select></label><label>Nombre para reconocerla <input id='plAlias' maxlength='40' placeholder='Mi cuenta de prueba'></label></div>" +
      "<div class='av-fila' id='plClaves'><label>API Key ID (PAPER) <input id='plKey' autocomplete='off' maxlength='120' placeholder='PK…'></label><label>Secret <input id='plSec' type='password' autocomplete='off' maxlength='120'></label></div>" +
      "<p class='nota' id='plAyuda'></p><button class='p'>🔗 Conectar</button></fieldset></form>" +
      "<p class='nota'>🔒 Las claves se verifican contra el proveedor, se guardan cifradas en el servidor y nunca se muestran de nuevo. Usá claves de PRUEBA, " +
      "solo con permisos de operar: QTE nunca pide ni usa permisos de retiro. Al desconectar, la clave se borra.</p>";
    $("#plCuerpo").innerHTML = h;
    function ayuda() { var k = $("#plProv").value; $("#plClaves").style.display = cat[k].credenciales.length ? "" : "none"; $("#plAyuda").textContent = cat[k].obtener ? "Cómo obtenerlas: " + cat[k].obtener : cat[k].nota; }
    if ($("#plProv").options.length) { $("#plProv").addEventListener("change", ayuda); ayuda(); }
    $("#plCon").addEventListener("submit", function (e) {
      e.preventDefault(); msg("plMsg", "Verificando con el proveedor…");
      Q.api("plataformas/conectar", {proveedor: $("#plProv").value, alias: $("#plAlias").value.trim(), key_id: ($("#plKey") || {}).value, secret: ($("#plSec") || {}).value})
        .then(function (r) { if ($("#plSec")) $("#plSec").value = ""; sel = r.n; vista = "detalle"; return cargar(); }).then(function () { pintar(); msg("plMsg", "✔ Plataforma conectada y verificada con el proveedor."); })
        .catch(function (er) { if ($("#plSec")) $("#plSec").value = ""; msg("plMsg", "No se conectó: " + err(er), true); });
    });
    $("#plCuerpo").querySelectorAll("[data-pref]").forEach(function (b) { b.addEventListener("click", function () { Q.api("plataformas/preferida", {n: +b.getAttribute("data-pref")}).then(cargar).then(pintar); }); });
    $("#plCuerpo").querySelectorAll("[data-desc]").forEach(function (b) { b.addEventListener("click", function () {
      if (!window.confirm("¿Desconectar esta plataforma? Se borra la clave guardada (tus activos siguen en el intermediario).")) return;
      Q.api("plataformas/desconectar", {n: +b.getAttribute("data-desc")}).then(cargar).then(function () { pintar(); msg("plMsg", "Plataforma desconectada y clave borrada."); }).catch(function (e) { msg("plMsg", err(e), true); }); }); });
    $("#plCuerpo").querySelectorAll("[data-ver]").forEach(function (b) { b.addEventListener("click", function () { sel = +b.getAttribute("data-ver"); vista = "detalle"; pintar(); }); });
  }

  function detalle(n) {
    if (!n) { $("#plCuerpo").innerHTML = "<p class='vacio'>Conectá una plataforma.</p>"; return; }
    sel = n;
    var opts = est.conexiones.map(function (c) { return "<option value='" + c.n + "'" + (c.n === n ? " selected" : "") + ">" + esc(c.alias) + "</option>"; }).join("");
    $("#plCuerpo").innerHTML = "<label>Plataforma <select id='plSel'>" + opts + "</select></label><div id='plDet'><p class='nota'>Consultando al proveedor…</p></div>";
    $("#plSel").addEventListener("change", function () { detalle(+$("#plSel").value); });
    Q.api("plataformas/resumen?n=" + n).then(function (r) {
      var s = r.saldos || {};
      $("#plDet").innerHTML = (r.errores ? "<p class='mal'>" + esc(r.errores.join(" · ")) + "</p>" : "") +
        "<h4>Saldos</h4><div class='kpis'><div><b>" + num(s.efectivo, 2) + " " + esc(s.moneda || "") + "</b><span>efectivo</span></div><div><b>" + num(s.poder_compra, 2) + "</b><span>poder de compra</span></div>" +
        (s.valor_cartera != null ? "<div><b>" + num(s.valor_cartera, 2) + "</b><span>valor de la cuenta</span></div>" : "") + "<div><b>" + esc(s.cuenta || "") + "</b><span>cuenta</span></div></div>" +
        (s.monedas ? "<p class='nota'>" + s.monedas.map(function (m) { return esc(m.moneda) + " " + num(m.disponible, 6); }).join(" · ") + "</p>" : "") +
        (s.respuesta_fija ? "<p class='nota'>⚠ Sandbox de Coinbase: datos fijos de ejemplo del proveedor.</p>" : "") +
        "<h4>Posiciones</h4>" + tablaPos(r.posiciones, n) +
        "<h4>Órdenes pendientes</h4>" + ((r.ordenes_abiertas || []).length ? "<table class='comp'><tr><th>Activo</th><th>Lado</th><th>Tipo</th><th>Cantidad</th><th>Límite</th><th>Ejecutado</th><th>Estado</th></tr>" +
          r.ordenes_abiertas.map(function (o) { return "<tr><td>" + esc(o.simbolo) + "</td><td>" + esc(o.lado) + "</td><td>" + esc(o.tipo) + "</td><td>" + (o.cantidad != null ? num(o.cantidad, 6) : num(o.monto, 2) + " USD") +
            "</td><td>" + (o.precio_limite != null ? num(o.precio_limite, 4) : "—") + "</td><td>" + num(o.ejecutada || 0, 6) + "</td><td>" + esc(o.estado) + "</td></tr>"; }).join("") + "</table>" : "<p class='vacio'>Ninguna.</p>") +
        "<h4>Movimientos</h4>" + ((r.movimientos || []).length ? "<table class='comp'><tr><th>Fecha</th><th>Tipo</th><th>Activo</th><th>Lado</th><th>Cantidad</th><th>Precio</th><th>Importe</th></tr>" +
          r.movimientos.slice(0, 40).map(function (m) { return "<tr><td>" + esc(String(m.ts || "").replace("T", " ").slice(0, 19)) + "</td><td>" + esc(m.tipo) + "</td><td>" + esc(m.simbolo || "") + "</td><td>" + esc(m.lado || "") +
            "</td><td>" + esc(m.cantidad == null ? "" : String(m.cantidad)) + "</td><td>" + esc(m.precio == null ? "" : String(m.precio)) + "</td><td>" + esc(m.importe == null ? "" : String(m.importe)) + "</td></tr>"; }).join("") + "</table>" : "<p class='vacio'>Sin movimientos.</p>");
      enlazarVentas($("#plDet"));
    }).catch(function (e) { $("#plDet").innerHTML = "<p class='mal'>" + esc(err(e)) + "</p>"; });
  }

  function ordenes() {
    Q.api("ordenes").then(function (r) {
      var o = r.ordenes || [];
      $("#plCuerpo").innerHTML = o.length ? "<table class='comp'><tr><th>#</th><th>Fecha</th><th>Plataforma</th><th>Activo</th><th>Lado / tipo</th><th>Cantidad</th><th>Ejecutado</th><th>Precio prom.</th><th>Estado</th><th>Modo</th><th></th></tr>" +
        o.map(function (x) { return "<tr><td>" + x.n + "</td><td>" + esc((x.ts || "").replace("T", " ").replace("Z", "")) + "</td><td>" + esc(x.proveedor) + "</td><td><b>" + esc(x.simbolo) + "</b></td><td>" + esc(x.lado) + " · " + esc(x.tipo) +
          (x.stop_loss ? " · SL " + num(x.stop_loss, 4) : "") + (x.take_profit ? " · TP " + num(x.take_profit, 4) : "") + "</td><td>" + (x.cantidad != null ? num(x.cantidad, 6) : num(x.monto, 2) + " USD") + "</td><td>" + num(x.ejecutada || 0, 6) +
          "</td><td>" + (x.precio_prom ? num(x.precio_prom, 4) : "—") + "</td><td>" + esc(x.estado) + (x.respuesta && x.respuesta.respuesta_fija ? " <span class='chip sub'>resp. fija</span>" : "") + "</td><td>" + esc(x.modo) +
          (x.piloto ? " · 🧭" : "") + "</td><td>" + (/^(aceptada|parcial)$/.test(x.estado) ? "<button data-can='" + x.n + "'>Cancelar</button>" : "") + "</td></tr>"; }).join("") + "</table>"
        : "<p class='vacio'>Todavía no enviaste órdenes. Usá «🏦 COMPRAR en mi plataforma» en una ficha.</p>";
      $("#plCuerpo").querySelectorAll("[data-can]").forEach(function (b) { b.addEventListener("click", function () {
        Q.api("orden/cancelar", {n: +b.getAttribute("data-can")}).then(function (x) { msg("plMsg", "Orden " + x.n + ": " + x.estado); ordenes(); }).catch(function (e) { msg("plMsg", err(e), true); }); }); });
    }).catch(function (e) { $("#plCuerpo").innerHTML = "<p class='mal'>" + esc(err(e)) + "</p>"; });
  }

  /* ---------------------------------------------------------------- formulario de orden → revisión → confirmación */
  function orden(f, lado, plataforma) {
    cargar().then(function () {
      var c = est.conexiones, pref = plataforma || (c.filter(function (x) { return x.preferida; })[0] || c[0] || {}).n;
      var L = f.decision || {}, pil = f.piloto_sugerido || {};
      var h = "<h3>" + (lado === "compra" ? "🟢 COMPRAR" : "🔴 VENDER") + " — " + esc(f.simbolo) + " <small class='nota'>" + esc(f.nombre || "") + "</small></h3>" +
        "<p class='nota'>Último cierre del motor: <b>" + num(f.precio, 4) + " " + esc(f.moneda || "") + "</b> al " + esc(f.fecha_datos) + " · modo <b>" + esc(est.modo) + "</b>" +
        (est.modo === "aprendizaje" ? " (podés armar la orden y ver la revisión, pero no confirmarla)" : "") + "</p>" +
        "<form id='orF' class='av-form'><fieldset><legend>Orden</legend><div class='av-fila'><label>Plataforma <select id='orPl'>" + c.map(function (x) {
          return "<option value='" + x.n + "'" + (x.n === pref ? " selected" : "") + ">" + esc(x.alias) + " · " + esc(x.nombre) + "</option>"; }).join("") + "</select></label>" +
        "<label>Tipo de orden <select id='orTipo'><option value='mercado'>De mercado</option><option value='limite'" + (lado === "compra" && L.sentido === "baja" ? " selected" : "") + ">Limitada</option></select></label></div>" +
        "<div class='av-fila'>" + (lado === "compra" ? "<label>Capital (USD) <input id='orCap' type='number' min='1' step='1' value='1000'></label>" :
          "<label>Vender <select id='orPct'><option value='100'>Todo (venta total)</option><option value='50'>La mitad</option><option value='25'>Un cuarto</option><option value=''>Una cantidad…</option></select></label><label>Cantidad <input id='orCant' type='number' min='0' step='any' placeholder='opcional'></label>") +
        "<label id='orLimL'>" + (lado === "compra" ? "Precio máximo" : "Precio mínimo") + " <input id='orLim' type='number' step='any' value='" + (lado === "compra" && pil.precio_compra ? pil.precio_compra : f.precio) + "'></label></div>" +
        (lado === "compra" ? "<div class='av-fila'><label>Stop loss <input id='orSL' type='number' step='any' placeholder='opcional'" + (pil.stop ? " value='" + pil.stop + "'" : "") + "></label>" +
          "<label>Take profit <input id='orTP' type='number' step='any' placeholder='opcional'" + (pil.precio_venta ? " value='" + pil.precio_venta + "'" : "") + "></label></div>" +
          "<label class='av-chk'><input type='checkbox' id='orPil' checked> 🧭 Activar Modo Piloto para esta compra (te aviso cuando llegue al objetivo o al stop)</label>" : "") +
        "</fieldset></form><div class='acciones'><button class='p' id='orRev'>Revisar orden</button><button id='orCer'>Cancelar</button></div><div id='orRevision'></div><p id='orMsg' class='nota'></p>";
      var d = modal(h, "orDlg");
      function tipo() { $("#orLimL").style.display = $("#orTipo").value === "limite" ? "" : "none"; }
      $("#orTipo").addEventListener("change", tipo); tipo();
      $("#orCer").addEventListener("click", function () { d.remove(); });
      $("#orRev").addEventListener("click", function () {
        var b = {id: f.id, plataforma: +$("#orPl").value, lado: lado, tipo: $("#orTipo").value};
        if ($("#orTipo").value === "limite") b.precio_limite = $("#orLim").value;
        if (lado === "compra") { b.capital = $("#orCap").value; b.stop_loss = $("#orSL").value; b.take_profit = $("#orTP").value; b.piloto = $("#orPil").checked; }
        else { if ($("#orCant").value) b.cantidad = $("#orCant").value; else b.porcentaje = $("#orPct").value || 100; }
        msg("orMsg", "Preparando la revisión…");
        Q.api("orden/revisar", b).then(function (r) { revision(r, d); msg("orMsg", ""); }).catch(function (e) { msg("orMsg", err(e), true); });
      });
    }).catch(function (e) { Q.toast(err(e)); });
  }

  function revision(r, d) {
    var L = r.lectura_qte || {}, rm = r.riesgometro || {};
    var fila = function (k, v) { return "<tr><th>" + k + "</th><td>" + v + "</td></tr>"; };
    $("#orRevision").innerHTML = "<section class='pl-rev'><h4>Revisá antes de confirmar</h4><table class='comp'>" +
      fila("Plataforma", esc(r.plataforma_nombre) + " · <b>" + esc(r.entorno) + "</b>") + fila("Operación", (r.lado === "compra" ? "COMPRA" : "VENTA") + " · " + esc(r.simbolo) + " · " + (r.tipo === "mercado" ? "de mercado" : "limitada a " + num(r.precio_limite, 4))) +
      fila(r.cantidad != null ? "Cantidad" : "Capital", r.cantidad != null ? num(r.cantidad, 6) : num(r.capital, 2) + " USD") + fila("Importe estimado", num(r.nocional_estimado, 2) + " USD (precio de referencia " + num(r.precio_referencia, 4) + " al " + esc(r.fecha_precio) + ")") +
      fila("Comisión", "≈ " + num(r.comision_estimada, 2) + " USD · " + esc(r.comision_regla)) +
      (r.stop_loss ? fila("Stop loss", num(r.stop_loss, 4)) : "") + (r.take_profit ? fila("Take profit", num(r.take_profit, 4)) : "") +
      fila("Riesgómetro QTE", esc(rm.nivel || "s/d") + (rm.sigma20_pct != null ? " · volatilidad 20 sesiones " + num(rm.sigma20_pct, 2) + " %" : "")) +
      fila("Lectura QTE", L.sentido ? (L.sentido === "sube" ? "SUBE" : "BAJA") + " (" + esc(L.origen) + ")" + (L.p_sentido != null ? " · probabilidad del sentido " + Math.round(100 * L.p_sentido) + " %" : "") +
        " · movimiento ±" + esc(String(L.U)) + " % en " + esc(String(L.H)) + " sesiones: " + (L.p_movimiento != null ? Math.round(100 * L.p_movimiento) + " %" : "s/d") : "sin dirección determinada") +
      fila("Modo Piloto", r.piloto ? "activado" : "no") + "</table>" +
      (r.advertencias.length ? "<ul class='ev mal'>" + r.advertencias.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") +
      "<p class='nota'>El dinero y los activos quedan en el intermediario. La decisión es tuya: QTE informa probabilidades medidas, no garantiza resultados.</p>" +
      "<div class='acciones'><button class='p' id='orConf'" + (r.modo !== "simulacion" ? " disabled" : "") + ">✔ Confirmar orden</button><button id='orVolver'>Modificar</button></div></section>";
    $("#orVolver").addEventListener("click", function () { $("#orRevision").innerHTML = ""; });
    $("#orConf").addEventListener("click", function () {
      $("#orConf").disabled = true; msg("orMsg", "Enviando al proveedor…");
      Q.api("orden/confirmar", {token: r.token}).then(function (o) {
        $("#orRevision").innerHTML = "<section class='pl-rev'><h4>Orden " + o.n + " · " + esc(o.estado) + "</h4><p>" + esc(o.proveedor) + " · id " + esc(o.id_externo || "—") + " · clave " + esc(o.clave) +
          " · ejecutado " + num(o.ejecutada || 0, 6) + (o.precio_prom ? " a " + num(o.precio_prom, 4) : "") + "</p>" + (o.piloto_plan ? "<p class='bien'>🧭 Modo Piloto activado (plan " + o.piloto_plan + ").</p>" : "") +
          (o.respuesta && o.respuesta.respuesta_fija ? "<p class='nota'>Respuesta fija del sandbox de Coinbase.</p>" : "") + "<div class='acciones'><button id='orVerOrd'>Ver mis órdenes</button></div></section>";
        msg("orMsg", "");
        $("#orVerOrd").addEventListener("click", function () { d.remove(); abrir("ordenes"); });
      }).catch(function (e) { msg("orMsg", "No se envió: " + err(e), true); $("#orConf").disabled = false; });
    });
  }

  window.QTE150_PLAT = {abrir: abrir, orden: orden};
})();
