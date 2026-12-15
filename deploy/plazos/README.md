# Trading Predictive · consultas por plazo

Corrección de producto para una copia aislada de la aplicación. Mantiene las fórmulas de decisión y el orden del ranking de TP, usando un solo horizonte. La acción general del catálogo se conserva como diagnóstico separado. No guarda claves, precios, catálogos ni señales en Git.

## Primero, conciliar el lote auténtico en privado

Conservar copia de solo lectura de la emisión y versión correspondiente de la aplicación. RAIZ contiene el paquete qte del servidor. FECHA es la fecha de datos en formato ISO. Guardar el resultado en una carpeta privada y nueva fuera de cualquier repositorio. Requiere Python 3.11 o posterior, zonas IANA y las dependencias de la instalación original.

    python corte.py RAIZ ARCHIVO_FECHADO FECHA RESULTADO_PRIVADO --horizonte 5
    python comprobar.py RAIZ ARCHIVO_FECHADO FECHA --h 5

Para sumar el registro original de detecciones, añadir a ambos comandos la opción --emisiones RUTA_REGISTRO. El registro es opcional. Sin él se reconcilian las decisiones y distribuciones, y quedan vacíos los grupos de detecciones. La reconstrucción con archivos no demuestra que el sistema haya emitido antes una alerta. La fecha de modificación de un archivo tampoco acredita la emisión.

El productor autorizado debe entregar emisiones_tp.json en la carpeta privada de datos, fuera del servidor estático, con fecha_datos y generado_utc idénticos al catálogo y una lista emisiones. Cada elemento es una ficha de Trading con su id, horizonte entero, huella del contrato, modelo, origen emision_real y emitido con zona, además de los campos originales de la proyección. Vincular por ID y registro de emisión, nunca por símbolo solamente. No completar sellos ni indicadores de validación manualmente. La huella de contrato es una clave de conciliación y no certifica autoría. La base de tiempo de esta versión es Argentina. Los avisos de otra sesión, contradicciones o registros sin trazabilidad no se publican como nuevas detecciones. Un ID duplicado bloquea la conciliación para evitar elegir arbitrariamente una revisión. Las proyecciones con validado falso se rotulan en investigación y no entran al resumen de subas validadas.

## Generar un cambio reversible

    python instalar.py DIRECTORIO_DEMO_PUBLICA DIRECTORIO_DIST NUEVO_DIRECTORIO

La utilidad no aplica los cambios. Produce aplicar, restaurar y sumas.json. Aborta si no reconoce los puntos de integración. Antes de activar, cotejar los archivos completos, incluidas las adaptaciones locales. Ensayar en una copia sin credenciales productivas, con respaldo consistente y reversible de todos los componentes. Al restaurar, reponer los originales y retirar exclusivamente los dos archivos nuevos del cambio. No es un respaldo integral de servidor.

El panel se monta en el elemento main de Inicio y muestra hasta diez activos por combinación. Usa el punto de lectura autenticado GET /api/demo/detecciones-por-plazo?horizonte=5. Los gráficos leen precios reales del mismo producto hasta la fecha de referencia, sin extrapolación. El nuevo listado separa sin datos, distribución condicional y detección emitida. La consulta de oportunidades preserva su límite de 20 entradas y el buscador mantiene 20 como valor predeterminado por compatibilidad. En consultas explícitas de cinco sesiones ambos usan cinco. La vista histórica de ganancia de corto plazo sigue incluyendo 5 y 10 y no se usa como sustituto.

El resumen fichas conserva hasta tres emisiones alcistas con magnitud aunque el emisor aún no las haya validado. fichas_validadas es el subconjunto con validación del emisor, tomado del ranking completo. Ninguna de las dos listas acredita aciertos antes del vencimiento. La salida local incluye revisar_ids como entrada para seguimiento de parciales. No se activa un servicio por este cambio.

La activación requiere probar en la versión real las rutas, la sesión, el contrato de respuesta de los consumidores, los encabezados de caché, el contenedor de Inicio y los cambios de sesión. El panel no opera, no modifica el registro de aciertos y no altera el motor. Cualquier cambio de recomendación debe ser trazable a la decisión ya calculada para el plazo elegido. Si el registro de emisiones no existe, reparar la persistencia en el productor antes de considerar resuelto el flujo completo.
