# Trading Predictive · Estudio QTE V128.34

Destino exclusivo: https://trading.braintechart.com/, sobre la SPA original de `qte-demo.service` (release en `/opt/qte/current`). No usar con el simulador temporal de tres ETF. [Resultados del motor](https://github.com/fabianpourraindoc-beep/qte-predictive-intelligence/blob/35ff95385d036c52983c474239249fb35b92d53f/research/V128-34-RUEDAS.md).

## Qué agrega

* Un acceso "Estudio QTE V128.34" en el menú, debajo de Evidencia para inversores.
* Una tarjeta en Inicio que lleva al estudio.
* Una tarjeta dentro de Evidencia, con el total y cada activo: cifras, ocho ruedas, contrafórmulas y etapas de un episodio.
* Una tarjeta en las fichas de GLD, SPY y TLT. En Pro se abre con las ruedas a la vista; en Amateur, plegada.

Sólo agregados históricos congelados. No llama a la API ni cambia M124, fichas, precios, sesiones, órdenes o cartera. Español e inglés, como el resto de la demo.

## Uso

Con Node disponible: `python3 prueba.py`. Si se copia `research/resumen34.json` en esta carpeta, también contrasta las ruedas 5 a 8 con el motor.

`python3 instalar.py "$DIST"` instala o actualiza. `python3 instalar.py "$DIST" --revertir` devuelve la página original exacta. Correr en el servidor como usuario `qte`. No requiere reiniciar el servicio. Un release completo nuevo trae su propio `dist`: hay que volver a instalar después.

## Despliegue automático

`.github/workflows/braintechart-deploy.yml` prueba y publica `estudio.js` con una clave que en el servidor sólo puede ejecutar `estado`, `desplegar` y `revertir`. Queda activo cuando el propietario corre una vez `servidor/activar.sh`, que crea la clave, la limita y carga `TRADING_SSH_USER`, `TRADING_SSH_KEY` y `TRADING_KNOWN_HOSTS`. El flujo por cambios se dispara desde `main`.

## Cálculo actual (`motor/`)

`motor_v12834.py` calcula V128.34 con los cierres del día como motor experimental paralelo y deja `v12834_vivo.json` para `/api/demo/v12834`.
Reproduce el estudio (293 episodios; rondas 1 a 3: 112/174, 26/40, 8/19) con parámetros congelados en 2012-2024: no entrena ni puntúa 2025 en adelante.
Aplica solo si GLD, SPY o TLT se mueve 2 % o más; si no, informa que no aplica. Las rondas 4 a 8 no están activas y la 3 se calcula pero no se
emite, porque su historial no supera la mitad. Cada consulta vigente se anota antes de conocer el resultado.
