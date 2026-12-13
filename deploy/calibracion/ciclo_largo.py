"""ETF e índices: frecuencia de suba en ciclo completo (desde 2000), medida sin mirar el futuro.

Cada año 2006-2025 se estima solo con plazos vencidos antes de ese año: frecuencia propia del activo acercada a la del grupo
(peso del grupo = 8 años de historia). Se compara con la probabilidad que hoy muestra la demo en ese plazo. Precios hasta 2025-08-15.
"""
import json, sqlite3, sys
from pathlib import Path
import numpy as np, pandas as pd

H = (5, 10, 20, 63); FIN = '2025-08-15'; K = 8 * 252


def main(db, fichas, salida):
    act = [a for a in json.load(open(fichas, encoding='utf-8'))['activos'] if a['clase'] in ('ETF', 'INDICE') and a['id'].startswith('P:')]
    c = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
    q = pd.read_sql("select instrument_id a,bar_date f,coalesce(adj_close,close) p from market_bar where bar_date<=? and bar_date>='2000-01-01'", c, params=(FIN,))
    P = q[q.a.isin([a['id'][2:] for a in act])].pivot(index='f', columns='a', values='p'); P.index = pd.to_datetime(P.index)
    rng = np.random.default_rng(1234); out = {}
    for h in H:
        filas = []
        for a in P:
            s = P[a].dropna(); s = s[s > 0]; r = s.shift(-h) / s - 1
            filas.append(pd.DataFrame({'a': a, 'f': s.index, 'cierre': s.index.to_series().shift(-h).to_numpy(), 'y': (r > 0).astype(float).to_numpy()})[r.notna().to_numpy()])
        d = pd.concat(filas, ignore_index=True); d['anio'] = d.f.dt.year; d['p'] = np.nan
        def estimar(t):
            g = t.groupby('a').y.mean().mean(); e = t.groupby('a').y.agg(['sum', 'size']); return g, (e['sum'] + K * g) / (e['size'] + K)
        for an in range(2006, 2026):
            t = d[d.cierre < f'{an}-01-01']; g, e = estimar(t); m = d.anio == an
            d.loc[m, 'p'] = d.a[m].map(e).fillna(g)
        v = d[d.p.notna()].copy(); hoy = {5: .517, 10: .5235, 20: .53, 63: .558}[h]
        tri = pd.factorize(v.f.dt.to_period('Q'))[0]
        ep, eh = np.bincount(tri, (v.p - v.y) ** 2), np.bincount(tri, (hoy - v.y) ** 2); s = rng.integers(0, len(ep), (3000, len(ep)))
        n = np.bincount(tri); yy = np.bincount(tri, v.y)
        g, e = estimar(d)
        r = {'n': len(v), 'trimestres': len(ep), 'mejora_brier_pct': round(100 * (1 - ep.sum() / eh.sum()), 2),
             'ic90': np.round(np.quantile(100 * (1 - ep[s].sum(1) / eh[s].sum(1)), [.05, .95]), 2).tolist(),
             'dijo': round(100 * v.p.mean(), 1), 'ocurrio': round(100 * v.y.mean(), 1), 'ocurrio_ic90': np.round(100 * np.quantile(yy[s].sum(1) / n[s].sum(1), [.05, .95]), 1).tolist(),
             'por_anio': {int(k): round(100 * x, 1) for k, x in v.groupby('anio').y.mean().items()},
             'fiabilidad': [{'dijo': f'{a}-{a+5}', 'dijo_medio': round(100 * x.p.mean(), 1), 'ocurrio': round(100 * x.y.mean(), 1), 'n': len(x), 'activos': int(x.a.nunique())}
                            for a in range(45, 75, 5) for x in [v[(100 * v.p >= a) & (100 * v.p < a + 5)]] if len(x) >= 200],
             'grupo': round(float(g), 4), 'activos': {k: round(float(x), 4) for k, x in e.items()}, 'casos': {k: int(x) for k, x in d.a.value_counts().items()}}
        out[h] = r; print(h, json.dumps(r, ensure_ascii=False))
    json.dump({'version': 'ciclo-largo/1.0', 'hasta': FIN, 'horizontes': out}, open(salida, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__': main(*sys.argv[1:4])
