import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Sidebar } from '../components/Sidebar';
import { getNeutralConfig } from '../engine/visual-lab-parameter-engine';
import { DEFAULT_GOLDEN_TONAL_CONFIG } from '../engine/golden-tonal';

function renderSidebar(
  algorithm: 'golden-tonal' | 'bayer-4x4',
  colorMode: 'tonal' | 'indexed',
  goldenMode: 'continuous' | 'discrete' = 'continuous',
): string {
  const config = {
    ...getNeutralConfig(),
    algorithm,
    colorMode,
    paletteId: colorMode === 'indexed' ? 'gameboy-classic' : undefined,
    goldenTonalConfig: { ...DEFAULT_GOLDEN_TONAL_CONFIG, mode: goldenMode },
  };
  return renderToStaticMarkup(createElement(Sidebar, {
    config,
    onChangeConfig: () => undefined,
    onResetAdjustments: () => undefined,
  }));
}

describe('Sidebar quantization control visibility', () => {
  it('hides generic levels for Golden Tonal', () => {
    const markup = renderSidebar('golden-tonal', 'tonal');
    expect(markup).not.toContain('Cuantización Tonal');
    expect(markup).not.toContain('Niveles (2 - 64)');
  });

  it('only shows highlight intensity in Continuous Golden Tonal mode', () => {
    const continuous = renderSidebar('golden-tonal', 'tonal', 'continuous');
    const discrete = renderSidebar('golden-tonal', 'tonal', 'discrete');
    expect(continuous).toContain('Intensidad de luces');
    expect(discrete).not.toContain('Intensidad de luces');
    expect(discrete).toContain('Ancho de transición');
  });

  it('keeps levels visible for a grayscale Bayer configuration', () => {
    const markup = renderSidebar('bayer-4x4', 'tonal');
    expect(markup).toContain('Cuantización Tonal');
    expect(markup).toContain('Niveles (2 - 64)');
  });

  it('hides levels when an indexed palette controls the output colors', () => {
    const markup = renderSidebar('bayer-4x4', 'indexed');
    expect(markup).not.toContain('Cuantización Tonal');
  });
<<<<<<< HEAD
=======

  it('renders categorized input filter tabs and tonal controls', () => {
    const markup = renderSidebar('bayer-4x4', 'tonal');
    expect(markup).toContain('Filtros de Entrada');
    expect(markup).toContain('Tono');
    expect(markup).toContain('Color');
    expect(markup).toContain('Efectos');
    expect(markup).toContain('DPI');
    expect(markup).toContain('Exposición');
    expect(markup).toContain('Sombras');
    expect(markup).toContain('Luces');
  });
>>>>>>> d1c9028 (Preparar release 0.1.2)
});
