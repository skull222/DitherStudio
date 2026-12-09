# DitherStudio — Visual Lab (Sprint 6)

El **Laboratorio de Experimentación Visual** de DitherStudio es un entorno científico y sistemático diseñado para la exploración de parámetros, evaluación cuantitativa mediante métricas objetivas y calibración visual orientada a recrear la apariencia de micro-tramado analógico y estilos retro.

## Estructura del Módulo

```
tools/visual_lab/
├── configs/
│   ├── exp01_high_density_monochrome.json   # Configuración de Experimento 01
│   ├── exp02_golden_tonal.json              # Configuración de Experimento 02
│   └── exp03_retro_multicolor.json          # Configuración de Experimento 03
├── results/                                 # Resultados generados (PNGs, diffs, JSON y CSV)
├── runner.ts                                # Runner CLI para ejecutar barridos por lote
├── benchmark.ts                             # Suite de microbenchmarks (600x600, 1080p, 4K)
└── README.md                                # Documentación de uso
```

## Ejecución desde Terminal

Para ejecutar los experimentos por lotes:
```bash
npx tsx tools/visual_lab/runner.ts
```

Para ejecutar el benchmark de rendimiento multirresolución:
```bash
npx tsx tools/visual_lab/benchmark.ts
```

## Métricas Calculadas

1. **MAE (Mean Absolute Error)**: Desviación promedio de luminancia.
2. **RMSE (Root Mean Square Error)**: Desviación cuadrática en luminancia.
3. **SSIM (Structural Similarity Index)**: Similitud estructural sobre luminancia continua.
4. **Histogramas Tonal & Chi²**: Distribución de frecuencias tonales y distancia estadística.
5. **Densidad de Tinta (% Cobertura)**: Porcentaje de píxeles activos (luminancia < 128).
6. **Distribución Espacial (Entropía Shannon)**: Dispersión y uniformidad en bloques 8x8.
7. **Contraste (σ Luminancia)**: Desviación estándar de luminancia global.
8. **Conservación de Bordes (Sobel Ratio)**: Retención de magnitud de gradiente respecto al original.
9. **Diferencia Cromática (ΔE RGB)**: Distancia Euclidiana promedio en espacio RGB.
