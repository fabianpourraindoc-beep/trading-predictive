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
PARCHES = {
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
    grafico = grafico.encode('utf-8')
    nombre = f'{original}.grafico-{hashlib.sha256(grafico).hexdigest()[:8]}.js'
    html = PRINCIPAL.sub(f'/assets/{nombre}"', texto, count=1).encode('utf-8')
    for p, datos in nuevos.items():
        base = p.with_name(p.name + SUF)
        if not base.exists():
            shutil.copy2(p, base)
        escribir(p, datos)
    escribir(paquete / 'series_qte.py', (AQUI / 'series_qte.py').read_bytes())
    (paquete / 'series_qte.py').chmod(0o644)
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
    (paquete / 'series_qte.py').unlink(missing_ok=True)
    texto = TAG.sub(b'', idx.read_bytes()).decode('utf-8')
    escribir(idx, PRINCIPAL.sub(lambda m: f'/assets/{m.group(1)}.js"', texto, count=1).encode('utf-8'))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('demo_publica', type=Path)
    p.add_argument('dist', type=Path)
    p.add_argument('--revertir', action='store_true')
    a = p.parse_args()
    print((revertir if a.revertir else integrar)(a.demo_publica, a.dist))
