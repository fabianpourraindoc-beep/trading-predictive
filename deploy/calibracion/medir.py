"""Calibración por grupo y por activo, medida sin mirar el futuro.

Problema: la tabla de fiabilidad vigente junta todo el catálogo y ~82 % de sus casos son acciones; aplasta a ETF e índices, que suben más seguido.
Corrección: logit(p) = logit(tabla vigente) + efecto del grupo + efecto del activo, con penalización (pocos casos -> efecto chico).
Cada año se puntúa con efectos ajustados solo con pronósticos cuyo plazo venció antes de ese año. La fuerza de la penalización se elige en
2017-2020 y se confirma en 2021-2025. Usa los pronósticos walk-forward de M124 (vencidos hasta agosto de 2025); no lee reservas ni libros.
"""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd

GRUPO = {'ACCION': 'acciones', 'ETF': 'indices_etf', 'INDICE': 'indices_etf', 'BONO': 'bonos', 'MATERIA_PRIMA': 'materias_primas',
         'DIVISA': 'divisas', 'CRIPTO': 'cripto', 'OTRO': 'indices_etf', 'VOLATILIDAD': 'volatilidad'}
HORIZONTES = (5, 10, 20, 63)
REJILLA = [(g, a) for g in (.1, .2, .4) for a in (0, .05, .1, .2)]     # desvío previo del efecto de grupo y de activo
logit = lambda p: np.log(p / (1 - p))
expit = lambda z: 1 / (1 + np.exp(-z))


def tabla(p, y):
    """Misma regla que calibracion.tabla: tramos de 10 puntos y PAV."""
    filas = []
    for a in np.arange(0, 1, .1):
        m = (p >= a) & (p < a + .1)
        if m.sum() >= 200: filas.append((p[m].mean(), y[m].mean(), int(m.sum())))
    b = []
    for pm, o, n in filas:
        b.append([pm * n, o * n, n])
        while len(b) > 1 and b[-2][1] / b[-2][2] > b[-1][1] / b[-1][2]:
            x = b.pop(); b[-1] = [u + v for u, v in zip(b[-1], x)]
    return np.array([x[0] / x[2] for x in b]), np.array([x[1] / x[2] for x in b])


def ajustar(base, y, g, a, peso, sg, sa, vueltas=60):
    """Efectos de grupo y activo por Newton penalizado. `peso` descuenta el solapamiento de los plazos."""
    ng, na = g.max() + 1, a.max() + 1
    eg, ea, z = np.zeros(ng), np.zeros(na), logit(base)
    for _ in range(vueltas):
        for e, k, n, s in ((eg, g, ng, sg), (ea, a, na, sa)):
            if s == 0: continue
            p = expit(z + eg[g] + ea[a])
            e += (np.bincount(k, peso * (y - p), n) - e / s**2) / (np.bincount(k, peso * p * (1 - p), n) + 1 / s**2)
    return eg, ea


def cargar(carpeta, h):
    w = pd.read_parquet(Path(carpeta) / f'wf_h{h}.parquet', columns=['activo', 'fecha', 'clase', 'R', 'p_sube']).sort_values('fecha', ignore_index=True)
    w['y'] = (w.R > 0).astype(float); w['anio'] = w.fecha.dt.year
    w['grupo'] = w.clase.map(GRUPO); assert w.grupo.notna().all()
    w['cierre'] = w.fecha + pd.to_timedelta(int(h * 1.5) + 2, 'D')
    w['g'] = pd.factorize(w.grupo, sort=True)[0]; w['a'] = pd.factorize(w.activo, sort=True)[0]
    paso = w.groupby('activo').fecha.diff().dt.days.median()           # días entre pronósticos del mismo activo
    return w, min(1.0, paso / (h * 7 / 5))


def caminata(w, peso, configs):
    out = {c: np.full(len(w), np.nan) for c in configs}; base = np.full(len(w), np.nan)
    for an in range(2017, int(w.anio.max()) + 1):
        tr = (w.cierre < f'{an}-01-01').to_numpy(); te = (w.anio == an).to_numpy()
        t = w[tr]; x, o = tabla(t.p_sube.to_numpy(), t.y.to_numpy())
        btr, base[te] = np.interp(t.p_sube, x, o), np.interp(w.p_sube[te], x, o)
        for c in configs:
            # dimensiones completas: un activo nuevo queda con efecto 0
            eg, ea = np.zeros(w.g.max() + 1), np.zeros(w.a.max() + 1)
            rg, ra = ajustar(btr, t.y.to_numpy(), t.g.to_numpy(), t.a.to_numpy(), peso, *c)
            eg[:len(rg)] = rg; ea[:len(ra)] = ra
            out[c][te] = expit(logit(base[te]) + eg[w.g[te]] + ea[w.a[te]])
    return base, out


