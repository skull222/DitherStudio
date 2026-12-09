# DitherStudio — Reporte de Cierre Sprint 1: Estabilidad y Escala de Celda

> **Fecha:** 2026-10-24  
> **Objetivos:** Corrección de defectos arquitectónicos de compilación/exportación/preprocesamiento e implementación de escala de celda determinista (1x a 8x).  
> **Estado:** Completado y verificado al 100%.

---

## 1. Resumen Ejecutivo

En este Sprint 1 se abordaron de raíz los tres defectos identificados en `CURRENT_STATE.md` y se añadió el motor de **Escala de Celda / Dot Pitch**, habilitando tamaños de trama retro y texturas visibles en altas resoluciones sin pérdida de nitidez ni deformación de aspecto.

Todos los cambios fueron verificados mediante:
- **Compilación de producción:** `tsc -b && vite build` ejecutado con éxito sin errores de tipos.
- **Suite de pruebas TypeScript (Vitest):** `55/55` pruebas aprobadas (100% éxito).
- **Suite del motor nativo Rust (`cargo test`):** `12/12` pruebas aprobadas (100% éxito).
- **Validación visual de exportación e importación:** Scripts deterministas sobre corpus sintético y de referencia.

---

## 2. Objetivo A: Corrección de Defectos

### 2.1 Error de Compilación TypeScript en `npm run build`
- **Diagnóstico:** `tsconfig.app.json` incluía el directorio `src` en su totalidad. El archivo `src/tests/engine.test.ts` importaba `vitest`, ausente en las dependencias de `dither-desktop`.
- **Solución implementada:**
  1. En `dither-desktop/tsconfig.app.json`, se añadió `"exclude": ["src/tests"]`, garantizando que ningún archivo de prueba se compile en el bundle de producción de la aplicación.
  2. En `ditherlab/vitest.config.ts`, se incluyó `'../dither-desktop/src/tests/**/*.test.ts'`, de modo que el entorno determinista de testing (`ditherlab`) ejecute todas las pruebas de algoritmos del frontend junto al harness del corpus.
- **Resultado:** Build de producción limpio en 2.24s y suite unificada de 55 pruebas en Vitest.

### 2.2 Fallo de Resolución de Paletas Predefinidas en la Exportación
- **Diagnóstico:** En `dither-desktop/src/state/useDitherProject.ts`, la función `exportImage` pasaba `palette: config.customPalette`. Para paletas predefinidas (como Game Boy DMG-01 o CGA), `customPalette` era `undefined` y `paletteId` era ignorado, degradando el renderizado a escala de grises.
- **Solución implementada:**
  1. Se creó la función centralizada `resolveEffectivePalette(config)` en `dither-desktop/src/engine/palettes.ts`.
  2. Esta función resuelve de manera determinista los colores RGB efectivos: si existe una paleta personalizada (`customPalette`), tiene prioridad; si existe un `paletteId`, resuelve mediante `getPaletteById(paletteId)`.
  3. Se conectó `resolveEffectivePalette` tanto en la ruta de previsualización (`engine-bridge.ts` para Worker y Tauri) como en la exportación de resolución completa (`useDitherProject.ts`).
- **Resultado:** Las imágenes exportadas conservan estrictamente los colores de la paleta seleccionada.

### 2.3 Curvas de Preprocesamiento en la Ruta Rust (Tauri Bridge)
- **Diagnóstico:** Los deslizadores de Brillo, Contraste, Gamma e Inversión no tenían efecto en el motor nativo de escritorio porque el struct `TauriDitherRequest` carecía de los campos de ajuste y el motor Rust procesaba el buffer sin alteración previa.
- **Solución implementada:**
  1. Se implementó el struct `Adjustments` y su método `build_lut()` en `ditherlab/rust-engine/src/color.rs`.
  2. Se añadió el método `ImageBuffer::apply_adjustments` en `ditherlab/rust-engine/src/buffer.rs`.
  3. Se actualizaron `TauriDitherRequest` y `process_tauri_dither` en `tauri_bridge.rs` y `DitherParams` en `lib.rs` para aplicar la tabla LUT a los canales R, G, B antes del tramado, preservando intacto el canal alfa.
  4. Se integró el paso de `adjustments` en la llamada invoke de `engine-bridge.ts`.
