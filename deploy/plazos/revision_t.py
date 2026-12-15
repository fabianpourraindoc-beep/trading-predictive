"""Seguimiento de plazos por cierre, sobre anclas y registros ya autenticados.
Los dos índices de cada propuesta se cuentan desde el corte inicial.
Solo lectura. No sustituye el plazo, no toma decisiones ni atribuye aciertos.
"""
if __package__:
    from .observados_plazo import diferencias
else:
    from observados_plazo import diferencias


def _fechas(par, calendario):
    if (not isinstance(par, (list, tuple)) or len(par) != 2
            or any(type(i) is not int for i in par)
            or not 1 <= par[0] <= par[1] <= 5):
        raise ValueError("Plazo sin índices válidos del origen")
    return tuple(calendario[i] for i in par)


def historial_t(origen, cierres):
    """Una fila por cierre consecutivo desde rueda cero. Termina al cruzar o vencer.
    La T de origen se limita a la que ya se comprometió en rueda cero.
    El llamante aporta el cruce acumulado observado, sin consultar el futuro.
    """
    diferencias(origen, origen)
    cal = tuple(origen["calendario"])
    previo = origen["T"]
    fija = None if previo is None else _fechas(previo, cal)
    fuente = None if fija is None else "heredada"
    salida = []
    cerrado = False
    for j, r in enumerate(cierres):
        if (cerrado or j >= len(cal) or r["fecha"] != cal[j]
                or type(r["cruzo"]) is not bool or diferencias(origen, r)):
            raise ValueError("Cierre repetido, incompleto, ajeno o fuera de vigencia")
        if j == 0 and r["cruzo"]:
            raise ValueError("Cruce incompatible con el origen")
        cerrado = r["cruzo"] or j == 5
        propuesta = r["propuesta"]
        if cerrado and propuesta is not None:
            raise ValueError("Propuesta tras cruce o vencimiento")
        ventana = None if propuesta is None else _fechas(propuesta, cal)
        if ventana and ventana[0] <= r["fecha"]:
            raise ValueError("Propuesta retroactiva")
        if cerrado:
            fase = "cruce" if r["cruzo"] else "vencimiento"
        elif fija is None:
            fase = "sin_plazo"
        elif j == 0:
            fase = "simultanea"
        elif r["fecha"] < fija[0]:
            fase = "antes"
        elif r["fecha"] <= fija[1]:
            fase = "dentro"
        else:
            fase = "despues"
        relacion = None
        if ventana and fija:
            if ventana == fija:
                relacion = "identica"
            elif ventana[1] < fija[0] or ventana[0] > fija[1]:
                relacion = "disjunta"
            else:
                relacion = "solapada"
        if ventana and fija is None:
            fija, fuente = ventana, "motor"
        estado = "cerrado" if cerrado else (
            "pendiente" if fija is None else
            "anterior" if r["fecha"] < fija[0] else "iniciada")
        salida.append(dict(episodio=origen["episodio"], rueda=j, fecha=cal[j],
                           fase=fase, relacion=relacion, estado=estado, fuente=fuente,
                           compromiso=fija, propuesta=ventana))
    if not salida:
        raise ValueError("Sin registro de cierres")
    return salida
