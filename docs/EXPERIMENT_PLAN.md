# EXPERIMENT_PLAN.md — Plan de Experimentación para Ingeniería Inversa de Caja Negra

> **Fecha:** 2026-10-23  
> **Objetivo:** Verificar, validar o descartar cada característica de DitherTone Pro mediante experimentos reproducibles sobre imágenes de prueba, sin acceso al código fuente propietario.  
> **Principio:** Implementación independiente de algoritmos públicos + comparación visual/estadística con resultados del producto de referencia (si se dispone de capturas).

---

## 0. Imágenes de Prueba Estandarizadas

Antes de ejecutar cualquier experimento, se necesita un conjunto de imágenes de referencia:

| ID | Imagen | Propósito | Fuente |
|---|---|---|---|
| T1 | Gradiente lineal 0→255 (horizontal) | Verificar transiciones tonales, banding, distribución de puntos | Generada programáticamente |
| T2 | Gradiente radial (centro blanco → borde negro) | Verificar comportamiento en zonas circulares de transición | Generada programáticamente |
| T3 | Fotografía de retrato (Lena o similar libre) | Tono continuo, piel, detalles finos | Dataset estándar de procesamiento de imagen |
| T4 | Ilustración con áreas planas y bordes definidos | Verificar edge preservation y artefactos | Libre de derechos |
| T5 | Patrón de barras de color (color bars) | Verificar cuantización de color y separación | Generada programáticamente |
| T6 | Imagen completamente blanca | Edge case: sin información tonal | Generada |
| T7 | Imagen completamente negra | Edge case: sin información tonal | Generada |
| T8 | Patrón de tablero de ajedrez | Verificar aliasing y respuesta a frecuencias altas | Generada |
| T9 | Zona muerta (50% gris uniforme) | Sensibilidad del algoritmo al punto medio | Generada |

---

## 1. Experimentos por Categoría

### EXP-1: Algoritmos de Error Diffusion

**Objetivo:** Implementar y validar los algoritmos de error diffusion conocidos.

| Sub-exp | Algoritmo | Kernel documentado | Métrica de validación | Estado |
|---|---|---|---|---|
| 1.1 | Floyd-Steinberg | `[- X 7; 3 5 1]/16` | SSIM, histograma de error, inspección visual | ⏳ Pendiente |
| 1.2 | Atkinson | `[- X 1 1; 1 1 1 0; 0 1 0 0]/8` (6 vecinos, 3/4 del error) | Comparación de contraste vs F-S | ⏳ Pendiente |
| 1.3 | Burkes | `[- X 8 4; 2 4 8 4 2]/32` | Calidad de gradiente en T1 | ⏳ Pendiente |
| 1.4 | Jarvis-Judice-Ninke | `[- - X 7 5; 3 5 7 5 3; 1 3 5 3 1]/48` | Comparar suavidad vs F-S en T3 | ⏳ Pendiente |
| 1.5 | Stucki | `[- - X 8 4; 2 4 8 4 2; 1 2 4 2 1]/42` | Verificar contra referencia | ⏳ Pendiente |
| 1.6 | Sierra 3-row | `[- - X 5 3; 2 4 5 4 2; 0 2 3 2 0]/32` | Verificar contra referencia | ⏳ Pendiente |
| 1.7 | Sierra 2-row | `[- - X 4 3; 1 2 3 2 1]/16` | Verificar contra referencia | ⏳ Pendiente |
| 1.8 | Sierra Lite | `[- X 2; 1 1 0]/4` | Velocidad vs calidad | ⏳ Pendiente |

**Procedimiento:**
1. Implementar cada kernel de difusión en Python (PIL/numpy)
2. Aplicar a T1 (gradiente), T3 (foto), T9 (gris 50%)
3. Medir SSIM entre resultado y original (como indicador de fidelidad)
4. Generar mapa de error acumulado
5. Comparar visualmente con capturas de DitherTone Pro (si disponibles)

---

### EXP-2: Ordered Dithering (Bayer)

**Objetivo:** Implementar matrices Bayer de distintos tamaños y verificar el patrón geométrico.

