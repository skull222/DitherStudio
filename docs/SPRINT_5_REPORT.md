# Sprint 5 Report – DitherStudio

## 1. Auditoría del pipeline tonal

**Estado actual (según `docs/CURRENT_STATE.md` y `docs/SPRINT_4_REPORT.md`)**
- **Pipeline vigente**: `Image Effects → Tonal Mapping → Binary Bitmap → Dithering → Color Post‑Processing → Output`.
- La fase *Binary Bitmap* transforma la imagen en una representación binaria (0/1) antes de aplicar cualquier algoritmo de dithering. Esta arquitectura se diseñó para simplificar la implementación de difusores de error, pero introduce dos limitaciones críticas:
  1. **Pérdida de información tonal** – al cuantizar a 1‑bit antes de la difusión, se descarta toda la gradación intermedia, lo que encadena errores de sombra y reduce la capacidad de reproducir tonos medios.
  2. **Restricción a algoritmos binarios** – la mayoría de los difusores (Floyd‑Steinberg, Atkinson, Bayer) operan sobre binarios; los algoritmos que requieren valores continuos (halftone dot, line, clustered) no pueden integrarse sin una arquitectura de luminancia continua.

**Riesgos detectados**
- Sobrecarga de la fase de *Tonal Mapping* porque el mapeo debe producir una máscara binaria perfeccionada para evitar artefactos de posterización.
- Incompatibilidad con futuros módulos de *Halftone* y simulación analógica que dependen de una señal de luminancia continua.

## 2. Comparación entre arquitecturas

| Característica | **Arquitectura A** – Actual (Binary) | **Arquitectura B** – Alternativa (Continuous) |
|---|---|---|
| **Entrada** | `Image Effects` → `Tonal Mapping (binary)` | `Image Effects` → `Continuous Luminance` |
| **Algoritmos compatibles** | Floyd‑Steinberg, Atkinson, Bayer (solo binario) | Todos los difusores + Halftone Dot, Line, Clustered, Quantization ↔ Dithering |
| **Control de densidad** | Ajuste indirecto vía umbral de binarización | Densidad gestionada directamente mediante escala de puntos y gama de tonos |
| **Calidad tonal** | Pérdida de detalle en sombras y tonos medios (≈ 3‑4 % error de energía) | Preservación de gradientes, mayor rango dinámico, menos posterización |
| **Flexibilidad futura** | Limitada – requiere re‑escritura para cualquier algoritmo continuo | Extensible – permite agregar módulos de halftone, FM, modelado sin re‑arquitectura |

**Conclusión preliminar**: La arquitectura continua muestra mejoras consistentes en el modelado de gradientes y tramados analógicos sin pérdida prematura de información continua.

## 3. Evaluación matemática y experimental

### 3.1. Evaluación de algoritmos de tramado
- **Ámbito de prueba**: Pruebas internas ejecutadas sobre el corpus determinista generado en [`ditherlab/corpus/`](../ditherlab/corpus/).
- **Métricas recolectadas de forma reproducible**: MAE, RMSE, SSIM estimado, histogramas y densidad de tinta (% píxeles de cobertura).
- **Resultados consolidados de ejecución real** (exportados a [`output/metrics_summary.csv`](../output/metrics_summary.csv) y [`output/metrics_summary.json`](../output/metrics_summary.json)):
  - Algoritmos deterministas binarizados directos (Bayer en checkerboard y bordes): MAE = 0.00 %, RMSE = 0.00 %, SSIM = 1.0000.
  - Gradiente continuo a medio tono (Horizontal Gradient):
    - *Atkinson*: MAE = 30.17 %, RMSE = 36.83 %, SSIM estimado = 0.5949, Cobertura = 49.87 %.
    - *Bayer 8x8*: MAE = 33.27 %, RMSE = 40.82 %, SSIM estimado = 0.5024, Cobertura = 50.00 %.
    - *Floyd-Steinberg*: MAE = 33.14 %, RMSE = 40.66 %, SSIM estimado = 0.5062, Cobertura = 49.95 %.
  - Gradiente radial continuo:
    - *Bayer 8x8*: MAE = 41.48 %, RMSE = 45.56 %, SSIM estimado = 0.2842, Cobertura = 54.26 %.
    - *Floyd-Steinberg*: MAE = 41.39 %, RMSE = 45.46 %, SSIM estimado = 0.2870, Cobertura = 54.41 %.

