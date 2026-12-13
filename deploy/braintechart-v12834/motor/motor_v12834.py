"""QTE V128.34 calculado con datos actuales: motor experimental PARALELO (no modifica M124 ni habilita operaciones).

  python motor_v12834.py congelar QTE.sqlite3 entrenamiento_v12834.json      (una vez; solo episodios hasta 2024)
  python motor_v12834.py calcular entrenamiento_v12834.json SALIDA.json       (cada día, tras el cierre)

Código trasladado sin cambios de regla desde qte-predictive-intelligence@35ff953 (research/regimen12813.py, tercera12823.py,
tiempos12816.py). Qué calcula: un EPISODIO nace cuando GLD, SPY o TLT se mueve 2 % o más en una rueda; las rondas preguntan,
con los cierres disponibles en cada corte, el signo de la rueda siguiente de ese activo.
  ronda 1  regresión regularizada sobre siete insumos de precio; emite si la confianza llega a 0,63
  ronda 2  si la 1 se abstuvo y los otros dos activos se compensan: sentido contrario al estimado en la 1
  ronda 3  si tampoco hubo propuesta: misma regresión con la trayectoria de tres ruedas
Rondas 4 a 8: no se activan (necesitan agenda oficial posterior a 2024 y el estudio no las respaldó: 8 propuestas, 3 aciertos
en las 5 a 8). Una ronda cuyo historial no supera la mitad se calcula y se declara, pero no se emite.
El entrenamiento está congelado en 2012-2024: los años 2025 y 2026 no se usan para entrenar ni se puntúan.
"""
import hashlib
import json
import os
import sqlite3
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np

VERSION = 'V128.34'
ACTIVOS = ['GLD', 'SPY', 'TLT']
UMBRAL, SALTO = .63, 2.
BASE = np.array([.495, .01, .495])
# Episodios de desarrollo 2012-2024, medidos con `congelar` y contrastados con el estudio (112/174, 26/40, 8/19).
RONDAS = {1: 'estimación de la primera rueda', 2: 'inversa por compensación entre activos', 3: 'trayectoria de tres ruedas'}


def seleccionar(bars, dates):
    ret = 100 * (bars[1:] / bars[:-1] - 1)
    ix = []
    for i in np.flatnonzero(np.max(abs(ret), axis=1) >= SALTO) + 1:
        if dates[i] < '2012' or ix and ix[-1] + 1 >= i:
            continue
        ix.append(int(i))
    ix = np.array(ix, dtype=int)
    return ix, np.argmax(abs(ret[ix - 1]), axis=1) if len(ix) else ix


def insumos(bars, ix, a, w=19):
    ret = 100 * (bars[1:] / bars[:-1] - 1)
    j = ret[ix - 1, a]
    v = np.sqrt(np.mean(ret[ix[:, None] - 1 - np.arange(1, w + 1), a[:, None]] ** 2, axis=1))
    peers = np.stack([np.delete(ret[i - 1], k) for i, k in zip(ix, a)])
    s, h = np.sign(j), peers.mean(axis=1)
    X = np.column_stack([np.ones(len(a)), s, np.tanh(np.log(v)), np.tanh(abs(j) / v - 2), np.tanh(abs(j) / v),
                         np.tanh(s * h / v), np.tanh(s * (j - h) / v)])
    return X, j, v, peers


def excursion(z):
    """Fase de la trayectoria (en desvíos) desde que supera 1: pendiente, activa o extinguida (perdió la mitad del pico)."""
    peak, start = 0., None
    for i, x in enumerate(z):
        if start is None and x >= 1:
            start = i
        if start is not None:
            peak = max(peak, x)
            if x <= peak / 2:
                return 'ended'
    return 'pending' if start is None else 'active'


def ventana3(prefix, k, j):
    """Veinte entradas de la ronda 3: trayectoria T..T+2 del activo focal y de los otros dos."""
    prior = prefix[-23:-3]
    vol = np.sqrt(np.mean((prior[1:] / prior[:-1] - 1) ** 2, axis=0))
    path = (prefix[-3:] / prior[-1] - 1) * np.sign(j) / vol
    change = (prefix[-1] / prefix[-2] - 1) * np.sign(j) / vol

    def fase(z):
        f = excursion(z)
        return [int(f == 'active'), int(f == 'ended'), int(f == 'ended' and z[-1] > .5 * max(z)), float(np.tanh(max(0, max(z))))]

    def rasgos(s):
        z = path[:, s]
        return fase(z) + fase(-z) + [np.tanh(z[-1]), np.tanh(change[s])]
    return rasgos(k) + sum((rasgos(s) if s != k else [0.] * 10 for s in range(3)), [])


def estimar(A, y, x):
    """Probabilidades [baja, igual, sube] de la rueda siguiente (ridge lambda 20, proyección al símplex)."""
    objetivo = np.eye(3)[1 + (y * A[:, 1]).astype(int)] - BASE
    raw = BASE + x @ np.linalg.solve(A.T @ A + 20 * np.eye(A.shape[1]), A.T @ objetivo)
    shift = max((np.cumsum(np.sort(raw)[::-1]) - 1) / np.arange(1, 4))
    return np.maximum(raw - shift, 0)[::int(x[1])]


