(() => {
  'use strict';
  // QTE V128.34: agregados históricos congelados del motor 35ff95385d036c52983c474239249fb35b92d53f.
  // El cálculo actual sale de /api/demo/v12834 (motor_v12834.py). Solo lectura: no cambia M124, fichas ni operaciones virtuales.
  const COMMIT = '35ff953';
  // n, con algún acierto, ruedas [entran, propuestas, aciertos] y motivos de los silencios finales.
  // Orden de ruedas: 1, 2, 3, 4, ponderación de la 4, 5, 6, 7, 8.
  const DATOS = {
    Todos: [293, 201, [[293,174,112],[119,40,26],[79,19,8],[60,21,8],[39,5,4],[34,4,2],[30,1,1],[29,3,0],[26,0,0]], [11,10,4,1]],
    GLD: [101, 66, [[101,72,49],[29,10,7],[19,5,1],[14,5,4],[9,1,1],[8,0,0],[8,0,0],[8,1,0],[7,0,0]], [4,3,0,0]],
    SPY: [123, 88, [[123,68,43],[55,17,11],[38,9,4],[29,7,1],[22,0,0],[22,4,2],[18,1,1],[17,2,0],[15,0,0]], [5,6,3,1]],
    TLT: [69, 47, [[69,34,20],[35,13,8],[22,5,3],[17,9,3],[8,4,3],[4,0,0],[4,0,0],[4,0,0],[4,0,0]], [2,1,1,0]]
  };
  const PRIMERA = {Todos: 178, GLD: 58, SPY: 80, TLT: 40};
  let elegido = 'Todos';

  const ingles = () => document.documentElement.lang === 'en';
  const t = (es, en) => ingles() ? en : es;
  const pct = (a, b) => { const v = (100 * a / b).toFixed(2); return (ingles() ? v : v.replace('.', ',')) + ' %'; };
  const pro = () => Array.from(document.querySelectorAll('button[aria-pressed=true]')).some(b => b.textContent.trim() === 'Pro');

  let vivo = null, pedidoVivo = 0;
  function cargarVivo() {
    if (Date.now() - pedidoVivo < 300000) return;
    pedidoVivo = Date.now();
    fetch('/api/demo/v12834', {credentials: 'same-origin', cache: 'no-store'}).then(r => r.ok ? r.json() : null)
      .then(d => { if (d && d.disponible) { vivo = d; montar(); } else pedidoVivo = Date.now() - 270000; }).catch(() => { pedidoVivo = Date.now() - 270000; });
  }
  const p1 = v => (100 * v).toLocaleString(ingles() ? 'en-US' : 'es-AR', {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' %';
  const mov = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString(ingles() ? 'en-US' : 'es-AR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' %';
  const sentido = d => d === 'sube' ? t('sube', 'rises') : d === 'baja' ? t('baja', 'falls') : t('igual', 'flat');
  const ultimo = a => vivo.episodios_recientes.filter(e => e.activo === a).at(-1);
  const proxima = () => t('próxima rueda', 'next session');
  function resultado(r) {
    if (r.estado === 'emitida') return '<strong>' + sentido(r.direccion) + '</strong>';
    if (r.estado === 'retenida') return t('no se emite: su historial no la respalda', 'not issued: its record does not support it');
    if (r.estado === 'abstiene') return t('se abstiene', 'abstains');
    if (r.estado === 'pendiente') return t('espera el cierre', 'waiting for the close');
    return t('no corresponde', 'does not apply');
  }
  function rondas(e) {
    const cab = [t('Rueda', 'Round'), t('Datos hasta', 'Data until'), t('Estima', 'Estimates'), t('Baja', 'Falls'), t('Sube', 'Rises'), t('Resultado', 'Result'), t('Historial 2012–2024', 'Record 2012–2024')];
    return '<div class="tabla-scroll"><table class="tabla q34-vivo"><thead><tr>' + cab.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + e.rondas.map(r => {
      const p = r.probabilidades, h = r.historial;
      return '<tr><td>' + r.ronda + '</td><td>' + (r.corte || '—') + '</td><td>' + (r.vence || (r.vigente ? proxima() : '—')) + '</td><td class="dm-num">' + (p ? p1(p.baja) : '—') + '</td><td class="dm-num">' + (p ? p1(p.sube) : '—') + '</td><td>' + resultado(r) + '</td><td class="dm-num">' + (h ? h.aciertos + t(' de ', ' of ') + h.emitidas : '—') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function frase(a) {
    const x = vivo.activos[a], e = ultimo(a);
    if (x.aplica) {
      const r = x.episodio.rondas.at(-1);
      return t('Episodio abierto desde el ', 'Episode open since ') + x.episodio.fecha + ' (' + mov(x.episodio.salto_pct) + '). ' + t('Rueda ', 'Round ') + r.ronda + ', ' + proxima() + ': ' + resultado(r) + (r.confianza ? ' · ' + t('confianza ', 'confidence ') + p1(r.confianza) : '') + '.';
    }
    const chico = Math.abs(x.ultimo_movimiento_pct) < vivo.umbral_salto_pct;
    return t('No aplica hoy: ', 'Does not apply today: ') + t('el último movimiento fue ', 'the last move was ') + mov(x.ultimo_movimiento_pct) + (chico ? t(' y hace falta un 2 % o más.', ', and it takes 2 % or more.') : t(', pero continúa un episodio ya consultado o lo encabeza otro activo.', ', but it continues an episode already consulted or another asset leads it.')) +
      (e ? ' ' + t('Último episodio: ', 'Last episode: ') + e.fecha + ' (' + mov(e.salto_pct) + ').' : '');
  }
  function cabeza() {
    return '<h3><span class="estado estado-peligro">' + t('Experimental, en paralelo', 'Experimental, in parallel') + '</span> ' + t('Cálculo con datos al ', 'Calculation with data up to ') + vivo.corte + '</h3>';
  }
  function notas(conEpisodio) {
    return (conEpisodio ? '<p class="muted">' + t('Las ruedas ya vencidas se calcularon después, solo con los cierres de cada fecha: no se emitieron en vivo y no cuentan como aciertos.', 'Rounds already due were calculated later, using only the closes available on each date: they were not issued live and do not count as hits.') + '</p>' : '') +
      '<p class="muted">' + t('Parámetros congelados con 293 episodios de 2012 a 2024. Cierres: Yahoo Finance. Las ruedas 4 a 8 no están activas. No modifica la señal M124 ni habilita operaciones.', 'Parameters frozen with 293 episodes from 2012 to 2024. Closes: Yahoo Finance. Rounds 4 to 8 are not active. It does not change the M124 signal or enable any trade.') + '</p>';
  }
  function calculo(a) {
    if (!vivo) return '<p class="muted">' + t('El cálculo actual de V128.34 no está disponible en este momento.', 'The current V128.34 calculation is not available right now.') + '</p>';
    const lista = a === 'Todos' ? Object.keys(vivo.activos) : [a];
    const eps = lista.map(x => vivo.activos[x].aplica ? vivo.activos[x].episodio : ultimo(x)).filter(Boolean);
    const reg = vivo.registro || [], cerr = reg.filter(r => r.estado === 'emitida' && r.real);
    return cabeza() + '<ul>' + lista.map(x => '<li><strong>' + x + '.</strong> ' + frase(x) + '</li>').join('') + '</ul>' +
      eps.map(e => '<p class="q34-ep">' + e.activo + ' · ' + t('episodio del ', 'episode of ') + e.fecha + ' · ' + mov(e.salto_pct) + '</p>' + rondas(e)).join('') +
      (a === 'Todos' ? '<p>' + t('Consultas anotadas antes de conocer el resultado: ', 'Queries recorded before the outcome was known: ') + reg.length + (cerr.length ? ' · ' + t('con desenlace ', 'with outcome ') + cerr.length + ' · ' + t('aciertos ', 'hits ') + cerr.filter(r => r.direccion === r.real).length : '') + '.</p>' : '') + notas(eps.length > 0);
  }
  const sello = () => vivo ? vivo.generado_utc : '';

  function nombres() {
    const r = n => t('Rueda ', 'Round ') + n;
    return [r(1), r(2), r(3), r(4), t('Rueda 4 · ponderación', 'Round 4 · weighting'), r(5), r(6), r(7), r(8)];
  }
  function tabla(a, desde, hasta) {
    const cab = [t('Rueda', 'Round'), t('Sesión', 'Session'), t('Entran', 'Enter'), t('Propuestas', 'Proposals'), t('Aciertos', 'Hits'), t('Errores', 'Misses'), t('Siguen', 'Remain')];
    const ses = [1, 2, 3, 4, 4, 5, 6, 7, 8];
    return '<div class="tabla-scroll"><table class="tabla"><thead><tr>' + cab.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' +
      DATOS[a][2].map(([e, p, h], i) => i < desde || i >= hasta ? '' : '<tr><td>' + nombres()[i] + '</td>' +
        ['T+' + ses[i], e, p, h, p - h, e - p].map(x => '<td class="dm-num">' + x + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }
  function cifras(a) {
    const [n, w] = DATOS[a];
    const silencio = DATOS[a][2][5][0];
    const c = [[n, t('episodios estudiados', 'episodes studied')], [w, t('con algún acierto histórico', 'with at least one historical hit')],
      [pct(w, n), t('cobertura histórica acumulada', 'cumulative historical coverage')], [n - w, t('pendientes, sin ningún acierto', 'pending, with no hit')],
      [silencio, t('abstenciones de referencia', 'reference abstentions')]];
    return '<div class="q34-cifras">' + c.map(([v, e]) => '<div><strong>' + v + '</strong><span>' + e + '</span></div>').join('') + '</div>';
  }
  function aviso(a) {
    const [n, w] = DATOS[a];
    return '<p class="aviso aviso-alerta">' + t(
      pct(w, n) + ' no es la precisión futura. Cuenta los episodios con al menos un acierto en varios intentos sobre sesiones distintas, y más intentos suben ese número por sí solos. En la primera sesión la dirección acertó ' + PRIMERA[a] + ' de ' + n + ' (' + pct(PRIMERA[a], n) + ').',
      pct(w, n) + ' is not future accuracy. It counts episodes with at least one hit across several attempts on different sessions, and more attempts raise that number by themselves. In the first session, direction was right in ' + PRIMERA[a] + ' of ' + n + ' (' + pct(PRIMERA[a], n) + ').') + '</p>';
  }
  function motivos(a) {
    const m = DATOS[a][3], e = [t('Sin voto direccional', 'No directional vote'), t('Un solo voto', 'A single vote'), t('Votos opuestos', 'Opposing votes'), t('Neutralización', 'Neutralisation')];
    return '<p>' + t('Silencios al final de la octava rueda: ', 'Still silent after round eight: ') + m.reduce((x, y) => x + y) + ' (' + e.map((x, i) => x.toLowerCase() + ' ' + m[i]).join(', ') + ').</p>';
  }
  function ruedas(a) {
    return '<h3><span class="estado estado-info">' + t('Histórico', 'Historical') + '</span> ' + t('Ruedas 1 a 4', 'Rounds 1 to 4') + '</h3>' + tabla(a, 0, 5) +
      '<h3><span class="estado estado-peligro">' + t('Experimental, no adoptado', 'Experimental, not adopted') + '</span> ' + t('Ruedas 5 a 8', 'Rounds 5 to 8') + '</h3>' + tabla(a, 5, 9) + motivos(a);
  }
  const FASES = () => [
    [t('Gestación', 'Gestation'), t('Lo que se preparaba antes del salto. Hay 1.671 antecedentes fechados de 514 fuentes, pero solo 23 de los 293 episodios tienen su duración documentada. No vota en ningún pronóstico.', 'What was building up before the jump. There are 1,671 dated antecedents from 514 sources, but only 23 of the 293 episodes have a documented duration. It casts no vote in any forecast.')],
    [t('Manifestación', 'Manifestation'), t('El día T, cuando el precio se mueve con brusquedad. Es el punto de partida de cada episodio.', 'Day T, when the price moves sharply. It is the starting point of every episode.')],
    [t('Desarrollo', 'Development'), t('Las sesiones T+1 a T+8, donde se consulta rueda por rueda solo a los episodios que siguen en silencio.', 'Sessions T+1 to T+8, where each round only consults the episodes still silent.')],
    [t('Propagación', 'Propagation'), t('Cómo se mueven los otros dos activos. En 25 de las 34 abstenciones iban alineados y en 9 se oponían sin compensarse lo suficiente.', 'How the other two assets move. In 25 of the 34 abstentions they were aligned and in 9 they opposed without offsetting enough.')],
    [t('Compensación', 'Offsetting'), t('Los otros dos activos se mueven en sentidos opuestos y casi se anulan. Ocurrió en 89 de los 293 episodios.', 'The other two assets move in opposite directions and nearly cancel out. It happened in 89 of the 293 episodes.')],
    [t('Extinción', 'Extinction'), t('El impulso pierde al menos la mitad de su máximo. Al cierre de T+3 estaban así 17 de los 60 episodios consultados; 38 seguían activos.', 'The impulse loses at least half of its maximum. At the T+3 close, 17 of the 60 episodes consulted were there; 38 were still active.')],
    [t('Reactivación', 'Reactivation'), t('El precio recupera más de esa mitad. Ocurrió en 5 de esos 60, con 2 aciertos: recuperar el nivel no anticipa la sesión siguiente.', 'The price recovers more than that half. It happened in 5 of those 60, with 2 hits: regaining the level does not anticipate the next session.')]
  ];
  function contraformulas() {
    return '<h3>' + t('Contrafórmulas: ¿y si se invertía el pronóstico?', 'Counter-formulas: what if the forecast was inverted?') + '</h3><ul>' + [
      t('Invertir siempre que había compensación cambiaba 89 pronósticos de la primera sesión: corregía 43 errores y perdía 45 aciertos.', 'Inverting whenever there was offsetting changed 89 first-session forecasts: it fixed 43 misses and lost 45 hits.'),
      t('Entre las 119 abstenciones alcanzaba a 40: la inversa acertaba 24 en T+1 y 26 en T+2. No tuvo respaldo histórico suficiente para activarse.', 'Among the 119 abstentions it reached 40: the inverse was right in 24 at T+1 and 26 at T+2. It lacked enough historical support to be enabled.'),
      t('Las ruedas 5 a 8 hicieron 8 propuestas y acertaron 3. La fórmula original, en esas mismas fechas, acertó 5.', 'Rounds 5 to 8 made 8 proposals and got 3 right. The original formula, on the same dates, got 5 right.')
    ].map(x => '<li>' + x + '</li>').join('') + '</ul>';
  }
  const pie = () => '<p class="muted">' + t('Estudio retrospectivo 2012–2024 sobre GLD, SPY y TLT, sin validación independiente. La señal operativa sigue siendo M124 y no cambia con este estudio. Sin dinero real. Motor QTE ', 'Retrospective study 2012–2024 on GLD, SPY and TLT, without independent validation. The operating signal is still M124 and this study does not change it. No real money. QTE engine ') + COMMIT + '.</p>';

  function evidencia() {
    const b = Object.keys(DATOS).map(a => '<button type="button" class="btn btn-chico ' + (a === elegido ? '' : 'btn-secundario') + '" aria-pressed="' + (a === elegido) + '" data-q34="' + a + '">' + (a === 'Todos' ? t('Todos', 'All') : a) + '</button>').join(' ');
    return '<h2>QTE V128.34 · ' + t('qué pasó después de cada movimiento brusco', 'what happened after each sharp move') + '</h2>' +
      '<p class="q34-activos" role="group" aria-label="' + t('Activo', 'Asset') + '">' + b + '</p>' + calculo(elegido) + '<h3>' + t('Estudio 2012–2024', 'Study 2012–2024') + '</h3>' + cifras(elegido) + aviso(elegido) + ruedas(elegido) + contraformulas() +
      '<h3>' + t('Las etapas de un episodio', 'The stages of an episode') + '</h3><dl class="q34-fases">' + FASES().map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('') + '</dl>' + pie();
  }
  function ficha(a) {
    return '<h2>' + t('QTE V128.34 en ', 'QTE V128.34 on ') + a + '</h2>' + calculo(a) + '<h3>' + t('Estudio 2012–2024', 'Study 2012–2024') + '</h3><p><span class="estado estado-info">' + t('Histórico', 'Historical') + '</span> ' +
      t('No es la señal de esta ficha: la señal operativa es M124.', 'This is not the signal on this page: the operating signal is M124.') + '</p>' + cifras(a) + aviso(a) +
      '<details' + (pro() ? ' open' : '') + '><summary>' + t('Ver las ocho ruedas', 'See the eight rounds') + '</summary>' + ruedas(a) + '</details>' +
      '<p><button type="button" class="btn btn-chico btn-secundario" data-q34-ir>' + t('Ver el estudio completo', 'See the full study') + '</button></p>' + pie();
  }

  function inicio() {
    const [n, w] = DATOS.Todos;
    return '<h2>' + t('QTE V128.34, motor experimental', 'QTE V128.34, experimental engine') + '</h2>' +
      (vivo ? cabeza() + '<ul>' + Object.keys(vivo.activos).map(x => '<li><strong>' + x + '.</strong> ' + frase(x) + '</li>').join('') + '</ul>' : '') + '<p><span class="estado estado-info">' + t('Histórico', 'Historical') + '</span> ' +
      t(n + ' movimientos bruscos de GLD, SPY y TLT entre 2012 y 2024. En ' + w + ' hubo algún acierto en varios intentos: ' + pct(w, n) + ' de cobertura histórica, que no es precisión futura. La señal operativa sigue siendo M124.',
        n + ' sharp moves in GLD, SPY and TLT between 2012 and 2024. In ' + w + ' there was some hit across several attempts: ' + pct(w, n) + ' historical coverage, which is not future accuracy. The operating signal is still M124.') +
      '</p><p><button type="button" class="btn btn-primario" data-q34-ir>' + t('Ver el cálculo y el estudio', 'See the calculation and the study') + '</button></p>';
  }

  const ESTILO = '.q34-cifras{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;margin:12px 0}.q34-cifras>div{border:1px solid var(--borde);border-radius:var(--radio);padding:10px 12px;background:var(--superficie-2)}.q34-cifras strong{display:block;font-size:var(--t-xl);line-height:1.2}.q34-cifras span{font-size:var(--t-s);color:var(--texto-2)}.q34-ep{font-weight:600;margin:12px 0 4px}.q34-activos{display:flex;flex-wrap:wrap;gap:6px}[data-q34-panel]{scroll-margin-top:16px;margin-bottom:16px}[data-q34-panel] .tabla-scroll{overflow-x:auto}[data-q34-panel] table{width:100%}[data-q34-panel] h3{margin:18px 0 8px}[data-q34-panel] summary{cursor:pointer;font-weight:600;padding:8px 0}.q34-fases{display:grid;grid-template-columns:minmax(110px,150px) 1fr;gap:8px 14px;margin:0}.q34-fases dt{font-weight:600}.q34-fases dd{margin:0}@media(max-width:560px){[data-q34-panel] .tabla th,[data-q34-panel] .tabla td{padding:7px 3px;font-size:.74rem;min-width:0}[data-q34-panel] .tabla{min-width:0}[data-q34-panel] .tabla:not(.q34-vivo) :is(th,td):nth-child(2){display:none}.q34-fases{grid-template-columns:1fr;gap:2px}.q34-fases dd{margin-bottom:10px}}';

  function poner(id, padre, antes, clave, html) {
    let n = document.getElementById(id);
    if (n && n.parentElement !== padre) { n.remove(); n = null; }
    if (n && n.dataset.clave === clave) return n;
    if (!n) { n = document.createElement('section'); n.id = id; n.className = 'tarjeta'; n.dataset.q34Panel = ''; padre.insertBefore(n, antes); }
    n.dataset.clave = clave;
    n.innerHTML = html;
    return n;
  }
  const quitar = id => { const n = document.getElementById(id); if (n) n.remove(); };
  function mostrar() {
    const ver = () => { const n = document.getElementById('q34-evidencia'); if (n) n.scrollIntoView({block: 'start'}); return !!n; };
    const menu = document.querySelector('.ly-menu-boton[aria-expanded=true]'); if (menu) menu.click();
    location.hash = '#/inversor';
    let k = 0; const id = setInterval(() => { if (ver() || ++k > 40) clearInterval(id); }, 150);
  }
  function montar() {
    const idioma = document.documentElement.lang;
    const nav = document.querySelector('[data-nav="inversor"]');
    let b = document.getElementById('q34-nav');
    if (nav && (!b || b.previousElementSibling !== nav)) {
      if (b) b.remove();
      b = document.createElement('button'); b.id = 'q34-nav'; b.type = 'button'; nav.after(b);
    }
    if (b) { const txt = t('Estudio QTE V128.34', 'QTE V128.34 study'); if (b.textContent !== txt) b.textContent = txt; }

    const inv = document.querySelector('[data-testid="inversor"]');
    if (inv) poner('q34-evidencia', inv, inv.querySelector(':scope > section:not([data-q34-panel])'), idioma + elegido + sello(), evidencia());

    const ini = document.querySelector('[data-testid="inicio"]');
    if (nav) cargarVivo();
    if (ini) poner('q34-inicio', ini, ini.querySelector(':scope > .in-hero'), idioma + sello(), inicio());

    const m = /^#\/ficha\/P(?:%3A|:)(GLD|SPY|TLT)$/i.exec(location.hash);
    const art = document.querySelector('article.dm-ficha');
    const sim = art && art.querySelector('.dm-simbolo');
    const a = m && m[1].toUpperCase();
    if (a && sim && sim.textContent.trim().startsWith(a)) poner('q34-ficha', art, art.querySelector(':scope > .dm-virtual'), idioma + a + pro() + sello(), ficha(a));
    else quitar('q34-ficha');
  }
  document.addEventListener('click', e => {
    const x = e.target instanceof Element && e.target.closest('[data-q34],[data-q34-ir],#q34-nav');
    if (!x) return;
    if (x.dataset.q34) {
      elegido = x.dataset.q34; montar();
      const n = document.querySelector('[data-q34="' + elegido + '"]'); if (n) n.focus({preventScroll: true});
    } else {
      const s = /#\/ficha\/P(?:%3A|:)(GLD|SPY|TLT)/i.exec(location.hash);
      elegido = x.id !== 'q34-nav' && s ? s[1].toUpperCase() : 'Todos';
      mostrar(); montar();
    }
  });
  const css = document.createElement('style'); css.textContent = ESTILO; document.head.append(css);
  let pedido = false;
  new MutationObserver(() => { if (!pedido) { pedido = true; setTimeout(() => { pedido = false; montar(); }, 30); } })
    .observe(document.documentElement, {childList: true, subtree: true, attributes: true, attributeFilter: ['lang', 'aria-pressed']});
  window.addEventListener('hashchange', montar);
  montar();
})();