| Sub-exp | Tamaño | Procedimiento | Estado |
|---|---|---|---|
| 2.1 | 2×2 | Generar matriz base, aplicar a T1, T9 | ⏳ Pendiente |
| 2.2 | 4×4 | Generar por Kronecker, aplicar a T1, T3 | ⏳ Pendiente |
| 2.3 | 8×8 | Generar por Kronecker, aplicar a T1, T3 | ⏳ Pendiente |
| 2.4 | 16×16 | Verificar si produce resultado distinto perceptible | ⏳ Pendiente |
| 2.5 | Comparación con referencia | Si hay capturas del plugin, SSIM pixel a pixel | ⏳ Pendiente |

**Verificación matemática:**
```
B₂ = [0 2; 3 1]
B₂ₙ = Kronecker(4·Bₙ + B₂[i,j]·Jₙ)  (para cada cuadrante)
Threshold = B / N² (normalización a [0, 1])
Output[x,y] = Input[x,y] > Threshold[x%N, y%N] ? 1 : 0
```

---

### EXP-3: Halftone / Clustered Dot

**Objetivo:** Implementar screening de medio tono con puntos agrupados.

| Sub-exp | Variante | Parámetros | Estado |
|---|---|---|---|
| 3.1 | Circular dot (AM) | Ángulo 45°, LPI configurable | ⏳ Pendiente |
| 3.2 | Line halftone | Ángulo 0° y 45°, frecuencia configurable | ⏳ Pendiente |
| 3.3 | Elliptical dot | Proporción configurable | ⏳ Pendiente |
| 3.4 | Multi-ángulo (CMYK-style) | C=15°, M=75°, Y=0°, K=45° | ⏳ Pendiente |
| 3.5 | Moiré test | Superponer dos ángulos cercanos sobre T8 | ⏳ Pendiente |

---

### EXP-4: Modulación FM / Contour-Following Lines

**Objetivo:** Investigar cómo implementar líneas que sigan los contornos de luminancia.

| Sub-exp | Técnica hipotética | Procedimiento | Estado |
|---|---|---|---|
| 4.1 | Gradiente de luminancia + streamlines | Calcular ∇I, generar streamlines perpendiculares | ⏳ Pendiente |
| 4.2 | Edge Tangent Flow (ETF) | Implementar ETF (Kang et al.) sobre T3 | ⏳ Pendiente |
| 4.3 | Modular grosor de línea por intensidad | Líneas más gruesas en sombras, finas en luces | ⏳ Pendiente |
| 4.4 | Comparar con referencia visual | Si hay capturas de los modos de modulación | ⏳ Pendiente |

> [!NOTE]
> La modulación FM que "sigue contornos" es la hipótesis más compleja de validar. Puede requerir técnicas de NPR (Non-Photorealistic Rendering) como ETF o flow-based hatching.

---

### EXP-5: Paletas y Cuantización de Color

**Objetivo:** Implementar el pipeline de cuantización multi-color.

| Sub-exp | Técnica | Procedimiento | Estado |
|---|---|---|---|
| 5.1 | Cuantización por k-means | Extraer N colores con k-means sobre T5 (N=4,8,16,32,64) | ⏳ Pendiente |
| 5.2 | Cuantización por mediana cortada | Implementar median cut como alternativa | ⏳ Pendiente |
| 5.3 | Cuantización por octree | Implementar octree color quantization | ⏳ Pendiente |
| 5.4 | Dithering con paleta fija | Aplicar F-S con paleta Game Boy (4 colores) | ⏳ Pendiente |
| 5.5 | Importación de paleta desde imagen | Extraer paleta de una imagen de referencia y aplicar | ⏳ Pendiente |
| 5.6 | Modo Mono vs Tonal vs Indexed vs RGB | Definir pipeline para cada modo y comparar | ⏳ Pendiente |

