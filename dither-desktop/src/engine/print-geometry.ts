import type { HalftoneConfig } from '../types';

export const DEFAULT_DOCUMENT_DPI = 300;
export const DEFAULT_SCREEN_LPI = 60;
export const DEFAULT_DOT_DIAMETER_MM = 0.6;

export interface HalftonePrintGeometry {
  documentDpi: number;
  screenLpi: number;
  cellSizePx: number;
  maxDotDiameterMm: number;
}

export interface ResolvedHalftoneConfig extends HalftoneConfig {
  documentDpi: number;
  screenLpi: number;
  dotDiameterMm: number;
  dotGain: number;
  jitter: number;
  seed: number;
}

export function resolveDocumentDpi(config?: HalftoneConfig): number {
  const dpi = config?.documentDpi;
  return typeof dpi === 'number' && Number.isFinite(dpi) && dpi > 0
    ? dpi
    : DEFAULT_DOCUMENT_DPI;
}

export function resolveScreenLpi(config?: HalftoneConfig): number {
  const dpi = resolveDocumentDpi(config);
  const lpi = config?.screenLpi;
  if (typeof lpi === 'number' && Number.isFinite(lpi) && lpi > 0) return lpi;
  const legacyCellSize = config?.frequency;
  return typeof legacyCellSize === 'number' && Number.isFinite(legacyCellSize) && legacyCellSize > 0
    ? dpi / legacyCellSize
    : DEFAULT_SCREEN_LPI;
}

export function resolveHalftoneCellSizePx(config: HalftoneConfig): number {
  if (
    typeof config.documentDpi === 'number' && Number.isFinite(config.documentDpi) && config.documentDpi > 0 &&
    typeof config.screenLpi === 'number' && Number.isFinite(config.screenLpi) && config.screenLpi > 0
  ) {
    return config.documentDpi / config.screenLpi;
  }
  return Math.max(1, config.frequency || 16);
}

export function getHalftonePrintGeometry(
  config: HalftoneConfig,
  maxRadius = config.maxRadius ?? 0.7071
): HalftonePrintGeometry {
  const documentDpi = resolveDocumentDpi(config);
  const screenLpi = resolveScreenLpi(config);
  const cellSizePx = documentDpi / screenLpi;
  const theoreticalDotDiameterMm = (50.8 * Math.max(0, maxRadius)) / screenLpi;
  const configuredDotDiameterMm = config.dotDiameterMm;
  const maxDotDiameterMm = typeof configuredDotDiameterMm === 'number' &&
    Number.isFinite(configuredDotDiameterMm) && configuredDotDiameterMm > 0
    ? Math.min(configuredDotDiameterMm, theoreticalDotDiameterMm)
    : theoreticalDotDiameterMm;

  return { documentDpi, screenLpi, cellSizePx, maxDotDiameterMm };
}

export function resolveHalftoneUiConfig(config?: HalftoneConfig): ResolvedHalftoneConfig {
  const documentDpi = resolveDocumentDpi(config);
  const screenLpi = resolveScreenLpi(config);
  const cellSizePx = documentDpi / screenLpi;
  return {
    type: config?.type ?? 'dot',
    frequency: cellSizePx,
    angle: config?.angle ?? 45,
    intensity: config?.intensity ?? 1,
    documentDpi,
    screenLpi,
    dotDiameterMm: config?.dotDiameterMm ?? DEFAULT_DOT_DIAMETER_MM,
    dotGain: config?.dotGain ?? 0,
    jitter: config?.jitter ?? 0,
    seed: config?.seed ?? 0,
    dotShape: config?.dotShape ?? 'circle',
    aspectRatio: config?.aspectRatio ?? 1.5,
    minRadius: config?.minRadius ?? 0,
    maxRadius: config?.maxRadius ?? (config?.type === 'line' ? 0.5 : 0.7071),
    phase: config?.phase ?? 0,
  };
}
