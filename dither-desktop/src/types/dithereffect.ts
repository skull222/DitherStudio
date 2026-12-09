export type DitherEffectSettingValue = string | number | boolean;
export type DitherEffectSettingsValue = DitherEffectSettingValue | string[];

export interface DitherEffectChoice {
  value: DitherEffectSettingValue;
  label: string;
  conditional?: boolean;
}

export interface DitherEffectParameter {
  key: string;
  kind: 'number' | 'enum' | 'boolean' | 'string';
  defaultValue: DitherEffectSettingValue;
  freshRenderDefault: DitherEffectSettingValue;
  label: string | null;
  numeric: {
    min: number;
    max: number;
    step: number;
    section?: string;
  } | null;
  choices: DitherEffectChoice[] | null;
}

export interface DitherEffectLook {
  id: string;
  label: string;
  description: string;
  category: string;
  parameters: {
    grayscale: string[];
    rgb: string[];
  };
}

export interface DitherEffectEffect {
  id: string;
  label: string;
  enabled: boolean;
  videoOnly: boolean;
  needsMovingSource: boolean;
  keepsHistory: boolean;
  needsVision: string | null;
}

export interface DitherEffectCatalog {
  looks: DitherEffectLook[];
  effects: DitherEffectEffect[];
  params: DitherEffectParameter[];
  capabilities: Record<string, unknown>;
}

export interface DitherEffectRenderResult {
  output_data: number[];
  mime_type: string;
  metadata: Record<string, unknown>;
}

export interface DitherEffectMedia {
  fileName: string;
  data: Uint8Array;
}

export interface DitherEffectRenderRequest {
  input?: DitherEffectMedia;
  assets?: Record<string, DitherEffectMedia>;
  audio?: Record<string, DitherEffectMedia>;
  recipe?: Record<string, unknown>;
  look?: string;
  settings?: Record<string, DitherEffectSettingsValue>;
  outputFormat?: string;
  timeSec?: number;
  clip?: {
    startSec: number;
    durationSec: number;
    fps: number;
  };
}

export interface DitherEffectRecipeValidation {
  recipe: Record<string, unknown>;
  validation: {
    valid: boolean;
    errors?: unknown[];
    renderSupport?: {
      supported: boolean;
      issues: unknown[];
    };
  };
}

export interface DitherEffectRecipeSchema {
  examples: Record<string, Record<string, unknown>>;
  [key: string]: unknown;
}