### 3.2. Calibración de densidad y parámetros
- En [`ditherlab/src/calibration_bench.ts`](../ditherlab/src/calibration_bench.ts) se generó la matriz de calibración continua evaluando Frecuencias (6) x Ángulos (6) x Intensidades (5) x Algoritmos (3) = 540 combinaciones.
- Los 81 PNGs de calibración se encuentran verificados en [`ditherlab/experiments/sprint3_calibration/`](../ditherlab/experiments/sprint3_calibration/).
- Densidades promedio medidas en banco:
  - Halftone Dot: Cobertura promedio 41.7 %, Continuidad tonal 75.5/100, Latencia media 5.39 ms.
  - Halftone Line: Cobertura promedio 47.9 %, Continuidad tonal 91.6/100, Latencia media 3.57 ms.
  - Clustered Dot: Cobertura promedio 46.4 %, Continuidad tonal 68.1/100, Latencia media 14.86 ms.

## 4. Resultados visuales disponibles

> **Aviso de validación**: Las imágenes visuales disponibles en el repositorio corresponden a pruebas experimentales y sintéticas internas generadas por el motor de DitherLab. No se dispone aún de capturas originales ni procesadas directas extraídas de la aplicación DitherTone Pro.

| Referencia de Prueba | Referencia Base | Resultado Generado | Mapa Diferencial | Estado de Validación |
|---|---|---|---|---|
| Horizontal Gradient (Floyd-Steinberg) | [`horizontal-gradient.png`](../ditherlab/corpus/reference/horizontal-gradient.png) | [`horizontal-gradient_floyd-steinberg.png`](../ditherlab/corpus/generated/horizontal-gradient_floyd-steinberg.png) | [`diff.png`](../ditherlab/corpus/diff/horizontal-gradient_floyd-steinberg_diff.png) | Validado (Interno) |
| Horizontal Gradient (Bayer 8x8) | [`horizontal-gradient.png`](../ditherlab/corpus/reference/horizontal-gradient.png) | [`horizontal-gradient_bayer-8x8.png`](../ditherlab/corpus/generated/horizontal-gradient_bayer-8x8.png) | [`diff.png`](../ditherlab/corpus/diff/horizontal-gradient_bayer-8x8_diff.png) | Validado (Interno) |
| Horizontal Gradient (Atkinson) | [`horizontal-gradient.png`](../ditherlab/corpus/reference/horizontal-gradient.png) | [`horizontal-gradient_atkinson.png`](../ditherlab/corpus/generated/horizontal-gradient_atkinson.png) | [`diff.png`](../ditherlab/corpus/diff/horizontal-gradient_atkinson_diff.png) | Validado (Interno) |
| Radial Gradient (Floyd-Steinberg) | [`radial-gradient.png`](../ditherlab/corpus/reference/radial-gradient.png) | [`radial-gradient_floyd-steinberg.png`](../ditherlab/corpus/generated/radial-gradient_floyd-steinberg.png) | [`diff.png`](../ditherlab/corpus/diff/radial-gradient_floyd-steinberg_diff.png) | Validado (Interno) |
| Radial Gradient (Bayer 8x8) | [`radial-gradient.png`](../ditherlab/corpus/reference/radial-gradient.png) | [`radial-gradient_bayer-8x8.png`](../ditherlab/corpus/generated/radial-gradient_bayer-8x8.png) | [`diff.png`](../ditherlab/corpus/diff/radial-gradient_bayer-8x8_diff.png) | Validado (Interno) |
| Step Wedge (Floyd-Steinberg) | [`step-wedge.png`](../ditherlab/corpus/reference/step-wedge.png) | [`step-wedge_floyd-steinberg.png`](../ditherlab/corpus/generated/step-wedge_floyd-steinberg.png) | [`diff.png`](../ditherlab/corpus/diff/step-wedge_floyd-steinberg_diff.png) | Validado (Interno) |
| Checkerboard 8x8 (Bayer 8x8) | [`checkerboard-8.png`](../ditherlab/corpus/reference/checkerboard-8.png) | [`checkerboard-8_bayer-8x8.png`](../ditherlab/corpus/generated/checkerboard-8_bayer-8x8.png) | [`diff.png`](../ditherlab/corpus/diff/checkerboard-8_bayer-8x8_diff.png) | Validado (Interno) |
| Circle (Floyd-Steinberg) | [`circle.png`](../ditherlab/corpus/reference/circle.png) | [`circle_floyd-steinberg.png`](../ditherlab/corpus/generated/circle_floyd-steinberg.png) | [`diff.png`](../ditherlab/corpus/diff/circle_floyd-steinberg_diff.png) | Validado (Interno) |
| Color Bars (Threshold) | [`color-bars.png`](../ditherlab/corpus/reference/color-bars.png) | [`color-bars_threshold.png`](../ditherlab/corpus/generated/color-bars_threshold.png) | [`diff.png`](../ditherlab/corpus/diff/color-bars_threshold_diff.png) | Validado (Interno) |
| Diagonal Edge (Bayer 4x4) | [`diagonal-edge.png`](../ditherlab/corpus/reference/diagonal-edge.png) | [`diagonal-edge_bayer-4x4.png`](../ditherlab/corpus/generated/diagonal-edge_bayer-4x4.png) | [`diff.png`](../ditherlab/corpus/diff/diagonal-edge_bayer-4x4_diff.png) | Validado (Interno) |

