"""Control de Observados, solo lectura. Entradas de sesión previamente autenticadas.
El productor debe entregar exclusivamente los ejes conocidos en cada cierre.
No calcula dirección, no promueve revisiones ni autoriza operaciones.
"""
from datetime import date
from math import isfinite
if __package__:
    from .enlace_v150 import situacion, EJES
else:
    from enlace_v150 import situacion, EJES


def _validar(episodio, instrumento, base, calendario):
    if not all(isinstance(k, str) and k.strip() for k in (episodio, instrumento)):
        raise ValueError("Identidad incompleta")
    if type(base) not in (float, int) or not isfinite(base) or base <= 0:
        raise ValueError("Falta precio de referencia")
    if (len(calendario) != 6 or list(calendario) != sorted(set(calendario))
            or any(date.fromisoformat(k).isoformat() != k for k in calendario)):
        raise ValueError("Se requieren el corte y cinco sesiones ordenadas")


def diferencias(origen, fuente):
    """Compara anclas documentadas. La coincidencia sola no acredita una señal."""
    for r in (origen, fuente):
        _validar(r["episodio"], r["instrumento"], r["base"], r["calendario"])
    motivos = [k for k in ("episodio", "instrumento", "base") if origen[k] != fuente[k]]
    a, b = origen["calendario"], fuente["calendario"]
    if a[0] != b[0]:
        motivos.append("corte")
    if a[-1] != b[-1]:
        motivos.append("vencimiento")
    if list(a[1:-1]) != list(b[1:-1]):
        motivos.append("sesiones")
    return tuple(motivos)


def pendientes(filas):
    """Una fila por episodio y sesión, con indicador acumulado de cruce.
    El resultado permite registrar faltantes aunque después se complete el episodio.
    """
    anteriores = {}
    vistos = set()
    anclas = {}
    cola = []
    for r in filas:
        ep, dia, cal = r["episodio"], r["fecha"], r["calendario"]
        _validar(ep, r["instrumento"], r["base"], cal)
        if dia not in cal or type(r["cruzo"]) is not bool:
            raise ValueError("Cierre o cruce no verificable")
        if (ep, dia) in vistos:
            raise ValueError("Revisión duplicada")
        vistos.add((ep, dia))
        if diferencias(anclas.setdefault(ep, r), r):
            raise ValueError("Cambio del compromiso de origen")
        if set(r["ejes"]) != set("DMT"):
            raise ValueError("Ejes incompletos")
        if ep in anteriores:
            anterior = anteriores[ep]
            if dia <= anterior["fecha"] or anterior["cruzo"]:
                raise ValueError("Revisión fuera de secuencia")
            for k, valor in anterior["ejes"].items():
                if valor is not None and valor != r["ejes"][k]:
                    raise ValueError("Reemplazo de eje comprometido")
        anteriores[ep] = r
        grupo = situacion(r["ejes"], list(cal), dia, r["cruzo"])
        if grupo in EJES and grupo != "DMT":
            for eje in "DMT":
                if eje not in grupo:
                    cola.append((ep, cal.index(dia), dia, eje))
    return cola


def traza_formulas(admitidas, redundantes, usadas):
    """Separar admisión anual de uso efectivo sin imputar resultados a fórmulas inactivas."""
    grupos = []
    for lista in (admitidas, redundantes, usadas):
        if lista is None or isinstance(lista, str):
            raise ValueError("Se requiere un registro explícito de fórmulas")
        valores = tuple(lista)
        if (len(valores) != len(set(valores))
                or any(not isinstance(x, str) or not x.strip() for x in valores)):
            raise ValueError("Registro de fórmulas ambiguo")
        grupos.append(set(valores))
    a, r, u = grupos
    if not r <= a or not u <= a - r:
        raise ValueError("Uso incompatible con la selección")
    estado = ("sin admision" if not a else
              "sin estimacion utilizable" if not u else "con estimacion")
    return dict(estado=estado, sin_uso=sorted(a - r - u), efectivas=sorted(u),
                redundantes=sorted(r), distinto=a != u)
