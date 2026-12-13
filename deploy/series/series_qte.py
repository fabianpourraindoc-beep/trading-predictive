"""Generar históricos de prueba en revisión, sin tocar fichas ni probabilidades."""
import argparse,json,math,os,tempfile,time
from datetime import datetime,timezone,date
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import quote

def limpiar(filas):
    diario={}
    for row in filas:
        if len(row)!=5:continue
        day,*prices=row
        if not isinstance(day,str) or not all(type(v) in (int,float) and math.isfinite(v) and v>0 for v in prices):continue
        try:
            if date.fromisoformat(day).isoformat()!=day:continue
        except ValueError:continue
        o,h,l,c=prices
        if l<=min(o,c)<=max(o,c)<=h:diario[day]=list(row)
    return [diario[k] for k in sorted(diario)][-504:]

def leer(payload,ticker,ahora):
    result=payload['chart']['result'][0]
    m=result['meta']
    if m['symbol'].upper()!=ticker.upper():raise ValueError('símbolo')
    zone=ZoneInfo(m['exchangeTimezoneName'])
    q=result['indicators']['quote'][0]
    hoy=ahora.astimezone(zone).date()
    fin=m.get('currentTradingPeriod',{}).get('regular',{}).get('end')
    filas=[]
    for ts,*vs in zip(result['timestamp'],*(q[k] for k in ('open','high','low','close')),strict=True):
        day=datetime.fromtimestamp(ts,zone).date()
        if day<hoy or (day==hoy and fin and datetime.fromtimestamp(fin,zone).date()==day and fin<=ahora.timestamp()):
            filas.append([day.isoformat(),*vs])
    return limpiar(filas)

def guardar(path,doc):
    with tempfile.NamedTemporaryFile('w',dir=path.parent,delete=False) as f:
        json.dump(doc,f,allow_nan=False,separators=(',',':'))
        f.flush();os.fsync(f.fileno())
    os.replace(f.name,path)

def cargar(p):
    return json.loads(p.read_text()) if p.exists() else {}

def actualizar(root,ids,descargar):
    fichas=cargar(root/'fichas.json')['activos']
    destino=root/'series_ohlc.json'
    doc=cargar(destino);errores={}
    for a in fichas:
        key=a['id']
        if key not in ids or not key.startswith(('P:','S:')):continue
        ticker=key.split(':',1)[1].replace('.','-') if key.startswith('S:') else key.split(':',1)[1]
        try:
            ahora=datetime.now(timezone.utc)
            rows=leer(descargar(ticker),ticker,ahora)
            old=doc.get(key,{}).get('velas') or []
            if len(rows)<2 or (old and (old[-1][0]>rows[-1][0] or len(rows)<len(old)*.9)):
                raise ValueError('historia insuficiente')
            doc[key]=dict(velas=rows,fuente='Yahoo Finance',simbolo=ticker,consulta=ahora.isoformat())
        except Exception as e:errores[key]=type(e).__name__
    if doc:guardar(destino,doc)
    return errores,sorted(ids-set(doc))

def descargar(ticker):
    time.sleep(1)
    url='https://query1.finance.yahoo.com/v8/finance/chart/'+quote(ticker,safe='')+'?interval=1d&range=2y'
    with urlopen(Request(url,headers={'User-Agent':'QTE-research/0.1'}),timeout=20) as resp:return json.load(resp)

def respuesta(root,fid):
    doc=cargar(root/'series_ohlc.json').get(fid,{})
    velas=limpiar(doc.get('velas',[]))
    cierres=(cargar(root/'historiales.json').get('series') or {}).get(fid) or []
    if len(velas)>=2:
        return {**doc,'velas':velas,'serie':[[r[0],r[-1]] for r in velas]}
    return {'velas':[],'serie':cierres,'fuente':'M124'}

def registrar(app,ctx):
    root=Path(ctx.fichas.path).parent
    @app.get('/api/demo/grafico-diario/{fid:path}')
    def grafico_diario(fid:str):
        if len(fid)>64 or not ctx.fichas.ficha(fid):return ctx.err(404)
        return respuesta(root,fid)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directorio',type=Path)
    p.add_argument('ids',nargs='+')
    a=p.parse_args()
    errores,faltan=actualizar(a.directorio,set(a.ids),descargar)
    print(json.dumps(dict(errores=errores,faltan=faltan)))
    if errores or faltan:raise SystemExit(1)
