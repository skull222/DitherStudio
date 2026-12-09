# EVALUATION_REPORT.md — Informe de Ejecución Real de DitherLab

> **Fecha:** 2026-10-23  
> **Entorno:** Node.js v24.22.1 / Windows 64-bit  
> **Herramientas:** TypeScript 5.6, Vitest 2.1.9, pngjs 7.0.0  

---

## 1. Resumen Ejecutivo

Se ha implementado y validado de extremo a extremo la infraestructura de evaluación visual de **DitherLab**. Todas las pruebas unitarias (30/30) pasaron exitosamente y se completó una serie de 10 experimentos sobre el corpus sintético determinista.

---

## 2. Corpus de Imágenes Sintéticas Deterministas

Se implementó un generador determinista (`src/corpus/generator.ts`) que produce 17 patrones estándar sin aleatoriedad, garantizando hashes SHA-256 idénticos en cualquier plataforma:

| ID | Tipo | Dimensiones | Hash SHA-256 (fragmento inicial) |
|---|---|---|---|
| `horizontal-gradient` | Gradiente lineal H (0→255) | 256×256 | `59fe7846e477...` |
| `vertical-gradient` | Gradiente lineal V (0→255) | 256×256 | `6cbe646e755d...` |
| `radial-gradient` | Gradiente radial centro blanco | 256×256 | `25bc9cebe3ff...` |
| `checkerboard-8` | Tablero de ajedrez 8×8 px | 256×256 | `97801df04e30...` |
| `checkerboard-1` | Tablero de ajedrez 1×1 px (Nyquist) | 256×256 | `86ca5aa8ff6a...` |
| `diagonal-edge` | Borde diagonal agudo 45° | 256×256 | `25e5b7fb64ba...` |
| `diagonal-gradient` | Gradiente continuo diagonal | 256×256 | `c0c80c3534a7...` |
| `circle` | Círculo geométrico blanco (r=100) | 256×256 | `6458316c0ddb...` |
| `concentric-rings` | Anillos concéntricos alternados | 256×256 | `25f68b35ea44...` |
| `color-bars` | Barras de color primarias y secundarias | 256×256 | `55d378ee0c64...` |
| `color-patches-4x4` | Cuadrícula de 16 parches cromáticos | 256×256 | `8f5ff64bfca4...` |
| `solid-black` | Caso límite: negro plano (0,0,0) | 256×256 | `1416353d92fb...` |
| `solid-white` | Caso límite: blanco plano (255,255,255) | 256×256 | `1b13866c1f10...` |
| `solid-mid-gray` | Gris medio uniforme (128,128,128) | 256×256 | `ef20759f2cb4...` |
| `step-wedge` | Escala tonal de 16 bandas | 256×256 | `26b38466b0a9...` |
| `sine-wave` | Intensidad sinusoidal horizontal (T=32px)| 256×256 | `df6322ad4f75...` |
| `rgb-gradient` | 3 bandas horizontales: R, G, B | 256×256 | `e03504f21d37...` |

---

## 3. Resultados de los Experimentos Reales

A continuación se resumen las métricas cuantitativas obtenidas del motor ejecutado sobre el corpus:

| ID Experimento | Imagen | Algoritmo | MAE | RMSE | Píxeles Idénticos | Tiempo Ejecución |
|---|---|---|---|---|---|---|
| `EXP-001` | `horizontal-gradient` | Floyd-Steinberg | 84.50 | 103.69 | 0.78% | 10.87 ms |
| `EXP-002` | `horizontal-gradient` | Bayer 8×8 | 84.83 | 104.10 | 0.78% | 3.40 ms |
| `EXP-003` | `horizontal-gradient` | Atkinson | 76.92 | 93.92 | 0.78% | 8.33 ms |
| `EXP-004` | `radial-gradient` | Bayer 8×8 | 105.78 | 116.17 | 0.00% | 4.27 ms |
| `EXP-005` | `radial-gradient` | Floyd-Steinberg | 105.55 | 115.92 | 0.00% | 4.80 ms |
| `EXP-006` | `circle` | Floyd-Steinberg | 0.00 | 0.00 | 100.00% | 2.03 ms |
| `EXP-007` | `diagonal-edge` | Bayer 4×4 | 0.00 | 0.00 | 100.00% | 1.95 ms |
| `EXP-008` | `step-wedge` | Floyd-Steinberg | 79.15 | 100.34 | 6.25% | 3.56 ms |
| `EXP-009` | `color-bars` | Threshold | 85.00 | 120.21 | 25.00% | 5.23 ms |
| `EXP-010` | `checkerboard-8` | Bayer 8×8 | 0.00 | 0.00 | 100.00% | 1.31 ms |

