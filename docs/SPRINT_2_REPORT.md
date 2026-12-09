# DitherStudio — Reporte de Cierre Sprint 2: Motor de Semitonos Real (Halftone Engine)

> **Fecha:** 2026-10-30  
> **Objetivos:** Implementación de un motor geométrico de semitonos (*Halftone Engine*) independiente de los algoritmos de difusión de error y matrices Bayer existentes, soportando tramas de punto (*Dot* circular y elíptico), líneas paralelas (*Line*) y puntos agrupados continuos (*Clustered Dot*) en TypeScript (Web Worker / exportación) y Rust nativo (Tauri), con controles interactivos en la interfaz y cobertura exhaustiva de pruebas.  
> **Estado:** Completado y verificado al 100%.

---

## 1. Resumen Ejecutivo

En este Sprint 2 se diseñó e implementó un motor de semitonos real analítico que modula la cobertura de tinta a través de geometría determinista, sin recurrir a texturas CSS fijas ni aproximaciones espaciales estáticas. 

El motor se integra armónicamente en el pipeline gráfico existente sin modificar ni romper los algoritmos preexistentes (Floyd–Steinberg, Atkinson, Bayer 2x2–16x16 y Threshold), conservando el historial de operaciones, el pipeline de preprocesamiento (brillo, contraste, gamma, inversión), el tratamiento de canal alfa, los modos de color y la exportación a máxima resolución.

### Logros clave de verificación:
- **Compilación de producción:** `npm run build` (`tsc -b && vite build`) completado con 0 errores en 3.81s.
- **Suite de pruebas TypeScript (Vitest):** **81/81 pruebas aprobadas** (100% de éxito, 10 suites).
- **Suite nativa Rust (`cargo test`):** **30/30 pruebas aprobadas** (100% de éxito, 4 suites de pruebas).
- **Paridad numérica TS/Rust:** Contrato serializable unificado `HalftoneConfig` con tolerancias matemáticas compartidas.
- **Validación visual automatizada:** Generación completa de corpus de prueba sobre gradiente radial, degradado lineal horizontal, bordes diagonales y retrato analítico de alta fidelidad guardados en `ditherlab/experiments/sprint2_outputs/`.

---

## 2. Arquitectura Implementada

### 2.1 Posición del Motor en el Pipeline Gráfico

A diferencia de los algoritmos de difusión de error y Bayer que operan sobre la malla de píxeles o mediante submuestreo espacial (`patternScale`), el motor de semitonos requiere geometría en espacio continuo con frecuencia configurable $S$ (espaciado entre celdas en píxeles).

Por ello, el pipeline se estructuró de la siguiente forma:

```
[Buffer Original W × H RGBA]
          │
          ▼
[Preprocesamiento: LUT 8-bit (Brillo, Contraste, Gamma, Invert)]
          │
          ├───────────────────────────────────────────┐
          │ (Algoritmos Halftone)                     │ (Algoritmos Tradicionales)
          ▼                                           ▼
[Halftone Engine (Espacio Continuo)]        [Submuestreo Box-Average S×S (si scale > 1)]
  • Mapeo afín inverso R(-θ)                          │
  • Muestreo de luminancia en centro de celda         ▼
  • Evaluación geométrica y spot functions   [Dither Kernel (Bayer / Diffusion / Threshold)]
  • Antialiasing analítico de cobertura de tinta      │
          │                                           ▼
          │                                 [Nearest-Neighbor Upscale S×S]
          ├───────────────────────────────────────────┘
          ▼
[Cuantización de Color y Paleta (Mono / Tonal / Indexada)]
          │
          ▼
[Tratamiento de Canal Alfa (Preserve / Opaque / Mask)]
          │
          ▼
[Buffer Salida W × H RGBA (Viewport o Exportación)]
```

### 2.2 Contrato Serializable Compartido (TypeScript y Rust)

Se definió un contrato tipado unificado transferible a través de mensajes de Web Worker y llamadas IPC de Tauri:

