# Release y CI

Cómo se publica una versión: script local de release y dos workflows de GitHub Actions. Build
local: [build-and-deploy.md](build-and-deploy.md). Octubre 2026, Foundry v13, system animabf 2.2.3.

## Script `scripts/release/release.cjs`

`npm run release` (o `npm run release:dry`, que no comprueba la rama ni hace commit, tag, push ni
release). Helpers en `scripts/release/utils/` (`log`, `getFile`, `throwError`, `zip`). Secuencia:

1. Exige estar en la rama `main` (salvo `--dry`).
2. Lee `package.json`, `src/system.json` y `distributionconfig.json` (`rawURL`, `repository`).
3. Pregunta la versión (vacío = la de `package.json`); si se indica una, actualiza `package.json`.
4. Escribe en `src/system.json`: `version`, `url`, `manifest` (`<rawURL>/main/src/system.json`),
   `changelog` (`<repo>/releases/tag/v<ver>`) y `download`
   (`<repo>/releases/download/v<ver>/<id>.zip`).
5. Commit `update: v<ver>` de `src/system.json` y `package.json` (con `-n`).
6. `npm run build:prod`; crea `package/` con `animabf.zip` (zip de `dist`) y `system.json`.
7. Tag anotado `v<ver>`, `git push origin main --tags` y
   `gh release create v<ver> ./package/* --verify-tag --generate-notes --draft`; si `gh` falla
   pide subir los archivos a mano.
8. Borra `package/` y `dist/`.

## Workflows (`.github/workflows/`)

| Archivo | Disparador | Acciones |
|---|---|---|
| `release.yml` ("Release") | push de tag `v*` | Ubuntu, Node 20; `npm ci`; `npm run build:prod`; zip de `dist` en `animabf.zip`; `softprops/action-gh-release` adjunta `animabf.zip` y `dist/system.json` |
| `main.yml` ("Release to FoundryVTT") | release publicada | Si no es prerelease, `cs96and/FoundryVTT-release-package@v1` con el secreto `FOUNDRY_PACKAGE_TOKEN` y el manifiesto `releases/download/<tag>/system.json` |

No hay workflow de lint ni de tests. Plantillas de issues en `.github/ISSUE_TEMPLATE/`
(bug y sugerencia, en español e inglés).

## `src/system.json` (claves relevantes)

`id` `animabf`, `version` 2.2.3, `compatibility` mínimo y verificado `13`,
`esmodules` `animabf.js`, `styles` `animabf.css`, `socket` true,
`primaryTokenAttribute` `characteristics.secondaries.lifePoints`, `grid` 1 m, idiomas `es`, `en`,
`fr` (`lang/<código>.json`), siete packs
([../Compendios/packs.md](../Compendios/packs.md)).

## Documentación humana relacionada

`docs/releasing.md` (flujo de forks) y `docs/develop/es/publish-new-version.md`.
