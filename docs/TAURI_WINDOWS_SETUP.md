# Guía de Entorno, Compilación y Arquitectura: DitherStudio en Windows con Tauri 2

Esta guía documenta la verificación de dependencias en Windows, los pasos de configuración del entorno para compilar aplicaciones con **Tauri 2**, y la arquitectura desacoplada implementada para integrar el motor de imagen en **DitherStudio** con **React**, **TypeScript** y **Rust**.

---

## 1. Verificación del Entorno en Windows

Tauri 2 en Windows requiere los siguientes componentes nativos:

| Componente | Requisito | Estado en el Sistema Verificado |
|---|---|---|
| **Sistema Operativo** | Windows 10 / 11 (x64 o ARM64) | Windows 10.0.26300 x86_64 (X64) |
| **Microsoft C++ Build Tools** | Visual Studio 2022 o Build Tools con C++ | Visual Studio Build Tools 2026 |
| **Microsoft Edge WebView2** | WebView2 Evergreen Runtime | Instalado (Versión 155.0.4283.62) |
| **Rust Toolchain** | Rustc y Cargo estables | Rustc 1.99.1 / Cargo 1.99.1 (`stable-x86_64-pc-windows-msvc`) |
| **Rustup** | Gestor de toolchains de Rust | Rustup 1.29.2 |
| **Node.js & Gestor de Paquetes** | Node.js LTS (v18+) y npm | Node.js v24.22.1 / npm 12.2.1 |
| **Tauri CLI** | `@tauri-apps/cli` versión 2.x | `@tauri-apps/cli` v2.12.4 |

### Comprobación de Diagnóstico con Tauri
Para auditar la compatibilidad del sistema, ejecutar:
```powershell
npx @tauri-apps/cli@2 info
```

---

## 2. Instalación de Dependencias desde Cero (Guía Paso a Paso)

Si configuras una máquina Windows limpia:

