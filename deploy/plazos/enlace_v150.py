"""Enlace de solo lectura para V150. No instalar en el servidor.

python enlace_v150.py CARPETA_V150 SALIDA_NUEVA
Prepara archivos de integración y originales. Nunca escribe en el origen.
Los importes M ya están en puntos porcentuales. Requiere plazos_tp.py.
"""
from collections import Counter
from datetime import date, datetime
import hashlib
import json
from pathlib import Path
from zoneinfo import ZoneInfo

EJES = ("DMT", "DT", "DM", "MT", "D", "M", "T")


def situacion(ejes, calendario, fecha, cruzo=False):
    """Solo admite los compromisos ya conocidos en la fecha consultada."""
    if (len(calendario) < 6 or calendario != sorted(set(calendario))
            or any(date.fromisoformat(d).isoformat() != d for d in calendario)
            or fecha < calendario[0] or date.fromisoformat(fecha).isoformat() != fecha):
        raise ValueError("Calendario incompatible")
    grupo = "".join(k for k in "DMT" if ejes[k] is not None)
    if cruzo:
        return "CRUCE"
    if fecha >= calendario[5]:
        return "VENCIDO"
    t = ejes["T"]
    if t is not None:
        if len(t) != 2 or any(x not in calendario[1:6] for x in t) or t[1] < t[0]:
            raise ValueError("Ventana incompatible")
        if fecha >= t[0]:
            return "VENTANA_INICIADA"
    return grupo or "SIN_EJES"


def distribuir(filas):
    """Filas ya verificadas. Cada ID permanece una vez y conserva el orden TP."""
    grupos = {k: [] for k in EJES}
    pendientes, vistos = [], set()
    estados = Counter()
    for r in filas:
        if not r["id"] or r["id"] in vistos:
            raise ValueError("Identidad ambigua")
        vistos.add(r["id"])
        k = r["grupo"]
        estados[k] += 1
        if k in grupos:
            grupos[k].append(r)
            if k != "DMT":
                pendientes.append(dict(id=r["id"], simbolo=r["simbolo"], nombre=r["nombre"],
                                       falta=[v for v in "DMT" if v not in k], grupo=k))
    return dict(combinaciones_vigentes=grupos, parciales_tp=pendientes, estados_tp=dict(estados))


def conectar(d, contratos, ruta):
    """Corte exacto. No deriva ejes de la distribución condicional."""
    from . import plazos_tp as p
    ruta = Path(ruta)
    fecha = d["fecha_datos"]
    generado = p.fecha_local(d["generado_utc"])
    ahora = datetime.now(ZoneInfo("America/Argentina/Buenos_Aires"))
    if generado > ahora or generado.date() < date.fromisoformat(fecha):
        raise ValueError("Reloj no conciliado")
    if len(contratos) != len(d["activos"]) or not contratos:
        raise ValueError("Catálogo no conciliado")
    ids = [a["id"] for a in d["activos"]]
    if not all(ids) or len(ids) != len(set(ids)) or ids != [c["id"] for c in contratos]:
        raise ValueError("Identidad no conciliada")
    if not ruta.is_file():
        return dict(combinaciones_vigentes=None, parciales_tp=[], estados_tp={},
                    nota_ejes="Sin registro de emisiones. La cobertura de detecciones es desconocida.")
    original = hashlib.sha256(ruta.read_bytes()).hexdigest()
    avisos = p.indice(p.leer_avisos(ruta, d), 5)
    if hashlib.sha256(ruta.read_bytes()).hexdigest() != original:
        raise ValueError("Cambio de registro durante la consulta")
    if not avisos:
        return dict(combinaciones_vigentes=None, parciales_tp=[], estados_tp={},
                    nota_ejes="Sin emisiones documentadas a cinco sesiones en este registro.")
    filas = []
    for a, c in zip(d["activos"], contratos):
        f = avisos.pop(a["id"], None)
        r = p.fila(a, c, 5, f)
        ev = r["emision"]
        if ev:
            if (c["fecha_datos"] != fecha or c["generado_utc"] != d["generado_utc"]
                    or type(f["horizonte"]) is not int or f["estado"] != "abierto"):
                raise ValueError("Emisión de otro lote")
            # Sin cierre posterior certificado no prolongar vigencia entre días.
            grupo = situacion(ev, f["calendario"], ahora.date().isoformat())
            if fecha != ahora.date().isoformat() and grupo in EJES:
                grupo = "REQUIERE_ACTUALIZACION"
            filas.append(dict(id=r["id"], simbolo=r["simbolo"], nombre=r["nombre"],
                              grupo=grupo, accion=r["accion"], episodio=f["episodio"],
                              proyeccion=f["proyeccion"], huella=c["huella"], base=f["base"],
                              moneda=f["unidad"], D=ev["D"], M=ev["M"], T=ev["T"],
                              version=ev["version"], emitido=ev["emitido"], validado=ev["validado"]))
        else:
            filas.append(dict(id=r["id"], grupo=r["falta"] or "SIN_EJES"))
    if avisos:
        raise ValueError("Emisión sin instrumento")
    res = distribuir(filas)
    res["registro_sha256"] = original
    if not any(res["combinaciones_vigentes"].values()):
        res["combinaciones_vigentes"] = None
        res["nota_ejes"] = "Sin detecciones vigentes verificables. Consultá el desglose de cobertura."
        return res
    res["nota_ejes"] = ("Solo compromisos documentados del mismo corte. Las preferencias ordenan "
                        "parciales. Los estados fuera de vigencia y los faltantes se detallan aparte.")
    return res


