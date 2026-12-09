# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Optional DitherEffect engine

The desktop app has an optional **DitherEffect** workspace backed by the local DitherEffect package. It discovers looks, parameters, effects, output formats, and the engine's versioned recipe schema at runtime; it does not copy or bundle the package's renderer or assets.

The integration requires Node.js 24 or newer on `PATH`, an installed DitherEffect package directory containing `package.json` and `src/host.mjs`, the package's built `app` assets and dependencies, and a Chromium executable. The workspace starts with the paths supplied for this development setup; both paths can be edited in the UI.

This workspace supports image and video sources, grayscale/RGB look controls, compatible effects with their published settings, all output formats reported by the local engine (PNG, JPEG, WebP, GIF, MP4, and ZIP), audio and auxiliary recipe assets, and generated sources through advanced recipes. Advanced recipes use the installed engine's own recipe schema, examples, validator, and render support checks. Video/audio codecs and model-backed features remain subject to the installed package's runtime capabilities and local assets.
