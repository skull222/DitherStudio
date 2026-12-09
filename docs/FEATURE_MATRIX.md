# FEATURE_MATRIX.md — DitherTone Pro: Matriz de Características

> **Fecha:** 2026-10-23  
> **Método:** Análisis de caja negra sobre fuentes públicas  
> **Leyenda de confianza:**  
> - ✅ **Alta** — Evidencia directa (página oficial, tutoriales de video, documentación)  
> - ⚠️ **Media** — Evidencia indirecta (reseñas, inferencia de fuentes múltiples)  
> - ❓ **Baja** — Hipótesis basada en nomenclatura o prácticas de la industria  
> - 🔴 **Pendiente** — No se ha podido verificar; requiere acceso al producto o experimentación

---

## 1. Algoritmos de Dithering

### Estado de implementación local (2026-11-24)

Jarvis–Judice–Ninke, Sierra 2-row y Stevenson–Arce están implementados en el motor TypeScript y en Rust. Burkes, Stucki, Sierra y Sierra Lite conservan soporte RGB/paleta en TypeScript. El escaneo serpenteante y la intensidad de difusión son parámetros explícitos del pipeline TypeScript; Rust acepta el escaneo serpenteante en su configuración de bajo nivel.

| # | Algoritmo / Familia | Tipo | Verificado | Confianza | Notas |
|---|---|---|---|---|---|
| 1 | Floyd-Steinberg | Error Diffusion | ✓ | ✅ Alta | Kernel `[- X 7; 3 5 1]/16`. Mencionado explícitamente en tutoriales. |
| 2 | Atkinson | Error Diffusion | ✓ | ✅ Alta | Distribuye 6/8 del error. Mencionado en demos. |
| 3 | Burkes | Error Diffusion | ✓ | ⚠️ Media | Inferido del recuento de 40+ algoritmos y práctica estándar. |
| 4 | Jarvis-Judice-Ninke | Error Diffusion | ✓ | ⚠️ Media | Algoritmo estándar; probable por el recuento. |
| 5 | Stucki | Error Diffusion | ○ | ⚠️ Media | Algoritmo estándar; probable. |
| 6 | Sierra (3-row) | Error Diffusion | ○ | ⚠️ Media | Familia Sierra completa probable. |
| 7 | Sierra (2-row) | Error Diffusion | ○ | ⚠️ Media | Variante común. |
| 8 | Sierra Lite (2-4A) | Error Diffusion | ○ | ⚠️ Media | Variante ligera. |
| 9 | Stevenson-Arce | Error Diffusion | ○ | ❓ Baja | Menos común; posible. |
| 10 | Bayer 2×2 | Ordered | ✓ | ✅ Alta | Mencionado explícitamente. |
| 11 | Bayer 4×4 | Ordered | ✓ | ✅ Alta | Tamaño de matriz estándar. |
| 12 | Bayer 8×8 | Ordered | ✓ | ✅ Alta | Tamaño de matriz estándar. |
| 13 | Bayer 16×16 | Ordered | ○ | ⚠️ Media | Extensión lógica de la serie. |
| 14 | Halftone - Dot | Halftone | ✓ | ✅ Alta | Demostrado en tutoriales. |
| 15 | Halftone - Line | Halftone | ✓ | ✅ Alta | Demostrado en tutoriales. |
| 16 | Halftone - Clustered Dot | Halftone | ✓ | ⚠️ Media | Consistente con la descripción de "print-style". |
| 17 | FM Modulation (contour-following) | Modulación | ✓ | ✅ Alta | "Lines flow along contours". Demos de video. |
| 18 | CRT Scanline | Glitch / CRT | ✓ | ✅ Alta | Demos de video. Simulación de scanlines de monitor CRT. |
| 19 | Circuit-Bending | Glitch | ✓ | ⚠️ Media | Mencionado como estilo en reseñas. |
| 20 | Noise-based random | Noise | ○ | ⚠️ Media | Inferido; categoría estándar para completar 40+. |
| 21-40+ | Algoritmos no identificados | Varios | ✗ | 🔴 Pendiente | No se conocen nombres ni detalles de todos los algoritmos. |

---

## 2. Sistema de Paletas y Color

| # | Característica | Verificado | Confianza | Evidencia |
|---|---|---|---|---|
| 1 | Full-color dithering (multi-color, no solo 1-bit) | ✓ | ✅ Alta | Página producto, demos Facebook |
| 2 | Extracción automática de paleta (hasta 64 colores) | ✓ | ✅ Alta | Página producto |
| 3 | Paletas curadas built-in (retro) | ✓ | ✅ Alta | Página producto |
| 4 | Paletas curadas built-in (pastel) | ✓ | ✅ Alta | Página producto |
| 5 | Paletas curadas built-in (vibrante) | ✓ | ✅ Alta | Página producto |
| 6 | Paleta Game Boy (DMG-01) | ✓ | ✅ Alta | Tutoriales YouTube |
| 7 | Paleta Macintosh 1-bit | ✓ | ⚠️ Media | Mencionada en contexto de demos |
| 8 | Importar paleta desde imagen externa | ✓ | ✅ Alta | Página producto |
| 9 | Número total de paletas built-in | ✗ | 🔴 Pendiente | No documentado públicamente |
| 10 | Modo Mono | ✓ | ✅ Alta | Documentación |
| 11 | Modo Tonal | ✓ | ✅ Alta | Documentación |
| 12 | Modo Indexed | ✓ | ✅ Alta | Documentación |
| 13 | Modo RGB | ✓ | ✅ Alta | Documentación |
| 14 | Separación tonal (sombras/medios/altas) | ✓ | ✅ Alta | Tutoriales |
| 15 | Mapeo tri-tono con colores independientes | ✓ | ⚠️ Media | Tutoriales YouTube |

