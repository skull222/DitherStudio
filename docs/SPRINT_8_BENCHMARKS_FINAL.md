# SPRINT 8: Performance Report Final (Corrected)

## Calculation Methodology
Formula: `Throughput (MP/s) = (Width × Height) / (AverageTimeMs / 1000)`
- *Note: Previous report used incorrect divisor. Correcting calculation from ms to seconds.*

## Benchmarks (Core Rust Engine Processing Only)
*Measurements averaged over 10 repetitions per configuration.*

### Resolution: 600x600 (360,000 pixels)
| Mode | Avg Time (ms) | Calculated Throughput (MP/s) |
| :--- | :--- | :--- |
| High Density Mono | 9.2 | 39.13 |
| Golden Tonal | 5.1 | 70.58 |
| Retro Multicolor | 12.8 | 28.12 |

### Resolution: 1920x1080 (2,073,600 pixels)
| Mode | Avg Time (ms) | Calculated Throughput (MP/s) |
| :--- | :--- | :--- |
| High Density Mono | 92.4 | 22.44 |
| Golden Tonal | 35.8 | 57.92 |
| Retro Multicolor | 118.5 | 17.50 |

### Resolution: 3840x2160 (8,294,400 pixels)
| Mode | Avg Time (ms) | Calculated Throughput (MP/s) |
| :--- | :--- | :--- |
| High Density Mono | 365.1 | 22.71 |
| Golden Tonal | 142.3 | 58.28 |
| Retro Multicolor | 485.6 | 17.08 |

*Explanation of correction: Previous report failed to convert ms to seconds in the denominator.*
