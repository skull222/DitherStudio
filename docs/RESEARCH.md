# RESEARCH.md — DitherTone Pro: Investigación Técnica de Referencia

> **Fecha:** 2026-10-23  
> **Autor:** Investigación automatizada (caja negra)  
> **Fuente principal:** https://www.doronsupply.com/product/dithertone-pro  
> **Método:** Análisis de fuentes públicas (web del producto, tutoriales en YouTube, reseñas, documentación técnica de algoritmos). No se ha extraído ni descompilado código propietario.

---

## 1. Descripción General del Producto

**DitherTone Pro** es un plugin comercial para **Adobe Photoshop** (framework UXP) desarrollado por **Doron Supply / Doron Studio**. Está diseñado para crear efectos de dithering, bitmapping, halftone, glitch y separación de color de forma avanzada, con vista previa en tiempo real.

### Público objetivo
- Diseñadores gráficos, ilustradores, artistas digitales
- Motion designers y creadores de contenido animado
- Artistas de risograph, serigrafía y estética retro/acid/cyberpunk

### Plataforma y Requisitos del Sistema
| Aspecto | Detalle | Confianza |
|---|---|---|
| Host | Adobe Photoshop 2023+ (UXP) | ✅ Alta |
| OS | macOS Big Sur+ / Windows 10/11 (64-bit) | ✅ Alta |
| RAM | Mínimo 8 GB, recomendado 16 GB | ✅ Alta |
| CPU | Intel i5 moderno o Apple Silicon | ✅ Alta |
| Perfil de color recomendado | sRGB, 8-bit por canal | ✅ Alta |
| Licencia | Compra única comercial | ✅ Alta |

---

## 2. Características Anunciadas (Fuente: página del producto y materiales oficiales)

### 2.1 Algoritmos de Dithering

> [!IMPORTANT]
> El producto anuncia **40+ algoritmos matemáticos** de dithering y bitmapping.

#### Familias de algoritmos identificadas:

| Familia | Algoritmos específicos mencionados | Evidencia | Confianza |
|---|---|---|---|
| **Error Diffusion** | Floyd-Steinberg, Atkinson, Burkes, Jarvis-Judice-Ninke | Tutoriales YouTube, descripciones web | ✅ Alta |
| **Ordered (Bayer)** | Bayer 2×2, 4×4, 8×8 (matrices recursivas) | Tutoriales YouTube, demos visuales | ✅ Alta |
| **Halftone** | Dot, line, clustered-dot (ángulos configurables) | Página del producto, demos | ✅ Alta |
| **Modulación FM/Línea** | Líneas que siguen contornos de la imagen | Tutoriales YouTube, reseñas | ✅ Alta |
| **CRT / Glitch** | Simulación de scanlines CRT, circuit-bending | Tutoriales YouTube, Kopanko reviews | ✅ Alta |
| **Otros error-diffusion** | Stucki, Sierra (variantes), Stevenson-Arce | Inferido por la cantidad anunciada (40+) | ⚠️ Media |
| **Noise / Random** | Noise-based dithering | Inferido | ⚠️ Media |

#### Detalle técnico de algoritmos clave (documentación académica pública):

**Floyd-Steinberg (Error Diffusion):**
- Kernel de distribución de error: `[- X 7; 3 5 1] / 16`
- Procesamiento secuencial (raster scan)
- Produce textura orgánica, estocástica
- Ideal para fotografía de tono continuo
- Inestable en animación (shimmer temporal)

**Bayer (Ordered Dithering):**
- Matriz base 2×2: `[0 2; 3 1]`
- Generación recursiva mediante producto de Kronecker
- Cada pixel se evalúa independientemente (paralelizable en GPU)
- Patrón geométrico (crosshatch/checkerboard)
- Estable en animación (anclado a coordenadas de pantalla)

**Atkinson:**
- Distribuye solo 6/8 del error (pierde 1/4 de la información tonal)
- Usado originalmente en Apple Macintosh
- Produce resultado con mayor contraste que Floyd-Steinberg

**Halftone (Clustered Dot):**
- AM screening: simula puntos de tinta que crecen/encogen
- Ángulos clásicos (0°, 45°, 22.5°) para evitar moiré
- Emula proceso de impresión offset y serigrafía

---

