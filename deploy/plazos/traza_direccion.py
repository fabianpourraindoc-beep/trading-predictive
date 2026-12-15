"""Solo diagnóstico de procedencia, sin selección ni sustitución de ejes."""
if __package__:
    from .observados_plazo import diferencias
else:
    from observados_plazo import diferencias


def procedencia(candidata, voto, registrada):
    """Distingue candidatura, decisión de la rama y valor transportado.
    None indica dato ausente. Cero es un código explícito del productor.
    La coincidencia de signos no acredita la genealogía de la señal.
    """
    for d in (candidata, voto, registrada):
        if d is not None and (type(d) is not int or d not in (-1, 0, 1)):
            raise ValueError("Signo inválido")
    if candidata is None or voto is None:
        estado = "sin_registro"
    elif candidata == voto:
        estado = "coinciden" if voto else "ambos_cero"
    elif not voto:
        estado = "solo_candidata"
    elif not candidata:
        estado = "solo_voto"
    else:
        estado = "opuestos"
    return dict(comparacion=estado,
                conserva_candidata=None if registrada is None or candidata is None
                else registrada == candidata,
                conserva_voto=None if registrada is None or voto is None
                else registrada == voto)


def contrastar(origen, fuente):
    """Recibe anclas verificadas con identificadores canónicos de objetivo.
    Devuelve diferencias. Nunca convierte la dirección al objetivo receptor.
    """
    motivos = list(diferencias(origen, fuente))
    a, b = (r.get("objetivo") for r in (origen, fuente))
    if not all(isinstance(x, str) and x and x == x.strip() for x in (a, b)):
        motivos.append("objetivo_sin_identificar")
    elif a != b:
        motivos.append("objetivo")
    return motivos
