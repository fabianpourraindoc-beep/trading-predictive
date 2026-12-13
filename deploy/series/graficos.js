(() => {
  'use strict';
  // Precio diario (velas o línea) y comparación de probabilidades en la ficha. Aditivo: no cambia el gráfico ni los datos originales.
  const ingles = () => document.documentElement.lang === 'en';
  const t = (es, en) => ingles() ? en : es;
  const num = v => Number(v.toPrecision(6)).toLocaleString(ingles() ? 'en-US' : 'es-AR', {maximumFractionDigits: 6});
  const pct = p => (100 * p).toLocaleString(ingles() ? 'en-US' : 'es-AR', {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' %';

  function trazar(rows, velas, nombre) {
    const lo = Math.min(...rows.map(r => velas ? r[3] : r[1])), hi = Math.max(...rows.map(r => velas ? r[2] : r[1]));
    const y = p => 18 + 210 * (hi - p) / (hi - lo || 1), step = 606 / rows.length, x = i => 12 + step * (i + .5);
    let svg = '<svg viewBox="0 0 700 268" width="100%" role="img" aria-label="' + nombre + '">';
    for (let k = 0; k < 5; k++) {
      const v = lo + (hi - lo) * k / 4;
      svg += '<path d="M12 ' + y(v) + 'h606" stroke="currentColor" opacity=".12"/><text fill="currentColor" x="624" y="' + (y(v) + 4) + '" font-size="12">' + num(v) + '</text>';
    }
    for (const i of [0, Math.floor(rows.length / 2), rows.length - 1])
      svg += '<text fill="currentColor" opacity=".7" x="' + x(i) + '" y="256" font-size="12" text-anchor="' + (i === 0 ? 'start' : i === rows.length - 1 ? 'end' : 'middle') + '">' + rows[i][0] + '</text>';
    if (velas) rows.forEach(([, o, h, l, c], i) => {
      const color = c >= o ? '#1d9e44' : '#d64545', w = step * .68;
      svg += '<g stroke="' + color + '" fill="' + color + '"><line x1="' + x(i) + '" x2="' + x(i) + '" y1="' + y(h) + '" y2="' + y(l) + '"/><rect x="' + (x(i) - w / 2) + '" y="' + Math.min(y(o), y(c)) + '" width="' + w + '" height="' + Math.max(.9, Math.abs(y(c) - y(o))) + '" stroke="none"/></g>';
    });
    else svg += '<polyline fill="none" stroke="#168ba1" stroke-width="2" points="' + rows.map((r, i) => x(i) + ',' + y(r[1])).join(' ') + '"/>';
    return svg + '</svg>';
  }

  const FUENTES = {coinbase_exchange: 'Coinbase', kraken_public: 'Kraken', M124: t('cierres del modelo M124', 'M124 model closes')};
  const pedir = async u => { const r = await fetch(u, {credentials: 'same-origin', cache: 'no-store'}); if (!r.ok) throw Error(r.status); return r.json(); };

  function precio(box, d) {
    if (!Array.isArray(d.serie) || d.serie.length < 2) throw Error();
    const hay = d.velas.length >= 2;
    let modo = hay, n = 63;
    const b = (k, txt) => '<button type="button" class="btn btn-chico" data-s="' + k + '">' + txt + '</button> ';
    box.innerHTML = '<h2>' + t('Precio diario', 'Daily price') + '</h2><p class="muted" data-s="pie"></p><p class="qs-fila">' + b('velas', t('Velas', 'Candles')) + b('linea', t('Línea', 'Line')) +
      '<label>' + t('Sesiones', 'Sessions') + ' <select data-s="n"><option>21</option><option selected>63</option><option>126</option><option>252</option></select></label></p><div data-s="plot"></div><p class="qs-lectura" aria-live="off" data-s="info"></p>';
    const el = k => box.querySelector('[data-s="' + k + '"]');
    el('velas').disabled = !hay;
    function render() {
      const rows = (modo ? d.velas : d.serie).slice(-n);
      for (const [k, on] of [['velas', modo], ['linea', !modo]]) { el(k).setAttribute('aria-pressed', String(on)); el(k).classList.toggle('btn-secundario', !on); }
      el('pie').textContent = rows[0][0] + ' → ' + rows.at(-1)[0] + ' · ' + t('fuente: ', 'source: ') + (FUENTES[d.fuente] || d.fuente) + (d.moneda ? ' · ' + d.moneda : '') +
        (hay ? ' · ' + (d.fuente === 'Yahoo Finance' ? t('precio de mercado, sin ajustar por dividendos', 'market price, not adjusted for dividends') : t('día UTC cerrado', 'closed UTC day')) : ' · ' + t('solo cierres: el proveedor no entrega velas de este activo', 'closes only: the provider has no candles for this asset'));
      el('plot').innerHTML = trazar(rows, modo, t('Precio diario', 'Daily price'));
      const ver = r => { el('info').textContent = r[0] + ' · ' + (modo ? t('Apertura ', 'Open ') + num(r[1]) + ' · ' + t('Máximo ', 'High ') + num(r[2]) + ' · ' + t('Mínimo ', 'Low ') + num(r[3]) + ' · ' + t('Cierre ', 'Close ') + num(r[4]) : t('Cierre ', 'Close ') + num(r[1])); };
      ver(rows.at(-1));
      el('plot').onpointermove = e => { const q = el('plot').querySelector('svg').getBoundingClientRect(); ver(rows[Math.max(0, Math.min(rows.length - 1, Math.floor(((e.clientX - q.left) * 700 / q.width - 12) / 606 * rows.length)))]); };
    }
    el('velas').onclick = () => { modo = true; render(); };
    el('linea').onclick = () => { modo = false; render(); };
    el('n').onchange = e => { n = Number(e.target.value); render(); };
    render();
  }

  function probabilidades(box, c) {
    const hs = Object.values(c.horizontes || {}).filter(h => Number.isFinite(h.p_subir) && Number.isFinite(h.p_subir_modelo)).sort((a, b) => a.horizonte - b.horizonte);
    if (!hs.length) { box.remove(); return; }
    const cab = [t('Plazo', 'Horizon'), t('Modelo original', 'Original model'), t('Tabla general', 'General table'), t('De este activo', 'This asset'), t('En pantalla', 'On screen'), t('Casos', 'Cases')];
    box.innerHTML = '<h2>' + t('Probabilidad de suba, sin redondear', 'Probability of a rise, unrounded') + '</h2><p class="muted">' +
      t('Las pantallas redondean hacia arriba de 5 en 5: un 50,3 % se ve como 55 %. Acá está el valor original del modelo M124, el que da la tabla general del catálogo y el propio de este activo, que es el que se muestra.',
        'Screens round up in steps of 5: 50.3 % is shown as 55 %. Here are the original M124 model value, the one from the general catalogue table, and this asset\'s own, which is the one shown.') +
      '</p><div class="tabla-scroll"><table class="tabla"><thead><tr>' + cab.map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' +
      hs.map(h => '<tr><td>' + h.horizonte + ' ' + t('sesiones', 'sessions') + '</td><td class="dm-num">' + pct(h.p_subir_modelo) + '</td><td class="dm-num">' + pct(h.p_subir_tabla ?? h.p_subir) + '</td><td class="dm-num"><strong>' + pct(h.p_subir) + '</strong></td><td class="dm-num">' + Math.ceil(h.p_subir * 100 / 5) * 5 + ' %</td><td class="dm-num">' +
        ((h.casos_activo || h.n_calibracion) ? (h.casos_activo || h.n_calibracion).toLocaleString(ingles() ? 'en-US' : 'es-AR') : '—') + '</td></tr>').join('') + '</tbody></table></div>' + (hs.some(h => h.metodo_p === 'frecuencia_propia_2000_2025') ? '<p class="muted">' + BASE() + '</p>' :
      hs.some(h => h.metodo_p) ? '<p class="muted">' + t('A 5, 10 y 20 sesiones se corrige con la historia de esta acción (2014–2025). A 63 la corrección no se confirmó y queda la tabla general.', 'At 5, 10 and 20 sessions it is corrected with this stock\'s history (2014–2025). At 63 the correction was not confirmed, so the general table stays.') + '</p>' : '');
  }

  const BASE = () => t('En ETF e índices el porcentaje es la frecuencia con que ese activo subió en ese plazo desde 2000, con 2008 y 2022 incluidos. Es su comportamiento habitual, no una señal de hoy ni una ventaja sobre comprarlo y esperar.',
    'For ETFs and indices the percentage is how often that asset rose over that term since 2000, with 2008 and 2022 included. It is its usual behaviour, not a signal from today nor an edge over buying and holding.');
  function aviso() {  // en el ranking, antes de las tarjetas
    const g = document.querySelector('[data-testid="gan-mejores"]'); if (!g) return;
    let n = g.previousElementSibling;
    if (!n || !n.classList.contains('qs-base')) { n = document.createElement('p'); n.className = 'muted qs-base'; g.before(n); }
    if (n.textContent !== BASE()) n.textContent = BASE();
  }

  function tarjeta(art, clase, id, despues) {
    const box = document.createElement('section');
    box.className = 'tarjeta ' + clase;
    box.dataset.qteSerie = id;
    if (despues && despues.parentElement === art) despues.after(box);
    else art.insertBefore(box, art.querySelector(':scope > .dm-virtual'));
    return box;
  }

  function montar(art, id, clave) {
    const a = tarjeta(art, 'qs-precio', clave, art.querySelector(':scope > .grafico-principal'));
    const b = tarjeta(art, 'qs-prob', clave, a);
    const falla = box => { box.textContent = t('Serie diaria no disponible en este momento.', 'Daily series not available right now.'); };
    a.textContent = t('Cargando precio diario…', 'Loading daily price…');
    pedir('/api/demo/grafico-diario/' + encodeURIComponent(id)).then(d => precio(a, d)).catch(() => falla(a));
    pedir('/api/demo/pronostico/' + encodeURIComponent(id)).then(async c => {
      if (!Object.values(c.horizontes || {}).some(h => Number.isFinite(h.p_subir_modelo))) {  // ETF de bonos: el contrato no trae plazos, la ficha sí
        const f = await pedir('/api/demo/fichas/' + encodeURIComponent(id));
        c = {horizontes: Object.fromEntries(Object.entries((f.ficha || f).horizontes || {}).filter(([h]) => Number(h) > 1).map(([h, x]) => [h, {horizonte: Number(h), p_subir: x.p_sube, p_subir_modelo: x.p_sube_modelo}]))};
      }
      probabilidades(b, c);
    }).catch(() => b.remove());
  }

  function check() {
    aviso();
    const art = document.querySelector('article.dm-ficha'), m = /^#\/ficha\/([^/?]+)/.exec(location.hash);
    if (!art || !m) return;
    const id = decodeURIComponent(m[1]), clave = id + '|' + document.documentElement.lang, vieja = art.querySelector(':scope > .qs-precio');
    const ancla = art.querySelector(':scope > .grafico-principal');
    if (vieja && vieja.dataset.qteSerie === clave) {  // el gráfico original llega después: la tarjeta se ubica debajo
      if (ancla && vieja.previousElementSibling !== ancla) { const p = art.querySelector(':scope > .qs-prob'); ancla.after(vieja); if (p) vieja.after(p); }
      return;
    }
    if (!/^(P|S|C):/.test(id)) return;
    const sim = art.querySelector('.dm-simbolo');
    if (!sim || !sim.textContent.trim().startsWith(id.slice(2))) return;
    art.querySelectorAll(':scope > [data-qte-serie]').forEach(n => n.remove());
    montar(art, id, clave);
  }

  const css = document.createElement('style');
  css.textContent = '.qs-fila{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.qs-lectura{font-variant-numeric:tabular-nums}.qs-precio,.qs-prob{margin-bottom:16px}.qs-precio svg{display:block;touch-action:pan-y}@media(max-width:560px){.qs-prob .tabla :is(th,td){padding:7px 4px;font-size:.78rem;min-width:0}.qs-prob .tabla{min-width:0}}';
  document.head.append(css);
  let pedido = false;
  new MutationObserver(() => { if (!pedido) { pedido = true; setTimeout(() => { pedido = false; check(); }, 40); } }).observe(document.documentElement, {subtree: true, childList: true, attributes: true, attributeFilter: ['lang']});
  window.addEventListener('hashchange', check);
  check();
})();