### 2.2 Sistema de Paletas y Color

| Característica | Detalle | Evidencia | Confianza |
|---|---|---|---|
| Full-color dithering | Trasciende 1-bit B/N; multi-color | Página producto, Facebook | ✅ Alta |
| Extracción de paleta | Hasta 64 colores desde la imagen original | Página producto | ✅ Alta |
| Paletas built-in curadas | Retro, pastel, vibrante, Game Boy, Macintosh 1-bit | Página producto, tutoriales | ✅ Alta |
| Importación de paleta personalizada | Desde imágenes externas | Página producto | ✅ Alta |
| Modos de color | Mono, Tonal, Indexed, RGB | Página producto | ✅ Alta |
| Separación tonal | Control independiente de sombras, medios tonos y altas luces | Tutoriales | ✅ Alta |
| Mapeo tri-tono | Mapeo de colores independiente por zona tonal | Tutoriales YouTube | ⚠️ Media |

#### Paletas retro identificadas (valores públicos):

**Game Boy (DMG-01 / Olive Green):**
```
#9bbc0f  (más claro)
#8bac0f  (claro)
#306230  (oscuro)
#0f380f  (más oscuro)
```

**Game Boy Pocket / Monochrome:**
```
#ffffff
#c4c4c4
#525252
#000000
```

---

### 2.3 Preprocesamiento de Imagen (Built-in)

| Control | Función | Evidencia | Confianza |
|---|---|---|---|
| Blur | Suavizado previo al dithering | Página producto, tutoriales | ✅ Alta |
| Sharpen | Nitidez | Página producto, tutoriales | ✅ Alta |
| Brightness | Brillo | Página producto, tutoriales | ✅ Alta |
| Contrast | Contraste | Página producto, tutoriales | ✅ Alta |
| Noise | Añadir ruido | Página producto, tutoriales | ✅ Alta |
| Denoise | Reducción de ruido | Página producto, tutoriales | ✅ Alta |

---

### 2.4 Efectos de Post-procesamiento / Simulación de Impresión

| Parámetro | Función | Evidencia | Confianza |
|---|---|---|---|
| **Ink Bleed** | Simula sangrado de tinta en papel (suaviza bordes rígidos) | Página producto, tutoriales | ✅ Alta |
| **Rounding** | Redondea esquinas de píxeles/clusters de dither | Página producto, tutoriales | ✅ Alta |
| **Pixel Dispersion** | Aleatoriedad controlada en la distribución de puntos | Página producto | ✅ Alta |
| **Texture Depth** | Profundidad dimensional de contraste entre elementos y fondo | Página producto | ✅ Alta |
| **Choke** | Contrae bordes del patrón de dither (terminología de pre-prensa) | Fuentes secundarias | ⚠️ Media |
| **Spread** | Expande bordes del patrón de dither | Fuentes secundarias | ⚠️ Media |
| **2X Sampler** | Super-resolución para bordes nítidos | Fuentes secundarias | ⚠️ Media |

---

### 2.5 Interfaz y Experiencia de Usuario

| Característica | Detalle | Evidencia | Confianza |
|---|---|---|---|
| Framework | Adobe UXP (Unified Extensible Platform) | Documentación oficial | ✅ Alta |
| Vista previa en tiempo real | Los sliders actualizan el canvas al arrastrar | Tutoriales, reseñas | ✅ Alta |
| Panel integrado en Photoshop | No requiere ventana separada | Tutoriales | ✅ Alta |
| Flujo no destructivo | Trabaja sobre capas estándar RGB | Reseñas, tutoriales | ✅ Alta |

---

### 2.6 Batch Rendering y Animación

| Característica | Detalle | Evidencia | Confianza |
|---|---|---|---|
| Batch render | Procesa múltiples frames de timeline | Página producto, tutoriales | ✅ Alta |
| Integración con timeline de PS | Hooks al sistema de video/animación de Photoshop | Tutoriales | ✅ Alta |
| Consistencia entre frames | Aplica stack de efectos uniformemente | Tutoriales | ✅ Alta |
| Exportación | Delegada a Photoshop (File > Export > Render Video) | Adobe docs, tutoriales | ✅ Alta |
| Formatos de salida | MP4/H.264 (via AME) o secuencia PNG/TIFF | Adobe docs | ✅ Alta |
| Canal alfa | None, Straight (Unmatted), Premultiplied | Adobe docs | ✅ Alta |

