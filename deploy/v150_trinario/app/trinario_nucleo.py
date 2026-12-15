"""V150 · Dashboard trinario: conciliacion a 5 sesiones del motor VIGENTE (sin modificar sus reglas de inversion).
Lee SOLO decisiones["5"] y horizontes["5"] del contrato. Nunca sustituye por 20 sesiones ni por la decision principal.
Una probabilidad o un objetivo condicional NO equivalen a una direccion y una magnitud emitidas: el motor vigente no emite
compromisos D/M/T, por eso sus siete combinaciones vigentes quedan vacias y las estimaciones se muestran aparte."""
from __future__ import annotations
from collections import Counter
from datetime import date, timedelta

H = "5"


def _num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and x == x


def sesiones_despues(fecha: str, n: int, feriados: set[str] = frozenset()) -> str:
    d = date.fromisoformat(fecha); k = 0
    while k < n:
        d += timedelta(days=1)
        if d.weekday() < 5 and d.isoformat() not in feriados:
            k += 1
    return d.isoformat()


def conciliar(contratos: list[dict], fecha_datos: str, feriados: set[str] = frozenset()) -> dict:
    vistos, dup = set(), 0
    acc, motivos, sin = Counter(), Counter(), Counter()
    alcistas, observar = [], []
    for c in contratos:
        cid = c.get("id")
        if cid in vistos:
            dup += 1; continue
        vistos.add(cid)
        d = (c.get("decisiones") or {}).get(H); h = (c.get("horizontes") or {}).get(H)
        if not d or not h:
            acc["SIN_DATOS"] += 1; sin["sin_horizonte_5"] += 1; continue
        a = d.get("accion") or "SIN_DATOS"; acc[a] += 1
        cods = [m.get("codigo") for m in d.get("motivos") or []]; motivos.update(cods)
        if c.get("fecha_precio") != fecha_datos:
            sin["precio_atrasado"] += 1; continue
        p = h.get("p_subir"); g = h.get("ganancia_si_acierta")
        az = next((m["params"]["azar"] for m in d.get("motivos") or [] if _num((m.get("params") or {}).get("azar"))), None)
        if not (_num(p) and _num(g) and _num(az) and _num(c.get("precio"))):
            sin["datos_incompletos"] += 1; continue
        fila = dict(id=cid, simbolo=c.get("simbolo"), nombre=c.get("nombre"), clase=c.get("clase"), mercado=c.get("mercado"),
                    precio=c.get("precio"), moneda=c.get("moneda"), fecha_precio=c.get("fecha_precio"),
                    p_subir=p, p_subir_modelo=h.get("p_subir_modelo"), azar=az, ganancia_si_acierta=g, precio_objetivo=h.get("precio_objetivo"),
                    p_objetivo=h.get("p_objetivo"), perdida_si_falla=h.get("perdida_si_falla"), q10=h.get("q10"), q90=h.get("q90"),
                    vence=sesiones_despues(fecha_datos, 5, feriados), accion_5=a, validacion_5=d.get("validacion"), motivos_5=cods,
                    accion_general=(c.get("decision") or {}).get("accion"), horizonte_general=(c.get("decision") or {}).get("horizonte"),
                    historico=h.get("historico"), cola_bajista_mayor=d.get("cola_bajista_mayor"), huella=c.get("huella"))
        if a == "OBSERVAR":
            observar.append(fila)
        if p > az and g > 0:
            alcistas.append(fila)
    alcistas.sort(key=lambda f: (-(f["p_subir_modelo"] or 0), str(f["simbolo"])))
    return dict(fecha_datos=fecha_datos, horizonte=5, contratos=len(contratos), unicos=len(vistos), duplicados=dup,
                acciones=dict(acc), compras=acc.get("COMPRAR", 0), sin_operar=acc.get("COMPRAR", 0) == 0,
                motivos=dict(motivos), excluidos=dict(sin), alcistas_sobre_azar=alcistas, observar_n=len(observar),
                combinaciones_vigentes={k: [] for k in ("DMT", "DT", "DM", "MT", "D", "M", "T")},
                nota_ejes="El motor vigente publica probabilidades y objetivos condicionales, no compromisos D/M/T emitidos. "
                          "Por eso las siete combinaciones vigentes están vacías; las estimaciones alcistas se listan aparte.")
