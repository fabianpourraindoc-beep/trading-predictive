from series_qte import *
from auditar import auditar
import unittest,subprocess
class Test(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        guardar(self.root/'fichas.json',{'activos':[{'id':'P:GLD'}]})
        self.result={'meta':{'symbol':'GLD','exchangeTimezoneName':'UTC'},'timestamp':[86400,172800,259200],
          'indicators':{'quote':[dict(open=[1,2,3],high=[3,4,5],low=[1,1,1],close=[2,3,4])]}}
        self.data={'chart':{'result':[self.result]}}
    def test_validar(self):
        self.assertEqual(limpiar([['2020-01-01',10,9,8,9],['x',1,2,1,1],['2024-01-01',1,None,1,1]]),[])
    def test_sesion_abierta(self):
        self.assertEqual(len(leer(self.data,'GLD',datetime.fromtimestamp(259201,timezone.utc))),2)
    def test_simbolo(self):
        with self.assertRaises(ValueError):leer(self.data,'SMH',datetime.now(timezone.utc))
    def test_respaldo(self):
        self.assertEqual(actualizar(self.root,{'P:GLD'},lambda x:self.data),({},[]))
        before=respuesta(self.root,'P:GLD')
        actualizar(self.root,{'P:GLD'},lambda x:{})
        self.assertEqual(before,respuesta(self.root,'P:GLD'))
        self.assertEqual(len(before['velas']),3)
    def test_solo_cierres(self):
        guardar(self.root/'historiales.json',dict(series={'P:GLD':[['2025-01-01',1],['2025-01-02',2]]}))
        self.assertEqual(respuesta(self.root,'P:GLD')['velas'],[])
        self.assertEqual(len(respuesta(self.root,'P:GLD')['serie']),2)
    def test_graficos(self):
        js=Path('graficos.js').read_text().split('  async function montar')[0]
        subprocess.run(['node','--check','graficos.js'],check=True)
        subprocess.run(['node','-e',js+"""
        const s=trazar([['a',1,3,1,2],['b',2,3,1,1]],true);
        if((s.match(/<rect/g)||[]).length!==2||s.includes('NaN'))throw Error();
        if(!trazar([['a',1],['b',1]],false).includes('polyline'))throw Error();
        })()"""],check=True)
    def test_calibracion(self):
        r=auditar(dict(mejores=[dict(simbolo=s,horizonte=10,p_modelo=x,p_acierto=.55,n_calibracion=12)
              for s,x in [('A',.73),('B',.81)]],calibracion={'10':[dict(p_modelo=.7,ocurrio=.55)]}))
        self.assertEqual(r['grupos'],[['10',.55,12,2]])
        self.assertEqual(r['filas'][0][-1],'extremo superior')
if __name__=='__main__':unittest.main()
