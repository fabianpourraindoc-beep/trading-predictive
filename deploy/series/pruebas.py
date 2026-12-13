"""Pruebas sin red. python pruebas.py"""
import json
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path[:0] = [str(AQUI), str(AQUI.parent / 'braintechart-v12834' / 'motor')]
import motor_v12834 as M  # noqa: E402
from auditar import auditar  # noqa: E402
from series_qte import leer, limpiar, respuesta, velas_grafico  # noqa: E402
from velas_catalogo import producir  # noqa: E402


def yahoo(simbolo='GLD', dias=8):
    fila = dict(open=[1 + i for i in range(dias)], high=[3 + i for i in range(dias)], low=[1] * dias, close=[2 + i for i in range(dias)])
    return {'chart': {'result': [{'meta': {'symbol': simbolo, 'exchangeTimezoneName': 'UTC', 'currency': 'USD'},
                                  'timestamp': [86400 * (i + 1) for i in range(dias)], 'indicators': {'quote': [fila]}}]}}


class Velas(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / 'fichas.json').write_text(json.dumps({'activos': [{'id': 'P:GLD'}, {'id': 'S:BRK.B'}]}), encoding='utf-8')
        self.db = self.root / 'series_ohlc.sqlite'

    def test_validar(self):
        self.assertEqual(limpiar([['2020-01-01', 10, 9, 8, 9], ['x', 1, 2, 1, 1], ['2024-01-01', 1, None, 1, 1]]), [])
        self.assertEqual(limpiar([['2024-01-01', 1.0001, 1., .9, .95]]), [['2024-01-01', 1.0001, 1.0001, .9, .95]])

    def test_sesion_abierta(self):
        self.assertEqual(len(leer(yahoo(dias=3), 'GLD', datetime.fromtimestamp(259201, timezone.utc))), 2)

    def test_simbolo(self):
        with self.assertRaises(ValueError):
            leer(yahoo(), 'SMH', datetime.now(timezone.utc))

    def test_una_falla_conserva_la_historia(self):
        r = producir(self.root / 'fichas.json', self.db, bajar=yahoo)
        self.assertEqual(r['con_velas'], 2)
        antes = respuesta(self.root, 'S:BRK.B')
        self.assertEqual(antes['simbolo'], 'BRK-B')
        for malo in (lambda s: {}, lambda s: yahoo(s, 3)):  # respuesta rota, historia recortada
            r = producir(self.root / 'fichas.json', self.db, bajar=malo)
            self.assertEqual(len(r['fallas']), 2)
            self.assertEqual(antes, respuesta(self.root, 'S:BRK.B'))

    def test_regenerar_fichas_no_borra_velas(self):
        producir(self.root / 'fichas.json', self.db, bajar=yahoo)
        (self.root / 'fichas.json').write_text('{"activos":[{"id":"P:GLD"}]}', encoding='utf-8')
        v = velas_grafico(self.root, 'P:GLD', 5)
        self.assertEqual((v['disponible'], v['n'], set(v['velas'][0])), (True, 5, set('dohlc')))

    def test_solo_cierres(self):
        (self.root / 'historiales.json').write_text('{"series":{"P:GLD":[["2025-01-01",1],["2025-01-02",2]]}}', encoding='utf-8')
        producir(self.root / 'fichas.json', self.db, bajar=lambda s: {})
        r = respuesta(self.root, 'P:GLD')
        self.assertEqual((r['velas'], len(r['serie'])), ([], 2))
        self.assertIsNone(velas_grafico(self.root, 'P:GLD', 5))

    def test_javascript(self):
        for f in (AQUI / 'graficos.js', AQUI.parent / 'braintechart-v12834' / 'estudio.js'):
            subprocess.run(['node', '--check', str(f)], check=True)

    def test_calibracion(self):
        r = auditar(dict(mejores=[dict(simbolo=s, horizonte=10, p_modelo=x, p_acierto=.55, n_calibracion=12) for s, x in [('A', .73), ('B', .81)]],
                         calibracion={'10': [dict(p_modelo=.7, ocurrio=.55)]}))
        self.assertEqual(r['grupos'], [['10', .55, 12, 2]])


class Motor(unittest.TestCase):
    def setUp(self):
        self.ent = json.loads((AQUI.parent / 'braintechart-v12834' / 'motor' / 'entrenamiento_v12834.json').read_text(encoding='utf-8'))

    def serie(self, saltos):
        import numpy as np
        rng = np.random.default_rng(1)
        r = rng.choice([-.004, .003, .005, -.002], size=(40, 3))
        for dia, v in saltos.items():
            r[dia] = v
        b = 100 * np.cumprod(1 + r, axis=0)
        return b, np.array([f'2026-{1 + i // 28:02d}-{1 + i % 28:02d}' for i in range(40)])

    def test_entrenamiento_congelado(self):
        self.assertEqual((self.ent['n'], self.ent['hasta'] < '2025', self.ent['historial']), (293, True, {'1': [174, 112], '2': [40, 26], '3': [19, 8]}))

    def test_sin_salto_no_aplica(self):
        act, ep = M.evaluar(*self.serie({}), self.ent)
        self.assertEqual((ep, any(x['aplica'] for x in act.values())), ([], False))

    def test_salto_en_el_ultimo_cierre(self):
        act, ep = M.evaluar(*self.serie({39: [.03, .001, .002]}), self.ent)
        r = act['GLD']['episodio']['rondas'][0]
        self.assertTrue(act['GLD']['aplica'] and r['vigente'] and r['vence'] is None)
        self.assertAlmostEqual(sum(r['probabilidades'].values()), 1, places=3)
        self.assertFalse(act['SPY']['aplica'])

    def test_no_mira_el_futuro(self):
        b, d = self.serie({35: [.03, .001, .002]})
        otro = b.copy()
        otro[36:] *= 1.5
        self.assertEqual(M.evaluar(b, d, self.ent)[1][0]['rondas'][0]['probabilidades'], M.evaluar(otro, d, self.ent)[1][0]['rondas'][0]['probabilidades'])

    def test_ronda_sin_respaldo_no_se_emite(self):
        r = M.ronda(3, ['a', 'b', 'c'], 0, lambda: ([.7, 0, .3], -1, .7), self.ent['historial'])
        self.assertEqual((r['estado'], 'direccion' in r), ('retenida', False))

    def test_bitacora_no_se_reescribe(self):
        b, d = self.serie({39: [.03, .001, .002]})
        _, ep = M.evaluar(b, d, self.ent)
        reg = M.registrar_prospectivo([], ep, d, b, 't1')
        self.assertEqual([x['real'] for x in reg], [None])
        otra = M.registrar_prospectivo([dict(x) for x in reg], ep, d, b, 't2')
        self.assertEqual(otra, reg)


if __name__ == '__main__':
    unittest.main()