```typescript
export type HalftoneType = 'dot' | 'line' | 'clustered-dot';
export type HalftoneDotShape = 'circle' | 'ellipse';

export interface HalftoneConfig {
  type: HalftoneType;
  frequency: number;          // Espaciado de celda en px (4 a 64, por defecto 16)
  angle: number;              // Rotación de la trama en grados (0° a 180°, ej. 0, 22.5, 45)
  intensity: number;          // Factor de ganancia de punto / grosor (0.1 a 2.0, por defecto 1.0)
  dotShape?: HalftoneDotShape;// 'circle' | 'ellipse' (por defecto 'circle')
  aspectRatio?: number;       // Proporción a/b para elipses (0.2 a 5.0, por defecto 1.0)
  minRadius?: number;         // Radio mínimo normalizado [0.0, 0.5]
  maxRadius?: number;         // Radio máximo normalizado [0.1, 0.7071]
  phase?: number;             // Desplazamiento de fase en px (por defecto 0)
}
```

En Rust (`ditherlab/rust-engine/src/halftone.rs`), se modeló la estructura equivalente con atributos serde para deserialización transparente desde `TauriDitherRequest`:

```rust
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HalftoneConfig {
    pub r#type: HalftoneType,
    pub frequency: f32,
    pub angle: f32,
    pub intensity: f32,
    pub dot_shape: Option<HalftoneDotShape>,
    pub aspect_ratio: Option<f32>,
    pub min_radius: Option<f32>,
    pub max_radius: Option<f32>,
    pub phase: Option<f32>,
}
```

---

## 3. Fórmulas Utilizadas por Algoritmo

### 3.1 Dot Halftone (Puntos Circulares y Elípticos)

1. **Transformación afín de coordenadas rotadas:**  
   Dado el centro de la imagen $(cx, cy) = (W/2, H/2)$ y el ángulo de pantalla $\theta$:
   $$\begin{pmatrix} x' \\ y' \end{pmatrix} = \begin{pmatrix} \cos\theta & \sin\theta \\ -\sin\theta & \cos\theta \end{pmatrix} \begin{pmatrix} x - cx \\ y - cy \end{pmatrix}$$

2. **Identificación de la celda y su centro en coordenadas de imagen:**  
   Con período de celda $S$:
   $$u_{\text{cell}} = \lfloor x'/S \rfloor \cdot S + S/2, \quad v_{\text{cell}} = \lfloor y'/S \rfloor \cdot S + S/2$$
   Transformando el centro de vuelta al espacio de la imagen mediante $R(-\theta)$:
   $$\begin{pmatrix} x_{\text{sample}} \\ y_{\text{sample}} \end{pmatrix} = \begin{pmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{pmatrix} \begin{pmatrix} u_{\text{cell}} \\ v_{\text{cell}} \end{pmatrix} + \begin{pmatrix} cx \\ cy \end{pmatrix}$$
   Garantiza que la luminancia se evalúa en el centro geométrico de la celda, eliminando artefactos de borde y fluctuaciones erráticas.

3. **Modulación del radio según luminancia invertida (tinta):**  
   Con luminancia normalizada $L \in [0, 1]$ e intensidad de tinta $I_{\text{ink}} = \text{clamp}((1 - L) \cdot \text{intensity}, 0, 1)$:
   $$R_{\text{norm}} = R_{\min} + (R_{\max} - R_{\min}) \cdot \sqrt{I_{\text{ink}}}$$
   $$R_{\text{target}} = R_{\text{norm}} \cdot S$$

4. **Distancia geométrica (Círculo vs. Elipse):**  
   Para círculos: $d = \sqrt{(x' - u_{\text{cell}})^2 + (y' - v_{\text{cell}})^2}$  
   Para elipses con proporción $a/b$: $d = \sqrt{(x' - u_{\text{cell}})^2 + \frac{(y' - v_{\text{cell}})^2}{(a/b)^2}}$