**Hipótesis sobre los modos de color:**
- **Mono:** Dithering 1-bit (blanco/negro) clásico
- **Tonal:** Mapeo a 2-4 tonos con colores configurables por zona (sombras, medios, luces)
- **Indexed:** Paleta fija de N colores (built-in o importada), dithering con distancia de color
- **RGB:** Dithering independiente por canal R, G, B (cada canal se cuantiza por separado)

---

### EXP-6: Preprocesamiento de Imagen

**Objetivo:** Verificar el efecto de los controles de preprocesamiento sobre la calidad del dithering.

| Sub-exp | Control | Implementación | Métrica | Estado |
|---|---|---|---|---|
| 6.1 | Blur | Gaussian blur con σ configurable | SSIM del resultado dithered | ⏳ Pendiente |
| 6.2 | Sharpen | Unsharp mask (amount, radius, threshold) | Edge preservation | ⏳ Pendiente |
| 6.3 | Brightness | Offset lineal sobre luminancia | Histograma | ⏳ Pendiente |
| 6.4 | Contrast | Escala alrededor del punto medio | Histograma | ⏳ Pendiente |
| 6.5 | Noise | Ruido gaussiano aditivo | SNR del resultado | ⏳ Pendiente |
| 6.6 | Denoise | Bilateral filter o NLM | Detalle preservado | ⏳ Pendiente |
| 6.7 | Combinación óptima | Denoise → Contrast → Blur leve → Dither | Calidad subjetiva | ⏳ Pendiente |

---

### EXP-7: Post-procesamiento (Ink Bleed, Rounding, Dispersion)

**Objetivo:** Validar las hipótesis sobre la implementación de efectos de simulación de impresión.

| Sub-exp | Efecto | Hipótesis | Implementación propuesta | Estado |
|---|---|---|---|---|
| 7.1 | Ink Bleed | Gaussian blur post-dithering | Aplicar blur σ=0.5-2.0 sobre imagen dithered | ⏳ Pendiente |
| 7.2 | Ink Bleed (alt.) | Dilate + alpha blend | Morfología: dilate kernel 3×3, blend con original | ⏳ Pendiente |
| 7.3 | Rounding | Morphological closing | Closing con kernel circular (r=1-3px) | ⏳ Pendiente |
| 7.4 | Rounding (alt.) | Bilateral filter sobre resultado binario | Suaviza bordes preservando estructura | ⏳ Pendiente |
| 7.5 | Pixel Dispersion | Jitter aleatorio sobre threshold map | Añadir ruido uniforme ±k al threshold antes de comparar | ⏳ Pendiente |
| 7.6 | Texture Depth | Factor de ganancia en threshold | `threshold = base_threshold * depth_factor` | ⏳ Pendiente |
| 7.7 | Choke | Erosión morfológica | Erosionar el patrón de puntos dithered | ⏳ Pendiente |
| 7.8 | Spread | Dilatación morfológica | Dilatar el patrón de puntos dithered | ⏳ Pendiente |
| 7.9 | 2X Sampler | Supersampling 2× | Renderizar dither a 2× resolución, downscale con averaging | ⏳ Pendiente |

---

### EXP-8: Separación de Color para Serigrafía

**Objetivo:** Implementar un pipeline de separación que genere capas independientes por color.

| Sub-exp | Paso | Procedimiento | Estado |
|---|---|---|---|
| 8.1 | Cuantizar a N colores | Reducir imagen a paleta de N colores | ⏳ Pendiente |
| 8.2 | Generar máscara binaria por color | Para cada color, crear capa con solo esos píxeles | ⏳ Pendiente |
| 8.3 | Aplicar dithering por capa | Dither individual con algoritmo seleccionado | ⏳ Pendiente |
| 8.4 | Exportar capas separadas | PNG con transparencia por capa | ⏳ Pendiente |
| 8.5 | Simular superposición | Composite de capas para verificar fidelidad | ⏳ Pendiente |

---

### EXP-9: Batch Rendering y Estabilidad Temporal

**Objetivo:** Verificar la consistencia de dithering frame-a-frame para animación.

