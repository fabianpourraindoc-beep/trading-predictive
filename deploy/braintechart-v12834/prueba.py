import tempfile, subprocess,json
from pathlib import Path
from instalar import install
with tempfile.TemporaryDirectory() as folder:
    root=Path(folder)
    (root/'assets').mkdir()
    idx=root/'demo.html'
    base=b'<body><script src="/assets/app.js"></script></body>'
    idx.write_bytes(base)
    install(root);install(root)
    assert idx.read_bytes().count(b'qte12834-')==1
    install(root,True)
    assert idx.read_bytes()==base
    idx.write_bytes(b'<html></html>')
    try:install(root)
    except ValueError:pass
    else:raise AssertionError()
s=Path('estudio.js').read_text()
subprocess.run(['node','--check','estudio.js'],check=True)
js=s.split('function mount()')[0]+'''
for(const a of Object.keys(data))if(!panel(a).includes('<tbody>'))throw Error();
if(!panel('Todos').includes('68,60 %'))throw Error();
console.log(JSON.stringify(data))})();'''
d=json.loads(subprocess.check_output(['node','-e',js]))
for k,(n,w,rounds,motives) in d.items():
    assert n>=w
    for i,(a,b,c) in enumerate(rounds):
        assert a>=b>=c and a-b==(rounds[i+1][0] if i<3 else sum(motives))
def flat(row):
    n,w,r,m=row
    return [n,w,*sum(r,[]),*m]
assert flat(d['Todos'])==list(map(sum,zip(*(flat(d[a]) for a in ['GLD','SPY','TLT']))))
print('OK')
