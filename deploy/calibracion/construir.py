"""Une las dos mediciones en el archivo que lee la demo. python construir.py CARPETA_M124 calibracion_activo.json ciclo_largo.json salida.json"""
import json, sqlite3, sys
import medir

m, c = (json.load(open(x, encoding='utf-8')) for x in sys.argv[2:4])
w, _ = medir.cargar(sys.argv[1], 5); w = w[w.grupo == 'acciones']
# Sin operaciones casi diarias el precio "no cambia": eso no es bajar, así que esas acciones quedan con la tabla general.
quietas = w.assign(q=w.R == 0).groupby('activo').q.mean(); excl = sorted(quietas[quietas > .05].index)
acc = set(w.activo)
sal = {'version': 'por-activo/1.0', 'hasta': '2025-08', 'excluidas': excl,
       'ciclo_largo': {h: {'P:' + k: [p, v['casos'][k]] for k, p in v['activos'].items()} for h, v in c['horizontes'].items()},
       'acciones': {h: {'grupo': m['horizontes'][h]['grupo']['acciones'], 'activos': {k: [e, m['horizontes'][h]['casos'][k]]
                    for k, e in m['horizontes'][h]['activo'].items() if k in acc}} for h in ('5', '10', '20')},
       'medicion': {'ciclo_largo': {h: {k: v[k] for k in ('mejora_brier_pct', 'ic90', 'ocurrio', 'ocurrio_ic90', 'trimestres')} for h, v in c['horizontes'].items()},
                    'acciones': {h: m['medicion'][h]['por_grupo_confirmacion']['acciones'] for h in ('5', '10', '20', '63')}}}
json.dump(sal, open(sys.argv[4], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
print(len(excl), 'excluidas', {h: len(v) for h, v in sal['ciclo_largo'].items()}, {h: len(v['activos']) for h, v in sal['acciones'].items()})