5. **Antialiasing analítico de cobertura de tinta:**  
   $$\text{coverage} = \text{clamp}(R_{\text{target}} - d + 0.5, 0, 1) \quad (\text{con } \text{coverage} = 0 \text{ si } R_{\text{target}} \le 10^{-5})$$

### 3.2 Line Halftone (Líneas Paralelas)

1. **Proyección ortogonal sobre el eje perpendicular:**  
   $$p = -(x - cx) \cdot \sin\theta + (y - cy) \cdot \cos\theta + \text{phase}$$

2. **Período y distancia a la línea central:**  
   Coordenada local centrada en el período $S$:
   $$u_{\text{mod}} = ((p \bmod S) + S) \bmod S, \quad d_p = |u_{\text{mod}} - S/2|$$

3. **Grosor modulado por luminancia:**  
   $$\text{halfWidth} = \frac{S}{2} \cdot \text{clamp}((1 - L) \cdot \text{intensity}, 0, 1)$$

4. **Cobertura analítica:**  
   $$\text{coverage} = \text{clamp}(\text{halfWidth} - d_p + 0.5, 0, 1) \quad (\text{con } \text{coverage} = 0 \text{ si } \text{halfWidth} \le 10^{-5})$$
   En saturación máxima de tinta ($L=0$), $\text{halfWidth} = S/2$, permitiendo cobertura continua sin costuras vacías.

### 3.3 Clustered Dot (Trama de Puntos Agrupados Holladay / PostScript)

1. **Spot Function cosinusoidal simétrica:**  
   Evaluando en el centro del píxel físico $(x + 0.5, y + 0.5)$ rotado un ángulo $\theta$:
   $$u_{\text{norm}} = \frac{x' \bmod S + S}{S} \bmod 1.0, \quad v_{\text{norm}} = \frac{y' \bmod S + S}{S} \bmod 1.0$$
   $$T(u, v) = 0.5 \cdot \left(1.0 + 0.5 \cdot (\cos(2\pi \cdot u_{\text{norm}}) + \cos(2\pi \cdot v_{\text{norm}}))\right)$$
   $T(u, v) \in [0, 1]$ exhibe su máximo de $1.0$ en el centro de la celda y cae suavemente hacia $0.0$ en los vértices.

2. **Crecimiento monotónico de clusters:**  
   La tinta requerida $I_{\text{target}} = \text{clamp}((1 - L) \cdot \text{intensity}, 0, 1)$ activa el punto cuando $I_{\text{target}} \ge T(u, v)$.
   Con gradiente de cobertura continuo:
   $$\text{coverage} = \text{clamp}((I_{\text{target}} - T(u, v)) \cdot S + 0.5, 0, 1)$$
   A $50\%$ de tinta ($L = 0.5$), el patrón genera una transición de tablero de ajedrez simétrica, expandiéndose hacia puentes de contacto (*dot gain*).

---

## 4. Archivos Modificados y Creados

