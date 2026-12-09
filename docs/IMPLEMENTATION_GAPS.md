# Gaps de implementación — DitherStudio

Fecha de revisión: 2026-11-24.

## Completado en este bloque

- Kernels de error-diffusion reutilizables conceptualmente y alineados entre TypeScript y Rust.
- Jarvis–Judice–Ninke, Sierra 2-row y Stevenson–Arce.
- Intensidad de difusión y escaneo serpenteante en la ruta TypeScript/Worker.
- Campos de configuración opcionales para no romper presets antiguos.

## Parcial

- El puente Tauri todavía selecciona explícitamente Floyd–Steinberg/Atkinson en su dispatcher de alto nivel; los nuevos kernels existen en el core Rust pero requieren conectar nuevos discriminantes de IPC para paridad completa.
- `seed` está reservado en el contrato, pero los algoritmos deterministas actuales no necesitan aleatoriedad y todavía no exponen un modo noise seeded.
- ASCII, CRT/FM, CMYK, exportación TIFF/ZIP/GIF/MP4, WebGPU, tiles y dashboard visual siguen siendo capacidades parciales o ausentes en la aplicación principal.

## Verificación

- `dither-desktop`: `npm.cmd run build` pasa.
- `dither-desktop`: no define script `test`.
- `ditherlab`: `npm.cmd run build` conserva errores de configuración existentes (`rootDir`, DOM types y referencias cruzadas); requiere una corrección de arquitectura de tsconfig antes de poder usarlo como gate.
- `cargo test`: ejecutado; la compilación debe repetirse como gate final tras completar el dispatcher Tauri.