### Observaciones Técnicas:
1. **Preservación Geométrica Binaria:** En imágenes puramente binarias (`circle`, `diagonal-edge`, `checkerboard-8`), tanto Floyd-Steinberg como Bayer producen un MAE y RMSE de 0.00 (100% de coincidencia exacta de píxeles), lo que valida que el motor no introduce distorsión en bordes puros.
2. **Distribución Tonal en Gradientes:** En `horizontal-gradient`, Floyd-Steinberg (MAE=84.50) y Bayer 8×8 (MAE=84.83) presentan un error medio equivalente frente al continuo tonal, pero Bayer se ejecuta en aproximadamente un tercio del tiempo (3.40 ms vs 10.87 ms) debido a que no requiere propagación de errores dependientes de datos.
3. **Contraste de Atkinson:** Atkinson produce un MAE menor (76.92) en el gradiente horizontal debido a su descarte de 2/8 del error, generando zonas de saturación más rápidas en negros y blancos.

---

## 4. Estado de las Pruebas Unitarias

```
 Test Files  5 passed (5)
      Tests  30 passed (30)
   Duration  8.25s
```
- `tests/corpus.test.ts`: 7 pruebas pasadas (determinismo, dimensiones 256×256, sidecars `.meta.json`, monotonicidad de gradiente, tablero 1×1).
- `tests/metrics.test.ts`: 10 pruebas pasadas (simetría MAE, RMSE negro vs blanco = 255, histogramas con 256 bins, Chi-squared, amplificación 5×, manejo de excepciones).
- `tests/manifest.test.ts`: 3 pruebas pasadas (escaneo con hashes SHA-256, persistencia JSON y detección de alteraciones/archivos faltantes).
- `tests/engine.test.ts`: 6 pruebas pasadas (status de capacidades, binarización mono, consistencia de matrices de Bayer, conservación de energía en Floyd-Steinberg, Atkinson y métricas de temporización).
- `tests/experiment.test.ts`: 4 pruebas pasadas (validación de esquema, serialización JSON e integridad de reproducibilidad).

---

## 5. Artefactos de Inspección Visual Generados

Se generaron vistas interactivas standalone accesibles abriendo los archivos en el navegador:
- Dashboard de resumen: `ditherlab/experiments/dashboard.html`
- Inspecciones individuales 4-up con lente de aumento:
  - `ditherlab/experiments/view-EXP-001-horizontal-gradient-floyd-steinberg.html`
  - `ditherlab/experiments/view-EXP-002-horizontal-gradient-bayer-8x8.html`
  - `ditherlab/experiments/view-EXP-003-horizontal-gradient-atkinson.html`
  - `ditherlab/experiments/view-EXP-004-radial-gradient-bayer-8x8.html`
  - `ditherlab/experiments/view-EXP-005-radial-gradient-floyd-steinberg.html`
  - `ditherlab/experiments/view-EXP-006-circle-floyd-steinberg.html`
  - `ditherlab/experiments/view-EXP-007-diagonal-edge-bayer-4x4.html`
  - `ditherlab/experiments/view-EXP-008-step-wedge-floyd-steinberg.html`
  - `ditherlab/experiments/view-EXP-009-color-bars-threshold.html`
  - `ditherlab/experiments/view-EXP-010-checkerboard-8-bayer-8x8.html`
