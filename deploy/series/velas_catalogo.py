"""Productor de velas diarias reales para TODO el catálogo (se ejecuta en el equipo actualizador, no en el servidor).

  python velas_catalogo.py FICHAS.json SALIDA.sqlite [--motor qte.sqlite3] [--ids P:GLD S:AAPL ...]

* P: y S:  Yahoo Finance, 2 años, precio de mercado (ajustado por splits, NO por dividendos).
* C:       altcoins_bar de la base del motor (Coinbase / Kraken), día UTC cerrado.
Una fila por activo: el servidor lee solo la que necesita (1 GB de memoria, 1.030 activos). Una descarga fallida
conserva la última historia válida; una fecha nunca se edita: sale del proveedor. El reemplazo del archivo es atómico.
"""
import argparse
import json
import os
import sqlite3
import sys
import time
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from series_qte import descargar, leer, limpiar  # noqa: E402

ESQUEMA = ("CREATE TABLE IF NOT EXISTS serie (id TEXT PRIMARY KEY, velas TEXT NOT NULL, n INTEGER NOT NULL, desde TEXT NOT NULL, "
           "hasta TEXT NOT NULL, fuente TEXT NOT NULL, simbolo TEXT NOT NULL, moneda TEXT, consulta TEXT NOT NULL)")


def ticker(fid):
    s = fid.split(':', 1)[1]
    return s.replace('.', '-') if fid.startswith('S:') else s


def cripto(con, sim, ahora):
    hoy = ahora.date().isoformat()
    filas = con.execute("SELECT substr(open_time_utc,1,10), open, high, low, close, source_id FROM altcoins_bar "
                        "WHERE symbol=? AND interval='1d' ORDER BY open_time_utc, version", (sim,)).fetchall()
    filas = [f for f in filas if f[0] < hoy]
    return limpiar([list(f[:5]) for f in filas]), '/'.join(sorted({f[5] for f in filas[-30:]}))


def valida(nueva, vieja):
    """None si la historia nueva puede reemplazar a la anterior; si no, el motivo."""
    if len(nueva) < 2:
        return 'sin_velas'
    if vieja and nueva[-1][0] < vieja[-1][0]:
        return 'mas_vieja'
    if vieja and len(nueva) < .9 * len(vieja):
        return 'historia_recortada'
    return None


def producir(fichas, salida, motor=None, ids=None, bajar=descargar):
    act = [a for a in json.loads(Path(fichas).read_text(encoding='utf-8'))['activos'] if not ids or a['id'] in ids]
    tmp = salida.with_suffix('.tmp')
    tmp.unlink(missing_ok=True)
    if salida.exists():
        tmp.write_bytes(salida.read_bytes())
    db = sqlite3.connect(tmp)
    db.execute(ESQUEMA)
    mot = sqlite3.connect(f'file:{Path(motor).as_posix()}?mode=ro', uri=True, timeout=30) if motor else None
    fallas, atrasadas = {}, {}
    for a in act:
        fid = a['id']
        ahora = datetime.now(timezone.utc)
        vieja = db.execute('SELECT velas FROM serie WHERE id=?', (fid,)).fetchone()
        vieja = json.loads(vieja[0]) if vieja else []
        try:
            if fid.startswith('C:'):
                if mot is None:
                    raise ValueError('sin_base_motor')
                sim, moneda = ticker(fid), 'USD'
                velas, fuente = cripto(mot, sim, ahora)
            elif fid.startswith(('P:', 'S:')):
                sim, fuente = ticker(fid), 'Yahoo Finance'
                for intento in range(3):
                    try:
                        doc = bajar(sim)
                        break
                    except OSError:
                        if intento == 2:
                            raise
                        time.sleep(5 * (intento + 1))
                velas = leer(doc, sim, ahora)
                moneda = doc['chart']['result'][0]['meta'].get('currency')
            else:
                raise ValueError('mercado_no_cubierto')
            motivo = valida(velas, vieja)
            if motivo:
                raise ValueError(motivo)
            db.execute('INSERT OR REPLACE INTO serie VALUES (?,?,?,?,?,?,?,?,?)',
                       (fid, json.dumps(velas, separators=(',', ':')), len(velas), velas[0][0], velas[-1][0], fuente, sim, moneda,
                        ahora.isoformat(timespec='seconds')))
        except Exception as e:  # una falla es un hueco informado, nunca un precio inventado
            fallas[fid] = f'{type(e).__name__}: {e}'[:120]
        if a.get('fecha_precio') and velas_hasta(db, fid) and velas_hasta(db, fid) < a['fecha_precio']:
            atrasadas[fid] = [velas_hasta(db, fid), a['fecha_precio']]
    if not ids:  # activos que salieron del catálogo
        vivos = {a['id'] for a in act}
        db.executemany('DELETE FROM serie WHERE id=?', [(i,) for (i,) in db.execute('SELECT id FROM serie').fetchall() if i not in vivos])
    db.execute('CREATE TABLE IF NOT EXISTS cierre (id TEXT PRIMARY KEY, serie TEXT NOT NULL)')
    db.execute('DELETE FROM cierre')
    hist = Path(fichas).with_name('historiales.json')
    hist = json.loads(hist.read_text(encoding='utf-8')).get('series') or {} if hist.exists() else {}
    for a in act:  # sin velas del proveedor: se guardan los cierres con que se calculó la ficha
        if not velas_hasta(db, a['id']) and len(hist.get(a['id']) or []) >= 2:
            db.execute('INSERT INTO cierre VALUES (?,?)', (a['id'], json.dumps(hist[a['id']], separators=(',', ':'))))
    db.commit()
    res = {'catalogo': len(act), 'con_velas': db.execute('SELECT count(*) FROM serie').fetchone()[0],
           'hasta': dict(Counter(h for (h,) in db.execute('SELECT hasta FROM serie')).most_common(8)),
           'fallas': fallas, 'velas_mas_viejas_que_ficha': atrasadas}
    db.execute('VACUUM')
    db.close()
    os.replace(tmp, salida)
    return res


def velas_hasta(db, fid):
    f = db.execute('SELECT hasta FROM serie WHERE id=?', (fid,)).fetchone()
    return f[0] if f else None


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('fichas', type=Path)
    p.add_argument('salida', type=Path)
    p.add_argument('--motor')
    p.add_argument('--ids', nargs='*')
    a = p.parse_args()
    r = producir(a.fichas, a.salida, a.motor, set(a.ids or []) or None)
    print(json.dumps(r, ensure_ascii=False))
    raise SystemExit(0 if r['con_velas'] >= .95 * r['catalogo'] or a.ids else 1)
