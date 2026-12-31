# Publicación de DitherStudio

## Compilar el instalador de Windows

Desde `dither-desktop`:

```powershell
npm.cmd run tauri:build:windows
```

El instalador NSIS aparece en `src-tauri/target/release/bundle/nsis/`. Para crear todos los bundles configurados, ejecuta `npm.cmd run tauri:build`.

## Preparar una versión

Antes de publicar, actualiza la versión en `package.json`, `src-tauri/Cargo.toml` y `src-tauri/tauri.conf.json`, junto con sus lockfiles. Revisa el resultado con `npm.cmd run check` desde `dither-desktop` y compila el instalador de Windows.

El workflow `.github/workflows/release-desktop.yml` publica cuando se sube una etiqueta `v*`. Usa la versión configurada en Tauri para nombrar la etiqueta y el release, por ejemplo `v1.4.0`.

## Actualizador firmado

El actualizador verifica artefactos con la clave pública configurada en `src-tauri/tauri.conf.json`. GitHub Actions necesita el secreto `TAURI_SIGNING_PRIVATE_KEY` con la clave privada correspondiente. Mantén esa clave fuera del repositorio y de los artefactos. Si la clave tiene contraseña, configura `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.

El workflow utiliza `GITHUB_TOKEN` con permiso `contents: write`. Después de publicar, valida la actualización desde una instalación anterior y prueba que la app rechace un artefacto con firma inválida.

## DitherEffect

DitherEffect es una integración local opcional y no se incluye en el instalador. Cada equipo necesita Node.js 24 o posterior y el paquete DitherEffect construido con sus dependencias. La app detecta Chrome, Edge, Brave, Opera GX o Vivaldi en rutas conocidas y permite editar manualmente el ejecutable desde el panel DitherEffect.
