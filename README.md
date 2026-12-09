# Trading Predictive — Producto

**Trading Predictive es un PRODUCTO** construido sobre el **motor QTE** (la ingeniería
reutilizable). Este repo NO contiene el motor: lo consume/referencia.

## Separación motor ↔ producto
- **Motor (ingeniería reutilizable):** repo `QTE_PROJECT` (`backend/qte`, incluido
  `eventmatrix`). Es la ingeniería que se reutiliza en otros mercados verticales.
  Rama reconciliada y publicada en `5dd2e32`.
- **Producto (este repo):** la capa específica de Trading Predictive — configuración
  del producto, fichas propias (MERVAL/CRV/fondos), frontend/deploy del producto y
  la referencia al motor como dependencia.

## Cómo referenciar el motor
- Ruta local (Windows): `C:\Users\fabia\Desktop\TRADING PREDICTIVE\QTE_CLAUDE_CODE_MASTER\QTE_PROJECT`
- Módulo motor de eventos: `backend/qte/eventmatrix`

## Contrato de salida
Cada ficha emitida por este producto declara: **versión de motor + commit + regla +
corte temporal + fuentes + ID de caso + "qué NO se hizo y por qué"**.
Sin % inventado: se abstiene cuando no hay evidencia. No usa fuentes privadas
(política permanente del dueño).

## Estado actual
- Corte en el estado actual (decisión del dueño): sin reescribir historia; el motor
  queda intacto en su repo y este producto lo referencia.

## Instrucción del ecosistema (FLUJO DE MEJORA)
La mejora del motor **se hace y se prueba aquí (Trading Predictive)**. Si es mejor que la
versión anterior, se **registra** y se **modifica el motor QTE**; luego **QTE baja las
mejoras a Cereales y Lithium**. Ver instrucción canónica:
`QTE_PROJECT/docs/INSTRUCCION_MOTOR_Y_VERTICALES.md`.

Modo Beta 1.0 - No calibrado.