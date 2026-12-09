# Mejoras del panel de color y paletas

## Experiencia visual

- Se reorganizaron los modos de color en una cuadrícula de cuatro opciones para facilitar su lectura y selección en el panel lateral.
- La biblioteca de paletas ahora tiene una tarjeta visual propia, con búsqueda, filtros por categoría y un contador de resultados.
- Cada paleta presenta una muestra de sus colores y el número total de tonos. La paleta activa también se muestra en una vista previa independiente, incluida la personalizada.
- Se mejoraron los estados activo, hover y foco, el contraste de las muestras y la presentación vacía cuando no hay coincidencias.
- El área de importación HEX y el generador de gradientes ahora agrupan mejor sus controles y muestran sus formatos y límites.
- El generador de gradientes ahora incluye una barra de vista previa y controles RGB para cada parada de color.
- Se pueden insertar colores en el gradiente y eliminar paradas adicionales; siempre se conservan al menos dos colores.

## Cambios internos y accesibilidad

- Las paletas integradas se filtran por nombre y categoría sin alterar los datos ni el identificador de selección.
- Las opciones de modo y las paletas integradas son botones con estado `aria-pressed`, operables con teclado y con un indicador visual de selección.
- Se añadieron etiquetas accesibles a la búsqueda y al grupo de modos de color; los errores de importación continúan anunciándose como alertas.
- El generador permite seleccionar de 2 a 256 tonos; el límite se valida en `generateMultiStopGradientPalette`.
- La paleta generada interpola de manera uniforme entre todas las paradas RGB configuradas, incluidos los extremos.
- La selección continúa usando `handlePaletteSelect` y `resolveEffectivePalette`, por lo que la importación, las paletas integradas y la salida indexada conservan el flujo actual.

## Preservación de color original

- Se incorporó el modo `RGB original` para tramado en color sin convertir cada píxel a escala de grises.
- Floyd–Steinberg y Atkinson difunden errores independientes por canal; Bayer aplica cuantización y umbral a cada canal RGB.
- Los semitonos mantienen el tono de la imagen y modulan la cobertura sobre un fondo claro.
- El mapeo tonal no sobrescribe la salida RGB, y el modo conserva el comportamiento de niveles y transparencia configurado.

## Archivos actualizados

- `dither-desktop/src/components/Sidebar.tsx`
- `dither-desktop/src/App.css`
- `dither-desktop/src/engine/palettes.ts`
- `dither-desktop/src/engine/dither-algorithms.ts`
- `dither-desktop/src/engine/halftone.ts`
- `dither-desktop/src/tests/engine.test.ts`
