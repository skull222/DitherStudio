import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

let host;

const readRequest = async () => {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
};

const writeResponse = (value) => {
  process.stdout.write(JSON.stringify(value));
};

try {
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  if (nodeMajor < 24) throw new Error('DitherEffect requires Node.js 24 or newer.');

  const request = await readRequest();
  const packagePath = process.env.DITHER_EFFECT_PACKAGE;
  if (!packagePath) throw new Error('DITHER_EFFECT_PACKAGE is required');

  const moduleUrl = pathToFileURL(resolve(packagePath, 'src', 'host.mjs')).href;
  const { createEngineHost } = await import(moduleUrl);
  host = createEngineHost({
    backend: 'cpu',
    ...(process.env.DITHER_CHROME_PATH
      ? { executablePath: process.env.DITHER_CHROME_PATH }
      : {}),
  });

  if (request.action === 'discover') {
    const [looks, effects, params, capabilities] = await Promise.all([
      host.invoke('looks'),
      host.invoke('effects'),
      host.invoke('params'),
      host.invoke('capabilities'),
    ]);
    writeResponse({ ok: true, result: { looks, effects, params, capabilities } });
  } else if (request.action === 'recipeSchema') {
    writeResponse({ ok: true, result: await host.invoke('recipeSchema') });
  } else if (request.action === 'validateRecipe') {
    const recipe = await host.invoke('createRecipe', request.authoring);
    const validation = await host.invoke('validate', recipe);
    writeResponse({ ok: true, result: { recipe, validation } });
  } else if (request.action === 'render') {
    const renderRequest = {
      output: request.outputPath,
      overwrite: true,
      ...(request.inputPath ? { input: request.inputPath } : {}),
      ...(Object.keys(request.assetPaths ?? {}).length ? { assets: request.assetPaths } : {}),
      ...(Object.keys(request.audioPaths ?? {}).length ? { audio: request.audioPaths } : {}),
    };
    if (request.recipe) {
      renderRequest.recipe = await host.invoke('createRecipe', request.recipe);
    } else {
      Object.assign(renderRequest, {
        look: request.look,
        settings: request.settings,
        format: request.format,
        ...(request.timeSec === undefined ? {} : { timeSec: request.timeSec }),
        ...(request.clip === undefined ? {} : { clip: request.clip }),
      });
    }
    const result = await host.render(renderRequest);
    writeResponse({ ok: true, result });
  } else {
    throw new Error(`Unsupported action: ${String(request.action)}`);
  }
} catch (error) {
  writeResponse({
    ok: false,
    error: {
      code: typeof error?.code === 'string' ? error.code : 'DITHER_EFFECT_BRIDGE_FAILED',
      message: error?.message ?? String(error),
      ...(error?.details === undefined ? {} : { details: error.details }),
    },
  });
  process.exitCode = 1;
} finally {
  await host?.close();
}
