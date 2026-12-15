"""Diagnóstico de magnitud y plazo en Observados. Sin inferir ejes ni modificar fichas."""
from math import isclose, isfinite
if __package__:
    from .traza_direccion import contrastar
else:
    from traza_direccion import contrastar


def _numero(x):
    return type(x) in (int, float) and isfinite(x) and x >= 0


def comparar_mt(ficha, fuente, *, tolerancia_pp):
    """Anclas verificadas por el llamante, con objetivo de cada etapa documentado.
    M del origen es una magnitud absoluta explícita en puntos porcentuales.
    T del origen es un índice de sesión desde el corte. La ficha contiene
    un intervalo de magnitud y un par de fechas. Nunca deduce un valor de la banda.
    """
    motivos = contrastar(ficha, fuente)
    m, t = fuente["M"], fuente["T"]
    banda, ventana = ficha["M"], ficha["T"]
    if not _numero(tolerancia_pp):
        raise ValueError("Tolerancia no verificable")
    if m is not None and not _numero(m):
        raise ValueError("Magnitud absoluta no verificable")
    if t is not None and (type(t) is not int or not 1 <= t <= 5):
        raise ValueError("Índice fuera del calendario de cinco sesiones")
    if banda is not None and (not isinstance(banda, (list, tuple)) or len(banda) != 2
            or not all(_numero(x) for x in banda) or banda[0] > banda[1]):
        raise ValueError("Intervalo de magnitud inválido")
    if ventana is not None and (not isinstance(ventana, (list, tuple)) or len(ventana) != 2
            or any(d not in ficha["calendario"][1:] for d in ventana) or ventana[0] > ventana[1]):
        raise ValueError("Ventana de tiempo inválida")
    def estado(a, b, coincide):
        if a is None or b is None:
            if a is b:
                return "sin_eje"
            return "solo_ficha" if a is None else "solo_fuente"
        return "conservado" if coincide() else "distinto"
    em = estado(m, banda, lambda: all(
        isclose(x, y, rel_tol=0, abs_tol=1e-9)
        for x, y in zip(banda, (m - tolerancia_pp, m + tolerancia_pp))))
    et = estado(t, ventana, lambda: list(ventana) == [fuente["calendario"][t]] * 2)
    return dict(banda=em, ventana=et, diferencias=motivos)


def lectura_mt(ficha, fuente, *, tolerancia_pp):
    """Interpretación separada de transporte y objetivo. Solo para revisión interna.
    La ventana de una estimación diaria permanece asociada a ese cambio diario.
    Una ruta condicionada no se presenta como predicción general de cruce.
    """
    r = comparar_mt(ficha, fuente, tolerancia_pp=tolerancia_pp)
    diferencias = r["diferencias"]
    if any(k not in ("objetivo", "objetivo_sin_identificar") for k in diferencias):
        lectura = "revisar_ancla"
    elif "distinto" in (r["banda"], r["ventana"]):
        lectura = "revisar_transporte"
    elif r["banda"] != "conservado" or r["ventana"] != "conservado":
        lectura = "sin_par_comparable"
    elif "objetivo_sin_identificar" in diferencias:
        lectura = "sin_definicion"
    elif "objetivo" not in diferencias:
        lectura = "misma_definicion"
    elif fuente["objetivo"] == "primer_diario" and ficha["objetivo"] == "primer_cruce_desde_corte":
        lectura = "salto_diario_frente_a_cruce"
    elif (fuente["objetivo"] in ("primer_cruce_condicionado_sin_diario_progresiva",
                                 "primer_cruce_condicionado_sin_diario_intermitente")
          and ficha["objetivo"] == "primer_cruce_desde_corte"):
        lectura = "cruce_condicionado_frente_a_general"
    else:
        lectura = "objetivos_diferentes"
    return dict(**r, lectura=lectura)
