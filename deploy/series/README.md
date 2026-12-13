# Velas, datos del catálogo y saturación del 55 %

Reparación aplicada sobre la demo activa (`qte-demo`) el 13/12/2026. Parte de `0bb7edd8`.

## Qué estaba roto

| Síntoma | Causa | Arreglo |
|---|---|---|
| Sin velas | Se habían incrustado a mano en `fichas.json`; el actualizador diario regenera ese archivo y las borraba. El respaldo apuntaba a una base de Windows | `series_ohlc.sqlite` propio, una fila por activo, producido por `velas_catalogo.py` |
| Velas aplastadas al elegir plazo | El gráfico leía `precio_banda` (dólares) como porcentaje | `integrar.py` corrige esas dos lecturas en una copia del recurso principal |
| Catálogo congelado en 8/12 | El worker de ingesta no arranca desde el 9/12 (migración `evol0001` pendiente) y la fecha de todas las fichas es la última del S&P 500 | `ingesta_precios.py` en el actualizador: ingesta directa, sin cola ni migración |
| Todo muestra 55 % | Ver abajo | Tabla con valor original, calibrado y mostrado en cada ficha; la regla de redondeo no se cambió |

## Saturación del 55 % (`auditar_catalogo.py`, datos al 11/12/2026, 552 activos)

| Plazo | Valores distintos: original → calibrado | Rango original | Rango calibrado | En pantalla |
|---|---|---|---|---|
| 5 | 16 → 12 | 46,1–55,5 % | 48,5–52,3 % | 50 %: 524 · 55 %: 28 |
| 10 | 14 → 9 | 46,7–57,1 % | 49,5–52,4 % | 50 %: 361 · 55 %: 191 |
| 20 | 10 → 6 | 45,3–64,6 % | 50,3–53,5 % | 55 %: 552 |
| 63 | 17 → 14 | 41,7–61,3 % | 49,4–57,4 % | 50 %: 30 · 55 %: 492 · 60 %: 30 |

Hay tres capas: el modelo original ya devuelve muy pocos valores distintos; la calibración los acerca a la frecuencia observada; y la
interfaz redondea hacia arriba de 5 en 5 (`Math.ceil(p*100/5)*5`), que convierte 50,3 % en 55 %. El techo de la tabla de calibración no
interviene con estos datos: ningún activo lo alcanza.

## Uso

```
python pruebas.py
python velas_catalogo.py fichas.json series_ohlc.sqlite --motor qte.sqlite3      # ~20 min, en el equipo actualizador
python auditar_catalogo.py APP fichas.json saturacion.csv                         # el CSV no se sube al repositorio
python integrar.py PAQUETE_demo_publica DIST            # idempotente; luego reiniciar qte-demo
python integrar.py PAQUETE_demo_publica DIST --revertir
```

`velas_catalogo.py` y `../braintechart-v12834/motor/motor_v12834.py` corren después de cada actualización diaria. Una descarga fallida conserva la
última historia válida. Las fechas salen siempre del proveedor (Yahoo Finance; Coinbase y Kraken en cripto). La redistribución pública de datos
de Yahoo Finance no está confirmada: corresponde al titular revisarla.
