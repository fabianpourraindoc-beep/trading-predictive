"""Instala las velas sobre una copia del paquete demo_publica y de su dist. Idempotente; --revertir restaura los originales."""
import argparse
import ast
import hashlib
import os
import re
import shutil
from pathlib import Path

AQUI = Path(__file__).resolve().parent
TAG = re.compile(rb'<script defer src="/assets/qte-series-[0-9a-f]{16}\.js"></script>')
SUF = '.previo-series'
# El gráfico con proyección leía `precio_banda` (dólares) donde espera un porcentaje: la escala se iba a varias veces el precio y
# aplastaba las velas. Se corrige en una copia del recurso principal; el original queda intacto y sirve para revertir.
PRINCIPAL = re.compile(r'/assets/([\w-]+?)(?:\.grafico-[0-9a-f]{8})?\.js"')
BANDA = ['h==null?void 0:h.precio_banda)==null?void 0:q[0])', 'h==null?void 0:h.precio_banda)==null?void 0:U[1])']
COMO = {  # texto "Cómo se calcula": se aclara qué probabilidad es propia de cada activo
    'Ordenado por probabilidad de acertar y después': 'En ETF e índices la probabilidad es la frecuencia con que ese activo subió en ese plazo desde 2000 (incluye 2008 y 2022): no depende de una señal de hoy. En acciones, a 5, 10 y 20 sesiones, se corrige además con la historia propia de cada acción. Ordenado por probabilidad de acertar y después',
    # el redondeo hacia arriba se mantiene; al lado va el valor exacto, que es el que diferencia los activos
    '"data-testid":"gan-acierto",children:i.prob(r.p_acierto)})': '"data-testid":"gan-acierto",children:i.prob(r.p_acierto)}),e.jsx("span",{className:"muted","data-testid":"gan-exacto",children:(i.locale.startsWith("es")?"exacto: ":"exact: ")+i.pct(r.p_acierto)})',
    # etiquetas que salían como clave interna (pr.a.NO_OPERAR, pr.m.decil_neutro)
    's("pr.a."+Fa(u.si_lo_tenes))': 's("pr.a."+(u.si_lo_tenes==="MANTENER"?"MANTENER":Fa(u.si_lo_tenes)))',
    '"pr.a.MANTENER":"mantener"': '"pr.a.MANTENER":"mantener","pr.a.NO_OPERAR":"No operar","pr.m.decil_neutro":"Posición neutra: sin señal clara."',
    '"pr.a.MANTENER":"hold"': '"pr.a.MANTENER":"hold","pr.a.NO_OPERAR":"Do not trade","pr.m.decil_neutro":"Neutral position: no clear signal."',
    'Sorted by probability of being right, then': 'For ETFs and indices the probability is how often that asset rose over that term since 2000 (2008 and 2022 included): it does not depend on a signal from today. For stocks, at 5, 10 and 20 sessions, it is also corrected with each stock\'s own history. Sorted by probability of being right, then'}
COPIAR = ['series/series_qte.py', 'calibracion/por_activo.py', 'calibracion/calibracion_por_activo.json']
PARCHES = {
    'calibracion.py': [('import math\n\nEVENTOS', 'import math\n\nfrom . import por_activo\n\nEVENTOS'),
                       ('            if not hecho:\n                continue\n',
                        '            if not hecho:\n                continue\n            por_activo.aplicar(a, h, hz, hecho)\n')],
    'contrato.py': [
        ('from .calibracion import METODO,', 'from . import por_activo\nfrom .calibracion import METODO,'),
        ('        "calibrada": calibrada,\n', '        "calibrada": calibrada, "metodo_p": hz.get("metodo_p"), "casos_activo": hz.get("casos_activo"),\n'
         '        "p_subir_tabla": _r(hz.get("p_sube_tabla", p)),   # la regla de decisión se validó con la tabla general\n'),
        ('    return c["p_subir"] >= max(0.5, azar.get(', '    return c.get("p_subir_tabla", c["p_subir"]) >= max(0.5, azar.get('),
        ('            "azar": azar.get(hp)}\n',
         '            "azar": por_activo.azar((a.get("horizontes") or {}).get(str(hp)) or {}, azar.get(hp))}\n'),
        ('"params": {"p_min": round(max(0.5, azar.get(hp, 0.5)) + MARGEN_AZAR, 4)}', '"params": {"p_min": round(max(0.5, base["azar"] or 0.5) + MARGEN_AZAR, 4)}'),
        ('    elif cola and p <= 0.5:', '    elif cola and c.get("p_subir_tabla", p) <= 0.5:')],
    'ext_prediccion.py': [
        ('"metodo_mostrado": "frecuencia observada de pronósticos similares (isotónica walk-forward)"',
         '"metodo_mostrado": {"frecuencia_propia_2000_2025": "frecuencia de suba del propio activo en ese plazo, 2000-2025", "tabla_corregida_por_accion": "frecuencia de pronósticos similares corregida con la historia de la acción"}.get(x.get("metodo_p"), "frecuencia observada de pronósticos similares (isotónica walk-forward)")')],
    'extensiones.py': [('MODULOS = ["ext_oportunidades"', 'MODULOS = ["series_qte", "ext_oportunidades"')],
    'ext_velas.py': [('    if not _MOTOR_DB.is_file():\n',
                      '    if fichas is not None:  # velas del productor diario; sobreviven a cada regeneración de fichas.json\n'
                      '        from .series_qte import velas_grafico\n'
                      '        guardada = velas_grafico(Path(fichas.path).parent, fid, n)\n'
                      '        if guardada is not None:\n'
                      '            return guardada\n'
                      '    if not _MOTOR_DB.is_file():\n')],
}


