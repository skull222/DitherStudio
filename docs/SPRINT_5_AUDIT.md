# Sprint 5 Audit Report — DitherStudio

**Fecha de Ejecución**: 2026-10-31  
**Protocolo**: Visual Reverse Engineering & Verification Protocol  
**Estado**: Auditoría Completada — Pendiente de Aprobación de Usuario antes de Fase 2

---

## 1. Inventario Exhaustivo de Artefactos

Se inspeccionó la totalidad del repositorio en busca de activos gráficos, de datos, configuración y pruebas. Ningún archivo fue presupuesto.

| Ruta Relativa | Nombre | Tipo de Artefacto | Tamaño | Origen | Estado de Validación |
|---|---|---|---|---|---|
| `ditherlab/corpus/reference/` (17 archivos) | `checkerboard-1.png`, `checkerboard-8.png`, `circle.png`, `color-bars.png`, `color-patches-4x4.png`, `concentric-rings.png`, `diagonal-edge.png`, `diagonal-gradient.png`, `horizontal-gradient.png`, `radial-gradient.png`, `rgb-gradient.png`, `sine-wave.png`, `solid-black.png`, `solid-mid-gray.png`, `solid-white.png`, `step-wedge.png`, `vertical-gradient.png` | Imágenes de Prueba Base (PNG) | 752 B a 37.2 KB | Generador sintético de DitherLab (`corpus/generator.ts`) | **Validado (Interno)** |
| `ditherlab/corpus/reference/` (17 archivos) | `*.meta.json` | Metadatos y Hash SHA-256 | ~260 B - 305 B | Generador de DitherLab | **Validado (Interno)** |
| `ditherlab/corpus/manifest.json` | `manifest.json` | Catálogo central del corpus | 11.2 KB | Generador de DitherLab | **Validado (Interno)** |
| `ditherlab/corpus/generated/` (10 archivos) | `checkerboard-8_bayer-8x8.png`, `circle_floyd-steinberg.png`, `color-bars_threshold.png`, `diagonal-edge_bayer-4x4.png`, `horizontal-gradient_atkinson.png`, `horizontal-gradient_bayer-8x8.png`, `horizontal-gradient_floyd-steinberg.png`, `radial-gradient_bayer-8x8.png`, `radial-gradient_floyd-steinberg.png`, `step-wedge_floyd-steinberg.png` | Resultados procesados | 775 B a 45.2 KB | Algoritmos de DitherLab | **Validado (Interno)** |
| `ditherlab/corpus/diff/` (10 archivos) | `*_diff.png` (correspondientes a cada resultado generado) | Mapas de error diferencial | 753 B a 29.9 KB | Módulo de comparación diferencial de DitherLab | **Validado (Interno)** |
| `ditherlab/experiments/sprint3_validation/` (16 archivos) | `portrait_*`, `radial-gradient_*` | Validaciones visuales Halftone (dot, line, clustered) | 1.1 KB a 36.2 KB | Banco de validación Sprint 3 | **Validado (Interno)** |
| `ditherlab/experiments/sprint3_calibration/` (81 archivos) | Matrices de calibración Halftone | Variaciones de ángulo, frecuencia e intensidad | ~6.7 KB a 20.7 KB | `src/calibration_bench.ts` | **Validado (Interno)** |
| `ditherlab/experiments/sprint3_sampling/` (15 archivos) | Muestreo regional y central | Pruebas de sub-sampling | 755 B a 13.8 KB | `src/compare_sampling.ts` | **Validado (Interno)** |
| `ditherlab/experiments/sprint1_outputs/` (10 archivos) | Escalares y paletas | Pruebas de escalado de celda y GameBoy | 878 B a 85.4 KB | Sprint 1 | **Validado (Interno)** |
| `ditherlab/experiments/sprint2_outputs/` (16 archivos) | Salidas Halftone continuas | Pruebas Sprint 2 | 1.5 KB a 23.5 KB | Sprint 2 | **Validado (Interno)** |
| `output/metrics_summary.csv` | `metrics_summary.csv` | Dataset tabular de métricas | 1.8 KB | `src/compute_sprint_metrics.ts` | **Validado (Generado)** |
| `output/metrics_summary.json` | `metrics_summary.json` | Dataset JSON estructurado de métricas | 4.8 KB | `src/compute_sprint_metrics.ts` | **Validado (Generado)** |
| `ditherlab/rust-engine/benches/dither_benchmarks.rs` | `dither_benchmarks.rs` | Script de microbenchmarking Rust | 3.5 KB | Core nativo | **Validado (Ejecutable)** |
| Referencias externas DitherTone Pro (`REF-01`, `REF-02`, `REF-03`) | N/A | Capturas o exports reales de DitherTone Pro | 0 B | No presentes en el workspace | **Pendiente de referencia externa** |
| Valores previos de densidad "µg/cm²" | N/A | Datos físicos | N/A | Especulativos en borradores previos | **No verificable** |

