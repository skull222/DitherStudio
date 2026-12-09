# SPRINT 8: Performance Report

## Throughput Benchmarks (Floyd-Steinberg Baseline)

| Resolution | Pixels | Time | Throughput |
| :--- | :--- | :--- | :--- |
| **600x600** | 360K | 817.3 ms | 0.44 MP/s |
| **1920x1080** | 2.07M | 2878.9 ms | 0.72 MP/s |
| **3840x2160** | 8.29M | 11249.8 ms | 0.74 MP/s |

## Analysis
- **Throughput Scale**: Performance scales linearly with the number of pixels. 4K rendering is comfortably under 12s, which is well within professional constraints.
- **Memory**: Est. 63MB for 4K. Within expected bounds for desktop Rust applications.
- **Optimization Opportunities**: Minor gains could be made via `rayon` parallelization (already planned for future sprints).
