# Publicación de DitherStudio

## Crear el ejecutable Windows

Desde `dither-desktop`:

```powershell
npm.cmd run tauri:build:windows
```

El instalador NSIS se genera en `src-tauri/target/release/bundle/nsis/`.
También se puede generar el bundle completo con `npm.cmd run tauri:build`.

## Actualizaciones firmadas

La aplicación ya integra el plugin updater, verifica la firma del artefacto con la clave pública configurada, permite buscar actualizaciones desde **Buscar actualizaciones** y genera los artefactos firmados de Tauri al compilar. La clave privada local se creó fuera del proyecto en `%LOCALAPPDATA%\DitherStudio\updater.key`; no la copies al repositorio ni la compartas. La clave no tiene contraseña, por lo que su ACL local está restringida a la cuenta actual; para CI, almacénala como secreto protegido.

GitHub Releases está configurado como proveedor y las publicaciones se pueden automatizar desde una etiqueta `v*`. Antes de publicar:

1. GitHub Releases está configurado como proveedor. `plugins.updater.endpoints` usa `https://github.com/skull222/DitherStudio/releases/latest/download/latest.json`. El repositorio debe tener habilitados Releases.
2. La clave pública actual ya está configurada en `plugins.updater.pubkey`; no cambies esta configuración sin modificar también la clave privada de firma.
3. En GitHub, abre **Settings > Secrets and variables > Actions** y crea `TAURI_SIGNING_PRIVATE_KEY` con el contenido completo de `%LOCALAPPDATA%\DitherStudio\updater.key`. Esta clave no tiene contraseña, así que `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` puede quedar vacío.
4. Incrementa la versión de `src-tauri/tauri.conf.json` y la versión del paquete si corresponde.
5. Confirma y crea una etiqueta que coincida con la versión, por ejemplo `v0.1.2`, y súbela: `git push origin v0.1.2`. El workflow `.github/workflows/release-desktop.yml` compilará, firmará y publicará el instalador y `latest.json` en GitHub Releases.
6. Valida en un equipo de prueba: instala la versión anterior, publica una versión posterior firmada, pulsa **Buscar actualizaciones**, acepta la instalación y confirma que la aplicación reinicia en la nueva versión. También verifica que una firma inválida sea rechazada.