# Adaptación reversible de la versión revisada. Se rechazan otras revisiones.
ORIGINALES = {
    "app/ext_trinario.py": "997f4f283db2a0faf6a3fe94057a99d0254d136fc1f7f638ed5a3bda587cc1f6",
    "app/trinario_nucleo.py": "a752c8f2c8066bc7817e3cea6d04954ba91b9e565f6dff49cd776db0bfa56d17",
    "dist/assets/trinario.js": "abaa79bdd5e42d30c5322691158647220cf77cc1fd80d33bcd633c8ce91ac1ad",
}
PANEL = """
    var gr = v.combinaciones_vigentes;
    h += '<h3>Detecciones documentadas · cinco sesiones</h3><div class="combos">' + COMBOS.map(function(k){
      return '<div class="combo"><b>'+k+'</b><small>'+NOMBRE[k]+'</small><strong>' +
        (gr ? miles(gr[k].length) : '—') + '</strong></div>';
    }).join('')+'</div>';
    h += '<p class="nota">'+esc(v.nota_ejes)+'</p>';
    if (v.estados_tp) {
      h += '<p class="meta">'+Object.entries(v.estados_tp).filter(function(el){return !COMBOS.includes(el[0]);})
        .map(function(el){return esc(el[0])+' · '+miles(el[1]);}).join(' / ')+'</p>';
    }
    if (gr) {
      COMBOS.forEach(function(k){
        if(!gr[k].length) return;
        h += '<h4>'+k+' · '+NOMBRE[k]+'</h4><div class="grid">'+gr[k].slice(0,10).map(function(e){
          return '<article class="card" style="overflow-wrap:anywhere;min-width:0"><b>'+esc(e.simbolo)+'</b> · '+
            esc(e.moneda)+' '+pp(e.base,4)+'<p>'+esc(e.D || 'Sin dirección')+' · '+
            (e.M ? pp(e.M[0],2)+' a '+pp(e.M[1],2)+' %' : 'Sin magnitud')+' · '+
            (e.T ? fecha(e.T[0])+' a '+fecha(e.T[1]) : 'Sin ventana')+'</p><p>Acción a 5 sesiones · '+
            esc(ACCION[e.accion] || e.accion)+'</p><small>'+ (e.validado?'Validación registrada':'En investigación')+
            ' · '+esc(e.version)+' · '+esc(e.emitido)+' · '+esc(e.proyeccion)+'</small></article>';
        }).join('')+'</div>';
      });
    }
"""


