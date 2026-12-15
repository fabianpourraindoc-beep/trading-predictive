"""Consultas de solo lectura por horizonte. Sin órdenes, reentrenamiento ni reglas de compra."""
from collections import Counter
from datetime import datetime, date
import hashlib
import json
import math
from pathlib import Path
from zoneinfo import ZoneInfo


class CorteInvalido(ValueError):
    """La respuesta no se puede conciliar con una única emisión."""


GRUPOS = ("DMT", "DT", "DM", "MT", "D", "M", "T", "SIN_EJES")
FALTA = "SIN_DATOS"


def numero(v):
    return type(v) in (int, float) and math.isfinite(v)


def mapa(v):
    return v if isinstance(v, dict) else {}


def codigo(m):
    return m.get("codigo") if isinstance(m, dict) and isinstance(m.get("codigo"), str) else None


def fecha_local(s):
    dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        raise CorteInvalido("Falta la zona horaria")
    return dt.astimezone(ZoneInfo("America/Argentina/Buenos_Aires"))


def ejes(f):
    """Interpretar solo variables que el emisor registró. M en puntos porcentuales."""
    if f.get("producto") != "trading" or any(k not in f for k in "DMT"):
        raise CorteInvalido("Emisión incompleta")
    d, m, t = (f[k] for k in "DMT")
    if d not in (None, "suba", "baja"):
        raise CorteInvalido("Dirección inválida")
    if m is not None and not (isinstance(m, list) and len(m) == 2 and
                              all(numero(x) for x in m) and 0 <= m[0] <= m[1]):
        raise CorteInvalido("Rango inválido")
    cal = f.get("calendario")
    if not isinstance(cal, list) or len(cal) < 2 or cal != sorted(set(cal)):
        raise CorteInvalido("Calendario ausente, repetido o desordenado")
    for s in cal:
        if date.fromisoformat(s).isoformat() != s:
            raise CorteInvalido("Fecha inválida")
    if t is not None and not (isinstance(t, list) and len(t) == 2 and
                              all(x in cal[1:] for x in t) and t[0] <= t[1]):
        raise CorteInvalido("Tiempo incompatible")
    comb = "".join(k for k in "DMT" if f[k] is not None)
    if f.get("combinacion") != (comb or None) or f.get("falta") != [k for k in "DMT" if k not in comb]:
        raise CorteInvalido("Los ejes no coinciden con la declaración")
    return comb or "SIN_EJES"


def aviso(f, a, c, h):
    """Solo evidencia del mismo instrumento, fecha, huella, precio, plazo y moneda."""
    if f is None:
        return None, "SIN_EMISION_DMT"
    try:
        grupo = ejes(f)
        hora = fecha_local(f["emitido"])
        fecha = c["fecha_datos"]
        if (f["id"] != a["id"] or f["instrumento"] != a["simbolo"] or
                f["huella"] != c["huella"] or not f["huella"] or
                f["horizonte"] != h or f["unidad"] != c["moneda"] or
                not f["unidad"] or not f["version"] or not f["proyeccion"] or
                not numero(f["base"]) or f["base"] <= 0 or not numero(c["precio"]) or
                not math.isclose(f["base"], c["precio"], rel_tol=1e-9) or
                f["calendario"][0] != fecha or c["fecha_precio"] != fecha or
                hora.date().isoformat() != fecha or len(f["calendario"]) <= h or
                f["estado"] != "abierto" or type(f["validado"]) is not bool or
                f["origen"] != "emision_real" or f["modelo"] != c["modelo"] or not f["episodio"] or
                not c["modelo"] or fecha_local(f["actualizado"]) != hora or
                fecha_local(c["generado_utc"]) < hora or
                (f["T"] and f["T"][1] > f["calendario"][h])):
            return None, "REVISAR_ORIGEN"
        if grupo == "SIN_EJES":
            return None, "SIN_EJES"
        return {k: f[k] for k in ("D", "M", "T", "combinacion", "emitido", "version", "proyeccion","validado")}, None
    except (ValueError, KeyError, TypeError, IndexError, AttributeError, OverflowError):
        return None, "EMISION_INVALIDA"


