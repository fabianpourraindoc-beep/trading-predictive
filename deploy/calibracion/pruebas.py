"""python pruebas.py"""
import json, math, unittest
from pathlib import Path
import por_activo as P


class PorActivo(unittest.TestCase):
    def test_etf_usa_su_frecuencia_y_su_azar_es_la_misma(self):
        hz, hecho = {'p_sube': .55}, {'p_sube': .519}
        P.aplicar({'id': 'P:QQQ', 'clase': 'ETF'}, 63, hz, hecho)
        self.assertEqual(hecho['p_sube'], P.DATOS['ciclo_largo']['63']['P:QQQ'][0]); self.assertEqual(hz['p_sube_tabla'], .519)
        hz['p_sube'] = hecho['p_sube']; self.assertEqual(P.azar(hz, .546), hecho['p_sube'])      # nunca parece una ventaja

    def test_lo_no_confirmado_no_se_toca(self):
        for a, h in (({'id': 'P:AAPL', 'clase': 'ACCION'}, 63), ({'id': 'P:GLD', 'clase': 'MATERIA_PRIMA'}, 20), ({'id': 'C:BTC-USD', 'clase': 'CRIPTO'}, 5),
                     ({'id': P.DATOS['excluidas'][0], 'clase': 'ACCION'}, 5)):
            hz, hecho = {}, {'p_sube': .5}; P.aplicar(a, h, hz, hecho)
            self.assertEqual((hz, hecho), ({}, {'p_sube': .5})); self.assertEqual(P.azar(hz, .52), .52)

    def test_accion_corrige_probabilidad_y_azar_por_igual(self):
        hz, hecho = {}, {'p_sube': .5}; P.aplicar({'id': 'P:AAPL', 'clase': 'ACCION'}, 10, hz, hecho); hz['p_sube'] = hecho['p_sube']
        l = lambda p: math.log(p / (1 - p)); self.assertAlmostEqual(l(hecho['p_sube']) - l(.5), l(P.azar(hz, .52)) - l(.52), places=3)

    def test_solo_se_publica_lo_medido(self):
        m = P.DATOS['medicion']
        for h in P.DATOS['acciones']: self.assertGreater(m['acciones'][h]['ic90'][0], 0)
        self.assertGreater(m['ciclo_largo']['63']['ocurrio_ic90'][0], 55.8)                      # lo que mostraba la demo queda fuera del rango
        for h, v in P.DATOS['ciclo_largo'].items(): self.assertTrue(all(.5 < p < .72 for p, _ in v.values()))


if __name__ == '__main__': unittest.main()
