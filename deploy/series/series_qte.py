"""Velas diarias reales y cálculo V128.34: lectura en el servidor. No toca fichas ni probabilidades."""
import json,math,sqlite3,time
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
        # El proveedor redondea por separado: la apertura o el cierre pueden exceder el rango en milésimas (divisas).
        # Son precios operados, así que el rango los incluye; si el desvío supera 0,1 %, la rueda se descarta.
        hi,lo=max(o,h,l,c),min(o,h,l,c)
        if h>=l and hi<=h*1.001 and lo>=l*.999:diario[day]=[day,o,hi,lo,c]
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

def descargar(ticker):
    time.sleep(.4)
    url='https://query1.finance.yahoo.com/v8/finance/chart/'+quote(ticker,safe='')+'?interval=1d&range=2y'
    with urlopen(Request(url,headers={'User-Agent':'QTE-research/0.1'}),timeout=20) as resp:return json.load(resp)

def consultar(root,sql,fid):
    """Una fila de series_ohlc.sqlite (una por activo: el servidor tiene 1 GB y no puede cargar el catálogo entero)."""
    p=Path(root)/'series_ohlc.sqlite'
    if not p.is_file():return None
    con=sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True,timeout=5)
    try:return con.execute(sql,(fid,)).fetchone()
    except sqlite3.Error:return None
    finally:con.close()

def serie(root,fid):
    f=consultar(root,'SELECT velas,fuente,simbolo,moneda,consulta FROM serie WHERE id=?',fid)
    if not f:return None
    velas=limpiar(json.loads(f[0]))
    return dict(velas=velas,fuente=f[1],simbolo=f[2],moneda=f[3],consulta=f[4]) if len(velas)>=2 else None

def cierres(root,fid):
    """Activos sin velas del proveedor: solo los cierres con que se calculó la ficha."""
    f=consultar(root,'SELECT serie FROM cierre WHERE id=?',fid)
    return json.loads(f[0]) if f else []

def respuesta(root,fid):
    s=serie(root,fid)
    if s:return {**s,'serie':[[r[0],r[-1]] for r in s['velas']]}
    return {'velas':[],'serie':cierres(root,fid),'fuente':'M124'}

def velas_grafico(root,fid,n):
    """Mismo formato que /api/demo/velas: alimenta el gráfico con proyección y las miniaturas originales."""
    s=serie(root,fid)
    if not s:return None
    if len(s['velas'])<5:return {'disponible':False,'motivo':'pocas_velas','n':len(s['velas'])}
    v=[dict(zip('dohlc',r)) for r in s['velas'][-n:]]
    return {'disponible':True,'fuente':s['fuente'],'id':fid,'n':len(v),'velas':v}

def registrar(app,ctx):
    root=Path(ctx.fichas.path).parent
    @app.get('/api/demo/grafico-diario/{fid:path}')
    def grafico_diario(fid:str):
        if len(fid)>64 or not ctx.fichas.ficha(fid):return ctx.err(404)
        return respuesta(root,fid)
    @app.get('/api/demo/v12834')
    def v12834():
        try:d=json.loads((root/'v12834_vivo.json').read_text(encoding='utf-8'))
        except (OSError,ValueError):return {'disponible':False}
        return {'disponible':True,**d}