def fila(a, c, h, f=None):
    """No usar decisión principal, ganancia si acierta ni h20 como sustitutos."""
    if not a.get("id") or c.get("id") != a["id"]:
        raise CorteInvalido("Instrumento no conciliado")
    k = str(h)
    x = mapa(mapa(c.get("horizontes")).get(k))
    dec = mapa(mapa(c.get("decisiones")).get(k))
    ok = x.get("horizonte") == h and dec.get("horizonte") == h and bool(dec.get("accion"))
    if not ok:
        x, dec = {}, {}
    general = mapa(a.get("decision"))
    legacy = general.get("accion") or FALTA
    motivos = [z for v in dec.get("motivos", []) if (z := codigo(v))]
    if not ok:
        motivos = ["sin_contrato_del_plazo"]
    ev, falta = aviso(f, a, c, h)
    if ev and not ok:
        ev, falta = None, "SIN_CONTRATO_DEL_PLAZO"
    p = x.get("p_subir")
    if not (numero(p) and 0 <= p <= 1):
        p = None
    raw = mapa(mapa(a.get("horizontes")).get(k)) if ok else {}
    r = {z: a.get(z) for z in ("id", "simbolo", "nombre", "clase", "estado", "precio", "moneda", "fecha_precio")}
    r.update(horizonte=h, decision_horizonte=h if ok else None, accion=dec.get("accion", FALTA),
             validacion=dec.get("validacion"), codigos=motivos, accion_general=legacy,
             razones=dec.get("motivos") or [dict(codigo=z,params={}) for z in motivos],
             plazo_general=general.get("horizonte"), principal=c.get("principal"),
             p_sube=p, p_baja=raw.get("p_baja"), mediana=raw.get("mediana"),
             media=raw.get("media"), media_tipo=raw.get("media_tipo"), calibrada=raw.get("calibrada"),
             metodo_p=x.get("metodo_p") or c.get("metodo_probabilidad"),
             p_regla=x.get("p_subir_tabla", p), ganancia_condicional=x.get("ganancia_si_acierta"),
             huella=c.get("huella"), modelo=c.get("modelo"), invertible=c.get("invertible") is True,
             emision=ev, grupo=ev["combinacion"] if ev else "SIN_EJES", falta=falta,
             riesgos=[z for v in dec.get("riesgos", []) if (z := codigo(v))],
             hechos=[z for v in dec.get("eventos", []) if (z := codigo(v))])
    if h == 20:
        r["p_sube_20"] = p
    return r


def indice(actual, h):
    out = {}
    for f in actual:
        if not isinstance(f, dict) or not f.get("id"):
            raise CorteInvalido("Emisión sin identificador")
        if f.get("horizonte") != h:
            continue
        if f["id"] in out:
            raise CorteInvalido("Más de un aviso activo por ID y plazo")
        out[f["id"]] = f
    return out


def resumen(filas, fecha, h, generado, limite=20):
    """Mantener el orden de entrada del ranking TP para las fichas emitidas."""
    conteo = Counter()
    original = Counter()
    motivos = Counter()
    pendientes = Counter()
    grupos = {k: [] for k in GRUPOS}
    candidatas, vistos = [], set()
    for r in filas:
        if not r.get("id") or r["id"] in vistos or r["horizonte"] != h:
            raise CorteInvalido("Mezcla de horizontes o ID duplicado")
        vistos.add(r["id"])
        conteo[r["accion"]] += 1
        original[r["accion_general"]] += 1
        motivos.update(set(r["codigos"]))
        grupos[r["grupo"]].append(r)
        if r["falta"]:
            pendientes[r["falta"]] += 1
        f = r["emision"]
        if (f and f["D"] == "suba" and f["M"] and f["M"][0] > 0 and
                r.get("puesto_tp") and r["invertible"] and 3 <= h <= 5):
            candidatas.append(r)
    catalogo = len(filas)
    validadas = [r for r in candidatas if r["emision"]["validado"]]
    parciales = [r["id"] for r in filas if r["grupo"] not in ("DMT","SIN_EJES")]
    return dict(fecha_datos=fecha, generado_utc=generado, horizonte=h, total=catalogo,
                total_ok=catalogo-conteo[FALTA], datos_insuficientes=conteo[FALTA],
                conteo=dict(conteo), conteo_general=dict(original), motivos=dict(motivos),
                faltantes=dict(pendientes), grupos={k: len(v) for k, v in grupos.items()},
                destacados={k:v[:10] for k,v in grupos.items() if k != "SIN_EJES"},
                lecturas=[v for v in filas if v.get("puesto_tp")][:10], alcistas_con_magnitud=len(candidatas), fichas=candidatas[:3], validadas=len(validadas), fichas_validadas=validadas[:3],
                parciales=len(parciales), revisar_ids=parciales, items=filas[:limite])


