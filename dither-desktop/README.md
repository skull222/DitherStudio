# DitherStudio Desktop (`dither-desktop`)

Aplicación de escritorio (Tauri 2 + React + TypeScript + Rust) para tramado (*dithering*), semitonos (*halftone*), separación CMYK y procesamiento de imágenes de alta precisión.

---

## Instalación y compilación

### Requisitos
- **Node.js 20+** (24+ si se usa la integración opcional con DitherEffect) y **npm**.
- **Rust** (`rustup`, `cargo`, `rustc`) y los requisitos nativos de **Tauri 2** para tu sistema operativo (en Windows: WebView2 y Visual Studio Build Tools C++).

### Ejecutar en desarrollo
```bash
cd dither-desktop
npm install
npm run tauri:dev
```

Para ejecutar solo la interfaz web en navegador (usando el motor Web Worker):
```bash
npm run dev
```

### Compilar instalador de escritorio
```bash
npm run tauri:build
# En Windows (NSIS):
npm run tauri:build:windows
```

---

## Controles principales y atajos de teclado

### Barra superior
- **Abrir Imagen**: carga una imagen local o arrástrala directamente al visor.
- **Abrir Proyecto / Guardar (`Ctrl+O` / `Ctrl+S`)**: guarda y restaura archivos `.ditherproj` con la imagen original incrustada, la configuración actual, el historial de cambios y el estado del visor (zoom, desplazamiento y modo de vista).
- **Muestras de prueba**: imágenes sintéticas integradas para probar algoritmos rápidamente.
- **Indicador de motor**: muestra el tiempo de procesamiento y si se usó **Rust Native** (comando nativo Tauri para algoritmos compatibles) o **Worker** (Web Worker JavaScript).
- **Deshacer / Rehacer (`Ctrl+Z` / `Ctrl+Y` o `Ctrl+Shift+Z`)**: navega por el historial de cambios, el cual también se persiste automáticamente entre sesiones junto con la imagen actual.
- **Presets / Historial / CMYK / Visual Lab / DitherEffect / Exportar (`Ctrl+E`)**: acceso a biblioteca de presets, línea de tiempo, separación de tintas CMYK, laboratorio visual, motor opcional DitherEffect y exportación.

### Visor (`Viewport`)
- **Modos de vista**: `Dividida` (cortina interactiva Antes/Después), `Dual` (lado a lado), `Tramado` y `Original`.
- **Mouse y pantalla táctil**:
  - Arrastrar con 1 dedo o clic izquierdo: desplazar (*pan*) o mover la línea divisoria en modo `Dividida`.
  - Pellizco con 2 dedos (*pinch-to-zoom*) o rueda del ratón: acercar / alejar.
- **Teclado** (con el visor enfocado mediante `Tab` o clic):
  - `Flechas` (`Shift` + `Flechas` para pasos grandes): desplazar la imagen.
  - `+` / `-`: aumentar o reducir zoom.
  - `0` / `F`: ajustar a pantalla (`1:1` o encuadre completo).
  - `1`: zoom al 100%.
  - En modo `Dividida`, puedes tabular hasta el control de la línea divisoria y moverlo con `Flecha Izquierda` / `Flecha Derecha` (`Home` / `End` para extremos).
- **Píxeles Nítidos**: alterna entre renderizado pixelado (`image-rendering: pixelated`) y suavizado.

---

## Formatos y límites de importación y exportación

### Importación
- **Imágenes soportadas**: PNG, JPEG, WebP, GIF, BMP y SVG (decodificadas localmente en el navegador/WebView sin subir archivos a servidores externos).
- **Proyectos**: archivos `.ditherproj` (JSON v1 autocontenido con imagen en Base64 PNG, configuración, historial y estado del visor).
- **Vista previa en tiempo real**: para mantener la fluidez interactiva, el visor procesa una copia de trabajo (*proxy*) limitada a **1024 px** en su lado mayor; al exportar se procesa la imagen a resolución completa.

### Exportación
- **Formatos de imagen**: **PNG**, **JPEG**, **WebP** y **TIFF** (incluye soporte opcional de exportación por capas y separación de placas **CMYK** en archivo `.zip`).
- **Escala y dimensiones**: escalas predefinidas o dimensiones personalizadas entre **1 px y 16 384 px** por lado (con bloqueo opcional de relación de aspecto).
- **Exportación por lotes**: permite procesar múltiples imágenes con la configuración actual y cancelar en curso.

---

## Solución de problemas comunes

- **El historial o proyecto no se conserva al cerrar**: verifica que el almacenamiento local (`localStorage` e `IndexedDB`) esté habilitado en el WebView/navegador. También puedes guardar un respaldo explícito en disco con **Guardar** (`.ditherproj`).
- **El indicador muestra `Worker` en lugar de `Rust Native`**: el motor Rust nativo se activa dentro de la app de escritorio Tauri para los algoritmos estándar compatibles (Floyd-Steinberg, Atkinson, Jarvis-Judice-Ninke, Sierra-2, Stevenson-Arce, Bayer, Threshold, Halftone Dot/Line/Clustered y Golden Tonal) sin pre-filtros exclusivos de JS. Si usas un filtro o modo exclusivo de JS (por ejemplo `one-color`, `tonalMapping`, `ASCII`, `burkes`, etc.), la app cambia automáticamente al Web Worker.
- **Accesibilidad de diálogos**: los paneles modales se abren enfocando su primer control, mantienen el foco dentro mientras están abiertos, se cierran con `Escape` y devuelven el foco al control que los abrió.
- **Error al compilar Tauri en Windows**: revisa `docs/TAURI_WINDOWS_SETUP.md` para confirmar que WebView2, Rust (`msvc`) y las herramientas de compilación C++ están instaladas.
- **La integración con DitherEffect falla**: asegúrate de tener Node.js 24+ en `PATH`, la ruta correcta al paquete `DitherEffect` (con `package.json` y `src/host.mjs`) y un ejecutable de Chromium válido configurado en la UI.

---

## Optional DitherEffect engine

The desktop app has an optional **DitherEffect** workspace backed by the local DitherEffect package. It discovers looks, parameters, effects, output formats, and the engine's versioned recipe schema at runtime; it does not copy or bundle the package's renderer or assets.

The integration requires Node.js 24 or newer on `PATH`, an installed DitherEffect package directory containing `package.json` and `src/host.mjs`, the package's built `app` assets and dependencies, and a Chromium executable. DitherStudio detects Chrome, Edge, Brave, Opera GX, or Vivaldi in common install locations and lets the user edit the executable path. Firefox is not supported by this Chromium-based integration. DitherEffect is not bundled with DitherStudio, so each machine must have these local requirements installed.

This workspace supports image and video sources, grayscale/RGB look controls, compatible effects with their published settings, all output formats reported by the local engine (PNG, JPEG, WebP, GIF, MP4, and ZIP), audio and auxiliary recipe assets, and generated sources through advanced recipes. Advanced recipes use the installed engine's own recipe schema, examples, validator, and render support checks. Video/audio codecs and model-backed features remain subject to the installed package's runtime capabilities and local assets.
