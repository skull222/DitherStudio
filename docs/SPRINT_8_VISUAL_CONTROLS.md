# SPRINT 8: Visual Controls Specification

## Overview
This document specifies the exposed visual parameters integrated into Visual Lab and the core Rust engines.

## 1. Pattern Controls
- `frequency` (float, 1.0 - 128.0): Controls cell grid density.
- `angle` (float, 0.0 - 360.0): Screening rotation angle.
- `aspect_ratio` (float, 0.1 - 10.0): Elliptical distortion ratio.

## 2. Tonal Controls
- `gamma` (float, 0.1 - 5.0): Power-law tone curve adjustment.
- `contrast` (float, 0.1 - 3.0): Contrast expansion/compression factor.
- `min_radius` / `max_radius` (float, 0.0 - 1.0): Radius bounds for micro-dots.

## 3. Color & Ink Controls
- `ink` (`white` | `silver` | `gold` | custom palette): Primary ink tone selection.
- `ink_density` (float, 0.0 - 2.0): Overall ink coverage multiplier.

## 4. Quantization Controls
- `levels` (int, 2 - 256): Grayscale quantization levels.
- `palette_mode` (`median-cut` | `fixed`): Color palette reduction strategy.