def mejora(p, b, y): return 100 * (1 - np.mean((p - y) ** 2) / np.mean((b - y) ** 2))


def ic(p, b, y, mes, rng, n=2000):
    """Intervalo 90 % de la mejora: remuestreo de trimestres enteros (cubre el solapamiento del plazo más largo)."""
    k, idx = np.unique(mes, return_inverse=True)
    sp, sb = np.bincount(idx, (p - y) ** 2), np.bincount(idx, (b - y) ** 2)
    s = rng.integers(0, len(k), (n, len(k)))
    return np.round(np.quantile(100 * (1 - sp[s].sum(1) / sb[s].sum(1)), [.05, .95]), 3).tolist()


def main(carpeta, salida):
    rng, res, modelos = np.random.default_rng(1234), {}, {}
    datos = {h: cargar(carpeta, h) for h in HORIZONTES}
    cam = {h: caminata(w, peso, REJILLA) for h, (w, peso) in datos.items()}
    dev = {c: np.mean([mejora(cam[h][1][c][m], cam[h][0][m], w.y[m]) for h, (w, _) in datos.items()
                       for m in [w.anio.between(2017, 2020).to_numpy()]]) for c in REJILLA}
    c = max(dev, key=dev.get); print('elegida en 2017-2020', c, {str(k): round(v, 3) for k, v in dev.items()})
    for h, (w, peso) in datos.items():
        base, p = cam[h][0], cam[h][1][c]; y = w.y.to_numpy(); tri = w.fecha.dt.to_period('Q').astype(str).to_numpy()
        conf = (w.anio >= 2021).to_numpy(); r = {'peso': round(peso, 4)}
        for n, m in {'eleccion_2017_2020': w.anio.between(2017, 2020).to_numpy(), 'confirmacion_2021_2025': conf}.items():
            r[n] = {'n': int(m.sum()), 'mejora_brier_pct': round(mejora(p[m], base[m], y[m]), 3), 'ic90': ic(p[m], base[m], y[m], tri[m], rng)}
        r['por_grupo_confirmacion'] = {g: {'n': int(m.sum()), 'antes': round(100 * base[m].mean(), 1), 'ahora': round(100 * p[m].mean(), 1),
            'ocurrio': round(100 * y[m].mean(), 1), 'mejora': round(mejora(p[m], base[m], y[m]), 2), 'ic90': ic(p[m], base[m], y[m], tri[m], rng)}
            for g in sorted(w.grupo.unique()) for m in [conf & (w.grupo == g).to_numpy()]}
        todo = (w.anio >= 2017).to_numpy()
        for nom, mm in (('fiabilidad_confirmacion', conf), ('fiabilidad_2017_2025', todo)):
            r[nom] = [{'dijo': f'{a}-{b}', 'dijo_medio': round(100 * p[m].mean(), 1), 'ocurrio': round(100 * y[m].mean(), 1), 'n': int(m.sum()),
                       'activos': int(w.activo[m].nunique())} for a, b in ((0, 45), (45, 50), (50, 55), (55, 60), (60, 65), (65, 70), (70, 101))
                      for m in [mm & (100 * p >= a) & (100 * p < b)] if m.sum() >= 50]
        r['anual'] = {int(a): round(mejora(p[m], base[m], y[m]), 2) for a in range(2017, 2026) for m in [(w.anio == a).to_numpy()]}
        m60 = todo & (p >= .6)
        r['dijo_60_o_mas_por_anio'] = {int(a): [round(100 * y[m].mean(), 1), int(m.sum())] for a in range(2017, 2026) for m in [m60 & (w.anio == a).to_numpy()] if m.sum()}
        x, o = tabla(w.p_sube.to_numpy(), y); eg, ea = ajustar(np.interp(w.p_sube, x, o), y, w.g.to_numpy(), w.a.to_numpy(), peso, *c)
        modelos[h] = {'grupo': {k: round(float(eg[v]), 5) for k, v in dict(zip(w.grupo, w.g)).items()},
                      'activo': {k: round(float(ea[v]), 5) for k, v in sorted(dict(zip(w.activo, w.a)).items())},
                      'casos': {k: int(v) for k, v in w.activo.value_counts().items()}}
        res[h] = r; print(h, json.dumps(r, ensure_ascii=False, indent=None))
    Path(salida).mkdir(exist_ok=True, parents=True)
    json.dump({'version': 'calibracion-por-activo/1.0', 'config': c, 'datos_hasta': '2025-08', 'grupos': GRUPO, 'horizontes': modelos, 'medicion': res},
              open(Path(salida) / 'calibracion_activo.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__': main(*sys.argv[1:3])
