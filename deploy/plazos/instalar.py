"""Arma una copia instalable. Sin claves ni modificación del servicio en ejecución."""
import argparse, ast, hashlib, json, os, shutil, tempfile
from pathlib import Path
from textwrap import indent

HERE = Path(__file__).resolve().parent


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def versionar(s):
    repl = {
        '/api/demo/oportunidades': '''def oportunidades(horizonte: int = 20):
    try:
        return plazos_tp.respuesta(fichas, horizonte)
    except plazos_tp.CorteInvalido as exc:
        return _err(400, "plazo_invalido") if str(exc) == "Plazo no disponible" else _err(503, "corte_no_conciliado")''',
        '/api/demo/fichas/buscar': '''def buscar(q: str = "", clase: str = "", horizonte: int = 20):
    try:
        return plazos_tp.buscar(fichas, getattr(app.state,"pronosticos",None), q, clase, horizonte)
    except plazos_tp.CorteInvalido as exc:
        return _err(400, "plazo_invalido") if str(exc) == "Plazo no disponible" else _err(503, "corte_no_conciliado")'''
    }
    lineas=s.splitlines(keepends=True)
    donde={}
    if 'plazos_tp' in s or 'sesiones.usuario(' not in s or 'path.startswith("/api/")' not in s:
        raise ValueError("Versión desconocida o ya integrada")
    for n in ast.walk(ast.parse(s)):
        if not isinstance(n,(ast.AsyncFunctionDef,ast.FunctionDef)):
            continue
        for d in n.decorator_list:
            if not isinstance(d,ast.Call) or ast.unparse(d.func)!="app.get" or not d.args:
                continue
            ruta=getattr(d.args[0],"value",None)
            if ruta not in repl:
                continue
            if n.col_offset!=4 or ruta in donde or len(n.decorator_list)!=1:
                raise ValueError("Ruta no compatible")
            anterior=ast.get_source_segment(s,n)
            if ("fichas.oportunidades(horizonte)" if ruta.endswith("oportunidades") else "fichas.buscar(") not in anterior:
                raise ValueError("El servidor usa otro proveedor, revisar")
            donde[ruta]=(n.lineno-1,n.end_lineno)
    if set(repl)!=set(donde):
        raise ValueError("Faltan rutas de lectura")
    for k,(a,b) in sorted(donde.items(),key=lambda item:-item[1][0]):
        lineas[a:b]=[indent(repl[k],"    ")+"\n"]
    s=''.join(lineas)
    ancla="    from .extensiones import Contexto, registrar_todas"
    if s.count(ancla)!=1:
        raise ValueError("No se encontró el punto de registro")
    s=s.replace(ancla,"    from . import plazos_tp\n    plazos_tp.registrar_panel(app, fichas, datos, _err)\n"+ancla)
    compile(s,'app.py','exec')
    return s


def construir(paquete,dist,salida):
    paquete,dist,salida=(Path(p).resolve() for p in (paquete,dist,salida))
    if salida.exists() or any(p==salida or p in salida.parents for p in (paquete,dist)):
        raise ValueError("Usar carpeta nueva fuera de la instalación")
    src=paquete/'app.py'
    entradas=[p for p in (dist/'index.html',dist/'demo.html') if p.is_file()]
    if not entradas or not (dist/'assets').is_dir():
        raise ValueError("Falta la web compilada")
    if (paquete/'plazos_tp.py').exists():
        raise ValueError("Ya existe la extensión")
    nueva=versionar(src.read_text(encoding='utf-8'))
    for f,ancla in [('ext_ganancia.py','def _orden('),('contrato.py','def contrato('),('fichas.py','def _cargar(')]:
        if ancla not in (paquete/f).read_text(encoding='utf-8'):
            raise ValueError("Dependencia no compatible")
    js=HERE/'panel.js'
    asset='tp-plazos-'+sha(js)[:16]+'.js'
    salida.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=salida.parent) as tmp:
        staging=Path(tmp)/'cambio'
        app=staging/'aplicar/demo_publica'
        web=staging/'aplicar/dist'
        app.mkdir(parents=True)
        (web/'assets').mkdir(parents=True)
        (app/'app.py').write_text(nueva,encoding='utf-8')
        shutil.copyfile(HERE/'plazos_tp.py',app/'plazos_tp.py')
        shutil.copyfile(js,web/'assets'/asset)
        for p in entradas:
            h=p.read_text(encoding='utf-8')
            if h.count('</body>')!=1 or 'tp-plazos-' in h:
                raise ValueError("HTML no compatible")
            (web/p.name).write_text(h.replace('</body>',f'<script defer src="/assets/{asset}"></script></body>'),encoding='utf-8')
        for p in [src]+entradas:
            out=staging/'restaurar'/('demo_publica' if p==src else 'dist')/p.name
            out.parent.mkdir(exist_ok=True,parents=True)
            shutil.copy2(p,out)
            if sha(out)!=sha(p):
                raise ValueError("Original modificado durante la copia")
        manifiesto={str(f.relative_to(staging)):sha(f) for f in sorted(staging.rglob('*')) if f.is_file()}
        (staging/'sumas.json').write_text(json.dumps(manifiesto,indent=2),encoding='utf-8')
        os.replace(staging,salida)
    return manifiesto


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ["paquete","dist","salida"]:
        p.add_argument(arg,type=Path)
    print(json.dumps(construir(**vars(p.parse_args())),indent=2))
