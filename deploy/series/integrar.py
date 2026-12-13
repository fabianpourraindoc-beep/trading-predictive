"""Instala solo en la copia de revisión indicada. Conservar el release anterior para reversión."""
from pathlib import Path
import argparse,hashlib,ast
def integrar(paquete,dist):
    root=Path(__file__).parent
    hook=paquete/'extensiones.py'
    source=hook.read_text()
    idx=next(p for p in [dist/'demo.html',dist/'index.html'] if p.is_file())
    html=idx.read_text()
    if 'series_qte' in source or 'qte-series-' in html:raise ValueError('Usar copia limpia')
    if html.count('</body>')!=1 or not (dist/'assets').is_dir():raise ValueError('dist incorrecto')
    field=next(n for n in ast.parse(source).body if isinstance(n,ast.Assign) and any(getattr(t,'id','')=='MODULOS' for t in n.targets))
    if not isinstance(field.value,ast.List) or not field.value.elts:raise ValueError('registro no compatible')
    lines=source.splitlines(keepends=True)
    i=field.value.lineno-1
    pos=field.value.col_offset+1
    lines[i]=lines[i][:pos]+'"series_qte", '+lines[i][pos:]
    result=''.join(lines)
    ast.parse(result)
    js=(root/'graficos.js').read_bytes()
    name='qte-series-'+hashlib.sha256(js).hexdigest()[:16]+'.js'
    with (paquete/'series_qte.py').open('xb') as dest:dest.write((root/'series_qte.py').read_bytes())
    with (dist/'assets'/name).open('xb') as dest:dest.write(js)
    hook.write_text(result)
    idx.write_text(html.replace('</body>','<script defer src="/assets/'+name+'"></script></body>'))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('demo_publica',type=Path)
    p.add_argument('dist',type=Path)
    args=p.parse_args()
    integrar(args.demo_publica,args.dist)
