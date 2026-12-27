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

GitHub Releases está configurado como proveedor para `skull222/DitherStu` y las publicaciones se automatizan al subir una etiqueta `v*`. La versión inicial de esta publicación es `1.1.0`, con la etiqueta `v1.1.0`. Antes de publicar:

1. En GitHub, abre **Settings > Secrets and variables > Actions** y crea `TAURI_SIGNING_PRIVATE_KEY` con el contenido completo de `%LOCALAPPDATA%\DitherStudio\updater.key`. No subas ni compartas esta clave. No tiene contraseña, así que `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` puede quedar sin configurar.
2. La clave pública correspondiente ya está configurada en `plugins.updater.pubkey`; no la cambies sin actualizar también la clave privada.
3. Mantén la misma versión en `dither-desktop/package.json`, `dither-desktop/src-tauri/Cargo.toml` y `dither-desktop/src-tauri/tauri.conf.json`. Actualiza también los lockfiles correspondientes.
4. Confirma y sube los cambios a `main`. Luego crea y sube la etiqueta de esa versión, por ejemplo:

   ```powershell
   git tag v1.1.0
   git push origin v1.1.0
   ```

5. El workflow `.github/workflows/release-desktop.yml` compilará, firmará y publicará el instalador NSIS y `latest.json` en GitHub Releases. Usa el `GITHUB_TOKEN` de Actions, con permiso `contents: write`; no se necesita un token personal adicional.
6. Valida en un equipo de prueba: instala la versión anterior, publica una versión posterior firmada, pulsa **Buscar actualizaciones**, acepta la instalación y confirma que la aplicación reinicia en la nueva versión. También verifica que una firma inválida sea rechazada.