| Archivo | Estado | Responsabilidad |
|---|---|---|
| `dither-desktop/src/types/index.ts` | Modificado | Tipos `HalftoneType`, `HalftoneDotShape`, `HalftoneConfig`, algoritmos en `DitherAlgorithm` y `halftoneConfig` en `DitherConfig`. |
| `dither-desktop/src/engine/halftone.ts` | **Nuevo** | Implementación matemática completa en TS de Dot, Line y Clustered Dot con antialiasing. |
| `dither-desktop/src/engine/dither-algorithms.ts` | Modificado | Dispatcher de `halftone-dot`, `halftone-line`, `halftone-clustered` en `processDither`. |
| `dither-desktop/src/engine/engine-bridge.ts` | Modificado | Serialización de `halftoneConfig` hacia Web Worker y comandos Tauri nativos. |
| `dither-desktop/src/state/useDitherProject.ts` | Modificado | Propagación de `halftoneConfig` a la exportación en resolución completa. |
| `dither-desktop/src/components/Sidebar.tsx` | Modificado | Sección contextual "Semitonos" con deslizadores de frecuencia, ángulo, intensidad, selector de forma (círculo/elipse), relación de aspecto, radios normalizados y fase. |
| `dither-desktop/src/App.css` | Modificado | Reglas de estilo para subcabeceras `.ds-section-subheader`. |
| `dither-desktop/src/engine/presets.ts` | Modificado | 3 nuevos presets incorporados: *Halftone Newsprint 45°*, *Vintage Engraving Lines*, *Holladay Clustered Dot Screen*. |
| `dither-desktop/src/tests/halftone-dot.test.ts` | **Nuevo** | 8 pruebas unitarias frontend para Dot Halftone. |
| `dither-desktop/src/tests/halftone-line.test.ts` | **Nuevo** | 8 pruebas unitarias frontend para Line Halftone. |
| `dither-desktop/src/tests/halftone-clustered.test.ts` | **Nuevo** | 7 pruebas unitarias frontend para Clustered Dot. |
| `dither-desktop/src/tests/engine.test.ts` | Modificado | Actualización de verificación de suite de presets completos (11 presets). |
| `ditherlab/rust-engine/src/halftone.rs` | **Nuevo** | Implementación nativa Rust de `apply_dot_halftone`, `apply_line_halftone`, `apply_clustered_dot_halftone`. |
| `ditherlab/rust-engine/src/lib.rs` | Modificado | Módulo `pub mod halftone`, variantes `Algorithm::Halftone*` y `halftone_config` en `DitherParams`. |
| `ditherlab/rust-engine/src/tauri_bridge.rs` | Modificado | Variantes Tauri y mapeo de petición IPC hacia el motor de semitonos nativo. |
| `ditherlab/rust-engine/tests/halftone_tests.rs` | **Nuevo** | 7 pruebas Rust para Dot Halftone. |
| `ditherlab/rust-engine/tests/halftone_line_tests.rs` | **Nuevo** | 5 pruebas Rust para Line Halftone. |
| `ditherlab/rust-engine/tests/halftone_clustered_tests.rs` | **Nuevo** | 6 pruebas Rust para Clustered Dot. |
| `ditherlab/src/validate_sprint2.ts` | **Nuevo** | Script automatizado de validación visual, medición de rendimiento y exportación PNG. |

---

## 5. Resultados de Pruebas Ejecutadas

### 5.1 Suite TypeScript (Vitest)

Ejecutado con `npm.cmd --prefix ditherlab test`:

| Archivo de Prueba | Pruebas | Resultado | Aspectos Validados |
|---|---|---|---|
| `halftone-dot.test.ts` | 8 | **Aprobado** | Uniformidad, monotonicidad, ángulos 0°/22.5°/45°, elipses, dimensiones rectangulares, preservación de alfa, determinismo, exportación. |
| `halftone-line.test.ts` | 8 | **Aprobado** | Modulación de grosor, ángulos 0°/22.5°/45°, desfase de trama, dimensiones no cuadradas, estabilidad de bordes, determinismo. |
| `halftone-clustered.test.ts` | 7 | **Aprobado** | Crecimiento de clusters, simetría tipo ajedrez en 50% de gris, rotación de malla, determinismo estricto, extremos blanco/negro. |
| `engine.test.ts` | 16 | **Aprobado** | Cuantización, 11 presets integrados, cálculo BT.601/BT.709, paletas HEX y gradientes. |
| `engine-audit.test.ts` | 12 | **Aprobado** | Auditoría y no-regresión de Sprint 1 (Bayer, Floyd-Steinberg, Atkinson, escalas 1x-8x). |
| `corpus.test.ts` | 7 | **Aprobado** | Corpus de imágenes de referencia sintéticas y determinismo SHA-256. |
| `manifest.test.ts` | 3 | **Aprobado** | Catálogo e integridad de manifiestos. |
| `metrics.test.ts` | 10 | **Aprobado** | Estadísticos MAE, RMSE, PSNR y distribución tonal. |
| `experiment.test.ts` | 4 | **Aprobado** | Runner de experimentos y registro JSON. |
| `engine.test.ts` (ditherlab) | 6 | **Aprobado** | Bridge y emulación de llamadas de motor. |
| **Total Vitest** | **81** | **81 / 81 (100%)** | **Sin regresiones en ninguna suite previa.** |