| Sub-exp | Escenario | Procedimiento | Métrica | Estado |
|---|---|---|---|---|
| 9.1 | Estabilidad Bayer | Aplicar Bayer 8×8 a 30 frames de video suave | Diferencia inter-frame (MSE) | ⏳ Pendiente |
| 9.2 | Inestabilidad F-S | Aplicar F-S a los mismos 30 frames | Diferencia inter-frame (shimmer) | ⏳ Pendiente |
| 9.3 | Estabilidad halftone | Halftone dot a frames sucesivos | Flickeo perceptible | ⏳ Pendiente |
| 9.4 | Pipeline completo de animación | Pre-proceso → Dither → Post-proceso × N frames | Rendimiento temporal | ⏳ Pendiente |

---

### EXP-10: Comparación con Herramientas de Código Abierto

**Objetivo:** Validar nuestra implementación contra bibliotecas open source conocidas.

| Biblioteca | Lenguaje | Algoritmos a comparar | Estado |
|---|---|---|---|
| `hitherdither` (Python) | Python/PIL | F-S, Atkinson, Bayer, Clustered Dot | ⏳ Pendiente |
| `dithering` (Rust/Python) | Rust+Python | F-S, Atkinson, Jarvis, Stucki, Sierra, Bayer | ⏳ Pendiente |
| `dither` (Go) | Go | F-S, Atkinson, Ordered, Clustered Dot | ⏳ Pendiente |

---

## 2. Prioridades de Ejecución

```mermaid
flowchart TD
    A["Fase 0: Generar imágenes de prueba T1-T9"] --> B["Fase 1: Error Diffusion (EXP-1)"]
    A --> C["Fase 1: Ordered Dithering (EXP-2)"]
    B --> D["Fase 2: Halftone (EXP-3)"]
    C --> D
    B --> E["Fase 2: Paletas y Cuantización (EXP-5)"]
    D --> F["Fase 3: FM Modulation (EXP-4)"]
    E --> G["Fase 3: Preprocesamiento (EXP-6)"]
    G --> H["Fase 4: Post-procesamiento (EXP-7)"]
    H --> I["Fase 5: Separación de Color (EXP-8)"]
    I --> J["Fase 6: Batch Render (EXP-9)"]
    J --> K["Fase 7: Comparación Open Source (EXP-10)"]
```

> [!TIP]
> **Fases 1-2** cubren el 80% de la funcionalidad core y son independientes entre sí, por lo que pueden ejecutarse en paralelo. **Fases 3-4** dependen de resultados de fases anteriores. **Fases 5-7** son refinamiento y validación.

---

## 3. Criterios de Éxito

| Criterio | Umbral | Método |
|---|---|---|
| Equivalencia visual de algoritmos core | SSIM > 0.95 contra referencia de librería open source | `skimage.metrics.structural_similarity` |
| Cobertura de algoritmos | ≥ 15 de los 40+ anunciados implementados | Conteo directo |
| Cobertura de modos de color | Los 4 modos (Mono/Tonal/Indexed/RGB) implementados | Verificación funcional |
| Estabilidad temporal (ordered dithering) | MSE inter-frame < 1% en video suave | Medición sobre 30 frames |
| Rendimiento de preprocesamiento | Latencia < 100ms para imagen 1920×1080 | Benchmark |
| Fidelidad de separación de color | Composite de capas separadas = original cuantizado (pixel-exact) | Comparación directa |

---

## 4. Propuesta de Arquitectura (Preliminar)

> [!IMPORTANT]
> Esta propuesta es **preliminar** y está sujeta a aprobación antes de cualquier implementación.