- **Resultado:** Paridad de preprocesamiento entre el motor Rust y el Worker de TypeScript con pruebas automatizadas en `corpus_tests.rs`.

---

## 3. Objetivo B: Implementación de Escala de Celda (Dot Pitch)

### 3.1 Cómo encaja en el pipeline
La escala de celda se ubica **inmediatamente después del preprocesamiento tonal y antes del núcleo de cuantización y difusión de error**:

```
[Buffer Original WxH] 
        │
        ▼
[Preprocesamiento: Brillo/Contraste/Gamma/Invert]
        │
        ├──────────────────────────┐ (scale == 1x)
        │ (scale > 1x)             ▼
        ▼                    [Dither 1:1 Nativo]
[Submuestreo en Bloques]           │
  (Box-average SxS a Wsub x Hsub)   │
        │                          │
        ▼                          │
[Núcleo de Tramado en Malla Baja]  │
  (Bayer, Floyd-Steinberg, etc.)   │
        │                          │
        ▼                          │
[Reconstrucción Nearest-Neighbor]   │
  (Bloques nítidos SxS a WxH)      │
        │                          │
        ├──────────────────────────┘
        ▼
[Buffer Tramado Final WxH]
        │
        ▼
[Viewport / Exportación Configurable]
```

### 3.2 Metodología Técnica: Submuestreo por Bloques + Reconstrucción Nearest-Neighbor
- **Técnica:** Bloques espaciales con box-averaging y reconstrucción de vecino más cercano (*nearest-neighbor replication*).
- **Justificación:**
  1. **Compatibilidad universal:** Funciona de forma idéntica sobre algoritmos ordenados (Bayer 2x2, 4x4, 8x8, 16x16), difusión de error estocástica/recursiva (Floyd–Steinberg, Atkinson) y binarización directa (Threshold).
  2. **Píxeles nítidos sin interpolación:** Al asignar directamente el valor cuantizado al bloque de $S \times S$ píxeles, se eliminan el desenfoque bilineal y los artefactos de anti-aliasing no deseados.
  3. **Estabilidad dimensional estricta:** La imagen resultante mantiene con exactitud los píxeles $(W, H)$ solicitados, preservando la relación de aspecto sin importar si el lienzo es rectangular, panorámico o no divisible exactamente entre $S$ (mediante recorte por cota `min`).
  4. **Compatibilidad 1x:** Cuando $S = 1$, la ruta de submuestreo se omite por completo, ejecutando el algoritmo a nivel de píxel físico con un coste adicional de 0 ciclos.

### 3.3 Módulos Modificados
- `dither-desktop/src/types/index.ts`: Añadido `patternScale?: number` (factores 1, 2, 3, 4, 6, 8) a `DitherConfig`.
- `dither-desktop/src/engine/dither-algorithms.ts`: Implementado el submuestreo por promediado de bloque y el reescalado nítido en `processDither`.
- `dither-desktop/src/engine/worker.ts`: Transferencia de `patternScale` a través de los buffers del Worker.
- `dither-desktop/src/engine/engine-bridge.ts`: Propagación de `patternScale` a Web Worker y comandos Tauri nativos.
- `dither-desktop/src/state/useDitherProject.ts`: Inicialización en `DEFAULT_CONFIG` y soporte completo en el exportador a máxima resolución.
- `dither-desktop/src/components/Sidebar.tsx`: Control visual interactivo con selectores de píldora para `1x, 2x, 3x, 4x, 6x, 8x`.
- `ditherlab/rust-engine/src/color.rs`: Struct `Adjustments` con LUT 8-bit determinista.
- `ditherlab/rust-engine/src/buffer.rs`: Métodos `apply_adjustments`, `downsample_box` y `upscale_nearest`.
- `ditherlab/rust-engine/src/tauri_bridge.rs` y `lib.rs`: Soporte de `pattern_scale` y `adjustments` en Rust nativo.