def calcular(doc, h, alertas=()):
    from . import contrato
    from .ext_ganancia import fila_contrato, _orden
    if type(h) is not int or h not in contrato.HORIZONTES or str(h) not in map(str, doc["horizontes"]):
        raise CorteInvalido("Plazo no disponible")
    tablas = {i: contrato.tabla(doc, i, "sube") for i in contrato.HORIZONTES}
    avisos = indice(alertas, h)
    con_orden, resto, vistos = [], [], set()
    for a in doc["activos"]:
        if not a.get("id") or a["id"] in vistos:
            raise CorteInvalido("ID inválido o repetido")
        vistos.add(a["id"])
        c = contrato.contrato(doc, a, tablas)
        r = fila(a, c, h, avisos.pop(a["id"], None))
        oficial = fila_contrato(c, (h,)) if r["accion"] != FALTA and c.get("tipo") == "modelo" else None
        if oficial and r["p_sube"] is not None and numero(r["ganancia_condicional"]):
            con_orden.append((_orden(oficial), r))
        else:
            resto.append(r)
    if avisos:
        raise CorteInvalido("Hay avisos sin activo en este lote")
    con_orden.sort(key=lambda z:z[0])
    filas = [r for _,r in con_orden]
    for i,r in enumerate(filas,1):
        r["puesto_tp"]=i
    filas.extend(resto)
    return filas


def leer_avisos(ruta, doc):
    if not ruta or not ruta.is_file():
        return []
    d = json.loads(ruta.read_text(encoding="utf-8"))
    if (d.get("fecha_datos") != doc.get("fecha_datos") or
        d.get("generado_utc") != doc.get("generado_utc") or not isinstance(d.get("emisiones"), list)):
        raise CorteInvalido("Avisos de otro lote")
    return d["emisiones"]


def respuesta(fichas, h, ruta=None, completo=False):
    d = fichas._cargar()
    if not d.get("fecha_datos") or not d.get("generado_utc"):
        raise CorteInvalido("Corte sin fecha")
    filas = calcular(d,h,leer_avisos(ruta,d))
    if fichas._cargar() is not d:
        raise CorteInvalido("El lote cambió durante la lectura")
    result = resumen(filas,d["fecha_datos"],h,d["generado_utc"],len(filas) if completo else 20)
    result["catalogo_sha256"] = hashlib.sha256(json.dumps(filas,sort_keys=True,ensure_ascii=False,allow_nan=False).encode()).hexdigest()
    return result


def buscar(fichas, pron, q, clase, h):
    from .contrato import HORIZONTES
    if h not in HORIZONTES:
        raise CorteInvalido("Plazo no disponible")
    d = fichas._cargar()
    resultados = []
    for dato in fichas.buscar(q[:64],clase[:32] or None):
        item = dict(dato)
        c = pron.de(item["id"]) if pron is not None else None
        if c is None:
            item.update(accion=FALTA, horizonte=h, p_sube=None)
        else:
            r = fila(item,c,h)
            item.update(accion=r["accion"],horizonte=h,p_sube=r["p_sube"])
        if h != 20:
            item.pop("p_sube_20",None)
        resultados.append(item)
    if fichas._cargar() is not d:
        raise CorteInvalido("El lote cambió durante la búsqueda")
    return {"resultados": resultados, "horizonte": h}


def registrar_panel(app, fichas, datos, err):
    @app.get("/api/demo/detecciones-por-plazo")
    def detecciones(horizonte:int=5):
        try:
            r = respuesta(fichas,horizonte,Path(datos)/"emisiones_tp.json")
            r.pop("items")
            r.pop("revisar_ids")
            if hasattr(fichas, "frescura"):
                r["frescura"] = fichas.frescura()
                if r["frescura"].get("fecha_datos") != r["fecha_datos"]:
                    return err(503,"cambio_de_lote")
            return r
        except (OSError,ValueError,KeyError,TypeError):
            return err(503,"corte_no_conciliado")