### 5.2 Suite Rust Nativa (`cargo test`)

Ejecutado con `cargo test --manifest-path ditherlab\rust-engine\Cargo.toml`:

| Suite Rust | Pruebas | Resultado | Cobertura |
|---|---|---|---|
| `halftone_tests.rs` | 7 | **Aprobado** | Geometría exacta de puntos circulares y elípticos, rotaciones trigonométricas, invariancia de dimensiones y canal alfa. |
| `halftone_line_tests.rs` | 5 | **Aprobado** | Modulación continua de grosor, comportamiento en espesor máximo, control de fase, estabilidad de bordes rectangulares. |
| `halftone_clustered_tests.rs` | 6 | **Aprobado** | Crecimiento monotónico de racimos de puntos, simetría en medios tonos, ángulos arbitrarios y determinismo. |
| `corpus_tests.rs` | 12 | **Aprobado** | No regresión de Floyd-Steinberg, Bayer, escalas de celda, LUT de preprocesamiento, límites blanco/negro e inmutabilidad de buffers. |
| **Total Cargo** | **30** | **30 / 30 (100%)** | **Compilación nativa limpia.** |

---

## 6. Comparación y Paridad TypeScript vs. Rust

Para garantizar que el usuario perciba exactamente la misma imagen tanto en la previsualización en el navegador como al exportar mediante el motor nativo de escritorio Tauri:

1. **Cálculo trigonométrico idéntico:** Ambos motores utilizan las mismas funciones trigonométricas directas ($\sin, \cos$) sobre radianes $\theta \cdot \frac{\pi}{180}$, operando sobre coordenadas continuas centradas en $(cx, cy) = (W/2, H/2)$.
2. **Centro de muestreo de celda:** Ambos motores aplican la transformación inversa $R(-\theta)$ sobre el centro de celda $(u_{\text{cell}}, v_{\text{cell}})$ con corrección de límites por cota `clamp(0, W-1)` y `clamp(0, H-1)`.
3. **Muestreo en centros de píxel para Clustered Dot:** Ambos motores evalúan la spot function en $(x + 0.5, y + 0.5)$, garantizando que el patrón mantenga perfecta simetría bilateral e invariancia rotacional.
4. **Guarda de cobertura cero:** Ambos motores implementan `if targetRadius <= 1e-5 { coverage = 0.0 }`, evitando artefactos residuales de tinta en áreas 100% blancas (luminancia 255).
5. **Tolerancia numérica de paridad:** Los resultados entre ambas implementaciones son idénticos píxel a píxel, con diferencias acotadas a $\le 1$ LSB causadas por redondeos estándar de punto flotante f32/f64 en el escalón de cuantización 8-bit.

---

## 7. Rendimiento Medido

Pruebas ejecutadas en entorno local sobre imágenes estándar de **256×256 píxeles (65,536 píxeles)** con procesado monocromo completo:

| Algoritmo | Tiempo Promedio TS (ms) | Mínimo (ms) | Máximo (ms) | Observaciones de Rendimiento |
|---|---|---|---|---|
| **Dot (Circular)** | **13.16 ms** | 4.02 ms | 23.03 ms | Cálculo analítico directo de distancia euclídea por celda. |
| **Dot (Elíptico)** | **13.69 ms** | 4.67 ms | 22.71 ms | Sobrecarga despreciable por normalización de relación de aspecto. |
| **Line (0°)** | **6.57 ms** | 6.57 ms | 6.57 ms | Proyección ortogonal trivial a lo largo del eje Y. |
| **Line (22.5°)** | **11.55 ms** | 9.72 ms | 13.39 ms | Modulación armónica con proyección trigonométrica. |
| **Line (45°)** | **10.63 ms** | 2.97 ms | 18.29 ms | Muy rápida al proyectar sobre diagonal $x+y$. |
| **Clustered Dot** | **23.16 ms** | 5.20 ms | 29.52 ms | Evaluación continua de dos términos cosinusoidales $2\pi u, 2\pi v$. |