def decidir(p):
    return 1 if p[2] >= max(p) else -1 if p[0] >= p[1] else 0


def compensan(peers):
    return bool(abs(sum(peers)) < .5 * sum(abs(peers)))


def congelar(db, destino):
    con = sqlite3.connect(f'file:{Path(db).as_posix()}?mode=ro', uri=True, timeout=30)
    filas = con.execute("SELECT substr(bar_date,1,10), instrument_id, adj_close FROM market_bar WHERE instrument_id IN ('GLD','SPY','TLT') "
                        "AND bar_date < '2025-01-01' AND adj_close IS NOT NULL").fetchall()
    dias = {}
    for d, a, p in filas:
        dias.setdefault(d, {})[a] = p
    d = np.array(sorted(k for k, v in dias.items() if len(v) == 3))
    b = np.array([[dias[k][a] for a in ACTIVOS] for k in d], dtype=float)
    ix, a = seleccionar(b, d)
    ok = ix + 4 < len(d)
    assert ok.all() and len(ix) == 293, len(ix)
    X, j, v, peers = insumos(b, ix, a)
    y = [np.sign(b[ix + h, a] - b[ix + h - 1, a]).astype(int) for h in (1, 2, 3)]
    Z = np.column_stack((X, [ventana3(b[:i + 3], k, s) for i, k, s in zip(ix, a, j)]))
    hist = {1: [0, 0], 2: [0, 0], 3: [0, 0]}
    total = 0
    for t, i in enumerate(ix):  # solo con episodios ya vencidos en cada corte
        m = ix[:t] + 1 < i
        p = estimar(X[:t][m], y[0][:t][m], X[t])
        s = decidir(p)
        total += int(s == y[0][t])
        if d[i] < '2017' or max(p) >= UMBRAL:
            h, voto = 1, s
        elif compensan(peers[t]):
            h, voto = 2, -s
        else:
            m = ix + 3 < i + 2
            q = estimar(Z[m], y[2][m], Z[t])
            if max(q) < UMBRAL:
                continue
            h, voto = 3, decidir(q)
        hist[h][0] += 1
        hist[h][1] += int(voto == y[h - 1][t])
    assert total == 178 and hist == {1: [174, 112], 2: [40, 26], 3: [19, 8]}, (total, hist)
    cuerpo = dict(version=VERSION, desde=str(d[ix[0]]), hasta=str(d[ix[-1]]), n=len(ix), historial={str(h): z for h, z in hist.items()},
                  X=X.tolist(), Z=Z.tolist(), y1=y[0].tolist(), y3=y[2].tolist())
    Path(destino).write_text(json.dumps(cuerpo, separators=(',', ':')), encoding='utf-8')
    return {k: cuerpo[k] for k in ('desde', 'hasta', 'n', 'historial')}


def ronda(h, cortes, i, calcular, hist):
    """Una ronda: fechas reales, probabilidades si hay modelo, y si se emite, se retiene o se abstiene."""
    n, ok = hist[str(h)]
    r = dict(ronda=h, regla=RONDAS[h], historial=dict(emitidas=n, aciertos=ok, periodo='2012-2024'))
    corte = i + h - 1
    if corte >= len(cortes):
        return {**r, 'estado': 'pendiente'}
    p, voto, conf = calcular()
    r.update(corte=str(cortes[corte]), vence=str(cortes[corte + 1]) if corte + 1 < len(cortes) else None,
             vigente=corte == len(cortes) - 1,
             probabilidades=None if p is None else dict(baja=round(float(p[0]), 4), igual=round(float(p[1]), 4), sube=round(float(p[2]), 4)),
             confianza=None if conf is None else round(float(conf), 4))
    if not voto:
        return {**r, 'estado': 'abstiene'}
    direccion = 'sube' if voto > 0 else 'baja'
    if ok <= n / 2:
        return {**r, 'estado': 'retenida', 'calculo': direccion}
    return {**r, 'estado': 'emitida', 'direccion': direccion}