def escribir(p, datos):
    tmp = p.with_name(p.name + '.tmp-series')
    tmp.write_bytes(datos)
    if p.exists():
        shutil.copymode(p, tmp)
        if hasattr(os, 'chown'):
            s = p.stat()
            os.chown(tmp, s.st_uid, s.st_gid)
    os.replace(tmp, p)


def integrar(paquete, dist):
    idx = next(x for x in (dist / 'demo.html', dist / 'index.html') if x.is_file())
    nuevos = {}
    for nombre, cambios in PARCHES.items():  # primero se calcula todo; nada se escribe si algo no encaja
        p = paquete / nombre
        base = p.with_name(nombre + SUF)
        t = (base if base.exists() else p).read_bytes().decode('utf-8')
        fin = '\r\n' if '\r\n' in t else '\n'
        for viejo, nuevo in cambios:
            viejo, nuevo = viejo.replace('\n', fin), nuevo.replace('\n', fin)
            if t.count(viejo) != 1:
                raise ValueError(f'{nombre}: no coincide con la versión esperada')
            t = t.replace(viejo, nuevo)
        ast.parse(t)
        nuevos[p] = t.encode('utf-8')
    js = (AQUI / 'graficos.js').read_bytes()
    recurso = 'qte-series-' + hashlib.sha256(js).hexdigest()[:16] + '.js'
    html = TAG.sub(b'', idx.read_bytes())
    if html.count(b'</body>') != 1 or not (dist / 'assets').is_dir():
        raise ValueError('dist incorrecto')
    html = html.replace(b'</body>', f'<script defer src="/assets/{recurso}"></script></body>'.encode())
    texto = html.decode('utf-8')
    original = PRINCIPAL.search(texto).group(1)
    grafico = (dist / 'assets' / (original + '.js')).read_bytes().decode('utf-8')
    for viejo in BANDA:
        if grafico.count(viejo) != 1:
            raise ValueError('el recurso principal no coincide con la versión esperada')
        grafico = grafico.replace(viejo, viejo.replace('precio_banda', 'banda_pct'))
    for viejo, nuevo in COMO.items():
        if grafico.count(viejo) != 1:
            raise ValueError('el texto del recurso principal no coincide con la versión esperada')
        grafico = grafico.replace(viejo, nuevo)
    grafico = grafico.encode('utf-8')
    nombre = f'{original}.grafico-{hashlib.sha256(grafico).hexdigest()[:8]}.js'
    html = PRINCIPAL.sub(f'/assets/{nombre}"', texto, count=1).encode('utf-8')
    for ruta in COPIAR:
        origen = AQUI.parent / ruta
        escribir(paquete / origen.name, origen.read_bytes())
        (paquete / origen.name).chmod(0o644)
    for p, datos in nuevos.items():
        base = p.with_name(p.name + SUF)
        if not base.exists():
            shutil.copy2(p, base)
        escribir(p, datos)
    for nom, datos in ((recurso, js), (nombre, grafico)):
        (dist / 'assets' / nom).write_bytes(datos)
        (dist / 'assets' / nom).chmod(0o644)
    escribir(idx, html)
    return recurso, nombre


def revertir(paquete, dist):
    idx = next(x for x in (dist / 'demo.html', dist / 'index.html') if x.is_file())
    for nombre in PARCHES:
        base = (paquete / nombre).with_name(nombre + SUF)
        if base.exists():
            os.replace(base, paquete / nombre)
    for ruta in COPIAR:
        (paquete / Path(ruta).name).unlink(missing_ok=True)
    texto = TAG.sub(b'', idx.read_bytes()).decode('utf-8')
    escribir(idx, PRINCIPAL.sub(lambda m: f'/assets/{m.group(1)}.js"', texto, count=1).encode('utf-8'))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('demo_publica', type=Path)
    p.add_argument('dist', type=Path)
    p.add_argument('--revertir', action='store_true')
    a = p.parse_args()
    print((revertir if a.revertir else integrar)(a.demo_publica, a.dist))
