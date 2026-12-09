# DitherLab — Infraestructura de Evaluación Visual

Infraestructura de pruebas, evaluación visual y comparación métrica de algoritmos de dithering para DitherLab, con soporte determinista y preparación para motor nativo Rust.

---

## 📁 Estructura del Proyecto

```
ditherlab/
├── corpus/
│   ├── reference/       # Imágenes sintéticas deterministas de referencia (.png + .meta.json)
│   ├── generated/       # Resultados generados por los motores (.png)
│   ├── diff/            # Mapas de diferencia amplificada (|A - B| × 5)
│   └── manifest.json    # Catálogo integral con SHA-256, tamaños, categorías y procedencia
├── experiments/
│   ├── experiment-log.json  # Registro JSON de experimentos, parámetros, métricas y reproducibilidad
│   ├── dashboard.html       # Dashboard HTML interactivo multi-experimento
│   └── view-EXP-*.html      # Vistas individuales 4-up (Original, Resultado, Diff, Zoom 400%)
├── rust-engine/         # Crate Rust para motor de alto rendimiento (SIMD/WASM/NAPI)
│   ├── Cargo.toml
│   └── src/
│       ├── lib.rs
│       ├── bayer.rs
│       └── error_diffusion.rs
├── src/
│   ├── catalog/         # Manejador de manifiesto y cálculo de hashes SHA-256
│   ├── comparison/      # Métricas MAE, RMSE, histogramas y renderizado de diferencias
│   ├── corpus/          # Generador de imágenes sintéticas deterministas (17 patrones)
│   ├── engine/          # Puente TypeScript y stubs de referencia (Bayer, Floyd-Steinberg, Atkinson)
│   ├── experiment/      # Runner de experimentos y esquema JSON de seguimiento
│   └── viewer/          # Generador de vistas HTML interactivas con inspección de píxel
└── tests/               # 30 pruebas unitarias con Vitest
```

---

## 🚀 Guía Rápida de Ejecución

Instalación de dependencias:
```bash
npm install
```

### 1. Ejecutar las Pruebas Unitarias
```bash
npm test
```
Ejecuta 30 pruebas sobre generadores de corpus, métricas (MAE/RMSE/histogramas), manifiesto de hashes y algoritmos del motor.

### 2. Generar el Corpus Sintético Determinista
```bash
npm run generate-corpus
```
Genera los 17 patrones sintéticos (256×256) en `corpus/reference/` junto con sus archivos de metadatos `.meta.json`.

### 3. Ejecutar los Experimentos y Métricas
```bash
npm run run-experiment
```
Aplica los algoritmos de dithering sobre las referencias, guarda los resultados en `corpus/generated/`, calcula MAE, RMSE, histogramas por canal y registra cada ejecución en `experiments/experiment-log.json`.

### 4. Generar el Dashboard y las Vistas de Inspección
```bash
npm run view-report
```
Genera `experiments/dashboard.html` y las vistas individuales `view-EXP-*.html` con visualización 4-up y zoom interactivo al 400%.

---

## 🔬 Principios de Reproducibilidad y Procedencia

- **Separación Estricta:** Las imágenes en `corpus/reference/` son de solo lectura y nunca se sobreescriben con resultados del motor. Las salidas van a `corpus/generated/`.
- **Integridad Criptográfica:** Cada imagen de entrada y salida cuenta con su hash SHA-256 registrado en `corpus/manifest.json`.
- **Procedencia Verificable:** Cada imagen de prueba cuenta con una etiqueta de procedencia (`synthetic-corpus`, `external-reference`, `user-provided`) para asegurar que no se confundan imágenes sintéticas con capturas de plugins comerciales.