def evaluar(b, d, ent):
    """Estado de los tres activos con los cierres b (columnas GLD, SPY, TLT) en las fechas d."""
    X0, Z0, y1, y3 = (np.array(ent[k]) for k in ('X', 'Z', 'y1', 'y3'))
    hist = ent['historial']
    ix, a = seleccionar(b, d)
    ult = 100 * (b[-1] / b[-2] - 1)
    out = {n: dict(aplica=False, ultimo_movimiento_pct=round(float(ult[k]), 2)) for k, n in enumerate(ACTIVOS)}
    previos = []
    for i, k in zip(ix.tolist(), a.tolist()):
        if i < 20 or i < len(d) - 12:
            continue
        X, j, _, peers = insumos(b, np.array([i]), np.array([k]))
        p = estimar(X0, y1, X[0])
        s = decidir(p)
        comp = compensan(peers[0])
        rs = [ronda(1, d, i, lambda: (p, s if max(p) >= UMBRAL else None, max(p)), hist)]
        if rs[-1]['estado'] == 'abstiene':
            if comp:
                rs.append(ronda(2, d, i, lambda: (None, -s, None), hist))
            else:
                rs.append({'ronda': 2, 'regla': RONDAS[2], 'estado': 'no_corresponde', 'motivo': 'los otros dos activos no se compensan'})
                if i + 2 < len(d):
                    def tercera():
                        q = estimar(Z0, y3, np.concatenate((X[0], ventana3(b[:i + 3], k, j[0]))))
                        return q, decidir(q) if max(q) >= UMBRAL else None, max(q)
                    rs.append(ronda(3, d, i, tercera, hist))
                else:
                    rs.append(ronda(3, d, i, None, hist))
        ep = dict(id=f'{ACTIVOS[k]}@{d[i]}', activo=ACTIVOS[k], fecha=str(d[i]), salto_pct=round(float(j[0]), 2), compensacion=comp, rondas=rs)
        abierto = any(x.get('vigente') for x in rs) or (rs[-1]['estado'] == 'pendiente')
        previos.append({**ep, 'abierto': bool(abierto)})
        if abierto:
            out[ACTIVOS[k]].update(aplica=True, episodio=ep)
    return out, previos


def cierres():
    """Cierres ajustados de Yahoo Finance; solo ruedas terminadas y con los tres activos."""
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'series'))
    from series_qte import descargar
    from zoneinfo import ZoneInfo
    tabla, ahora = {}, datetime.now(timezone.utc)
    for a in ACTIVOS:
        r = descargar(a)['chart']['result'][0]
        z = ZoneInfo(r['meta']['exchangeTimezoneName'])
        ny = ahora.astimezone(z)
        limite = ny.date() if ny.hour >= 17 else ny.date() - timedelta(days=1)
        for ts, p in zip(r['timestamp'], r['indicators']['adjclose'][0]['adjclose']):
            dia = datetime.fromtimestamp(ts, z).date()
            if p and dia <= limite:
                tabla.setdefault(dia.isoformat(), {})[a] = p
    d = np.array(sorted(k for k, v in tabla.items() if len(v) == 3))
    return np.array([[tabla[k][a] for a in ACTIVOS] for k in d], dtype=float), d


def registrar_prospectivo(previo, episodios, d, b, ahora):
    """Bitácora de consultas vigentes: se anota antes del desenlace y después se completa con el cierre real. Nunca se reescribe."""
    reg = {(x['id'], x['ronda']): x for x in previo}
    for ep in episodios:
        for r in ep['rondas']:
            if r.get('vigente') and (ep['id'], r['ronda']) not in reg:
                reg[ep['id'], r['ronda']] = dict(id=ep['id'], ronda=r['ronda'], corte=r['corte'], calculado_utc=ahora, estado=r['estado'],
                                                direccion=r.get('direccion'), calculo=r.get('calculo'), confianza=r['confianza'], real=None)
    for x in reg.values():
        if x['real'] is None and x['corte'] in d:
            t = int(np.flatnonzero(d == x['corte'])[0])
            if t + 1 < len(d):
                k = ACTIVOS.index(x['id'].split('@')[0])
                x.update(vence=str(d[t + 1]), real={1: 'sube', -1: 'baja', 0: 'igual'}[int(np.sign(b[t + 1, k] - b[t, k]))])
    return sorted(reg.values(), key=lambda x: (x['corte'], x['ronda']))


def calcular(entrenamiento, salida):
    crudo = Path(entrenamiento).read_bytes()
    ent = json.loads(crudo)
    b, d = cierres()
    ahora = datetime.now(timezone.utc).isoformat(timespec='seconds')
    activos, episodios = evaluar(b, d, ent)
    salida = Path(salida)
    previo = json.loads(salida.read_text(encoding='utf-8')).get('registro', []) if salida.exists() else []
    doc = dict(version=VERSION, modo='experimental_paralelo', generado_utc=ahora, corte=str(d[-1]),
               fuente='Yahoo Finance, cierre ajustado por dividendos y splits', umbral_salto_pct=SALTO, umbral_confianza=UMBRAL,
               entrenamiento=dict(n=ent['n'], desde=ent['desde'], hasta=ent['hasta'], sha256=hashlib.sha256(crudo).hexdigest()),
               historial=ent['historial'], activos=activos, episodios_recientes=episodios,
               registro=registrar_prospectivo(previo, episodios, d, b, ahora))
    tmp = salida.with_suffix('.tmp')
    tmp.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':'), allow_nan=False), encoding='utf-8')
    os.replace(tmp, salida)
    return doc


if __name__ == '__main__':
    f = {'congelar': congelar, 'calcular': calcular}[sys.argv[1]]
    print(json.dumps(f(*sys.argv[2:4]), ensure_ascii=False, indent=1))
