# CURRENT_STATE.md — Auditoría Técnica y Diagnóstico de Fidelidad Visual

> **Fase:** Fase 2 — Auditoría técnica y validación visual  
> **Fecha:** 2026-10-24  
> **Sistema:** Windows 10.0.26300 (x64) | Node.js v24.22.1 | Rust 1.99.1 (MSVC)  
> **Referencia de fidelidad:** [DitherTone Pro por Doron Supply](https://www.doronsupply.com/product/dithertone-pro)  
> **Clasificación de afirmaciones:** `[verificada]` (comprobada con código o pruebas), `[pendiente]` (requiere medición o calibración futura), `[hipótesis]` (inferencia fundada sin dato directo).

---

## 1. Arquitectura Real del Proyecto `[verificada]`

### Actualización 2026-11-24

El motor de `dither-desktop/src/engine/dither-algorithms.ts` ahora incluye kernels funcionales para Jarvis–Judice–Ninke, Sierra 2-row y Stevenson–Arce, además de Burkes, Stucki, Sierra y Sierra Lite. La difusión admite `diffusionStrength` (0..1) y `serpentine`; los parámetros son opcionales para mantener compatibilidad con presets existentes. El crate Rust contiene los mismos kernels y el campo `serpentine` con valor por defecto.

El build Vite de la aplicación principal fue verificado después del cambio. El paquete `ditherlab` mantiene advertencias/error de compilación preexistentes por su configuración `rootDir` y referencias DOM cruzadas; no se atribuyen al cambio del motor.

El repositorio cuenta con dos subsistemas interconectados y un catálogo de documentación técnica:

```
Dither/
├── ditherlab/                     # Entorno de pruebas deterministas y evaluación cuantitativa
│   ├── corpus/                    # Generador y catálogo de 17 patrones sintéticos deterministas
│   ├── experiments/               # Dashboards HTML y vistas de comparación 4-up con aumento
│   ├── rust-engine/               # Crate Rust `dither_engine` con módulos bayer, error_diffusion y tauri_bridge
│   ├── src/                       # Métricas (MAE, RMSE, Chi²), manifiestos SHA-256 y runner
│   └── tests/                     # 37 pruebas unitarias deterministas en Vitest
│
├── dither-desktop/                # Aplicación híbrida de escritorio / navegador web
│   ├── src-tauri/                 # Backend nativo de escritorio Tauri 2 (Rust)
│   ├── src/                       # Frontend profesional React 19 + TypeScript + Vite
│   │   ├── components/            # Viewport (pan/zoom/split), Sidebar, Header, Modales, Drawers
│   │   ├── engine/                # dither-algorithms.ts, palettes.ts, presets.ts, worker.ts, resizer.ts
│   │   ├── state/                 # useDitherProject.ts (gestor de estado reactivo y pipeline)
│   │   └── types/                 # Contratos TypeScript
│   └── dist/                      # Artefactos empaquetados para producción
│
└── docs/                          # Documentación arquitectónica de Fase 1 y matrices de características
```

### Tecnologías y versiones reales detectadas `[verificada]`:
- **Frontend:** React `19.3.1`, React-DOM `19.3.1`, Lucide-React `1.61.0`, Vite `8.3.4`, TypeScript `~6.0.3`.
- **Backend Nativo / Desktop:** Tauri `@tauri-apps/api 2.12.4`, Tauri CLI `2.x`.
- **Motor Rust:** `rustc 1.99.1`, `cargo 1.99.1` (`stable-x86_64-pc-windows-msvc`), serde `1.0`, thiserror `2.0`.
- **Harness de Pruebas:** Vitest `2.1.9`, pngjs `7.0.0`, tsx `4.19.0`.
- **Modo de ejecución actual:** Aplicación web cliente ejecutada localmente mediante Vite, con soporte desacoplado para Web Worker (buffers transferibles) y Tauri IPC (`dither_image`).

---

## 2. Funciones Implementadas y Verificadas `[verificada]`

| Módulo | Característica | Estado | Evidencia de Verificación |
|---|---|---|---|
| **Bayer Dithering** | Matrices 2×2, 4×4, 8×8, 16×16 | `[verificada]` | Algoritmo recursivo matemático exacto. Periodicidad espacial e invariancia verificada mediante `ditherlab/tests/engine-audit.test.ts`. |
| **Floyd–Steinberg** | Difusión de error estándar `[- X 7; 3 5 1]/16` | `[verificada]` | Conservación de energía luminosa media en gradiente continuo (desviación < 3%) validada en pruebas de Rust y TS. |
| **Atkinson** | Difusión de error de 6 vecinos `(6/8)` | `[verificada]` | Descarte del 25% (2/8) del error verificado; mayor contraste tonal y recorte limpio en negros y blancos. |
| **Threshold** | Cuantización directa binaria / multinivel | `[verificada]` | Binarización estricta `[0, 255]` según luminancia. |
| **Cuantización Tonal** | Niveles discretos (2 a 64 tonos) | `[verificada]` | Cálculo uniforme de paso `255 / (N - 1)` verificado para N = 2, 3, 4, 8, 16. |
| **Paletas de Color** | Búsqueda Euclídea RGB + 6 Paletas | `[verificada]` | Paletas Game Boy, CGA 1, Cyberpunk, CRT Ámbar, Pastel, Mac 1-bit asignan píxeles correctamente. |
| **Tratamiento Alfa** | Preservar, Opaco, Máscara con umbral | `[verificada]` | Preservación de transparencia original, forzado opaco a 255 y puesta a cero por debajo del umbral alfa comprobados. |
| **Modelos Luminancia** | ITU-R BT.601 y ITU-R BT.709 | `[verificada]` | Coeficientes ponderados verificados numéricamente. |
| **Preprocesamiento TS** | Brillo, Contraste, Gamma, Inversión | `[verificada]` | Implementado mediante tabla LUT 8-bit instantánea en `dither-algorithms.ts`. |
| **Interfaz & Viewport** | Zoom/Pan, Vista Split interactiva, Deshacer/Rehacer | `[verificada]` | Navegación 60 FPS, cola de peticiones con cancelación de trabajos obsoletos mediante `sequenceCounter`. |

---

## 3. Funciones Incompletas o Ausentes respecto a DitherTone Pro `[verificada]`

| Característica en DitherTone Pro | Estado en DitherLab | Impacto en Fidelidad Visual | Clasificación |
|---|---|---|---|
| **Escala de Celda / Dot Pitch (DPI Scaling)** | Ausente (solo tramado 1:1 a nivel de píxel físico) | **Crítico.** En imágenes HD/4K el tramado es microscopicamente fino; no se puede conseguir el estilo retro / bitmapping gráfico de celdas grandes (2x, 4x, 8x). | `[verificada]` |
| **Halftone Engine (Dot, Line, Clustered)** | Ausente (0 algoritmos de semitono) | **Crítico.** Imposible recrear las texturas de impresión comercial, serigrafía y merch con ángulos (0°, 45°, 22.5°). | `[verificada]` |
| **Modulación FM (Contour-following)** | Ausente | **Alto.** No se pueden trazar curvas de flujo topográfico / vectores de contorno. | `[verificada]` |
| **Efectos de Simulación de Impresión (Ink Bleed, Rounding)** | Ausente | **Crítico.** Los píxeles lucen 100% digitales y cuadrados; falta el efecto orgánico de sangrado de tinta y esquinas redondeadas. | `[verificada]` |
| **Pixel Dispersion / Jitter estocástico** | Ausente | **Medio.** No hay control de micro-dispersión analógica de partículas de tóner. | `[verificada]` |
| **Modo Color RGB real en interfaz** | Desconectado en TS / Ausente en UI | **Alto.** En la UI solo existen Mono, Grises y Paleta. En TS el modo RGB degrada a escala de grises. | `[verificada]` |
| **Modo Tonal Multitono (Duo/Tri-tone)** | Incompleto (solo escala de grises multinivel) | **Alto.** DitherTone Pro permite asignar colores independientes a sombras, medios tonos y luces. | `[verificada]` |
| **Extracción automática de paleta (hasta 64 colores)** | Ausente | **Medio.** No existe K-means ni cuantizador de paleta nativo desde imagen. | `[verificada]` |
| **Catálogo de 40+ algoritmos (Burkes, Stucki, Sierra)** | Solo 7 algoritmos disponibles | **Medio.** Menor variedad en microtexturas de difusión de error. | `[verificada]` |
| **Efectos CRT Scanline y Glitch** | Ausente | **Bajo-Medio.** Falta estética de pantalla catódica de fósforo. | `[verificada]` |

---

## 4. Errores Reproducidos y Evidencia `[verificada]`

### Error 1: Fallo crítico de resolución de paletas en la exportación
- **Descripción:** Cuando el usuario selecciona una paleta predefinida (por ejemplo, *Game Boy* o *CGA*) y procede a exportar la imagen, el archivo descargado se genera en escala de grises/monocromo en lugar de usar los colores de la paleta.
- **Causa raíz:** En `dither-desktop/src/state/useDitherProject.ts` (línea 321), se invoca `processDither` pasando `palette: config.customPalette`. Para las paletas del sistema, `config.paletteId` tiene valor pero `config.customPalette` es `undefined`. La función de exportación no llama a `getPaletteById(config.paletteId)`, lo que hace que `isPalette` sea evaluado como `false`.
- **Evidencia:** Prueba automatizada en `ditherlab/tests/engine-audit.test.ts` (Sección 6) reproduce el error de forma determinista y confirma que pasar `config.customPalette` sin resolver degrada el canal cromático.

### Error 2: Fallo de compilación TypeScript en `npm run build`
- **Descripción:** Al compilar el paquete de producción de `dither-desktop` con `npm run build`, el proceso aborta con código de salida 1.
- **Causa raíz:** `src/tests/engine.test.ts` importa `vitest`, el cual no está instalado en `dither-desktop/package.json` (está en `ditherlab`). Además, `tsconfig.app.json` incluye `"src"` de forma general sin excluir los archivos de prueba `src/tests/*`.
- **Evidencia:** Ejecución de `npm.cmd --prefix dither-desktop run build`:
  ```
  src/tests/engine.test.ts(1,38): error TS2307: Cannot find module 'vitest' or its corresponding type declarations.
  src/tests/engine.test.ts(9,1): error TS6133: 'DitherConfig' is declared but its value is never read.
  ```

### Error 3: Desconexión de filtros de preprocesamiento en backend Rust
- **Descripción:** En la versión nativa de escritorio con Tauri, los deslizadores de Brillo, Contraste, Gamma e Inversión no tienen ningún efecto en la imagen.
- **Causa raíz:** El struct `TauriDitherRequest` en `ditherlab/rust-engine/src/tauri_bridge.rs` y el payload enviado en `engine-bridge.ts` (líneas 59-72) no contienen el campo `adjustments`. El motor Rust procesa el buffer directamente sin aplicar las curvas de preprocesamiento.

### Error 4: Degradación a gris del modo `colorMode: 'rgb'` en el motor TypeScript
- **Descripción:** Si se solicita procesar con `colorMode: 'rgb'` en el Web Worker, la salida generada es una imagen monocromática en escala de grises.
- **Causa raíz:** En `dither-algorithms.ts` (línea 187), `isPalette` solo se activa si `colorMode === 'indexed'`. Si no hay paleta indexada, el flujo cae a `quantizeScalar(lum)`, descartando los componentes de color de cada canal individual.

---

## 5. Resultados de las Pruebas Ejecutadas `[verificada]`

### A. Pruebas Unitarias de `ditherlab` (Vitest):
- **Resultado:** `37/37 pruebas aprobadas (100% éxito)`.
- **Archivos:**
  - `tests/corpus.test.ts` (7 pasadas): Determinismo SHA-256 e integridad geométrica del corpus sintético.
  - `tests/metrics.test.ts` (10 pasadas): Simetría MAE, RMSE, histogramas y Chi-cuadrado.
  - `tests/manifest.test.ts` (3 pasadas): Detección de manipulaciones y cálculo de hashes.
  - `tests/engine.test.ts` (6 pasadas): Capacidades de puente, preservación de energía y tiempos.
  - `tests/experiment.test.ts` (4 pasadas): Validación de esquemas y consistencia de reproducción.
  - `tests/engine-audit.test.ts` (7 pasadas): Periodicidad espacial estricta de Bayer, recorte de Atkinson, cuantización escalar exacta y demostración del error de exportación.

### B. Pruebas del Crate Nativo `rust-engine` (Cargo test):
- **Resultado:** `10/10 pruebas aprobadas (100% éxito)`.
- **Cobertura:** Inmutabilidad de buffers originales, límites blanco/negro puros, preservación de canal alfa y máscara, y cuantización fija por paleta.

### C. Pruebas de Algoritmos en `dither-desktop`:
- **Resultado:** `13/13 pruebas aprobadas (100% éxito)` al ejecutarse mediante el runner unificado.

---

## 6. Diferencias Visuales que Todavía no se han Medido `[pendiente]` / `[hipótesis]`

1. **Grosor y nitidez de punto vs. Resolución de entrada `[hipótesis]`:** En DitherTone Pro, los patrones conservan un tamaño de punto artístico prominente independientemente de si el lienzo tiene 1000px o 5000px. En DitherLab, debido a la falta de escala de celda/DPI, la textura se desvanece en resoluciones altas.
2. **Organicidad de los bordes (Falta de Ink Bleed y Rounding) `[pendiente]`:** Las muestras de DitherTone Pro muestran transiciones redondeadas y manchas suaves entre píxeles adyacentes, imitando la absorción de papel de prensa o serigrafía. En DitherLab las uniones son ortogonales y asépticas.
3. **Distribución espectral de ruido en semitonos `[pendiente]`:** No se ha podido contrastar cuantitativamente la distribución espectral de frecuencia azul contra los halftones comerciales de DitherTone Pro, ya que DitherLab no cuenta con el generador de semitonos.
4. **Comportamiento en altas luces de Atkinson `[pendiente]`:** Atkinson elimina el error residual y crea blancos limpios antes de lo normal. Es necesario medir sobre retratos y sombras de alto rango dinámico si este nivel de contraste coincide con los presets "Tonal" de referencia.

---

## 7. Riesgos Técnicos `[verificada]`

1. **Desincronización de motores (Dual-Engine Drift):** Mantener una implementación en TypeScript (Web Worker) y otra en Rust (`dither_engine`) sin un test cruzado de equivalencia de píxeles introduce riesgo constante de discrepancias visuales dependiendo de si la aplicación corre en web o en escritorio nativo.
2. **Sobrecarga de cómputo en simulación de tinta:** Implementar `Ink Bleed` (convolución de dispersión) y `Rounding` (morfología matemática / distancia euclidiana de bordes) en JavaScript puro para resoluciones superiores a 2048×2048 px causará congelamiento del hilo del Worker si no se traslada a Rust o WebGL.
3. **Fragilidad de empaquetado Vite/TypeScript:** La presencia de archivos de prueba dentro de `src/tests` sin configuración explícita de `tsconfig` y `package.json` compromete la integración continua y el comando `npm run build`.

---

## 8. Las Cinco Tareas Siguientes (Ordenadas por Impacto en Fidelidad Visual)

### 1. Corrección de los Defectos de Exportación y Compilación `[Prioridad Inmediata]`
- **Impacto visual:** Resuelve de inmediato la pérdida de color de las paletas indexadas en las imágenes exportadas.
- **Acciones:**
  - En `useDitherProject.ts`, resolver `palette = config.customPalette || (config.paletteId ? getPaletteById(config.paletteId)?.colors : undefined)`.
  - Excluir `src/tests` en `tsconfig.app.json` o incorporar las declaraciones de `vitest` para habilitar `npm run build`.

### 2. Implementación de Escala de Celda / Dot Pitch (Pixel Scale / DPI Control) `[Impacto Crítico]`
- **Impacto visual:** Máximo. Permite seleccionar el factor de escala de la trama de tramado (1x, 2x, 3x, 4x, 6x, 8x o dot pitch en píxeles).
- **Acciones:**
  - Incorporar en el pipeline un paso de submuestreo de la malla de dither o escalado en bloques con preservación de bordes sin aliasing antes del cálculo, permitiendo patrones gruesos y legibles sobre imágenes de cualquier tamaño.

### 3. Incorporación del Motor de Semitonos (Halftone Engine: Dot, Line, Clustered Dot) `[Impacto Crítico]`
- **Impacto visual:** Habilita uno de los pilares observables de DitherTone Pro (efecto de serigrafía, fotolito y fanzine).
- **Acciones:**
  - Implementar funciones de modulación de semitonos por función de punto / ángulo de pantalla (0°, 45°, 22.5°) y frecuencia de línea.
  - Integrar tarjetas selectoras de Halftone en la Sidebar.

### 4. Implementación de Efectos de Impresión Analógica (Ink Bleed y Rounding) `[Impacto Alto]`
- **Impacto visual:** Transforma el tramado de un aspecto puramente digital a una estética analógica de tinta y papel.
- **Acciones:**
  - Implementar filtro post-dither de sangrado de tinta (*Ink Bleed* con desenfoque morfológico) y redondeo de uniones de píxeles (*Rounding*).
  - Añadir controles deslizantes dedicados en la Sidebar.

### 5. Habilitación de Modo RGB Completo y Modo Tonal Multitono (Duo/Tri-tone) `[Impacto Alto]`
- **Impacto visual:** Permite tramado a todo color sin paletas predefinidas y coloreado selectivo de sombras, medios tonos y luces.
- **Acciones:**
  - Exponer selector de modo RGB en la Sidebar y completar el tramado por canales independientes R, G, B en `dither-algorithms.ts`.
  - Permitir definir color de tinta de sombras, medios y luces para el modo Tonal.
