# Build y despliegue local

Scripts npm, configuración de Vite y copia del build al directorio de Foundry. Publicación de
versiones: [release-and-ci.md](release-and-ci.md). Compendios:
[../Compendios/packs.md](../Compendios/packs.md). Octubre 2026, Foundry v13, system animabf 2.2.3.

## Scripts npm (`package.json`)

| Script | Comando | Función |
|---|---|---|
| `dev` | `nodemon` | Observa `src` y `scripts` (ignora `node_modules` y `dist`, `nodemon.json`) y ejecuta `npm run build:dev` en cada cambio |
| `build:dev` | `node scripts/buildDev.cjs` | `build:prod` + `copyDirectoryToFoundrySystem.cjs animabf`; al terminar parpadea el IDE en la barra de tareas y muestra un toast de Windows (PowerShell) |
| `build:prod` | `npm run compendia:pack && npx vite build` | Compila los compendios a `packs/` y genera `dist/` |
| `clean` | `rimraf dist/` | Borra `dist` |
| `compendia:pack` / `compendia:pack:macros` / `compendia:unpack` | `scripts/compendia/*.mjs` | Ver [../Compendios/packs.md](../Compendios/packs.md) |
| `release` / `release:dry` | `scripts/release/release.cjs` | Ver [release-and-ci.md](release-and-ci.md) |
| `test` / `test:run` | `vitest` / `vitest run` | Ver [testing.md](testing.md) |
| `hook:pre-commit` | `lint-staged` | Ver [testing.md](testing.md) |
| `cypress:open` | `cd integration && cypress open` | Ver [testing.md](testing.md) |

`engines.node` es `>18.0.0`. El proyecto es ESM (`"type": "module"`); los scripts de
herramientas viejos son `.cjs`.

## Vite (`vite.config.js`)

- Compilación como librería: entrada `src/animabf.mjs`, formato `es`, `target` `es2022`,
  `outDir` `dist`, `emptyOutDir` true, `minify` false.
- `rollupOptions.output`: `preserveModules` true con `preserveModulesRoot: 'src'`; los módulos se
  emiten como `dist/<ruta>.js` (el punto de entrada resulta `dist/animabf.js`); los assets (CSS
  compilado) se llaman `animabf.[ext]`, por lo que el SCSS final es `dist/animabf.css`.
- Alias: `@module` -> `src/module`, `@assets` -> `src/assets`.
- SCSS: `api: 'modern-compiler'`.
- Plugin `rollup-plugin-copy` (hook `writeBundle`) copia a `dist`: `src/assets`, `src/lang`,
  `packs` (compilado), `src/templates`, `src/system.json`, `src/template.json`.

`system.json` declara `esmodules: ["animabf.js"]` y `styles: ["animabf.css"]`.

## Copia a Foundry (`scripts/copyDirectoryToFoundrySystem.cjs`)

1. Lee `destPath` de `foundryconfig.json` (raíz, no versionado; plantilla
   `foundryconfig.example.json` con `{ "destPath": "" }`). Debe apuntar a la carpeta
   `Data/systems` de Foundry.
2. Si no hay `destPath`, usa `fvtt configure get dataPath` (Foundry CLI) y añade `Data/systems`.
   Si tampoco resuelve, termina con código 1.
3. Borra `<destPath>/<directorio>` (por defecto `animabf`) y copia `dist/` con `fs-extra`.

Tras copiar hay que recargar el mundo en Foundry. La guía de la CLI está en
`docs/develop/es/foundry-cli.md`.

## Efecto del observador

`nodemon` observa `scripts/`, así que guardar cualquier archivo de `scripts/` también dispara
`build:dev`. Los cambios en `system-docs/`, `docs/` o la raíz no lo disparan.