1. **Instalar Microsoft Visual Studio C++ Build Tools**:
   - Descarga el instalador desde [visualstudio.microsoft.com](https://visualstudio.microsoft.com/visual-cpp-build-tools/).
   - Selecciona la carga de trabajo **"Desarrollo para el escritorio con C++"** (*Desktop development with C++*).
   - Asegúrate de incluir el componente **Windows 10/11 SDK**.

2. **Instalar Rust**:
   - Descarga `rustup-init.exe` desde [rustup.rs](https://rustup.rs).
   - En el asistente de instalación, selecciona la opción por defecto `1) Proceed with standard installation (default - msvc)`.
   - Reinicia la consola para cargar las variables en `$env:PATH` (`$HOME\.cargo\bin`).

3. **Verificar WebView2**:
   - Windows 10 y Windows 11 modernos ya incluyen WebView2 por defecto.
   - Si no está presente, descargar el instalador perenne de [Microsoft WebView2](https://developer.microsoft.com/microsoft-edge/webview2/).

4. **Instalar Node.js**:
   - Descargar el instalador `.msi` de Node.js v20+ o v24 LTS desde [nodejs.org](https://nodejs.org).

---

## 3. Arquitectura del Proyecto DitherStudio

El proyecto se estructuró siguiendo una estricta separación de responsabilidades:

```
Dither/
├── ditherlab/                     # Núcleo de algoritmos y motor original
│   ├── rust-engine/               # Crate Rust con tauri_bridge, bayer, error diffusion
│   └── src/engine/                # Implementaciones de referencia y corpus
│
└── dither-desktop/                # Aplicación de escritorio Tauri 2 + React + TypeScript
    ├── src-tauri/                 # Backend nativo de Tauri 2 (Rust)
    │   ├── capabilities/          # Permisos core:default y ventana principal
    │   ├── src/
    │   │   ├── lib.rs             # Comandos invocables: dither_image, ping_engine
    │   │   └── main.rs            # Punto de entrada de la aplicación
    │   ├── tauri.conf.json        # Configuración de ventana (1360x880, min 960x640)
    │   └── Cargo.toml             # Enlace directo con dither-engine (path local)
    │
    └── src/                       # Frontend profesional React 19 + TypeScript
        ├── components/            # Componentes de interfaz aislados
        │   ├── Header.tsx         # Barra superior, marca, selector de muestras, rendimiento
        │   ├── Viewport.tsx       # Lienzo interactivo, zoom/pan, cortina split antes/después
        │   ├── Sidebar.tsx        # Panel de algoritmos, cuantización, paletas, alfa, filtros
        │   ├── PresetDrawer.tsx   # Biblioteca de estilos retro y presets de usuario
        │   ├── HistoryDrawer.tsx  # Historial temporal con saltos de estado (Undo/Redo)
        │   ├── ExportModal.tsx    # Modal de exportación PNG/JPEG con escala y dimensiones
        │   └── Toast.tsx          # Notificaciones no bloqueantes y manejo de errores
        ├── engine/                # Motor de procesamiento desacoplado
        │   ├── dither-algorithms.ts # Algoritmos matemáticos y modelos de luminancia
        │   ├── engine-bridge.ts   # Puente unificado Tauri Rust / Web Worker con cancelación
        │   ├── worker.ts          # Web Worker en hilo secundario (cero lag en UI)
        │   ├── image-resizer.ts   # Generación de proxy para previsualización y redimensionado
        │   ├── palettes.ts        # Paletas retro (Game Boy, CGA, Neón, CRT Ámbar, etc.)
        │   ├── presets.ts         # Presets de fábrica curados
        │   └── sample-images.ts   # Muestras sintéticas generadas proceduralmente
        ├── state/
        │   └── useDitherProject.ts # Gestor central del estado del proyecto
        └── types/
            └── index.ts           # Definiciones estrictas de TypeScript
```

---

## 4. Principios Clave de Diseño y Rendimiento

### A. No Bloquear la Interfaz Durante Cálculos
- Todas las operaciones de tramado en tiempo real se delegan a hilos secundarios:
  - En la aplicación nativa Tauri: a través del comando asíncrono Rust `dither_image`.
  - En el navegador o vista previa: a través de un **Web Worker** con buffers transferibles (`ArrayBuffer`).
- El hilo principal de React jamás ejecuta bucles de convolución o cuantización pesada, manteniendo 60 FPS estables durante el arrastre de controles.

### B. Cancelación de Trabajos Obsoletos de Previsualización
- Cada petición genera un identificador de secuencia (`sequenceCounter`).
- Cuando el usuario mueve rápidamente un deslizador (por ejemplo, el contraste o los niveles), las peticiones previas en cola se marcan como obsoletas y se descartan en cuanto retornan, evitando parpadeos o sobreescritura con estados antiguos.

### C. Proxy de Previsualización Reducido
- Si el usuario carga una imagen grande (por ejemplo, 4K, 8K o fotografías de alta densidad), el sistema genera un proxy optimizado de hasta 1024 px para la previsualización interactiva instantánea.

### D. Exportación Final a Resolución Completa
- El modal de exportación procesa la imagen original sin pérdida a la resolución solicitada:
  - Resolución nativa del archivo original.
  - Escala entera pixel-art: 0.5x, 1x, 2x, 4x, 8x.
  - Dimensiones personalizadas en píxeles (ancho × alto) con o sin proporción bloqueada.
  - Formatos: PNG (lossless) y JPEG con control de calidad (1% a 100%).

### E. Procesamiento 100% Local y Privado
- Las imágenes nunca se transmiten a APIs externas, servidores remotos ni servicios de telemetría.
- El procesamiento se ejecuta en la GPU/CPU local del usuario.

---

## 5. Instrucciones de Ejecución y Pruebas

### Modo Desarrollo Frontend (Vite)
Para iniciar el servidor de desarrollo en el puerto local:
```powershell
cd dither-desktop
npm run dev
```

### Ejecutar Pruebas Automatizadas
Para verificar el conjunto completo de pruebas unitarias y de integración de los algoritmos:
```powershell
cd dither-desktop
npx vitest run
```
*Resultado: 13 pruebas aprobadas (100% éxito).*

### Compilación de Producción del Frontend
```powershell
cd dither-desktop
npm run build
```

### Ejecución de Escritorio Tauri en Windows
Para compilar y lanzar la ventana nativa de escritorio de Tauri 2:
```powershell
cd dither-desktop
npx tauri dev
```
Para generar el instalador MSI / ejecutable de producción:
```powershell
cd dither-desktop
npx tauri build
```
El instalador generado se ubica en `dither-desktop/src-tauri/target/release/bundle/msi/`.