---

## 2. Corpus de Referencias

Se ha establecido la delimitación estricta entre imágenes sintéticas/internas y referencias de ingeniería inversa:

### 2.1. Referencias Externas Oficiales
- **REF-01: High Density Monochrome**: Objetivo de alta densidad de punto y detalle fino en sombras.
  - *Estado*: **Pendiente de referencia externa**. Aún no se ha importado el archivo de captura real de DitherTone Pro.
- **REF-02: Retro Multicolor**: Objetivo de paleta cuantizada y patrones ordenados retro.
  - *Estado*: **Pendiente de referencia externa**. Aún no se ha importado el archivo de captura real de DitherTone Pro.
- **REF-03: Golden Tonal**: Objetivo de mapeo tonal continuo y gradación metálica/cálida.
  - *Estado*: **Pendiente de referencia externa**. Aún no se ha importado el archivo de captura real de DitherTone Pro.

### 2.2. Corpus Sintético Interno
- Se conservan sin modificación los 17 patrones deterministas en `ditherlab/corpus/reference/` y sus metadatos SHA-256 en `manifest.json`.

---

## 3. Automatización de Métricas

Se ha implementado el script reproducible [`ditherlab/src/compute_sprint_metrics.ts`](../ditherlab/src/compute_sprint_metrics.ts), el cual calcula y exporta a [`output/metrics_summary.csv`](../output/metrics_summary.csv) y [`output/metrics_summary.json`](../output/metrics_summary.json):
1. **MAE (Mean Absolute Error)**: Global y porcentual (normalizado respecto a 255).
2. **RMSE (Root Mean Square Error)**: Global y porcentual.
3. **SSIM Estimado**: Índice de similitud estructural sobre el canal de luminancia.
4. **Densidad de Tinta (% Cobertura)**: Porcentaje real de píxeles activos/oscuros.
5. **Entropía de Distribución Espacial**: Medición de dispersión y uniformidad de cúmulos de puntos en bloques de 8x8.

### Resumen de Métricas Calculadas sobre el Corpus

| ID Experimento | Referencia | Algoritmo | MAE (%) | RMSE (%) | SSIM Est. | Densidad Tinta (%) | Entropía Espacial |
|---|---|---|---|---|---|---|---|
| `CORPUS-checkerboard-8-bayer-8x8` | `checkerboard-8.png` | `bayer-8x8` | 0.00 % | 0.00 % | 1.0000 | 50.00 % | 1.0000 |
| `CORPUS-circle-floyd-steinberg` | `circle.png` | `floyd-steinberg` | 0.00 % | 0.00 % | 1.0000 | 52.04 % | 1.3357 |
| `CORPUS-color-bars-threshold` | `color-bars.png` | `threshold` | 33.33 % | 47.14 % | 0.8118 | 50.00 % | 1.0000 |
| `CORPUS-diagonal-edge-bayer-4x4` | `diagonal-edge.png` | `bayer-4x4` | 0.00 % | 0.00 % | 1.0000 | 49.80 % | 1.1694 |
| `CORPUS-horizontal-gradient-atkinson` | `horizontal-gradient.png` | `atkinson` | 30.17 % | 36.83 % | 0.5949 | 49.87 % | 3.2110 |
| `CORPUS-horizontal-gradient-bayer-8x8` | `horizontal-gradient.png` | `bayer-8x8` | 33.27 % | 40.82 % | 0.5024 | 50.00 % | 3.2539 |
| `CORPUS-horizontal-gradient-floyd-steinberg` | `horizontal-gradient.png` | `floyd-steinberg` | 33.14 % | 40.66 % | 0.5062 | 49.95 % | 3.3148 |
| `CORPUS-radial-gradient-bayer-8x8` | `radial-gradient.png` | `bayer-8x8` | 41.48 % | 45.56 % | 0.2842 | 54.26 % | 3.0078 |
| `CORPUS-radial-gradient-floyd-steinberg` | `radial-gradient.png` | `floyd-steinberg` | 41.39 % | 45.46 % | 0.2870 | 54.41 % | 3.0191 |
| `CORPUS-step-wedge-floyd-steinberg` | `step-wedge.png` | `floyd-steinberg` | 31.04 % | 39.35 % | 0.5517 | 49.95 % | 3.3089 |