---

## 4. Objetivo C: Validación Cuantitativa y Comparativa

### 4.1 Resultados de las Pruebas Automatizadas

| Suite de Pruebas | Entorno | Total Pruebas | Resultado |
|---|---|---|---|
| Algoritmos y Contratos Frontend | Vitest (`ditherlab`) | 13 | 13 / 13 pasadas |
| Auditoría Numérica y Regresión Sprint 1 | Vitest (`ditherlab`) | 12 | 12 / 12 pasadas |
| Métricas Estadísticas (MAE, RMSE, Chi²) | Vitest (`ditherlab`) | 10 | 10 / 10 pasadas |
| Integridad de Corpus y Manifiestos SHA-256 | Vitest (`ditherlab`) | 10 | 10 / 10 pasadas |
| Experimentos y Puente Rust | Vitest (`ditherlab`) | 10 | 10 / 10 pasadas |
| **Total Vitest** | **Node.js v24.22.1** | **55** | **55 / 55 (100%)** |
| Corpus y Algoritmos Rust Engine | Cargo test (`dither_engine`) | 10 | 10 / 10 pasadas |
| Ajustes Preprocesamiento Rust | Cargo test (`dither_engine`) | 1 | 1 / 1 pasada |
| Escala de Celda 1x-8x Rust | Cargo test (`dither_engine`) | 1 | 1 / 1 pasada |
| **Total Cargo** | **rustc 1.99.1 (MSVC)** | **12** | **12 / 12 (100%)** |
| Compilación de Producción | Vite 8.3.5 / TSC | N/A | **Éxito (0 errores)** |

### 4.2 Comparativa de Escala de Celda sobre la misma imagen (`radial-gradient.png`, 256×256)

Ejecutado sobre gradiente radial con algoritmo **Bayer 8×8**:

| Factor | Dimensiones Salida | Tamaño Bloque Espacial | Tamaño Archivo Exportado (PNG) | Comportamiento Visual |
|---|---|---|---|---|
| **1x** | 256×256 px | 1×1 px físico | 42.7 KB | Microtrama estándar a nivel de píxel de pantalla. |
| **2x** | 256×256 px | 2×2 px idénticos | 17.8 KB | Trama gráfica retro visible estilo pantalla VGA/Game Boy. |
| **4x** | 256×256 px | 4×4 px idénticos | 5.6 KB | Puntos prominentes estilo impresión serigráfica gruesa. |
| **8x** | 256×256 px | 8×8 px idénticos | 2.3 KB | Estilo póster macro-pixelado sin pérdida de nitidez en bordes. |

Archivos generados verificados en `ditherlab/experiments/sprint1_outputs/`:
- `radial_scale_1x.png`
- `radial_scale_2x.png`
- `radial_scale_4x.png`
- `radial_scale_8x.png`
- `radial_palette_gameboy_1x.png` (verificación de paleta Game Boy)
- `radial_mono_fs_1x.png` (verificación monocromo 1-bit Floyd-Steinberg)
- `diagonal_atkinson_1x.png` a `8x.png` (verificación de bordes diagonales)

---

## 5. Conclusiones y Próximos Pasos (Sprint 2)

Con este sprint, la arquitectura de DitherStudio queda completamente estabilizada, libre de errores de compilación y de exportación cromática, y dotada de un control de escala de trama pixel-perfect.

El proyecto está preparado para la **Fase 3 / Sprint 2**, enfocado en:
1. El motor de semitonos (*Halftone Engine: Dot, Line, Clustered Dot* con ángulos de 0°, 45°, 22.5°).
2. Simulación analógica de impresión (*Ink Bleed* y *Rounding*).
3. Modo RGB multicanal directo.