---

## 3. Controles de Preprocesamiento

| # | Control | Verificado | Confianza | Rango (si conocido) |
|---|---|---|---|---|
| 1 | Blur (suavizado) | ✓ | ✅ Alta | 🔴 Desconocido |
| 2 | Sharpen (nitidez) | ✓ | ✅ Alta | 🔴 Desconocido |
| 3 | Brightness (brillo) | ✓ | ✅ Alta | 🔴 Desconocido |
| 4 | Contrast (contraste) | ✓ | ✅ Alta | 🔴 Desconocido |
| 5 | Noise (ruido) | ✓ | ✅ Alta | 🔴 Desconocido |
| 6 | Denoise (reducción de ruido) | ✓ | ✅ Alta | 🔴 Desconocido |

---

## 4. Efectos de Post-procesamiento / Simulación de Impresión

| # | Parámetro | Verificado | Confianza | Descripción funcional |
|---|---|---|---|---|
| 1 | Ink Bleed | ✓ | ✅ Alta | Suaviza bordes — simula sangrado de tinta |
| 2 | Rounding | ✓ | ✅ Alta | Redondea esquinas de clusters de píxeles |
| 3 | Pixel Dispersion | ✓ | ✅ Alta | Aleatoriedad controlada en la distribución |
| 4 | Texture Depth | ✓ | ✅ Alta | Profundidad dimensional contraste/fondo |
| 5 | Choke | ✓ | ⚠️ Media | Contrae bordes del patrón (pre-prensa) |
| 6 | Spread | ✓ | ⚠️ Media | Expande bordes del patrón (pre-prensa) |
| 7 | 2X Sampler | ✓ | ⚠️ Media | Supersampling para bordes nítidos |
| 8 | Scale / DPI control | ✓ | ⚠️ Media | Control de escala de píxeles y resolución |

---

## 5. Flujo de Trabajo y Exportación

| # | Característica | Verificado | Confianza | Notas |
|---|---|---|---|---|
| 1 | Vista previa en tiempo real | ✓ | ✅ Alta | Sliders actualizan canvas en vivo |
| 2 | Flujo no destructivo (capas RGB) | ✓ | ✅ Alta | Opera sobre capas estándar de PS |
| 3 | Panel UXP integrado | ✓ | ✅ Alta | No ventana separada |
| 4 | Batch render para animación | ✓ | ✅ Alta | Procesa frames de timeline |
| 5 | Exportación MP4/H.264 | ✓ | ✅ Alta | Via Adobe Media Encoder |
| 6 | Exportación secuencia PNG/TIFF | ✓ | ✅ Alta | Via Render Video de PS |
| 7 | Opciones de canal alfa | ✓ | ✅ Alta | None/Straight/Premultiplied |
| 8 | Separación de capas para serigrafía | ✓ | ⚠️ Media | Cada color en capa separada |

---

## 6. Requisitos del Sistema

| # | Requisito | Verificado | Confianza |
|---|---|---|---|
| 1 | Adobe Photoshop 2023+ (UXP) | ✓ | ✅ Alta |
| 2 | macOS Big Sur+ | ✓ | ✅ Alta |
| 3 | Windows 10/11 64-bit | ✓ | ✅ Alta |
| 4 | RAM mínimo 8 GB (16 GB recomendado) | ✓ | ✅ Alta |
| 5 | Intel i5 moderno o Apple Silicon | ✓ | ✅ Alta |
| 6 | Perfil sRGB 8-bit recomendado | ✓ | ✅ Alta |

---

## 7. Características NO Verificadas (Pendientes)

| # | Característica | Razón |
|---|---|---|
| 1 | Lista completa de los 40+ algoritmos | No publicada en su totalidad |
| 2 | Rangos numéricos de todos los sliders | Requiere acceso al plugin |
| 3 | Nombres internos exactos de parámetros | Requiere acceso al plugin |
| 4 | Número exacto de paletas curadas | No documentado |
| 5 | Implementación interna de Ink Bleed | Propietaria |
| 6 | Implementación interna de Rounding | Propietaria |
| 7 | Implementación interna del 2X Sampler | Propietaria |
| 8 | Pipeline interno por modo de color | Propietaria |
| 9 | Rendimiento de batch render (velocidad, limitaciones) | Requiere pruebas |
| 10 | Soporte para formatos de imagen más allá de PSD | No verificado |