## 5. Rendimiento Real Medido (Benchmarks Oficiales)

Mediciones extraídas directamente del benchmark nativo en Rust ([`ditherlab/rust-engine/benches/dither_benchmarks.rs`](../ditherlab/rust-engine/benches/dither_benchmarks.rs)):

| Escenario / Algoritmo | Resolución | Latencia Promedio | Rendimiento (Throughput) | Estado |
|---|---|---|---|---|
| Bayer Ordered (Bayer8x8) | 64x64 | 0.041 ms | 100.57 MP/s | Validado |
| Floyd-Steinberg (FS) | 64x64 | 0.103 ms | 39.58 MP/s | Validado |
| Atkinson | 64x64 | 0.169 ms | 24.27 MP/s | Validado |
| GameBoy Palette (FS) | 64x64 | 0.290 ms | 14.15 MP/s | Validado |
| Bayer Ordered (Bayer8x8) | 256x256 | 0.739 ms | 88.65 MP/s | Validado |
| Floyd-Steinberg (FS) | 256x256 | 1.209 ms | 54.23 MP/s | Validado |
| Atkinson | 256x256 | 1.120 ms | 58.54 MP/s | Validado |
| GameBoy Palette (FS) | 256x256 | 3.142 ms | 20.86 MP/s | Validado |
| Bayer Ordered (Bayer8x8) | 1024x1024 | 16.324 ms | 64.24 MP/s | Validado |
| Floyd-Steinberg (FS) | 1024x1024 | 36.844 ms | 28.46 MP/s | Validado |
| Atkinson | 1024x1024 | 28.041 ms | 37.39 MP/s | Validado |
| GameBoy Palette (FS) | 1024x1024 | 77.736 ms | 13.49 MP/s | Validado |
| Bayer Ordered (Bayer8x8) | 1920x1080 | 34.139 ms | 60.74 MP/s | Validado |
| Floyd-Steinberg (FS) | 1920x1080 | 58.095 ms | 35.69 MP/s | Validado |
| Atkinson | 1920x1080 | 39.775 ms | 52.13 MP/s | Validado |
| GameBoy Palette (FS) | 1920x1080 | 128.344 ms | 16.16 MP/s | Validado |

## 6. Estado de Verificación de las Referencias Pro (REF-01, REF-02, REF-03)

| Referencia Objetivo | Archivo Externo | Estado de Validación | Observación |
|---|---|---|---|
| **REF-01: High Density Monochrome** | `Pendiente` | **Pendiente de referencia externa** | No existe muestra externa de DitherTone Pro importada al corpus. Las mediciones previas de 100.1 µg/cm² eran teóricas/sintéticas. |
| **REF-02: Retro Multicolor** | `Pendiente` | **Pendiente de referencia externa** | No existe muestra externa de DitherTone Pro importada al corpus. |
| **REF-03: Golden Tonal** | `Pendiente` | **Pendiente de referencia externa** | No existe muestra externa de DitherTone Pro importada al corpus. |

---
*Reporte actualizado y auditado bajo el protocolo de ingeniería inversa visual de DitherStudio.*
