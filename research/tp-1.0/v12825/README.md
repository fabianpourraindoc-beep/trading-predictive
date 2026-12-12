# Trading Predictive · demo de revisión V128.25

Versión del estudio histórico en d36b191868d3f5a16fd84432b19403257a3a9f29. Se exponen solo agregados. Las señales de cuarta rueda no están habilitadas. El servidor conserva la referencia opcional V128.13 identificada por separado. La cartera de USD 10.000 es virtual, local y sin bróker. La exportación HTML funciona sin conexión con cierres guardados del 11 de diciembre de 2026.

## Instalación de revisión

Usar Node 24. Ejecutar npm test, node export.mjs y node smoke.mjs. npm start inicia el servicio en loopback y PORT define su puerto. El proxy debe retirar el prefijo de la ruta de revisión y preservar la barra final. El archivo Trading-Predictive-V12825.html es la alternativa estática para ese mismo prefijo. No contiene un feed en vivo. No reemplazar el servicio de producción.

Solo en servidor habilitar TWELVE_DATA_API_KEY y TRADING_PUBLIC_FEED=enabled cuando la licencia permita mostrar datos en público. El indicador horario es aproximado y no verifica feriados. El campo network del endpoint api/quotes indica respuesta de proveedor. Si falta, se identifica el respaldo. No exponer variables ni archivos privados. QTE_MODEL_FILE es opcional y solo admite el ajuste de referencia V128.13.

Verificar api/version, estudio y api/quotes en servidor. Verificar la cartera en un perfil de prueba. En el modo estático validar la huella del HTML y las pestañas. La prueba de escritorio y móvil check.cjs requiere Playwright y Chromium, con CHROME apuntando al binario y el servicio iniciado en 18731. Conservar la ruta previa para revertir la revisión. Registrar el commit servido y URL después del despliegue.
