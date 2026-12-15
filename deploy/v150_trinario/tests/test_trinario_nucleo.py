import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "app"))
import trinario_nucleo as N

def c(i, p=0.53, az=0.505, g=0.02, acc="OBSERVAR", fecha="2026-12-14", h5=True, h20=True, gen="COMPRAR"):
    m = [{"codigo": "exceso_no_cubre_costo", "params": {"azar": az}}] if az is not None else []
    hs = {}; ds = {}
    if h5: hs["5"] = {"p_subir": p, "ganancia_si_acierta": g, "p_subir_modelo": p}; ds["5"] = {"accion": acc, "motivos": m}
    if h20: hs["20"] = {"p_subir": 0.9, "ganancia_si_acierta": 0.5}; ds["20"] = {"accion": "COMPRAR", "motivos": []}
    return {"id": i, "simbolo": i, "precio": 10.0, "fecha_precio": fecha, "horizontes": hs, "decisiones": ds, "decision": {"accion": gen, "horizonte": 20}}

def test_divergencia_20_5_usa_solo_5():
    r = N.conciliar([c("A", h5=False)], "2026-12-14")
    assert r["acciones"] == {"SIN_DATOS": 1} and r["alcistas_sobre_azar"] == [] and r["compras"] == 0

def test_general_no_filtra_ni_sustituye():
    r = N.conciliar([c("A", gen="NO_OPERAR")], "2026-12-14")
    assert [f["id"] for f in r["alcistas_sobre_azar"]] == ["A"] and r["alcistas_sobre_azar"][0]["accion_general"] == "NO_OPERAR"

def test_faltantes():
    r = N.conciliar([c("A", h5=False, h20=False), c("B")], "2026-12-14")
    assert r["excluidos"]["sin_horizonte_5"] == 1 and r["unicos"] == 2

def test_duplicados():
    r = N.conciliar([c("A"), c("A")], "2026-12-14")
    assert r["duplicados"] == 1 and len(r["alcistas_sobre_azar"]) == 1

def test_vencimiento_precio_atrasado_y_fecha_de_vencimiento():
    r = N.conciliar([c("A", fecha="2026-12-11"), c("B")], "2026-12-14")
    assert r["excluidos"]["precio_atrasado"] == 1 and r["alcistas_sobre_azar"][0]["vence"] == "2026-12-21"
    assert N.sesiones_despues("2026-12-18", 5, {"2026-12-25"}) == "2026-12-28"

def test_cero_compras():
    r = N.conciliar([c("A"), c("B", p=0.4)], "2026-12-14")
    assert r["compras"] == 0 and r["sin_operar"] and [f["id"] for f in r["alcistas_sobre_azar"]] == ["A"]

def test_datos_incompletos():
    r = N.conciliar([c("A", az=None), c("B", p=None)], "2026-12-14")
    assert r["excluidos"]["datos_incompletos"] == 2 and r["alcistas_sobre_azar"] == []

def test_igual_a_azar_no_es_alcista_y_combinaciones_vacias():
    r = N.conciliar([c("A", p=0.505)], "2026-12-14")
    assert r["alcistas_sobre_azar"] == [] and all(v == [] for v in r["combinaciones_vigentes"].values())