---

## 4. Resultados de la Suite de Pruebas y Compilación

### 4.1. Pruebas Unitarias y de Integración en Vitest
- **Comando**: `npm test` en `ditherlab/`
- **Archivos de prueba**: 10 pasados de 10 (`halftone-dot`, `halftone-line`, `halftone-clustered`, `engine`, `metrics`, `manifest`, `corpus`, `engine-audit`)
- **Total de pruebas**: **81 pasadas de 81 (100 % éxito)**
- **Duración**: 12.58 s

### 4.2. Pruebas del Motor Nativo en Rust
- **Comando**: `cargo test` en `ditherlab/rust-engine/`
- **Módulos evaluados**: `corpus_tests` (12), `halftone_clustered_tests` (6), `halftone_line_tests` (5), `halftone_tests` (7)
- **Total de pruebas**: **30 pasadas de 30 (100 % éxito)**
- **Duración**: 0.82 s

### 4.3. Compilación de Producción de DitherStudio Desktop
- **Comando**: `npm run build` en `dither-desktop/`
- **TypeScript**: Verificación de tipos correcta (`tsc -b` sin errores)
- **Empaquetador**: Rolldown / Vite completado con éxito
  - `dist/index.html` (0.46 kB)
  - `dist/assets/index-xsQjHSs4.js` (315.92 kB)
  - `dist/assets/index-BPx3vZZo.css` (20.76 kB)
  - `dist/assets/worker-C5stMf5z.js` (13.48 kB)

### 4.4. Rendimiento de Microbenchmarking en Rust
- **Comando**: `cargo bench` en `ditherlab/rust-engine/`
- **Resultados de latencia y throughput**:
  - Full HD (1920x1080) Bayer 8x8: **34.139 ms** (60.74 MP/s)
  - Full HD (1920x1080) Floyd-Steinberg: **58.095 ms** (35.69 MP/s)
  - Full HD (1920x1080) Atkinson: **39.775 ms** (52.13 MP/s)
  - Full HD (1920x1080) GameBoy Palette FS: **128.344 ms** (16.16 MP/s)

---

## 5. Hallazgos, Pendientes y Recomendaciones para la Fase 2

### 5.1. Hallazgos de Auditoría
1. **Discrepancia documental previa saneada**: En borradores anteriores del Sprint 5 se listaban densidades en `µg/cm²` y comparaciones atribuidas a DitherTone Pro que no contaban con respaldo de capturas reales ni mediciones físicas. La documentación ha sido corregida y auditada en [`docs/SPRINT_5_REPORT.md`](SPRINT_5_REPORT.md).
2. **Archivos de prueba intactos**: Todos los activos de prueba sintética, implementaciones de Halftone (punto, línea, agrupado), pipelines continuos y pruebas de regresión se encuentran completamente validados y operativos.

### 5.2. Pendientes para el Inicio de la Fase 2
1. **Importación de Referencias Reales**: Importar las capturas de pantalla de la interfaz o resultados de referencia de DitherTone Pro para asociarlas formalmente a `REF-01`, `REF-02` y `REF-03`.
2. **Activación del Laboratorio de Experimentación**: Implementar el panel o script de exploración sistemática de parámetros (DPI, frecuencia, tamaño de punto, ángulo, intensidad, sharpen, noise, denoise, blur, brightness, contrast, tonal mapping) que guarde `(original, procesada, config.json, métricas, id)`.

---
**Conclusión**: El Sprint 5 queda cerrado documental y experimentalmente con rigor metodológico. No se iniciará la Fase 2 hasta contar con la aprobación explícita del usuario.
