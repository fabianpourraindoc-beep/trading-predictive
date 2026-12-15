"""Consulta privada de cinco sesiones. Sin escritura de preferencias.

Registrar una sola vez en una app protegida. La dependencia de FastAPI
autentica y autoriza la lectura, conoce la sesión desde el servidor y
entrega el lote íntegro de esa sesión o None. Nunca acepta el lote por HTTP.
Cada elemento contiene origen y cierres recibidos hasta la fecha de consulta.
La clave de una solicitud incluye instrumento, episodio, aviso y proyección.
Un interés viejo por símbolo no acredita interés en una proyección nueva.
"""
from datetime import date
from fastapi import Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from .seguimiento_cinco import seguir, separar_cierre


def clave(r):
    campos = tuple(r[k] for k in ("instrumento", "episodio", "id", "proyeccion"))
    if any(type(v) is not str or not v or v != v.strip() for v in campos):
        raise ValueError("Falta identidad de la proyección")
    return campos


def seleccionar(fecha, lote):
    """Conservar orden, sin ranking por acción o probabilidad."""
    if not lote or lote["fecha"] != fecha or not lote["series"]:
        raise ValueError("Falta lote del cierre")
    if type(lote["horizonte"]) is not int or lote["horizonte"] != 5:
        raise ValueError("Plazo ajeno")
    instantes, originales = [], {}
    ids, episodios = set(), set()
    for serie in lote["series"]:
        a = serie["origen"]
        k = clave(a)
        if k in originales or k[2] in ids or k[1] in episodios or not serie["cierres"]:
            raise ValueError("Serie duplicada o ausente")
        ids.add(k[2])
        episodios.add(k[1])
        ultimo = seguir(a, serie["cierres"])[-1]
        if ultimo["fecha"] != fecha or clave(ultimo) != k:
            raise ValueError("Proyección o cierre incompatible")
        originales[k] = a
        instantes.append(ultimo)
    grupos = separar_cierre(fecha, instantes)
    cola = []
    for r in grupos["observados"]:
        k = clave(r)
        a = originales[k]
        faltan = [e for e in "DMT" if r["ejes"][e] is None]
        if faltan != r["observar"] or len(faltan) not in (1, 2):
            raise ValueError("Faltantes incoherentes")
        cola.append(dict(instrumento=k[0], episodio=k[1], id=k[2], proyeccion=k[3],
                         fecha=fecha, horizonte=5, origen=a["calendario"][0],
                         vence=a["calendario"][-1], base=a["base"],
                         grupo=r["grupo"], ejes=r["ejes"], falta=faltan))
    return dict(fecha=fecha, horizonte=5, cola=cola, procesadas=len(instantes))


def admite_solicitud(consulta, solicitud):
    """Solo pertenencia al cierre. No autoriza, persiste ni comunica nada."""
    if (not isinstance(solicitud, dict) or solicitud.get("fecha") != consulta["fecha"] or
            type(solicitud.get("horizonte")) is not int or
            solicitud["horizonte"] != 5):
        return False
    try:
        k = clave(solicitud)
    except (KeyError, TypeError, ValueError):
        return False
    return any(clave(r) == k for r in consulta["cola"])


def registrar(app, fuente_autorizada):
    """Ruta adicional, sin sustituir la ruta antigua ni sus preferencias."""
    ruta = "/api/demo/trinario/observados/por-plazo"
    if any(getattr(r, "path", None) == ruta for r in app.routes):
        raise ValueError("Ruta ocupada")

    @app.get(ruta, include_in_schema=False)
    def obtener(request: Request, lote=Depends(fuente_autorizada)):
        params = request.query_params
        cabecera = {"Cache-Control": "private, no-store"}
        if (set(params) != {"fecha", "horizonte"} or
                params.getlist("horizonte") != ["5"] or len(params.getlist("fecha")) != 1):
            raise HTTPException(422, "Consulta ambigua o plazo no admitido", headers=cabecera)
        fecha = params["fecha"]
        try:
            if date.fromisoformat(fecha).isoformat() != fecha:
                raise ValueError
        except ValueError:
            raise HTTPException(422, "Fecha inválida", headers=cabecera) from None
        if not isinstance(lote, dict) or lote.get("fecha") != fecha:
            raise HTTPException(404, "Sin lote para esa fecha", headers=cabecera)
        try:
            return JSONResponse(seleccionar(fecha, lote), headers=cabecera)
        except (KeyError, TypeError, ValueError, IndexError, OverflowError):
            raise HTTPException(409, "Lote sin conciliar", headers=cabecera) from None