```mermaid
flowchart LR
    subgraph Input
        IMG["Imagen Original"]
    end

    subgraph "Pre-Processing Pipeline"
        DENOISE["Denoise"]
        BLUR["Blur"]
        SHARP["Sharpen"]
        BRIGHT["Brightness"]
        CONTRAST["Contrast"]
        NOISE["Add Noise"]
    end

    subgraph "Color Quantization"
        PALETTE["Palette Engine"]
        EXTRACT["Extract from Image"]
        BUILTIN["Built-in Palettes"]
        CUSTOM["Custom Import"]
        MODES["Color Modes: Mono|Tonal|Indexed|RGB"]
    end

    subgraph "Dithering Engine"
        ALGO["Algorithm Selector"]
        ED["Error Diffusion"]
        OD["Ordered (Bayer)"]
        HT["Halftone"]
        FM["FM Modulation"]
        GL["Glitch/CRT"]
    end

    subgraph "Post-Processing"
        BLEED["Ink Bleed"]
        ROUND["Rounding"]
        DISP["Pixel Dispersion"]
        DEPTH["Texture Depth"]
        CHOKE["Choke/Spread"]
        SAMPLE["2X Sampler"]
    end

    subgraph "Output"
        PREVIEW["Real-time Preview"]
        SINGLE["Single Image Export"]
        BATCH["Batch Render"]
        SEPAR["Color Separation Layers"]
    end

    IMG --> DENOISE --> BLUR --> SHARP --> BRIGHT --> CONTRAST --> NOISE
    NOISE --> PALETTE
    EXTRACT --> PALETTE
    BUILTIN --> PALETTE
    CUSTOM --> PALETTE
    PALETTE --> MODES --> ALGO
    ALGO --> ED & OD & HT & FM & GL
    ED & OD & HT & FM & GL --> BLEED --> ROUND --> DISP --> DEPTH --> CHOKE --> SAMPLE
    SAMPLE --> PREVIEW & SINGLE & BATCH & SEPAR
```

### Componentes Principales

| Componente | Responsabilidad | Tecnología sugerida |
|---|---|---|
| **Image Loader** | Cargar imagen, convertir a array numpy | PIL/Pillow, numpy |
| **Pre-Processor** | Pipeline configurable de ajustes de imagen | scipy.ndimage, OpenCV |
| **Palette Engine** | Extracción, importación y gestión de paletas | k-means (sklearn), median cut custom |
| **Color Mode Router** | Determina pipeline por modo (Mono/Tonal/Indexed/RGB) | Lógica de decisión |
| **Dithering Engine** | Aplicar el algoritmo seleccionado con la paleta activa | numpy (vectorizado donde posible) |
| **Post-Processor** | Efectos de simulación de impresión | scipy.ndimage (morfología, blur) |
| **Renderer** | Generar salida (imagen, batch, capas separadas) | PIL/Pillow, imageio |
| **UI (futuro)** | Interfaz con vista previa en tiempo real | Por definir (web, desktop, etc.) |

### Decisiones de Diseño Abiertas

| # | Decisión | Opciones | Impacto |
|---|---|---|---|
| D1 | Lenguaje principal | Python, Rust, TypeScript, Go | Rendimiento vs velocidad de desarrollo |
| D2 | Plataforma de UI | Web (Canvas/WebGL), Desktop (Electron/Tauri), CLI-first | Accesibilidad vs rendimiento |
| D3 | Renderizado GPU vs CPU | WebGL/WGPU para ordered dithering, CPU para error diffusion | Rendimiento en tiempo real |
| D4 | Formato de paleta | JSON, .pal, .gpl (GIMP), ASE (Adobe) | Interoperabilidad |
| D5 | Pipeline de batch | Sequential vs parallel (multiprocessing) | Rendimiento en animación |
| D6 | Extensibilidad de algoritmos | Plugin system vs módulos hardcoded | Mantenibilidad |

---

## 5. Próximos Pasos (Requieren Aprobación)

1. **Generar imágenes de prueba T1-T9** (sin dependencias externas)
2. **Implementar EXP-1 y EXP-2** en paralelo (algoritmos fundamentales)
3. **Validar contra `hitherdither`** (referencia open source)
4. **Iterar sobre EXP-5** (paletas) y **EXP-6** (preprocesamiento)
5. **Presentar resultados intermedios** con evidencia visual
6. **Decidir arquitectura definitiva** basada en resultados experimentales

> [!CAUTION]
> **No se procederá a la implementación del proyecto sin aprobación explícita.** Los documentos RESEARCH.md, FEATURE_MATRIX.md y este EXPERIMENT_PLAN.md son entregables de la fase de investigación.
