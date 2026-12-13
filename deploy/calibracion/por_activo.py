"""Probabilidad de suba propia de cada activo (datos congelados en calibracion_por_activo.json, medidos sin mirar el futuro).

La tabla general mezcla todo el catálogo y casi todos sus casos son acciones: aplastaba a ETF e índices.
* ETF e índices: frecuencia con que ese activo subió en ese plazo desde 2000, acercada a la de su grupo.
* Acciones a 5, 10 y 20 sesiones: tabla general más la corrección medida de esa acción. A 63 no se confirmó y no se toca.
* El resto (materias primas, cripto, divisas, bonos): tabla general; la corrección no mejoró o no fue concluyente.
El azar del activo se corrige igual: una frecuencia base más alta no es una señal, y las decisiones siguen usando la tabla general.
"""
import json
import math
from pathlib import Path

try:
    DATOS = json.loads(Path(__file__).with_name('calibracion_por_activo.json').read_text(encoding='utf-8'))
except (OSError, ValueError):
    DATOS = {}                      # sin el archivo, la demo sigue con la tabla general


def _mover(p, efecto):
    return 1 / (1 + math.exp(-(math.log(p / (1 - p)) + efecto)))


def ajustar(a, h, p):
    """-> (probabilidad, efecto en log-odds, método, casos) o None si corresponde la tabla general."""
    i, h = str(a.get('id')), str(h)
    f = DATOS.get('ciclo_largo', {}).get(h, {}).get(i)
    if f:
        return f[0], None, 'frecuencia_propia_2000_2025', f[1]
    t = DATOS.get('acciones', {}).get(h)
    if a.get('clase') == 'ACCION' and t and 0 < p < 1 and i not in DATOS['excluidas']:
        e, n = t['activos'].get(i, [0, 0])
        return _mover(p, t['grupo'] + e), t['grupo'] + e, 'tabla_corregida_por_accion', n
    return None


def aplicar(a, h, hz, hecho):
    """Reemplaza p_sube en `hecho` y deja en la ficha el valor de la tabla general para la regla de decisión."""
    if 'p_sube' not in hecho:
        return
    r = ajustar(a, h, hecho['p_sube'])
    if r:
        hz['p_sube_tabla'] = round(hecho['p_sube'], 4)
        hecho['p_sube'], hz['efecto_activo'], hz['metodo_p'], hz['casos_activo'] = r


def azar(hz, general):
    """Azar propio del activo: con frecuencia propia es esa frecuencia; con corrección, el general corregido igual."""
    if not hz.get('metodo_p') or general is None:
        return general
    return round(hz['p_sube'] if hz['efecto_activo'] is None else _mover(general, hz['efecto_activo']), 4)
