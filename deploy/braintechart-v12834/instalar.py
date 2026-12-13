"""Instalación aditiva sobre una copia de revisión o el dist confirmado de qte-demo."""
import argparse, hashlib, os, shutil, tempfile
from pathlib import Path
def install(directory,undo=False):
    root=directory.resolve(strict=True)
    idx=next(x for x in (root/'demo.html',root/'index.html') if x.is_file())
    assert not idx.is_symlink() and (root/'assets').resolve().parent==root
    old=idx.read_bytes()
    js=Path(__file__).with_name('estudio.js').read_bytes()
    name='qte12834-'+hashlib.sha256(js).hexdigest()[:16]+'.js'
    tag=('<script defer src="/assets/'+name+'"></script>').encode()
    asset=root/'assets'/name
    backup=root/(idx.name+'.previo-'+hashlib.sha256(old).hexdigest()[:16]+'.bak')
    if undo:
        if old.count(tag)!=1:raise ValueError('No se encuentra la extensión exacta')
        result=old.replace(tag,b'')
    else:
        if tag in old and asset.read_bytes()==js:return
        if b'qte12834-' in old or old.count(b'</body>')!=1 or b'assets/' not in old:raise ValueError('Entrada inesperada')
        if asset.exists() or asset.is_symlink():
            if asset.is_symlink() or asset.read_bytes()!=js:raise ValueError('Conflicto de recurso')
        else:
            with asset.open('xb') as f:f.write(js)
            asset.chmod(0o644)
        if not backup.exists():
            with backup.open('xb') as f:f.write(old)
        if backup.read_bytes()!=old:raise ValueError('Respaldo incompatible')
        result=old.replace(b'</body>',tag+b'</body>')
    with tempfile.NamedTemporaryFile(dir=root,delete=False) as out:
        out.write(result)
    shutil.copymode(idx,out.name)
    if idx.read_bytes()!=old:raise ValueError('Cambió la versión durante la instalación')
    os.replace(out.name,idx)
    print(idx,name)
if __name__=='__main__':
    if not __debug__:raise RuntimeError()
    p=argparse.ArgumentParser()
    p.add_argument('dist',type=Path)
    p.add_argument('--revertir',action='store_true')
    a=p.parse_args()
    install(a.dist,a.revertir)
