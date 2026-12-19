# GT3 RS Golden Tonal — Recommendations

## Recommendations from this image only

These are experiment-specific visual candidates, not new production defaults. They were selected by reviewing the full-resolution renders and region crops at matched scaling. A human visual review is still required before any implementation or default change.

![Four recommended candidate configurations](./recommendation-contact-sheet.png)

| Goal | Candidate configuration | Rationale and trade-off |
|---|---|---|
| Photographic detail | [Continuous gamma 0.80](./gamma-continuous-0-80.png) | Darkens midtones enough to make wheel, grille, windshield, and body markings more distinct while retaining continuous interpolation. P05 luminance is 32 versus 45 at baseline. The trade-off is darker shadows. |
| Metallic gold appearance | [Discrete ink density 0.85](./ink-density-discrete-0-85.png) | Produces a richer, darker bronze/mustard field and strong near-black outlines. Mean luminance falls to 153.852 from the Discrete baseline's 184.725, so light body panels and highlights lose separation. Treat this as a stylistic option, not the most faithful photograph. |
| Strong graphic contrast | [Discrete contrast 1.20](./contrast-discrete-1-20.png) | Produces more exact deep-background pixels (42,383 vs 37,318 at Discrete baseline) and firmer graphic separation. This is most likely to crush shadow distinctions. |
| Overall visual balance | [Continuous baseline](./continuous-baseline.png) | Keeps the production Continuous mapping and default numeric controls, retaining the smoothest tonal behavior among the default mode choices. It is lighter and less forceful than Discrete; for a detail-forward alternative, use gamma 0.80. |

## Quantization recommendation

Do not use the levels control to tune Golden Tonal output: 2, 4, 8, 16, 32, and 64 produce byte-identical images in both modes. It is not a quantization or palette-size parameter for this engine. For the requested gallery, the “best N-level” files use Continuous mode as the smooth photographic rendering choice; their pixel data intentionally match each other. Choose Continuous versus Discrete explicitly for tonal behavior instead.

## Limitations

- The source is a tall Porsche graphic/photo with large `PORSCHE` background lettering. It does not show a clearly identifiable black carbon-fiber hood, a clearly legible `GT3 RS` label, or strong floor reflections; those named criteria cannot be judged from this asset.
- The image is 640 × 1137. These recommendations are not verified at other resolutions or on other photographs.
- Continuous has hundreds of blended output colors; Discrete with width 0 has only five. Neither count alone measures perceived fidelity.
- Transition width 0.04 remains a practical compromise from Sprint 12, but width 0.08 provides more blending and width 0 preserves the hard five-color style. The preference depends on desired aesthetics.
- All recommendations are observational and single-image-specific. No production default or production algorithm was changed. Wait for human visual review before implementing any further changes.

## Reproducibility and evidence

- Source inventory, hash, and baseline: [GT3RS_GOLDEN_BASELINE.md](./GT3RS_GOLDEN_BASELINE.md).
- Controlled sweeps, ROI observations, and metrics: [GT3RS_GOLDEN_EXPERIMENTS.md](./GT3RS_GOLDEN_EXPERIMENTS.md).
- Exact configurations and measurements: [configurations.json](./configurations.json).
- Reproduction entry point: [run_experiments.ts](./run_experiments.ts).
