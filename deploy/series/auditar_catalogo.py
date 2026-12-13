"""Auditoría de saturación: probabilidad original del modelo, calibrada y mostrada, por activo y plazo. No modifica nada.

  python auditar_catalogo.py DIRECTORIO_APP fichas.json salida.csv     (DIRECTORIO_APP contiene el paquete qte)
"""
import csv
import json
import math
import sys
from collections import Counter
from pathlib import Path


def pantalla(p):
    """Réplica del formato de la interfaz: Math.ceil(p*100/5)*5."""
    return math.ceil(p * 100 / 5) * 5


def auditar(app, fichas):
    sys.path.insert(0, str(app))
    from qte.demo_publica.calibracion import calibrar, tabla
    doc = json.loads(Path(fichas).read_text(encoding='utf-8'))
    filas, resumen = [], {}
    for h in map(str, doc['horizontes']):
        t = tabla(doc, h, 'sube')
        if not t:
            continue
        grupo = []
        for a in doc['activos']:
            p = ((a.get('horizontes') or {}).get(h) or {}).get('p_sube') if a['estado'] == 'ok' else None
            if p is None:
                continue
            q, n = calibrar(p, t)
            zona = 'techo' if p >= t[-1][0] else 'piso' if p <= t[0][0] else 'interior'
            grupo.append([a['id'], a['clase'], int(h), p, round(q, 4), pantalla(q), zona, n])
        filas += grupo
        crudas, cal, vis = (Counter(g[i] for g in grupo) for i in (3, 4, 5))
        resumen[h] = dict(activos=len(grupo), originales_distintas=len(crudas), calibradas_distintas=len(cal),
                          original=[min(crudas), max(crudas)], calibrada=[min(cal), max(cal)],
                          en_techo=sum(g[6] == 'techo' for g in grupo), en_piso=sum(g[6] == 'piso' for g in grupo),
                          mostradas={f'{k} %': v for k, v in sorted(vis.items())})
    return filas, resumen, doc['fecha_datos']


if __name__ == '__main__':
    filas, resumen, fecha = auditar(*sys.argv[1:3])
    with open(sys.argv[3], 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['activo', 'clase', 'plazo', 'p_original', 'p_calibrada', 'mostrada_pct', 'zona_tabla', 'n_casos_tramo'])
        w.writerows(filas)
    print(json.dumps(dict(fecha_datos=fecha, filas=len(filas), plazos=resumen), ensure_ascii=False, indent=1))
