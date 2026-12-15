"""Dashboard trinario V150 (instancia AISLADA). Rutas:
GET  /trinario                         pagina (sin JS en linea; CSP script-src 'self')
GET  /api/demo/trinario/vigentes       conciliacion a 5 sesiones del motor vigente (contrato real del catalogo)
GET  /api/demo/trinario/historico      resultados historicos V150 (privados, con sesion)
GET  /api/demo/trinario/observados     cola Observados: las solicitudes de clientes suben la prioridad de calculo
POST /api/demo/trinario/observar       {id, modo: seguir | solo final | silencio}  (nunca cambia el pronostico)"""
from __future__ import annotations
import json, sqlite3, threading, time
from pathlib import Path
from fastapi import Request
from fastapi.responses import FileResponse
from . import trinario_nucleo as N

MODOS = ("seguir", "solo final", "silencio")


class Vigentes:
    def __init__(self, ctx):
        self.ctx = ctx; self._clave = None; self._res = None; self._lock = threading.Lock(); self._calc = False

    def _calcular(self, d):
        from . import contrato as C
        tablas = {h: C.tabla(d, h, "sube") for h in C.HORIZONTES}
        cs = []
        for a in d["activos"]:
            try:
                cs.append(C.contrato(d, a, tablas))
            except Exception:  # noqa: BLE001
                cs.append({"id": a.get("id"), "decisiones": {}, "horizontes": {}})
        r = N.conciliar(cs, d.get("fecha_datos"))
        r["generado_catalogo"] = d.get("generado_utc"); r["calculado_utc"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        return r

    def leer(self):
        d = self.ctx.fichas._cargar()
        with self._lock:
            if self._clave is d and self._res is not None:
                return self._res
        r = self._calcular(d)
        with self._lock:
            self._clave, self._res = d, r
        return r


def registrar(app, ctx) -> None:
    dist = Path(__import__("os").environ.get("QTE_DEMO_DIST", "")).resolve()
    hist_p = ctx.datos_dir / "trinario_historico.json"
    db = ctx.datos_dir / "trinario_observados.sqlite3"
    con = sqlite3.connect(db, check_same_thread=False); lock = threading.Lock()
    con.execute("create table if not exists pref(usuario text, id text, modo text, ts text, primary key(usuario,id))")
    con.execute("create table if not exists historial(n integer primary key autoincrement, usuario text, id text, modo text, ts text)")
    con.commit()
    vig = Vigentes(ctx)
    threading.Thread(target=lambda: _quieto(vig.leer), daemon=True).start()

    @app.get("/trinario", include_in_schema=False)
    async def pagina():
        return FileResponse(dist / "trinario.html", media_type="text/html; charset=utf-8", headers={"Cache-Control": "no-store"})

    @app.get("/api/demo/trinario/vigentes")
    def vigentes():
        return vig.leer()

    @app.get("/api/demo/trinario/historico")
    def historico():
        try:
            return json.loads(hist_p.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return ctx.err(404, "sin_historico")

    @app.get("/api/demo/trinario/observados")
    def observados(request: Request):
        u = request.state.usuario
        with lock:
            interes = dict(con.execute("select id, count(*) from pref where modo != 'silencio' group by id").fetchall())
            mias = dict(con.execute("select id, modo from pref where usuario=?", (u,)).fetchall())
            hist = [dict(zip(("id", "modo", "ts"), r)) for r in con.execute("select id, modo, ts from historial where usuario=? order by n desc limit 20", (u,))]
        v = vig.leer(); cand = v["alcistas_sobre_azar"]
        cola = sorted(cand, key=lambda f: (-interes.get(f["id"], 0), -((f["p_subir"] or 0) - (f["azar"] or 0)), str(f["simbolo"])))
        return {"cola": [dict(id=f["id"], simbolo=f["simbolo"], nombre=f["nombre"], prioridad=k + 1, solicitudes=interes.get(f["id"], 0),
                              mi_modo=mias.get(f["id"]), falta=["D emitida", "M emitida", "T emitido"]) for k, f in enumerate(cola)],
                "mis_cambios": hist, "nota": "La preferencia cambia prioridad y avisos consentidos, nunca el pronóstico. Silencio = sin avisos."}

    @app.post("/api/demo/trinario/observar")
    async def observar(request: Request):
        try:
            b = await request.json()
        except ValueError:
            return ctx.err(400)
        if not isinstance(b, dict) or b.get("modo") not in MODOS or not isinstance(b.get("id"), str) or len(b["id"]) > 40:
            return ctx.err(400, "datos_invalidos")
        ids = {f["id"] for f in vig.leer()["alcistas_sobre_azar"]}
        if b["id"] not in ids:
            return ctx.err(404, "fuera_de_observados")
        ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()); u = request.state.usuario
        with lock:
            con.execute("insert or replace into pref values(?,?,?,?)", (u, b["id"], b["modo"], ts))
            con.execute("insert into historial(usuario,id,modo,ts) values(?,?,?,?)", (u, b["id"], b["modo"], ts)); con.commit()
        return {"ok": True, "id": b["id"], "modo": b["modo"]}


def _quieto(f):
    try:
        f()
    except Exception:  # noqa: BLE001
        pass
