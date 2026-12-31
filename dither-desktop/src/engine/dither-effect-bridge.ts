import { isTauriEnvironment } from './engine-bridge';
import type {
  DitherEffectCatalog,
  DitherEffectMedia,
  DitherEffectRecipeSchema,
  DitherEffectRecipeValidation,
  DitherEffectRenderRequest,
  DitherEffectRenderResult,
} from '../types/dithereffect';

const requireTauri = () => {
  if (!isTauriEnvironment()) {
    throw new Error('DitherEffect integration is available only in the desktop app.');
  }
};

export async function detectDitherEffectBrowser(): Promise<string | null> {
  requireTauri();
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<string | null>('detect_dithereffect_browser');
}

export async function discoverDitherEffect(
  packagePath: string,
  browserPath: string
): Promise<DitherEffectCatalog> {
  requireTauri();
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<DitherEffectCatalog>('dithereffect_discover', {
    packagePath,
    browserPath: browserPath.trim() || null,
  });
}

export async function getDitherEffectRecipeSchema(
  packagePath: string,
  browserPath: string,
): Promise<DitherEffectRecipeSchema> {
  requireTauri();
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<DitherEffectRecipeSchema>('dithereffect_recipe_schema', {
    packagePath,
    browserPath: browserPath.trim() || null,
  });
}

export async function validateDitherEffectRecipe(
  packagePath: string,
  browserPath: string,
  authoring: Record<string, unknown>
): Promise<DitherEffectRecipeValidation> {
  requireTauri();
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<DitherEffectRecipeValidation>('dithereffect_validate_recipe', {
    request: {
      packagePath,
      browserPath: browserPath.trim() || null,
      authoring,
    },
  });
}

const encodeMediaMap = (files: Record<string, DitherEffectMedia> | undefined) =>
  Object.fromEntries(
    Object.entries(files ?? {}).map(([id, file]) => [
      id,
      { fileName: file.fileName, data: Array.from(file.data) },
    ])
  );

export async function renderWithDitherEffect(
  packagePath: string,
  browserPath: string,
  request: DitherEffectRenderRequest
): Promise<DitherEffectRenderResult> {
  requireTauri();
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<DitherEffectRenderResult>('dithereffect_render', {
    request: {
      packagePath,
      browserPath: browserPath.trim() || null,
      ...(request.input
        ? {
            input: {
              fileName: request.input.fileName,
              data: Array.from(request.input.data),
            },
          }
        : {}),
      assets: encodeMediaMap(request.assets),
      audio: encodeMediaMap(request.audio),
      ...(request.recipe ? { recipe: request.recipe } : {}),
      ...(request.look ? { look: request.look } : {}),
      ...(request.settings ? { settings: request.settings } : {}),
      ...(request.outputFormat ? { outputFormat: request.outputFormat } : {}),
      ...(request.timeSec === undefined ? {} : { timeSec: request.timeSec }),
      ...(request.clip ? { clip: request.clip } : {}),
    },
  });
}
