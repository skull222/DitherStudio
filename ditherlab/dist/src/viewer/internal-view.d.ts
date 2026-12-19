/**
 * DitherLab Internal Visual Comparison Viewer
 *
 * Generates standalone, self-contained HTML inspection views with:
 * - 4-up synchronized view: Original, Result, Amplified Difference, and 100% / 400% Zoom
 * - Metrics summary panel (MAE, RMSE, identical pixel percentage)
 * - Channel histograms visualized via inline SVG
 * - Interactive pixel inspection & zoom canvas
 * - Multi-experiment dashboard overview
 */
import type { ComparisonReport } from '../comparison/metrics';
export interface ViewConfig {
    title: string;
    originalPath: string;
    resultPath: string;
    diffPath?: string;
    report: ComparisonReport;
    experimentId?: string;
    outputPath: string;
}
/** Generate a self-contained HTML comparison view for a single comparison */
export declare function generateComparisonView(config: ViewConfig): string;
/** Generate a complete dashboard comparing multiple experiments */
export declare function generateDashboard(experiments: Array<{
    id: string;
    name: string;
    originalPath: string;
    resultPath: string;
    report: ComparisonReport;
}>, outputPath: string): string;
//# sourceMappingURL=internal-view.d.ts.map