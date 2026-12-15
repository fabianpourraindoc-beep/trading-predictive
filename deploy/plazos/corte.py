"""Reconciliación local de un lote ya emitido. Salida privada. No incluye órdenes."""
import argparse, hashlib, json, os, sys, tempfile
from pathlib import Path
import plazos_tp as tp


def auditar(raiz, archivo, fecha, salida, emisiones=None, horizonte=5):
    if salida.exists():
        raise ValueError("Se conserva la entrega existente. Usar un destino nuevo")
    sys.path.insert(0,str(raiz.resolve()))
    from qte.demo_publica.fichas import AlmacenFichas
    tp.__package__="qte.demo_publica"
    with tempfile.TemporaryDirectory() as tmp:
        copia=Path(tmp)/"fichas.json"
        buf=archivo.read_bytes()
        copia.write_bytes(buf)
        origen=json.loads(buf)
        if origen.get("fecha_datos")!=fecha:
            raise ValueError("El catálogo no corresponde al corte pedido")
        ev=None
        if emisiones is not None:
            ev=Path(tmp)/"emisiones_tp.json"
            ev.write_bytes(emisiones.read_bytes())
        r=tp.respuesta(AlmacenFichas(copia),horizonte,ev,True)
        r["fuente_sha256"]=hashlib.sha256(buf).hexdigest()
        r["emisiones_sha256"]=hashlib.sha256(ev.read_bytes()).hexdigest() if ev else None
        r["tipo"]="reconciliacion_local_no_prueba_de_emision_original"
        datos=json.dumps(r,ensure_ascii=False,allow_nan=False,indent=2)
        with os.fdopen(os.open(salida,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),"w",encoding="utf-8") as out:
            out.write(datos)
    return {k:v for k,v in r.items() if k not in ("items","destacados","fichas","lecturas","fichas_validadas","revisar_ids")}


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("raiz",type=Path,help="Raíz que contiene el paquete qte de la emisión")
    p.add_argument("archivo",type=Path)
    p.add_argument("fecha")
    p.add_argument("salida",type=Path)
    p.add_argument("--emisiones",type=Path)
    p.add_argument("--horizonte",type=int,default=5)
    print(json.dumps(auditar(**vars(p.parse_args())),ensure_ascii=False,indent=2))
