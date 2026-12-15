/* QTE V150 · MIS PLATAFORMAS DE INVERSIÓN + COMPRAR / VENDER desde QTE.
   Tres modalidades independientes (simulación interna · paper trading · inversión real), cada una con sus wallets y su libro
   contable; la modalidad activa se muestra SIEMPRE en el encabezado. Toda orden pasa por una pantalla de revisión; en inversión
   real además exige escribir la confirmación y la contraseña. Sin JS inline (CSP). */
(function () {
  "use strict";
  var Q = window.QTE150; if (!Q || Q.AP) return;
  var esc = Q.esc, num = Q.num, $ = function (s, r) { return (r || document).querySelector(s); };
  var est = null, vista = "resumen", sel = null;
  var ICONO = {simulacion: "🧪", paper: "📄", real: "💵"};
  var ERR = {credenciales_invalidas: "Faltan datos de acceso o no tienen el formato esperado.", en_paper_use_claves_PK: "En Paper trading van claves PAPER de Alpaca (empiezan con PK).",
    en_real_use_claves_de_la_cuenta_real: "En Inversión real van las claves de tu cuenta real de Alpaca (no las PK de paper).",
    proveedor_no_conectable: "Este intermediario no se puede conectar todavía (ver motivo en la lista).",
    proveedor_no_disponible_en_esta_modalidad: "Este intermediario no está disponible en la modalidad actual.", falta_capital: "Indicá el capital a invertir.",
    falta_precio_limite: "Para una orden limitada indicá el precio.", cantidad_mayor_que_posicion: "No tenés esa cantidad en esta wallet.",
    stop_mayor_que_precio: "El stop loss tiene que estar por debajo del precio de compra.", objetivo_menor_que_precio: "El take profit tiene que estar por encima del precio de compra.",
    instrumento_no_disponible_en_plataforma: "Ese instrumento no se opera en la wallet elegida.", capital_insuficiente_para_una_accion: "Con ese capital no alcanza para una acción entera.",
    revision_vencida: "La revisión venció. Armala de nuevo (en inversión real dura 2 minutos).", revision_inexistente: "Esa revisión ya se usó o no existe.",
    no_se_puede_desconectar: "El Simulador QTE no se desconecta.", saldo_insuficiente: "Saldo insuficiente en la wallet para esta orden (incluida la comisión).",
    precio_vencido_volve_a_revisar: "El precio se movió más de 2 % desde la revisión: volvé a revisar la orden.",
    sin_cotizacion_en_vivo_use_orden_limitada: "El intermediario no dio cotización en vivo: en inversión real usá una orden limitada.",
    posible_orden_duplicada: "Ya enviaste una orden igual hace menos de 2 minutos. Si querés repetirla, marcá «Sí, repetir».",
    falta_confirmacion_expresa: "Escribí exactamente la frase de confirmación.", iol_no_admite_stop_ni_objetivo_use_modo_piloto: "IOL no acepta stop loss ni take profit por API: usá el Modo Piloto para que te avise.",
    contrasena_minimo_12: "La contraseña debe tener al menos 12 caracteres.", contrasena_letras_y_numeros: "La contraseña debe combinar letras y números.",
    contrasena_contiene_usuario: "La contraseña no puede contener el usuario.", usuario_invalido: "Usuario: 4 a 32 caracteres en minúscula (letras, números, punto, guion).",
    usuario_existente: "Ese usuario ya existe: elegí otro.", las_contrasenas_no_coinciden: "Las dos contraseñas no coinciden.",
    la_modalidad_cambio_volve_a_armar_la_orden: "La modalidad cambió mientras armabas la orden: volvé a armarla.",
    gateway_debe_ser_https: "La dirección del gateway de IBKR debe empezar con https://.", cuenta_invalida: "Elegí la cuenta AR o US.", moneda_invalida: "Moneda no válida."};
  function err(e) { var m = String(e.message || e); if (/^supera_el_tope/.test(m)) return "La orden supera el tope por orden configurado para inversión real (" + m.split("_").slice(-2).join(" ") + ")."; return ERR[m] || m; }
  var ESTADO = {disponible: "✔ disponible", disponible_con_claves: "✔ con tus claves", disponible_con_credenciales: "✔ con tu usuario de IOL",
    requiere_gateway: "✔ con tu gateway de IBKR", bloqueado_ubicacion: "⛔ bloqueado por ubicación", sin_sandbox_spot: "⏳ pendiente"};
  var CAMPOS = {key_id: ["API Key ID", "text"], secret: ["Secret", "password"], usuario: ["Usuario de IOL", "text"], contrasena: ["Contraseña de IOL (se usa una vez; no se guarda)", "password"],
    key: ["API Key", "text"], gateway: ["Dirección de tu Client Portal Gateway (https://…)", "text"]};

  var bt = document.createElement("button"); bt.type = "button"; bt.className = "pl-cab"; bt.textContent = "💼 Mis plataformas";
  bt.title = "Tus wallets: simulación, paper trading e inversión real";
  var badge = document.createElement("button"); badge.type = "button"; badge.id = "plModo"; badge.className = "pl-badge"; badge.textContent = "…";
  var ref = $("#avisadoBtn") || $("#campana");
  if (ref && ref.parentNode) { ref.parentNode.insertBefore(bt, ref.nextSibling); bt.parentNode.insertBefore(badge, bt.nextSibling); }
  bt.addEventListener("click", function () { abrir("vinc"); });
  badge.addEventListener("click", function () { abrir("resumen"); });

  function marcar() {
    if (!est) return;
    var m = est.modalidad || {}, k = m.clave || est.modo;
    badge.className = "pl-badge m-" + k; badge.textContent = (ICONO[k] || "") + " " + (m.nombre || k) + (k === "real" ? " · DINERO REAL" : " · capital ficticio");
    badge.title = "Modalidad activa: " + (m.nombre || k) + ". Capital " + (m.capital || "") + ". Tocá para cambiar.";
    document.body.classList.toggle("modo-real", k === "real");
  }
  function cargar() { return Q.api("plataformas").then(function (d) { est = d; marcar(); return d; }); }
  cargar().catch(function () {});
  function modal(html, id) {
    var v = $("#" + id); if (v) v.remove();
    var d = document.createElement("div"); d.id = id; d.className = "modal on"; d.innerHTML = "<div class='caja av-caja'>" + html + "</div>";
    document.body.appendChild(d); d.addEventListener("click", function (e) { if (e.target === d) d.remove(); }); return d;
  }
  function msg(id, t, mal) { var m = $("#" + id); if (m) { m.textContent = t; m.className = mal ? "mal" : "nota bien"; } }
  function fecha(t) { return esc(String(t || "").replace("T", " ").replace("Z", " UTC").slice(0, 23)); }
  function abrir(v) { vista = v || vista; cargar().then(pintar).catch(function (e) { Q.toast("Plataformas: " + err(e)); }); }

  function franja() {
    var m = est.modalidad, k = m.clave;
    return "<div class='pl-franja m-" + k + "'>" + (ICONO[k] || "") + " Estás en <b>" + esc(m.nombre) + "</b> · capital <b>" + esc(m.capital) + "</b> · órdenes " + esc(m.ordenes) +
      " · comisiones " + esc(m.comisiones) + "</div>";
  }

  function pintar() {
    var c = est.conexiones, pref = c.filter(function (x) { return x.preferida; })[0], M = est.modalidades;
    var h = "<div class='av-top'><h3>💼 Mis plataformas de inversión</h3></div>" + franja() +
      "<div class='pl-modos'>" + Object.keys(M).map(function (k) {
        var bloq = k === "real" && !est.titular_real;
        return "<button data-m='" + k + "' class='m-" + k + (est.modo === k ? " on" : "") + (bloq ? " off" : "") + "'" +
          (bloq ? " title='Solo para la cuenta personal del titular habilitada en el servidor'" : "") + ">" + ICONO[k] + " " + esc(M[k].nombre) + (bloq ? " 🔒" : "") + "</button>"; }).join("") + "</div>" +
      "<details class='pl-tabla-mod'><summary>¿Qué cambia entre las tres modalidades?</summary><table class='comp'><tr><th></th>" +
      Object.keys(M).map(function (k) { return "<th>" + ICONO[k] + " " + esc(M[k].nombre) + "</th>"; }).join("") + "</tr>" +
      [["capital", "Capital"], ["intermediario", "Intermediario conectado"], ["ordenes", "Compra y venta"], ["comisiones", "Comisiones"], ["resultado", "Ganancias y pérdidas"]].map(function (f) {
        return "<tr><th>" + f[1] + "</th>" + Object.keys(M).map(function (k) { return "<td>" + esc(M[k][f[0]]) + "</td>"; }).join("") + "</tr>"; }).join("") +
      "<tr><th>Contabilidad</th><td colspan='3'>Independiente por wallet y conciliada con el intermediario</td></tr><tr><th>Modo Piloto y AVISADO</th><td colspan='3'>Sí, en las tres</td></tr></table></details>" +
      "<p class='nota'>" + esc(est.nota) + "</p>" +
      "<nav class='av-tabs'>" + [["vinc", "🔐 Vinculaciones"], ["resumen", "📊 Consolidado"], ["cuentas", "🔗 Conectar / desconectar"], ["detalle", "📒 Wallet y contabilidad"], ["ordenes", "🧾 Mis órdenes"]].map(function (t) {
        return "<button data-t='" + t[0] + "'" + (vista === t[0] ? " class='on'" : "") + ">" + t[1] + "</button>"; }).join("") + "</nav><div id='plCuerpo'><p class='nota'>Cargando…</p></div>" +
      "<div class='acciones av-acc'><button id='plConc'>🔄 Conciliar con los intermediarios</button><button id='plCerrar'>Cerrar</button></div><p id='plMsg' class='nota'></p>";
    var d = modal(h, "plDlg");
    d.querySelectorAll(".av-tabs button").forEach(function (b) { b.addEventListener("click", function () { vista = b.getAttribute("data-t"); pintar(); }); });
    d.querySelectorAll(".pl-modos button").forEach(function (b) { b.addEventListener("click", function () {
      var k = b.getAttribute("data-m");
      if (k === "real" && !window.confirm("Vas a pasar a INVERSIÓN REAL: las órdenes usarán dinero real de tu cuenta personal. Cada orden igual pedirá tu confirmación y tu contraseña. ¿Continuar?")) return;
      Q.api("plataformas/modo", {modo: k}).then(function () { sel = null; return cargar(); }).then(pintar).catch(function (e) { msg("plMsg", err(e), true); }); }); });
    $("#plCerrar").addEventListener("click", function () { d.remove(); });
    $("#plConc").addEventListener("click", function () {
      msg("plMsg", "Conciliando…");
      Q.api("plataformas/conciliar", {}).then(function (r) {
        msg("plMsg", "Conciliación: " + r.revisadas + " órdenes actualizadas · " + (r.libros || []).map(function (l) { return "wallet " + l.plataforma + ": " + l.estado + (l.diferencias && l.diferencias.length ? " (" + l.diferencias.length + " diferencias asentadas)" : ""); }).join(" · "));
        if (vista !== "cuentas") pintar(); }).catch(function (e) { msg("plMsg", err(e), true); }); });
    if (vista === "vinc") vinculaciones(); else if (vista === "resumen") resumen(); else if (vista === "cuentas") cuentas(); else if (vista === "detalle") detalle(sel || (pref || c[0] || {}).n); else ordenes();
  }

  function tablaPos(pos, n, mon) {
    return pos && pos.length ? "<table class='comp'><tr><th>Activo</th><th>Cantidad</th><th>Costo prom.</th><th>Precio</th><th>Valor</th><th>No realizado</th><th></th></tr>" +
      pos.map(function (p) { var nr = p.no_realizado != null ? p.no_realizado : p.resultado; var cp = p.costo_prom != null ? p.costo_prom : p.precio_prom; var px = p.precio != null ? p.precio : p.precio_actual;
        return "<tr><td><b>" + esc(p.simbolo) + "</b></td><td>" + num(p.cantidad, 6) + "</td><td>" + (cp != null ? num(cp, 4) : "—") + "</td><td>" +
        (px != null ? num(px, 4) : "—") + "</td><td>" + (p.valor != null ? num(p.valor, 2) + " " + esc(mon || "") : "—") + "</td><td class='" + ((nr || 0) < 0 ? "mal" : "bien") + "'>" +
        (nr != null ? num(nr, 2) : "—") + "</td><td>" + (n ? "<button class='op-b v' data-vs='" + esc(p.simbolo) + "' data-n='" + n + "'>VENDER</button>" : "") + "</td></tr>"; }).join("") + "</table>"
      : "<p class='vacio'>Sin posiciones.</p>";
  }
  function enlazarVentas(cont) {
    cont.querySelectorAll("button[data-vs]").forEach(function (b) { b.addEventListener("click", function () {
      var s = b.getAttribute("data-vs");
      Q.api("buscar?q=" + encodeURIComponent(s.replace("-USD", "").replace(".BA", ""))).then(function (r) {
        var x = (r.resultados || []).filter(function (y) { return y.simbolo === s || y.simbolo === s + "-USD"; })[0] || (r.resultados || [])[0];
        if (!x) throw new Error("No encuentro la ficha de " + s + " en este producto.");
        return Q.api("ficha?id=" + encodeURIComponent(x.id));
      }).then(function (f) { orden(f, "venta", +b.getAttribute("data-n")); }).catch(function (e) { msg("plMsg", err(e), true); });
    }); });
  }

  function resumen() {
    Q.api("plataformas/consolidado").then(function (r) {
      var T = r.totales || {};
      $("#plCuerpo").innerHTML = "<div class='kpis'>" + (Object.keys(T).length ? Object.keys(T).map(function (m) {
          return "<div><b>" + num(T[m].valor, 2) + " " + esc(m) + "</b><span>patrimonio · efectivo " + num(T[m].efectivo, 2) + " · resultado " + num(T[m].resultado, 2) + "</span></div>"; }).join("")
          : "<div><b>—</b><span>sin wallets en esta modalidad</span></div>") + "<div><b>" + r.plataformas.length + "</b><span>wallets</span></div></div><p class='nota'>" + esc(r.nota) + "</p>" +
        r.plataformas.map(function (p) {
          var c = p.plataforma, s = p.saldos || {}, ct = p.contabilidad || {};
          return "<section class='pl-card'><h4>" + esc(c.alias) + " <small class='nota'>" + esc(c.nombre) + " · " + esc(c.modalidad) + " · " + esc(c.moneda) + (c.preferida ? " · ⭐ preferida" : "") + "</small></h4>" +
            (p.error ? "<p class='mal'>" + esc(p.error) + "</p>" : "<p>Efectivo <b>" + num(ct.efectivo != null ? ct.efectivo : s.efectivo, 2) + " " + esc(c.moneda) + "</b>" +
              (ct.patrimonio != null ? " · Patrimonio <b>" + num(ct.patrimonio, 2) + "</b> · Resultado " + num(ct.resultado_neto, 2) : "") + " · Órdenes abiertas " + p.ordenes_abiertas +
              (p.conciliacion ? " · <span class='chip " + (p.conciliacion.estado === "ajustado" ? "sub" : "") + "'>" + esc(p.conciliacion.estado) + "</span>" : "") +
              (s.respuesta_fija ? " · <span class='chip sub'>respuesta fija del sandbox</span>" : "") + "</p>" + tablaPos(ct.posiciones || p.posiciones, c.n, c.moneda)) + "</section>"; }).join("");
      enlazarVentas($("#plCuerpo"));
    }).catch(function (e) { $("#plCuerpo").innerHTML = "<p class='mal'>" + esc(err(e)) + "</p>"; });
  }

  function cuentas() {
    var cat = est.catalogo, mod = est.modo;
    var disp = Object.keys(cat).filter(function (k) { return k !== "simulador" && cat[k].entornos.indexOf(mod) >= 0 && /^(disponible|requiere_gateway)/.test(cat[k].estado); });
    var h = "<h4>Mis wallets en " + esc(est.modalidad.nombre) + "</h4>" + (est.conexiones.length ? est.conexiones.map(function (c) {
      return "<div class='pl-fila'><b>" + esc(c.alias) + "</b> <span class='nota'>" + esc(c.nombre) + " · " + esc(c.moneda) + " · " + esc(c.pista || "") + " · desde " + fecha(c.desde) +
        "</span> " + (c.preferida ? "<span class='chip'>⭐ preferida</span>" : "<button data-pref='" + c.n + "'>⭐ Hacer preferida</button>") +
        (c.proveedor !== "simulador" ? " <button data-desc='" + c.n + "'>Desconectar</button>" : "") + " <button data-ver='" + c.n + "'>Ver</button></div>"; }).join("") : "<p class='vacio'>Ninguna todavía.</p>") +
      "<h4>Intermediarios</h4><table class='comp'><tr><th>Intermediario</th><th>Mercados</th><th>Modalidades</th><th>Estado</th><th>Comisión</th></tr>" +
      Object.keys(cat).sort(function (a, b) { return (cat[a].prioridad || 0) - (cat[b].prioridad || 0); }).map(function (k) {
        var p = cat[k]; return "<tr><td><b>" + esc(p.nombre) + "</b>" + (p.abrir ? " · <a href='" + esc(p.abrir) + "' target='_blank' rel='noopener'>abrir cuenta</a>" : "") + "<div class='nota'>" + esc(p.nota) + "</div></td><td>" + esc(p.mercados.join(", ")) +
          "</td><td>" + p.entornos.map(function (e) { return ICONO[e] + " " + esc(est.modalidades[e].nombre); }).join("<br>") + "</td><td>" + (ESTADO[p.estado] || esc(p.estado)) + "</td><td>" + esc(p.comision) + "</td></tr>"; }).join("") + "</table>" +
      (disp.length ? "<form id='plCon' class='av-form'><fieldset><legend>Conectar una wallet en " + esc(est.modalidad.nombre) + "</legend><div class='av-fila'><label>Intermediario <select id='plProv'>" +
        disp.map(function (k) { return "<option value='" + k + "'>" + esc(cat[k].nombre) + "</option>"; }).join("") +
        "</select></label><label>Nombre para reconocerla <input id='plAlias' maxlength='40'></label></div><div class='av-fila' id='plClaves'></div>" +
        "<p class='nota' id='plAyuda'></p><button class='p'>🔗 Conectar y verificar</button></fieldset></form>" : "<p class='nota'>En esta modalidad no hay intermediarios para conectar.</p>") +
      "<p class='nota'>🔒 Los datos de acceso se verifican contra el intermediario, se guardan cifrados en el servidor y nunca se muestran de nuevo. Creá las claves solo con permisos de "
      + "consultar y operar: QTE nunca pide ni usa permisos de retiro. Al desconectar, la credencial se borra.</p>";
    $("#plCuerpo").innerHTML = h;
    function campos() {
      var k = $("#plProv").value, p = cat[k];
      $("#plClaves").innerHTML = p.credenciales.map(function (f) {
        if (f === "cuenta" && k === "iol") return "<label>Cuenta <select data-c='cuenta'><option value='AR'>Argentina (ARS)</option><option value='US'>EE. UU. (USD)</option></select></label>";
        if (f === "cuenta") return "<label>Número de cuenta IBKR <input data-c='cuenta' maxlength='30' placeholder='U1234567'></label>";
        if (f === "moneda") return "<label>Moneda de la wallet <select data-c='moneda'><option>USD</option><option>ARS</option><option>USDT</option></select></label>";
        var c = CAMPOS[f] || [f, "text"];
        return "<label>" + esc(c[0]) + (f === "key_id" ? (mod === "paper" ? " (PAPER, empieza con PK)" : " (cuenta REAL)") : "") + " <input data-c='" + f + "' type='" + c[1] + "' autocomplete='off' maxlength='200'></label>"; }).join("") +
        (k === "ibkr" ? "<label class='av-chk'><input type='checkbox' data-c='certificado_propio'> El gateway usa su certificado autofirmado</label>" : "");
      $("#plAyuda").innerHTML = esc(p.nota) + (p.abrir ? " · Abrir cuenta: <a href='" + esc(p.abrir) + "' target='_blank' rel='noopener'>" + esc(p.abrir) + "</a>" : "");
    }
    if ($("#plProv")) {
      $("#plProv").addEventListener("change", campos); campos();
      $("#plCon").addEventListener("submit", function (e) {
        e.preventDefault(); msg("plMsg", "Verificando con el intermediario…");
        var b = {proveedor: $("#plProv").value, alias: $("#plAlias").value.trim()};
        $("#plClaves").querySelectorAll("[data-c]").forEach(function (i) { b[i.getAttribute("data-c")] = i.type === "checkbox" ? i.checked : i.value; });
        Q.api("plataformas/conectar", b).then(function (r) { sel = r.n; vista = "detalle"; return cargar(); })
          .then(function () { pintar(); msg("plMsg", "✔ Wallet conectada, verificada con el intermediario y abierta en el libro contable."); })
          .catch(function (er) { msg("plMsg", "No se conectó: " + err(er), true); })
          .then(function () { $("#plCuerpo").querySelectorAll("input[type=password]").forEach(function (i) { i.value = ""; }); });
      });
    }
    $("#plCuerpo").querySelectorAll("[data-pref]").forEach(function (b) { b.addEventListener("click", function () { Q.api("plataformas/preferida", {n: +b.getAttribute("data-pref")}).then(cargar).then(pintar); }); });
    $("#plCuerpo").querySelectorAll("[data-desc]").forEach(function (b) { b.addEventListener("click", function () {
      if (!window.confirm("¿Desconectar esta wallet? Se borra la credencial guardada (tus activos siguen en el intermediario y el libro queda como registro).")) return;
      Q.api("plataformas/desconectar", {n: +b.getAttribute("data-desc")}).then(cargar).then(function () { pintar(); msg("plMsg", "Wallet desconectada y credencial borrada."); }).catch(function (e) { msg("plMsg", err(e), true); }); }); });
    $("#plCuerpo").querySelectorAll("[data-ver]").forEach(function (b) { b.addEventListener("click", function () { sel = +b.getAttribute("data-ver"); vista = "detalle"; pintar(); }); });
  }

  /* ---------------------------------------------------------------- pantalla única de vinculaciones */
  function vinculaciones() {
    $("#plCuerpo").innerHTML = "<p class='nota'>Consultando cada intermediario…</p>";
    Q.api("plataformas/vinculaciones").then(function (r) {
      var hab = r.habilitacion || {};
      var h = "<section class='pl-card pl-tit'><h4>👤 Tu cuenta personal de QTE</h4>" + (r.titular_real
          ? "<p class='bien'>✔ Estás en tu cuenta personal <b>" + esc(r.titular) + "</b>, habilitada para inversión real. Cada orden real te pedirá confirmación y contraseña.</p>"
          : "<p>Estás en <b>" + esc(r.titular) + "</b>" + (/^(admin1|admin|demo|prueba)$/.test(r.titular) ? " (cuenta compartida de demostración: nunca opera dinero real)" : "") +
            ". Para operar tu propio capital creá tu cuenta personal con el <b>código de habilitación</b> de un solo uso que se genera en el servidor " +
            "(vence en 48 h). La contraseña la elegís vos y nadie más la conoce.</p>" +
            (hab.bloqueado ? "<p class='mal'>La habilitación está bloqueada por intentos fallidos: hace falta un código nuevo.</p>" : !hab.codigo_vigente ? "<p class='nota'>⏳ No hay un código vigente en el servidor.</p>" : "") +
            "<form id='tiF' class='av-form'><div class='av-fila'><label>Código de habilitación <input id='tiCod' autocomplete='off' maxlength='24' placeholder='XXXX-XXXX-XXXX-XXXX'></label>" +
            "<label>Usuario nuevo <input id='tiUsr' autocomplete='username' maxlength='32'></label></div><div class='av-fila'><label>Contraseña (12+, letras y números) " +
            "<input id='tiPw' type='password' autocomplete='new-password' maxlength='200'></label><label>Repetir contraseña <input id='tiPw2' type='password' autocomplete='new-password' maxlength='200'></label></div>" +
            "<button class='p'>Crear mi cuenta personal</button></form>") + "</section>" +
        "<section class='pl-card'><h4>🌐 Conectividad real con los intermediarios</h4><p class='nota'>Llamadas externas auténticas, sin tu cuenta: demuestran que QTE llega a cada servicio real.</p>" +
        "<button id='plProbar'>Probar ahora</button><div id='plConect'></div></section>" +
        r.intermediarios.map(function (x) {
          var ents = x.entornos.filter(function (e) { return e !== "real" || r.titular_real; });
          var con = x.conexiones.length ? "<table class='comp'><tr><th>Wallet</th><th>Modalidad</th><th>Estado</th><th>Última sincronización</th><th>Saldo</th><th>Posiciones</th><th>Permisos</th></tr>" +
            x.conexiones.map(function (c) { var pm = c.permisos || {};
              return "<tr><td><b>" + esc(c.alias) + "</b><div class='nota'>" + esc(c.pista || "") + "</div></td><td>" + ICONO[c.entorno] + " " + esc(c.modalidad) + "</td><td>" +
                (c.estado === "conectada" ? "<span class='bien'>✔ conectada</span>" + (c.datos_fijos ? " <span class='chip sub'>datos fijos</span>" : "") : "<span class='mal'>✖ " + esc(c.error || "error") + "</span>") +
                "</td><td>" + fecha(c.ultima_sincronizacion) + "</td><td>" + (c.saldo != null ? num(c.saldo, 2) + " " + esc(c.moneda) + (c.poder_compra != null ? "<div class='nota'>poder de compra " + num(c.poder_compra, 2) + "</div>" : "") : "—") +
                "</td><td>" + (c.posiciones != null ? c.posiciones : "—") + "</td><td class='nota'>" + (c.permisos ? "consultar ✔<br>operar: " + esc(String(pm.operar)) + "<br>retiros: " + esc(String(pm.retiros)) : "—") + "</td></tr>"; }).join("") + "</table>"
            : "<p class='vacio'>Sin conexiones.</p>";
          var form = x.credenciales.length || x.proveedor === "coinbase" ? (ents.length ? "<form class='av-form vcF' data-p='" + x.proveedor + "'><fieldset><legend>Vincular " + esc(x.nombre) + "</legend><div class='av-fila'><label>Modalidad <select data-c='modalidad'>" +
              ents.map(function (e) { return "<option value='" + e + "'" + (e === r.modalidad.clave ? " selected" : "") + ">" + ICONO[e] + " " + esc(est.modalidades[e].nombre) + "</option>"; }).join("") + "</select></label>" +
              "<label>Nombre <input data-c='alias' maxlength='40'></label></div><div class='av-fila'>" + campos(x.proveedor, x.credenciales) + "</div><button class='p'>🔗 Vincular y verificar</button></fieldset></form>"
            : "<p class='nota'>🔒 Disponible solo en Inversión real: primero creá tu cuenta personal.</p>") : "";
          return "<section class='pl-card'><h4>" + esc(x.nombre) + " <small class='nota'>" + x.entornos.map(function (e) { return ICONO[e] + " " + esc(est.modalidades[e].nombre); }).join(" · ") +
            " · " + (ESTADO[x.estado_catalogo] || esc(x.estado_catalogo)) + "</small></h4><p>" + (x.abrir ? "<a class='pl-link' href='" + esc(x.abrir) + "' target='_blank' rel='noopener'>➜ Abrir cuenta</a> " : "") +
            (x.api ? "<a class='pl-link' href='" + esc(x.api) + "' target='_blank' rel='noopener'>📘 Documentación de la API</a>" : "") + " <span class='nota'>Comisión: " + esc(x.comision) + "</span></p>" +
            "<ol class='pl-pasos'>" + x.pasos.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ol>" + con + form + "</section>"; }).join("");
      $("#plCuerpo").innerHTML = h;
      if ($("#tiF")) $("#tiF").addEventListener("submit", function (e) {
        e.preventDefault(); msg("plMsg", "Creando tu cuenta personal…");
        Q.api("titular/registrar", {codigo: $("#tiCod").value, usuario: $("#tiUsr").value, contrasena: $("#tiPw").value, contrasena2: $("#tiPw2").value})
          .then(function (x) { msg("plMsg", "✔ " + x.nota + " Usuario: " + x.usuario); $("#tiF").reset(); })
          .catch(function (er) { msg("plMsg", err(er), true); $("#tiPw").value = ""; $("#tiPw2").value = ""; });
      });
      $("#plProbar").addEventListener("click", function () {
        $("#plConect").innerHTML = "<p class='nota'>Consultando los servicios reales…</p>";
        Q.api("plataformas/conectividad", {}).then(function (c) {
          var R = c.resultados;
          $("#plConect").innerHTML = "<table class='comp'><tr><th>Servicio</th><th>Respuesta</th><th>Resultado</th></tr>" + Object.keys(R).map(function (k) { var x = R[k];
            return "<tr><td><b>" + esc(k) + "</b><div class='nota'>" + esc(x.url || "") + "</div></td><td>" + (x.http ? "HTTP " + x.http + (x.ms != null ? " · " + x.ms + " ms" : "") : "—") + "</td><td class='" +
              (x.ok ? "bien" : x.ok === false ? "mal" : "nota") + "'>" + (x.ok ? "✔ " : x.ok === false ? "✖ " : "") + esc(x.detalle || (x.ok === false ? "no responde como se espera" : "")) + "</td></tr>"; }).join("") +
            "</table><p class='nota'>" + esc(c.tipo) + " · " + fecha(c.ts) + "</p>";
        }).catch(function (e) { $("#plConect").innerHTML = "<p class='mal'>" + esc(err(e)) + "</p>"; });
      });
      $("#plCuerpo").querySelectorAll(".vcF").forEach(function (f) { f.addEventListener("submit", function (e) {
        e.preventDefault(); var b = {proveedor: f.getAttribute("data-p")};
        f.querySelectorAll("[data-c]").forEach(function (i) { b[i.getAttribute("data-c")] = i.type === "checkbox" ? i.checked : i.value.trim ? i.value.trim() : i.value; });
        if (b.modalidad === "real" && !window.confirm("Vas a vincular una cuenta de DINERO REAL. QTE solo consultará y enviará las órdenes que confirmes una por una. ¿Continuar?")) return;
        msg("plMsg", "Verificando con " + b.proveedor + "…");
        Q.api("plataformas/conectar", b).then(function () { return cargar(); }).then(function () { pintar(); msg("plMsg", "✔ Vinculada y verificada con el intermediario."); })
          .catch(function (er) { msg("plMsg", "No se vinculó: " + err(er), true); f.querySelectorAll("input[type=password]").forEach(function (i) { i.value = ""; }); });
      }); });
    }).catch(function (e) { $("#plCuerpo").innerHTML = "<p class='mal'>" + esc(err(e)) + "</p>"; });
  }
  function campos(k, lista) {
    return lista.map(function (f) {
      if (f === "cuenta" && k === "iol") return "<label>Cuenta <select data-c='cuenta'><option value='AR'>Argentina (ARS)</option><option value='US'>EE. UU. (USD)</option></select></label>";
      if (f === "cuenta") return "<label>Número de cuenta IBKR <input data-c='cuenta' maxlength='30' placeholder='U1234567'></label>";
      if (f === "moneda") return "<label>Moneda de la wallet <select data-c='moneda'><option>USD</option><option>ARS</option><option>USDT</option></select></label>";
      var c = CAMPOS[f] || [f, "text"];
      return "<label>" + esc(c[0]) + " <input data-c='" + f + "' type='" + c[1] + "' autocomplete='off' maxlength='200'></label>"; }).join("") +
      (k === "ibkr" ? "<label class='av-chk'><input type='checkbox' data-c='certificado_propio'> El gateway usa su certificado autofirmado</label>" : "");
  }

  var TIPO = {apertura: "Apertura", deposito: "Depósito", retiro: "Retiro registrado", compra: "Compra", venta: "Venta", comision: "Comisión", resultado: "Resultado realizado",
    cancelacion: "Cancelación", dividendo: "Dividendo", otro: "Otro", ajuste_conciliacion: "Ajuste de conciliación"};
  function detalle(n) {
    if (!n) { $("#plCuerpo").innerHTML = "<p class='vacio'>Conectá una wallet en esta modalidad.</p>"; return; }
    sel = n;
    var opts = est.conexiones.map(function (c) { return "<option value='" + c.n + "'" + (c.n === n ? " selected" : "") + ">" + esc(c.alias) + " · " + esc(c.moneda) + "</option>"; }).join("");
    $("#plCuerpo").innerHTML = "<label>Wallet <select id='plSel'>" + opts + "</select></label><div id='plDet'><p class='nota'>Consultando al intermediario y conciliando…</p></div>";
    $("#plSel").addEventListener("change", function () { detalle(+$("#plSel").value); });
    Q.api("plataformas/wallet?n=" + n).then(function (r) {
      var s = r.saldos || {}, ct = r.contabilidad, cc = r.conciliacion || {}, mon = esc(r.moneda);
      var k = function (v, t, cls) { return "<div><b class='" + (cls || "") + "'>" + v + "</b><span>" + t + "</span></div>"; };
      $("#plDet").innerHTML = (r.errores ? "<p class='mal'>" + esc(r.errores.join(" · ")) + "</p>" : "") +
        "<table class='comp pl-id'><tr><th>Titular</th><td>" + esc(r.titular) + "</td><th>Intermediario</th><td>" + esc(r.intermediario) + "</td></tr><tr><th>Modalidad</th><td>" + ICONO[r.entorno] + " " +
        esc(r.modalidad) + "</td><th>Moneda</th><td>" + mon + "</td></tr><tr><th>Cuenta</th><td>" + esc(s.cuenta || "—") + "</td><th>Conciliación</th><td>" +
        (cc.estado ? "<span class='chip" + (cc.estado === "ajustado" ? " sub" : "") + "'>" + esc(cc.estado) + "</span>" + (cc.diferencias && cc.diferencias.length ? " " + cc.diferencias.map(function (d) {
          return esc(d.concepto) + ": libro " + num(d.libro, 4) + " → intermediario " + num(d.intermediario, 4); }).join(" · ") : "") : "—") + "</td></tr></table>" +
        (ct ? "<h4>Contabilidad</h4><div class='kpis'>" + k(num(ct.efectivo, 2) + " " + mon, "saldo") + k(num(ct.comprometido, 2), "capital comprometido") + k(num(ct.disponible, 2), "disponible") +
          k(num(ct.valor_posiciones, 2), "posiciones") + k(num(ct.patrimonio, 2) + " " + mon, "patrimonio total") + k(num(ct.aportes_netos, 2), "aportes netos") +
          k(num(ct.ganancia_realizada, 2), "ganancia realizada", ct.ganancia_realizada < 0 ? "mal" : "bien") + k(num(ct.ganancia_no_realizada, 2), "no realizada", ct.ganancia_no_realizada < 0 ? "mal" : "bien") +
          k(num(ct.comisiones, 2), "comisiones") + k(ct.rendimiento_pct != null ? num(ct.rendimiento_pct, 2) + " %" : "—", "rendimiento", (ct.rendimiento_pct || 0) < 0 ? "mal" : "bien") + "</div>" +
          "<h4>Posiciones (costo de adquisición del libro)</h4>" + tablaPos(ct.posiciones, n, r.moneda)
          : "<p class='nota'>⚠ " + esc((r.conciliacion || {}).nota || "Sin contabilidad para esta wallet.") + "</p><h4>Posiciones</h4>" + tablaPos(r.posiciones, n, r.moneda)) +
        "<h4>Saldos que informa el intermediario</h4><p>Efectivo " + num(s.efectivo, 2) + " " + esc(s.moneda || "") + " · poder de compra " + num(s.poder_compra, 2) +
        (s.comprometido != null ? " · comprometido " + num(s.comprometido, 2) : "") + (s.valor_cartera != null ? " · valor " + num(s.valor_cartera, 2) : "") + "</p>" +
        (s.monedas ? "<p class='nota'>" + s.monedas.map(function (m) { return esc(m.moneda) + " " + num(m.disponible, 6); }).join(" · ") + "</p>" : "") +
        "<h4>Órdenes pendientes</h4>" + ((r.ordenes_abiertas || []).length ? "<table class='comp'><tr><th>Activo</th><th>Lado</th><th>Tipo</th><th>Cantidad</th><th>Límite</th><th>Ejecutado</th><th>Estado</th></tr>" +
          r.ordenes_abiertas.map(function (o) { return "<tr><td>" + esc(o.simbolo) + "</td><td>" + esc(o.lado) + "</td><td>" + esc(o.tipo || "") + "</td><td>" + (o.cantidad != null ? num(o.cantidad, 6) : num(o.monto, 2)) +
            "</td><td>" + (o.precio_limite != null ? num(o.precio_limite, 4) : "—") + "</td><td>" + num(o.ejecutada || 0, 6) + "</td><td>" + esc(o.estado) + "</td></tr>"; }).join("") + "</table>" : "<p class='vacio'>Ninguna.</p>") +
        "<h4>Libro contable</h4>" + ((r.libro || []).length ? "<table class='comp'><tr><th>#</th><th>Fecha</th><th>Asiento</th><th>Activo</th><th>Cantidad</th><th>Precio</th><th>Importe</th><th>Referencia</th></tr>" +
          r.libro.slice(0, 60).map(function (m) { return "<tr><td>" + m.n + "</td><td>" + fecha(m.ts) + "</td><td>" + esc(TIPO[m.tipo] || m.tipo) + "</td><td>" + esc(m.simbolo || "") + "</td><td>" +
            (m.cantidad != null ? num(m.cantidad, 6) : "") + "</td><td>" + (m.precio != null ? num(m.precio, 4) : "") + "</td><td class='" + ((m.importe || 0) < 0 || m.tipo === "comision" ? "mal" : "") + "'>" + num(m.importe || 0, 2) +
            "</td><td class='nota'>" + esc(m.ref || "") + (m.nota ? " · " + esc(m.nota) : "") + "</td></tr>"; }).join("") + "</table>" : "<p class='vacio'>Sin asientos.</p>");
      enlazarVentas($("#plDet"));
    }).catch(function (e) { $("#plDet").innerHTML = "<p class='mal'>" + esc(err(e)) + "</p>"; });
  }

  function ordenes() {
    Q.api("ordenes").then(function (r) {
      var o = r.ordenes || [];
      $("#plCuerpo").innerHTML = "<p class='nota'>Órdenes de la modalidad " + esc(est.modalidad.nombre) + " únicamente.</p>" + (o.length ? "<table class='comp'><tr><th>#</th><th>Fecha</th><th>Intermediario</th><th>Activo</th><th>Lado / tipo</th><th>Cantidad</th><th>Ejecutado</th><th>Precio prom.</th><th>Estado</th><th></th></tr>" +
        o.map(function (x) { return "<tr><td>" + x.n + "</td><td>" + fecha(x.ts) + "</td><td>" + esc(x.proveedor) + "</td><td><b>" + esc(x.simbolo) + "</b></td><td>" + esc(x.lado) + " · " + esc(x.tipo) +
          (x.stop_loss ? " · SL " + num(x.stop_loss, 4) : "") + (x.take_profit ? " · TP " + num(x.take_profit, 4) : "") + "</td><td>" + (x.cantidad != null ? num(x.cantidad, 6) : num(x.monto, 2)) + "</td><td>" + num(x.ejecutada || 0, 6) +
          "</td><td>" + (x.precio_prom ? num(x.precio_prom, 4) : "—") + "</td><td>" + esc(x.estado) + (x.respuesta && x.respuesta.respuesta_fija ? " <span class='chip sub'>resp. fija</span>" : "") + (x.piloto ? " · 🧭" : "") +
          "</td><td>" + (/^(aceptada|parcial)$/.test(x.estado) ? "<button data-can='" + x.n + "'>Cancelar</button>" : "") + "</td></tr>"; }).join("") + "</table>"
        : "<p class='vacio'>Todavía no enviaste órdenes en esta modalidad. Usá «🏦 COMPRAR en mi plataforma» en una ficha.</p>");
      $("#plCuerpo").querySelectorAll("[data-can]").forEach(function (b) { b.addEventListener("click", function () {
        Q.api("orden/cancelar", {n: +b.getAttribute("data-can")}).then(function (x) { msg("plMsg", "Orden " + x.n + ": " + x.estado + " (asentada en el libro)."); ordenes(); }).catch(function (e) { msg("plMsg", err(e), true); }); }); });
    }).catch(function (e) { $("#plCuerpo").innerHTML = "<p class='mal'>" + esc(err(e)) + "</p>"; });
  }

  /* ---------------------------------------------------------------- formulario de orden → revisión → confirmación */
  function orden(f, lado, plataforma) {
    cargar().then(function () {
      var c = est.conexiones, pref = plataforma || (c.filter(function (x) { return x.preferida; })[0] || c[0] || {}).n;
      if (!c.length) { abrir("vinc"); Q.toast("No tenés wallets en " + est.modalidad.nombre + ": vinculá un intermediario o cambiá de modalidad."); return; }
      var L = f.decision || {}, pil = f.piloto_sugerido || {};
      var mon = function () { var x = c.filter(function (y) { return y.n === +($("#orPl") || {}).value; })[0]; return x ? x.moneda : "USD"; };
      var h = franja() + "<h3>" + (lado === "compra" ? "🟢 COMPRAR" : "🔴 VENDER") + " — " + esc(f.simbolo) + " <small class='nota'>" + esc(f.nombre || "") + "</small></h3>" +
        "<p class='nota'>Último cierre del motor: <b>" + num(f.precio, 4) + " " + esc(f.moneda || "") + "</b> al " + esc(f.fecha_datos) + ". En paper y real, la revisión usa la cotización del intermediario.</p>" +
        "<form id='orF' class='av-form'><fieldset><legend>Orden</legend><div class='av-fila'><label>Modalidad <select id='orMod'>" + Object.keys(est.modalidades).map(function (k) {
          var bloq = k === "real" && !est.titular_real; return "<option value='" + k + "'" + (k === est.modo ? " selected" : "") + (bloq ? " disabled" : "") + ">" + ICONO[k] + " " + esc(est.modalidades[k].nombre) + (bloq ? " 🔒" : "") + "</option>"; }).join("") +
        "</select></label></div><div class='av-fila'><label>Intermediario y wallet <select id='orPl'>" + c.map(function (x) {
          return "<option value='" + x.n + "'" + (x.n === pref ? " selected" : "") + ">" + esc(x.alias) + " · " + esc(x.nombre) + " · " + esc(x.moneda) + "</option>"; }).join("") + "</select></label>" +
        "<label>Tipo de orden <select id='orTipo'><option value='mercado'>De mercado</option><option value='limite'" + ((lado === "compra" && L.sentido === "baja") || est.modo === "real" ? " selected" : "") + ">Limitada</option></select></label></div>" +
        "<div class='av-fila'>" + (lado === "compra" ? "<label>Comprar por <select id='orPor'><option value='capital'>Monto</option><option value='cantidad'>Cantidad</option></select></label>" +
          "<label id='orCapL'>Monto (<span id='orMon'>USD</span>) <input id='orCap' type='number' min='1' step='1' value='1000'></label><label id='orCantL'>Cantidad <input id='orCantC' type='number' min='0' step='any'></label>" :
          "<label>Vender <select id='orPct'><option value='100'>Todo (venta total)</option><option value='50'>La mitad</option><option value='25'>Un cuarto</option><option value=''>Una cantidad…</option></select></label><label>Cantidad <input id='orCant' type='number' min='0' step='any' placeholder='opcional'></label>") +
        "<label id='orLimL'>" + (lado === "compra" ? "Precio máximo" : "Precio mínimo") + " <input id='orLim' type='number' step='any' value='" + (lado === "compra" && pil.precio_compra ? pil.precio_compra : f.precio) + "'></label></div>" +
        (lado === "compra" ? "<div class='av-fila'><label>Stop loss <input id='orSL' type='number' step='any' placeholder='opcional'" + (pil.stop ? " value='" + pil.stop + "'" : "") + "></label>" +
          "<label>Take profit <input id='orTP' type='number' step='any' placeholder='opcional'" + (pil.precio_venta ? " value='" + pil.precio_venta + "'" : "") + "></label></div>" +
          "<label class='av-chk'><input type='checkbox' id='orPil' checked> 🧭 Activar Modo Piloto para esta compra (te aviso cuando llegue al objetivo o al stop)</label>" : "") +
        "<p class='nota' id='orCom'></p></fieldset></form><div class='acciones'><button class='p' id='orRev'>Revisar orden</button><button id='orCer'>Cancelar</button></div><div id='orRevision'></div><p id='orMsg' class='nota'></p>";
      var d = modal(h, "orDlg");
      function tipo() {
        $("#orLimL").style.display = $("#orTipo").value === "limite" ? "" : "none"; if ($("#orMon")) $("#orMon").textContent = mon();
        if ($("#orPor")) { var q = $("#orPor").value === "cantidad"; $("#orCapL").style.display = q ? "none" : ""; $("#orCantL").style.display = q ? "" : "none"; }
        var x = c.filter(function (y) { return y.n === +$("#orPl").value; })[0];
        $("#orCom").textContent = x ? "Comisión de " + x.nombre + ": " + est.catalogo[x.proveedor].comision + ". El importe exacto estimado aparece en la revisión." : "";
      }
      $("#orTipo").addEventListener("change", tipo); $("#orPl").addEventListener("change", tipo); if ($("#orPor")) $("#orPor").addEventListener("change", tipo); tipo();
      $("#orMod").addEventListener("change", function () {
        var k = $("#orMod").value;
        if (k === "real" && !window.confirm("Pasar a INVERSIÓN REAL: la orden usará dinero real de tu cuenta personal. ¿Continuar?")) { $("#orMod").value = est.modo; return; }
        Q.api("plataformas/modo", {modo: k}).then(function () { d.remove(); orden(f, lado); }).catch(function (e) { msg("orMsg", err(e), true); $("#orMod").value = est.modo; });
      });
      $("#orCer").addEventListener("click", function () { d.remove(); });
      $("#orRev").addEventListener("click", function () {
        var b = {id: f.id, plataforma: +$("#orPl").value, lado: lado, tipo: $("#orTipo").value, modalidad: est.modo};
        if ($("#orTipo").value === "limite") b.precio_limite = $("#orLim").value;
        if (lado === "compra") { if ($("#orPor").value === "cantidad") b.cantidad = $("#orCantC").value; else b.capital = $("#orCap").value; b.stop_loss = $("#orSL").value; b.take_profit = $("#orTP").value; b.piloto = $("#orPil").checked; }
        else { if ($("#orCant").value) b.cantidad = $("#orCant").value; else b.porcentaje = $("#orPct").value || 100; }
        msg("orMsg", "Preparando la revisión…");
        Q.api("orden/revisar", b).then(function (r) { revision(r, d); msg("orMsg", ""); }).catch(function (e) { msg("orMsg", err(e), true); });
      });
    }).catch(function (e) { Q.toast(err(e)); });
  }

  function revision(r, d) {
    var L = r.lectura_qte || {}, rm = r.riesgometro || {}, real = r.entorno === "real", mon = esc(r.moneda || "USD");
    var fila = function (k, v) { return "<tr><th>" + k + "</th><td>" + v + "</td></tr>"; };
    $("#orRevision").innerHTML = "<section class='pl-rev" + (real ? " real" : "") + "'><h4>" + (real ? "💵 INVERSIÓN REAL — revisá antes de confirmar" : "Revisá antes de confirmar") + "</h4><table class='comp'>" +
      fila("Modalidad", ICONO[r.entorno] + " <b>" + esc(r.modalidad.nombre) + "</b> · capital " + esc(r.modalidad.capital)) +
      fila("Wallet", esc(r.plataforma_nombre) + " · titular " + esc(r.titular) + " · " + mon) + fila("Operación", (r.lado === "compra" ? "COMPRA" : "VENTA") + " · " + esc(r.simbolo) + " · " + (r.tipo === "mercado" ? "de mercado" : "limitada a " + num(r.precio_limite, 4))) +
      fila(r.cantidad != null ? "Cantidad" : "Capital", r.cantidad != null ? num(r.cantidad, 6) : num(r.capital, 2) + " " + mon) +
      fila("Importe estimado", num(r.nocional_estimado, 2) + " " + mon + " (precio " + num(r.precio_referencia, 4) + " · " + esc(r.fuente_precio) + " · " + esc(r.fecha_precio || "") + ")") +
      fila("Comisión", "≈ " + num(r.comision_estimada, 2) + " " + mon + " · " + esc(r.comision_regla)) +
      (r.saldo_disponible != null ? fila("Saldo disponible", num(r.saldo_disponible, 2) + " " + mon) : "") +
      (r.stop_loss ? fila("Stop loss", num(r.stop_loss, 4)) : "") + (r.take_profit ? fila("Take profit", num(r.take_profit, 4)) : "") +
      fila("Riesgómetro QTE", esc(rm.nivel || "s/d") + (rm.sigma20_pct != null ? " · volatilidad 20 sesiones " + num(rm.sigma20_pct, 2) + " %" : "")) +
      fila("Lectura QTE", L.sentido ? (L.sentido === "sube" ? "SUBE" : "BAJA") + " (" + esc(L.origen) + ")" + (L.p_sentido != null ? " · probabilidad del sentido " + Math.round(100 * L.p_sentido) + " %" : "") +
        " · movimiento ±" + esc(String(L.U)) + " % en " + esc(String(L.H)) + " sesiones: " + (L.p_movimiento != null ? Math.round(100 * L.p_movimiento) + " %" : "s/d") : "sin dirección determinada") +
      fila("Modo Piloto", r.piloto ? "activado" : "no") + "</table>" +
      (r.advertencias.length ? "<ul class='ev mal'>" + r.advertencias.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") +
      (r.posible_duplicado ? "<label class='av-chk'><input type='checkbox' id='orRep'> Sí, repetir: sé que ya envié una orden igual</label>" : "") +
      (real ? "<fieldset class='pl-conf'><legend>Confirmación expresa del titular</legend><p>Escribí <b>" + esc(r.confirmacion_requerida) + "</b> y tu contraseña de QTE.</p>" +
        "<div class='av-fila'><label>Confirmación <input id='orTxt' autocomplete='off' maxlength='60'></label><label>Contraseña <input id='orPw' type='password' autocomplete='current-password' maxlength='200'></label></div></fieldset>" : "") +
      "<p class='nota'>El dinero y los activos quedan en el intermediario. La decisión es tuya: QTE informa probabilidades medidas, no garantiza resultados.</p>" +
      "<div class='acciones'><button class='p' id='orConf'>" + (real ? "💵 Confirmar orden REAL" : "✔ Confirmar orden") + "</button><button id='orVolver'>Modificar</button></div></section>";
    $("#orVolver").addEventListener("click", function () { $("#orRevision").innerHTML = ""; });
    $("#orConf").addEventListener("click", function () {
      var b = {token: r.token, repetir: !!($("#orRep") && $("#orRep").checked)};
      if (real) { b.confirmacion = $("#orTxt").value; b.contrasena = $("#orPw").value; }
      $("#orConf").disabled = true; msg("orMsg", "Enviando al intermediario…");
      Q.api("orden/confirmar", b).then(function (o) {
        $("#orRevision").innerHTML = "<section class='pl-rev'><h4>Orden " + o.n + " · " + esc(o.estado) + " · " + esc(o.modalidad) + "</h4><p>" + esc(o.proveedor) + " · id " + esc(o.id_externo || "—") + " · clave " + esc(o.clave) +
          " · ejecutado " + num(o.ejecutada || 0, 6) + (o.precio_prom ? " a " + num(o.precio_prom, 4) : "") + "</p>" + (o.piloto_plan ? "<p class='bien'>🧭 Modo Piloto activado (plan " + o.piloto_plan + ").</p>" : "") +
          (o.respuesta && o.respuesta.respuesta_fija ? "<p class='nota'>Respuesta fija del sandbox de Coinbase.</p>" : "") + "<p class='nota'>Las ejecuciones quedan asentadas en el libro contable de la wallet.</p>" +
          "<div class='acciones'><button id='orVerOrd'>Ver mis órdenes</button><button id='orVerW'>Ver la wallet</button></div></section>";
        msg("orMsg", "");
        $("#orVerOrd").addEventListener("click", function () { d.remove(); abrir("ordenes"); });
        $("#orVerW").addEventListener("click", function () { d.remove(); sel = o.plataforma; abrir("detalle"); });
      }).catch(function (e) { msg("orMsg", "No se envió: " + err(e), true); $("#orConf").disabled = false; if ($("#orPw")) $("#orPw").value = ""; });
    });
  }

  window.QTE150_PLAT = {abrir: abrir, orden: orden};
})();
