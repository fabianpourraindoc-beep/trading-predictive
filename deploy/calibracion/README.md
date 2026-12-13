# Probabilidad propia por activo

**Defecto:** una sola tabla de calibración para todo el catálogo, con ~82 % de casos de acciones. Aplastaba a ETF e índices: la demo daba ~52-56 %
cuando en 2006-2025 subieron el 57,9 % (10 sesiones), 60,0 % (20) y 64,7 % (63; IC 90 % 60,2-69,2).

| Grupo | Qué se publica | Evidencia |
|---|---|---|
| ETF e índices | Frecuencia propia 2000-2025 acercada a la del grupo | Mejora de Brier 0,61 / 0,95 / 1,43 % a 5/10/20 (IC > 0). A 63: 1,52 %, IC -0,70 a 3,82, no concluyente; se publica porque el valor anterior queda fuera del IC de la frecuencia |
| Acciones 5/10/20 | Tabla general + corrección por acción | Confirmada en 2021-2025: 0,94 / 0,96 / 0,87 %, IC > 0 |
| Acciones a 63 | Sin cambio | Las que decían 60 % o más subieron el 52 % |
| Bonos, cripto, materias primas, divisas | Sin cambio | Empeoró o no fue concluyente |

Límites: es frecuencia habitual, no señal del día ni ventaja sobre comprar y esperar. En años bajistas falla mucho (2008: 26,5 % a 63; 2022: 43,8 %).
Las diferencias entre un ETF y otro no están demostradas, solo el nivel del grupo. 88 acciones casi sin operaciones quedan con la tabla general.
Las decisiones siguen usando la tabla general y el azar se corrige igual: 0 de 2.176 decisiones por plazo cambiaron.

`medir.py` (elección 2017-2020, confirmación 2021-2025), `ciclo_largo.py`, `construir.py` y `pruebas.py`. Datos hasta agosto de 2025; no lee reservas ni
libros prospectivos. Lo instala `../series/integrar.py`.
