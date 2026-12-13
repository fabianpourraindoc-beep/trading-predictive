"""Instala, actualiza o retira el estudio V128.34 sobre el dist de qte-demo, sin tocar el resto."""
import argparse, hashlib, os, re, shutil, tempfile
from pathlib import Path

TAG = re.compile(rb'<script defer src="/assets/qte12834-[0-9a-f]{16}\.js"></script>')

def install(directory, undo=False, js=None):
    root = directory.resolve(strict=True)
    idx = next(x for x in (root / 'demo.html', root / 'index.html') if x.is_file())
    if idx.is_symlink() or (root / 'assets').resolve().parent != root:
        raise ValueError('Entrada inesperada')
    old = idx.read_bytes()
    base, quitadas = TAG.subn(b'', old)          # página original, sin la extensión
    if quitadas > 1 or b'qte12834-' in base or base.count(b'</body>') != 1 or b'assets/' not in base:
        raise ValueError('Entrada inesperada')
    if undo:
        if quitadas != 1:
            raise ValueError('No se encuentra la extensión exacta')
        result, name = base, 'original'
    else:
        js = Path(__file__).with_name('estudio.js').read_bytes() if js is None else js
        name = 'qte12834-' + hashlib.sha256(js).hexdigest()[:16] + '.js'
        asset = root / 'assets' / name
        if asset.exists() or asset.is_symlink():
            if asset.is_symlink() or asset.read_bytes() != js:
                raise ValueError('Conflicto de recurso')
        else:
            with asset.open('xb') as f: f.write(js)
            asset.chmod(0o644)
        result = base.replace(b'</body>', ('<script defer src="/assets/' + name + '"></script></body>').encode())
    if result == old:
        return name
    backup = root / (idx.name + '.previo-' + hashlib.sha256(old).hexdigest()[:16] + '.bak')
    if not backup.exists():
        with backup.open('xb') as f: f.write(old)
    if backup.read_bytes() != old:
        raise ValueError('Respaldo incompatible')
    with tempfile.NamedTemporaryFile(dir=root, delete=False) as out:
        out.write(result)
    shutil.copymode(idx, out.name)
    if idx.read_bytes() != old:
        os.unlink(out.name)
        raise ValueError('Cambió la versión durante la instalación')
    os.replace(out.name, idx)
    print(idx, name)
    return name

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('dist', type=Path)
    p.add_argument('--revertir', action='store_true')
    a = p.parse_args()
    install(a.dist, a.revertir)