def preparar(origen, destino):
    archivos = {}
    for rel, huella in ORIGINALES.items():
        raw = (origen / rel).read_bytes()
        if hashlib.sha256(raw).hexdigest() != huella:
            raise ValueError("Versión diferente en " + rel)
        archivos[rel] = raw
    core = archivos["app/trinario_nucleo.py"].decode()
    core = core[core.index("from __future__"):]
    core = core.replace("from collections import Counter", "from collections import Counter\nimport math")
    core = core.replace("and x == x", "and math.isfinite(x)")
    core = core.replace("if cid in vistos:\n            dup += 1; continue",
                        "if not cid or cid in vistos:\n            raise ValueError('ID inválido o repetido')")
    core = core.replace("if not d or not h:", "if not d or not h or d.get('horizonte') != 5 or h.get('horizonte') != 5:")
    core = core.replace('vence=sesiones_despues(fecha_datos, 5, feriados)', 'vence=None')
    core = core[:core.index('                combinaciones_vigentes=')] + '                combinaciones_vigentes=None)\n'
    py = archivos["app/ext_trinario.py"].decode()
    py = py.replace('from . import contrato as C', 'from . import contrato as C, enlace_v150')
    py = py.replace('        return r\n\n    def leer', '''        r.update(enlace_v150.conectar(d, cs, self.ctx.datos_dir / "emisiones_tp.json"))
        return r

    def leer''')
    # El registro puede llegar después del catálogo, aun si se reutiliza el objeto.
    py = py[:py.index('        with self._lock:')] + '''        r = self._calcular(d)
        if self.ctx.fichas._cargar() is not d:
            raise ValueError("Cambio de lote")
        return r

''' + py[py.index('def registrar('):]
    py = py.replace('        r = self._calcular(d)', """        try:
            r = self._calcular(d)
        except (KeyError, ValueError, TypeError, OSError, AttributeError) as exc:
            from fastapi import HTTPException
            raise HTTPException(503, "Corte no conciliado") from exc""")
    py = py.replace('["alcistas_sobre_azar"]', '["parciales_tp"]')
    py = py.replace('-((f["p_subir"] or 0) - (f["azar"] or 0)), ', '')
    py = py.replace('falta=["D emitida", "M emitida", "T emitido"]', 'falta=f["falta"]')
    py = py.replace('"nota": "La preferencia cambia prioridad y avisos consentidos, nunca el pronóstico. Silencio = sin avisos."',
                    '"nota": v["nota_ejes"] + " Silencio desactiva avisos personales."')
    js = archivos["dist/assets/trinario.js"].decode()
    js = js[:js.index("    h += '<h3>Siete combinaciones")] + PANEL + js[js.index('    h += "<h3>Estimaciones'):]
    js = js.replace(" (en el orden del producto)", " · escenarios condicionales")
    js = js.replace('fecha(f.vence)', '(f.vence ? fecha(f.vence) : "Sin calendario confirmado")')
    js = js.replace("las solicitudes suben la prioridad de cálculo", "las solicitudes ordenan la vista")
    js = js.replace("Predicciones vigentes · motor actual", "Lectura del catálogo")
    js = js.replace("Hoy no hay estimaciones", "En este catálogo no hay estimaciones")
    nuevos = {"app/ext_trinario.py": py.encode(), "app/trinario_nucleo.py": core.encode(),
              "dist/assets/trinario.js": js.encode(), "app/enlace_v150.py": Path(__file__).read_bytes(),
              "app/plazos_tp.py": Path(__file__).with_name("plazos_tp.py").read_bytes()}
    if any((origen / rel).exists() for rel in nuevos.keys()-archivos.keys()):
        raise ValueError("Ya hay una integración en el destino")
    if hashlib.sha256(nuevos["app/plazos_tp.py"]).hexdigest() != "075680fc87e0cb9c919c59f4809709aab826d5e18af3f4743780efbeb69a10b2":
        raise ValueError("La versión del lector de plazos cambió")
    if destino.resolve().is_relative_to(origen.resolve()):
        raise ValueError("El destino debe estar fuera del origen")
    destino.mkdir(exist_ok=False)
    for carpeta, datos in [("original", archivos), ("cambio", nuevos)]:
        for rel, raw in datos.items():
            if rel.endswith(".py"):
                compile(raw, rel, "exec")
            ruta = destino / carpeta / rel
            ruta.parent.mkdir(exist_ok=True, parents=True)
            ruta.write_bytes(raw)
    info = {"original": ORIGINALES, "cambio": {p: hashlib.sha256(b).hexdigest() for p,b in nuevos.items()},
            "retirar_al_revertir": sorted(nuevos.keys()-archivos.keys())}
    (destino / "reversion.json").write_text(json.dumps(info, indent=2))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origen", type=Path)
    parser.add_argument("destino", type=Path)
    preparar(**vars(parser.parse_args()))