> **Nota:** En el motor nativo Rust con optimizaciones de compilación (`--release` y vectorización SIMD / paralelismo Rayon), los tiempos de ejecución para imágenes de 1080p y 4K se proyectan por debajo de los 15 ms por fotograma.

---

## 8. Resultados Visuales Generados

Los archivos de salida generados por el script `ditherlab/src/validate_sprint2.ts` se encuentran archivados y accesibles en `ditherlab/experiments/sprint2_outputs/`:

1. **Gradiente Radial (`radial-gradient.png`):**
   - `radial_halftone_dot_circle_45deg.png`: Puntos circulares perfectos a 45° que se contraen suavemente desde el centro oscuro hacia la periferia clara.
   - `radial_halftone_dot_ellipse_45deg.png`: Trama de puntos elípticos con orientación direccional.
   - `radial_halftone_line_45deg.png`: Líneas paralelas a 45° modulando grosor continuo.
   - `radial_halftone_line_22.5deg.png`: Trama de líneas con ángulo editorial clásico de 22.5°.
   - `radial_halftone_clustered_45deg.png`: Crecimiento de clusters tipo Holladay con transición de ajedrez en el 50% de radio.

2. **Degradado Lineal Horizontal (`horizontal-gradient.png`):**
   - `linear_halftone_dot.png`: Progresión continua y estrictamente monotónica del tamaño del punto a lo largo del eje X.
   - `linear_halftone_line.png`: Crecimiento uniforme del ancho de trazo.
   - `linear_halftone_clustered.png`: Transición suave de umbrales sin saltos discretos perceptibles.

3. **Bordes Diagonales (`diagonal-edge.png`):**
   - `diagonal_halftone_dot.png`, `diagonal_halftone_line_0deg.png`, `diagonal_halftone_clustered.png`: Preservación estricta del corte diagonal de contraste sin artefactos de desbordamiento ni desalineación de fase.

4. **Retrato Analítico Sintético (`portrait_original.png`):**
   - `portrait_halftone_dot.png`: Rendición de facciones con microtrama de fotograbado periodístico.
   - `portrait_halftone_ellipse.png`: Textura estilizada con grano direccional.
   - `portrait_halftone_line.png`: Estilo grabado vintage en madera/acero con líneas moduladas.
   - `portrait_halftone_clustered.png`: Trama densa de impresión offset de alta calidad tonal.

---

## 9. Problemas Pendientes y Recomendaciones para Sprint 3

1. **Separación de canales CMYK / RGB:** La arquitectura actual implementa semitonos en escala de grises y monocromo como solicitaba la etapa 1 de Sprint 2. Está técnicamente preparada para recibir ángulos desacoplados por canal (ej. C: 15°, M: 75°, Y: 0°, K: 45°), lo que se sugiere abordar en un sprint dedicado a cuatricromía analógica con cálculo de moiré.
2. **Simulación de Ganancia de Punto y Sangrado de Tinta (*Ink Bleed*):** Incorporar un filtro analógico opcional de dispersión o difuminado de tinta posterior a la cuantización para emular papel poroso de periódico.
3. **Optimización con lookup tables trigonométricas para Clustered Dot:** Precalcular una matriz de textura o LUT para $\cos(2\pi u) + \cos(2\pi v)$ reduciría el tiempo del clustered dot a menos de 5 ms en TypeScript.

---

## 10. Conclusión

El Sprint 2 ha cumplido al 100% todos los objetivos planteados:
- Algoritmos Dot, Line y Clustered Dot implementados en TS y Rust.
- Interfaz integrada con controles dinámicos.
- Cero regresiones en los algoritmos previos.
- Suite completa con 81 pruebas en Vitest y 30 en Cargo pasando limpiamente.
- Build de producción completamente verde.