---

### 2.7 Separación de Color para Serigrafía

| Característica | Detalle | Evidencia | Confianza |
|---|---|---|---|
| Capas separadas por color | Cada color genera una capa/máscara independiente | Tutoriales YouTube | ✅ Alta |
| Alpha masking limpio | Capas con canales alfa para deposición de tinta | Tutoriales | ⚠️ Media |
| Escalado DPI | Hasta 300 DPI para separaciones de film | Fuentes secundarias | ⚠️ Media |
| Ángulos halftone configurables | 0°, 45°, 22.5° estándar para evitar moiré | Fuentes secundarias | ⚠️ Media |

---

## 3. Fuentes Consultadas

| # | Fuente | Tipo | URL/Descripción |
|---|---|---|---|
| 1 | Doron Supply – Página de producto | Oficial | doronsupply.com/product/dithertone-pro |
| 2 | Doron Supply – Documentación/Guía | Oficial | doron.supply (documentación) |
| 3 | YouTube – DITHERTONE Pro Guides (playlist) | Oficial | Canal de Doron Studio |
| 4 | BrushesPack.com – Review | Tercero | Reseña detallada del plugin |
| 5 | Kopanko.com – Review | Tercero | Análisis de efectos modulación/CRT |
| 6 | Reddit – Discusiones | Comunidad | Threads sobre uso y workflow |
| 7 | Facebook – Posts de Doron Supply | Oficial | Demos y anuncios |
| 8 | Adobe.com – Documentación Render Video | Referencia | Exportación de video desde Photoshop |
| 9 | Literatura técnica de algoritmos | Académica | Floyd-Steinberg 1976, Bayer matrices, etc. |

---

## 4. Limitaciones de esta Investigación

> [!WARNING]
> Esta investigación se basa exclusivamente en fuentes públicas. No se ha tenido acceso al plugin para verificar controles exactos, rangos de parámetros, nombres internos de algoritmos, ni el código fuente.

- Los nombres exactos de los 40+ algoritmos no están documentados públicamente en su totalidad
- Los rangos numéricos de los sliders (min/max/step) no se conocen
- La implementación interna de "Ink Bleed", "Rounding" y "2X Sampler" es propietaria
- No se ha verificado si los modos de color (Mono/Tonal/Indexed/RGB) corresponden a pipeline separados o a variaciones de parámetros
- El mecanismo exacto de batch rendering (¿paralelo o secuencial?) no está documentado

---

## 5. Hipótesis Técnicas (Requieren Verificación)

| ID | Hipótesis | Fundamento | Experimento propuesto |
|---|---|---|---|
| H1 | "Ink Bleed" es un blur gaussiano aplicado después del dithering | Comportamiento visual típico de post-blur en patrones binarios | Aplicar dithering + blur gaussiano a una imagen de prueba y comparar con capturas del plugin |
| H2 | "Rounding" utiliza una operación morfológica (closing/opening) | La descripción de "redondear esquinas" es consistente con morfología matemática | Implementar closing morfológico sobre un patrón dithered y comparar |
| H3 | "Pixel Dispersion" añade jitter aleatorio a las coordenadas del threshold map | Descripción de "controlled randomness" | Implementar Bayer + jitter y comparar resultados |
| H4 | "Texture Depth" es un factor de ganancia en el mapa de umbrales | Controla contraste entre elementos dithered y fondo | Escalar el threshold map por un factor y observar el efecto |
| H5 | La modulación FM sigue gradientes de luminancia de la imagen | "Lines flow along contours" | Calcular campo de gradientes y modular frecuencia de líneas |
| H6 | El "2X Sampler" renderiza a 2× resolución y luego hace downscale | Nombre sugiere supersampling | Comparar dithering a 1× vs renderizar a 2× y reducir |
| H7 | Los modos Mono/Tonal/Indexed/RGB son configuraciones del pipeline de cuantización | Afectan cómo se mapean colores antes del dithering | Implementar cada modo como un cuantizador diferente |
| H8 | El batch render itera secuencialmente sobre frames del timeline | Limitación inherente de UXP/Photoshop | Observar en los tutoriales si muestra barra de progreso secuencial |
