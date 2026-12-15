"""Historial por proyección de cinco sesiones. Solo lectura.

El llamante verifica identidad, calendario, procedencia y hora de recepción.
Cada cierre contiene la propuesta T disponible, el cruce acumulado y las
subalertas D recibidas. No se admiten ejes finales como estado de origen.
La lista de investigación y el historial de revisiones son independientes.
"""
from .enlace_v150 import situacion, EJES
from .observados_plazo import pendientes, diferencias
from .revision_t import historial_t
from .plazos_tp import ejes


def _id(texto):
    if not isinstance(texto, str) or not texto or texto.strip() != texto:
        raise ValueError("Identificador incompleto")
    return texto


def seguir(origen, cierres):
    """Devuelve una instantánea por cierre desde el origen, sin sustituir ejes.

    T de origen y propuesta son índices sobre el calendario de origen.
    M de origen es un rango declarado en puntos porcentuales. D adicional se registra y
    requiere la misma proyección, precio, calendario, instrumento y objetivo.
    Toda propuesta D queda en revisión sin concederle vigencia.
    """
    identidad = tuple(_id(origen[k]) for k in ("id", "proyeccion", "objetivo"))
    if type(origen["horizonte"]) is not int or origen["horizonte"] != 5:
        raise ValueError("Se requiere el horizonte de cinco sesiones")
    filas = list(cierres)
    tiempos = historial_t(origen, filas)
    cal = list(origen["calendario"])
    d = origen["D"]
    m = origen["M"]
    if m is not None and not isinstance(m, list):
        raise ValueError("Rango incompatible")
    sesiones, eventos, vistas = [], [], set()
    referencia_d = None
    for r, t in zip(filas, tiempos, strict=True):
        if (tuple(r[k] for k in ("id", "proyeccion", "objetivo")) != identidad
                or type(r["horizonte"]) is not int or r["horizonte"] != 5):
            raise ValueError("Cierre de otra proyección u horizonte")
        dia = r["fecha"]
        plazo = list(t["compromiso"]) if t["compromiso"] else None
        propuestas = []
        for s in r["direcciones"]:
            clave = (_id(s["id"]), _id(s["aviso"]))
            if clave in vistas or s["fecha"] != dia or s["D"] not in ("suba", "baja"):
                raise ValueError("Subalerta repetida, inválida o de otro cierre")
            vistas.add(clave)
            razones = list(diferencias(origen, s))
            if (s["instrumento"] != origen["instrumento"]
                    or s["episodio"] != origen["episodio"]
                    or dia not in s["calendario"]
                    or ("horizonte" in s and
                        (type(s["horizonte"]) is not int or s["horizonte"] != 5))):
                raise ValueError("Subalerta ajena al instrumento, plazo o sesión")
            for k in ("id", "proyeccion", "objetivo", "horizonte"):
                if k not in s:
                    razones.append(k + "_sin_acreditar")
                elif s[k] != origen[k]:
                    razones.append(k)
            if r["cruzo"] or dia >= cal[-1]:
                razones.append("cerrada")
            elif plazo and dia >= plazo[0]:
                razones.append("ventana_iniciada")
            if d is not None:
                razones.append("ya_comprometida")
            if not razones:
                razones.append("pendiente_validacion_origen")
            if referencia_d is None:
                referencia_d = clave
            propuestas.append(dict(id=clave[0], aviso=clave[1], D=s["D"],
                                   motivos=tuple(razones)))
        valores = dict(D=d, M=None if m is None else m.copy(), T=plazo)
        combo = "".join(k for k in "DMT" if valores[k] is not None)
        faltan = [k for k in "DMT" if k not in combo]
        ejes(dict(valores, producto="trading", calendario=cal,
                  combinacion=combo or None, falta=faltan))
        grupo = situacion(valores, cal, dia, r["cruzo"])
        sesiones.append(dict(r, ejes=valores))
        # Un indicio de otra base mantiene la investigación interna.
        # No completa la ficha ni permite volver a abrir un plazo.
        estudiar = faltan if (grupo in EJES or
                               (grupo == "SIN_EJES" and referencia_d)) else []
        eventos.append(dict(t, instrumento=origen["instrumento"], id=identidad[0], proyeccion=identidad[1],
                            ejes=valores, revisiones_D=propuestas,
                            investigar=estudiar.copy(), primer_indicio_D=referencia_d, grupo=grupo,
                            observar=faltan if grupo in EJES and grupo != "DMT" else []))
    cola = pendientes(sesiones)
    esperado = [(x["episodio"], x["rueda"], x["fecha"], k)
                for x in eventos for k in x["observar"]]
    if cola != esperado:
        raise ValueError("Cola divergente")
    return eventos


def separar_cierre(fecha, instantaneas):
    """Recibe los últimos registros de seguir() en orden del producto.

    Una terminación y un origen nuevo pueden coexistir al mismo cierre.
    Mantener las terminales en la historia sin elegir entre dos fichas
    simultáneamente abiertas del mismo instrumento.
    """
    from datetime import date
    if date.fromisoformat(fecha).isoformat() != fecha:
        raise ValueError("Fecha sin normalizar")
    vistos, activos, sin_ejes = set(), set(), []
    historia, actuales, cola, interna = [], [], [], []
    for r in instantaneas:
        pid = _id(r["proyeccion"])
        activo = _id(r["instrumento"])
        if pid in vistos or r["fecha"] != fecha:
            raise ValueError("Proyección repetida o de otra sesión")
        vistos.add(pid)
        if r["grupo"] in ("CRUCE", "VENCIDO"):
            if r["observar"] or r["investigar"] or r["estado"] != "cerrado":
                raise ValueError("Cierre contradictorio")
            historia.append(r)
            continue
        if (r["grupo"] not in (*EJES, "SIN_EJES", "VENTANA_INICIADA")
                or r["estado"] == "cerrado" or activo in activos):
            raise ValueError("Estado o instrumento ambiguo")
        activos.add(activo)
        if r["grupo"] == "VENTANA_INICIADA":
            if r["observar"] or r["investigar"] or r["estado"] != "iniciada":
                raise ValueError("Ventana contradictoria")
            historia.append(r)
            continue
        if r["estado"] == "iniciada":
            raise ValueError("No reabrir la ventana")
        if r["grupo"] != "SIN_EJES":
            actuales.append(r)
        else:
            sin_ejes.append(r)
        if r["investigar"]:
            interna.append(r)
        if r["observar"]:
            cola.append(r)
    return dict(historial=historia, sin_ejes=sin_ejes, actuales=actuales, observados=cola,
                investigacion=interna)
