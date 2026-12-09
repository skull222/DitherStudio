# VISUAL LAB ARCHITECTURE — Sprint 6

## 1. Overview
The Visual Lab is a scientific experimentation environment integrated into DitherStudio. Its purpose is to systematically explore the parameter space of the dithering engine to find configurations that maximize visual fidelity to analog and proprietary references.

## 2. Component Architecture

### A. Parameter Engine (`visual-lab-parameter-engine.ts`)
- **Generators**: 
  - `Linear Sweep`: Iterates a single parameter across a defined range.
  - `Grid Sweep`: Computes the Cartesian product of multiple parameter dimensions.
  - `PRNG Sampling`: Uses a deterministic `Mulberry32` generator for reproducible random exploration.
- **Fingerprinting**: Computes a canonical hash of `DitherConfig` to prevent duplicate processing.

### B. Render Engine (`visual-lab-render-engine.ts`)
- **Execution**: Orchestrates non-blocking batch rendering.
- **Optimization**: Supports a "Fast Preview" mode (downscaling to 600px) for rapid iteration.
- **Threading**: Leverages the existing Web Worker pipeline to keep the UI responsive.
- **Control**: Implements `AbortController` for instant batch cancellation.

### C. Metrics Engine (`visual-lab-metrics-engine.ts`)
- **Core Metrics**:
  - **Luminance**: MAE and RMSE for point-to-point distance.
  - **Structural**: SSIM on luminance for global structure.
  - **Spatial**: Shannon Entropy of 8x8 blocks to measure dot uniformity.
  - **Geometric**: Sobel Gradient Ratio for edge preservation.
  - **Tonal**: Ink Density (%) and RGB Euclidean Distance.
- **Ranking**: A weighted composite score allows internal sorting of candidates based on priority (e.g., prioritizing Edge Preservation over SSIM).

### D. Storage Engine (`visual-lab-storage.ts`)
- **Persistence**: LocalStorage for session history.
- **Interoperability**: Export/Import via JSON.
- **Pipeline**: Direct conversion of winning variants into user Presets.

## 3. Data Flow
`Experiment Plan` $\rightarrow$ `Variant Generation` $\rightarrow$ `Worker Pipeline` $\rightarrow$ `Metric Calculation` $\rightarrow$ `Composite Ranking` $\rightarrow$ `Visual Inspection` $\rightarrow$ `Preset Creation`
