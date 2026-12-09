# SPRINT 10: PHOTOGRAPHIC VALIDATION CORPUS

## 1. Corpus Selection
To establish a reproducible validation corpus, the following representative image categories are selected:

- **Human portraits:** `portrait_01.png` (High-key skin tones), `portrait_02.png` (Dark portrait, low-key)
- **Landscapes:** `landscape_01.png` (Complex gradients), `landscape_02.png` (High-frequency details: leaves)
- **Architecture:** `arch_01.png` (Edge preservation), `arch_02.png` (Metallic surfaces)
- **Fine textures:** `texture_01.png` (Skin pores/detail), `texture_02.png` (Hair detail)

## 2. Resolutions
Testing will be performed at the following resolutions for each engine:
- `600 × 600`
- `1920 × 1080`
- `3840 × 2160`

## 3. Implementation
The corpus generator script `ditherlab/src/corpus/generator.ts` will be updated to include these images if not already present. Baseline outputs for these will be stored in `ditherlab/tests/corpus_outputs/`.
