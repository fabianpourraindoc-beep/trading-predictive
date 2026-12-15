"""Control de integridad sobre un lote privado real. Nunca escribe en el origen."""
import argparse, json, sys, hashlib
from pathlib import Path
import plazos_tp as p


def comprobar(raiz,archivo,fecha,emisiones=None,h=5):
    sys.path.insert(0,str(raiz.resolve()))
    p.__package__="qte.demo_publica"
    from qte.demo_publica.fichas import AlmacenFichas
    from qte.demo_publica.contrato import Pronosticos
    from qte.demo_publica.ext_ganancia import fila_contrato, _orden
    original=hashlib.sha256(archivo.read_bytes()).hexdigest()
    fichas=AlmacenFichas(archivo)
    doc=fichas._cargar()
    assert doc['fecha_datos']==fecha
    r=p.respuesta(fichas,h,emisiones,True)
    assert r['total']==sum(r['conteo'].values())==sum(r['grupos'].values())==len(doc['activos'])
    assert len(set(f['id'] for f in r['items']))==r['total']
    pron=Pronosticos(fichas)
    orden=[]
    for f in r['items']:
        c=pron.de(f['id'])
        d=c['decisiones'].get(str(h)) or {}
        x=c['horizontes'].get(str(h)) or {}
        assert f["horizonte"]==h and f["accion"]==d.get("accion",p.FALTA)
        assert f["p_sube"]==x.get("p_subir")
        assert f["huella"]==c["huella"]
        if f["grupo"]!="SIN_EJES":
            assert f['emision'] and f['emision']['combinacion']==f['grupo']
        if c.get("tipo")=="modelo" and x:
            y=fila_contrato(c,(h,))
            if y:orden.append(y)
    assert [x['id'] for x in sorted(orden,key=_orden)]==[x['id'] for x in r['items'] if x.get('puesto_tp')]
    assert original==hashlib.sha256(archivo.read_bytes()).hexdigest()
    assert all(x['emision']['D']=='suba' and x['emision']['M'][0]>0 for x in r['fichas'])
    assert all(x['emision']['validado'] for x in r['fichas_validadas'])
    assert len(r["revisar_ids"]) == r["parciales"]
    return dict(id_unicos=r['total'],huella_entrada=original,coinciden_acciones_y_orden=True,
                conteo=r['conteo'],por_ejes=r['grupos'],n_fichas=len(r['fichas']))


if __name__=='__main__':
    if not __debug__:raise SystemExit("No ejecutar con -O")
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('raiz',type=Path)
    a.add_argument('archivo',type=Path)
    a.add_argument('fecha')
    a.add_argument('--emisiones',type=Path)
    a.add_argument('--h',type=int,default=5)
    print(json.dumps(comprobar(**vars(a.parse_args())),indent=2))
