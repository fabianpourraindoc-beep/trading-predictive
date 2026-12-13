"""Instalación reversible y coherencia aritmética de las cifras mostradas."""
import json, subprocess, tempfile
from pathlib import Path
from instalar import install

with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    (root / 'assets').mkdir()
    idx = root / 'demo.html'
    base = b'<body><script src="/assets/app.js"></script></body>'
    idx.write_bytes(base)
    install(root); install(root)
    assert idx.read_bytes().count(b'qte12834-') == 1
    install(root, js=b'// version siguiente')                  # actualizar no acumula etiquetas
    assert idx.read_bytes().count(b'qte12834-') == 1 and len(list((root / 'assets').iterdir())) == 2
    install(root, True)
    assert idx.read_bytes() == base
    idx.write_bytes(b'<html></html>')
    try: install(root)
    except ValueError: pass
    else: raise AssertionError()

js = Path(__file__).with_name('estudio.js')
s = js.read_text(encoding='utf-8')
subprocess.run(['node', '--check', str(js)], check=True)
# única red permitida: lectura del cálculo propio, mismo origen
assert s.count('fetch(') == s.count("fetch('/api/demo/v12834', {credentials: 'same-origin'") == 1
for prohibido in ('XMLHttpRequest', 'localStorage', 'document.cookie', 'http://', 'https://', 'eval('):
    assert prohibido not in s, prohibido
codigo = s.split('const PRIMERA')[0] + 'console.log(JSON.stringify(DATOS));})();'
d = json.loads(subprocess.check_output(['node', '-e', codigo]))
for a, (n, w, rs, motivos) in d.items():
    assert n >= w and rs[0][0] == n and len(rs) == 9
    for i, (entran, prop, ok) in enumerate(rs):
        assert entran >= prop >= ok
        assert entran - prop == (rs[i + 1][0] if i < 8 else sum(motivos)), (a, i)
plano = lambda r: [r[0], r[1], *sum(r[2], []), *r[3]]
assert plano(d['Todos']) == [sum(x) for x in zip(*(plano(d[a]) for a in ('GLD', 'SPY', 'TLT')))]
n, w, rs, _ = d['Todos']
assert (n, w, n - w, rs[5][0]) == (293, 201, 92, 34)
assert (sum(r[1] for r in rs[:5]), sum(r[2] for r in rs[:5])) == (259, 158)      # V128.29
resumen = Path('resumen34.json')
if resumen.is_file():                                                            # copia del motor, opcional
    z = json.loads(resumen.read_text(encoding='utf-8'))['ruedas']
    assert rs[5:] == [[r['abiertas'], r['propuestas'], r['aciertos']] for r in z]
    print('contrastado con resumen34.json')
print('OK')
