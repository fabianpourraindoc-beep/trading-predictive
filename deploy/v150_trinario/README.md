# Tablero trinario V150 · Trading Predictive (instancia aislada)

Capa aditiva y reversible sobre la demo vigente. **No modifica el motor ni sus reglas de inversión.**

- `app/trinario_nucleo.py`: conciliación a 5 sesiones. Lee solo `decisiones["5"]` y `horizontes["5"]` del contrato. Nunca sustituye por 20 sesiones ni por la decisión principal. Cuenta faltantes, duplicados, precio atrasado y datos incompletos.
- `app/ext_trinario.py`: rutas `/trinario` y `/api/demo/trinario/{vigentes,historico,observados,observar}`, detrás de la sesión de la demo. Observados guarda preferencias (seguir, solo final, silencio). La preferencia cambia la prioridad de cálculo y los avisos, nunca el pronóstico.
- `dist/`: página sin JavaScript en línea (CSP `script-src 'self'`) y rutas relativas, para funcionar bajo un prefijo.
- `tests/`: 8 pruebas: divergencia 20/5, general sin filtrar, faltantes, duplicados, vencimiento, cero compras, datos incompletos y empate con el azar.

Los datos históricos (`trinario_historico.json`) son investigación privada. No están en este repositorio y se cargan en `datos/` de la instancia aislada.

Publicado en revisión: `https://revision-trading.braintechart.com/v150/trinario`. Caddy usa `handle_path /v150/*` hacia `127.0.0.1:8097`, con el servicio `qte-aislada-v150`. Para revertir, quitar ese `handle` y `systemctl disable --now qte-aislada-v150`.
