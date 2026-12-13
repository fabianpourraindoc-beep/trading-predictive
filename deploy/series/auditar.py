"""Audita la respuesta autenticada de ganancia, sin alterar las probabilidades."""
from collections import Counter
import json,sys
def auditar(d):
    out=[]
    for fila in d['mejores']:
        h=str(fila['horizonte']); raw=fila.get('p_modelo'); p=fila['p_acierto']
        table=d.get('calibracion',{}).get(h,[])
        region='sin tabla o sin probabilidad original'
        if raw is not None and table:
            # La tabla del API redondea a tres decimales
            top=table[-1]
            region=('extremo superior' if raw>top['p_modelo']+.0005 and abs(p-top['ocurrio'])<.00051
                    else 'verificar tramo e interpolación en tabla original')
        out.append((fila['simbolo'],h,raw,p,fila.get('n_calibracion'),region))
    return dict(filas=out,grupos=[[*k,n] for k,n in Counter((x[1],x[3],x[4]) for x in out).items()])
if __name__=='__main__':print(json.dumps(auditar(json.load(sys.stdin)),indent=2,ensure_ascii=False))
