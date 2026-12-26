# Tests, lint y formato

Qué herramientas de calidad existen y cómo se configuran. Scripts de build:
[build-and-deploy.md](build-and-deploy.md). Octubre 2026, Foundry v13, system animabf 2.2.3.

## Vitest

- `npm test` (modo watch) y `npm run test:run` (una pasada). La configuración está en la clave
  `test` de `vite.config.js`: `globals: true`, `setupFiles: ['./jest.setup.js']` (simula
  `game.system.id`) y exclusión de `integration/**`, `node_modules/**` y `dist/**`. Entorno Node,
  `**/*.test.js`. Vitest 4 necesita una versión de Node 20 reciente (en 20.12.1 falla al arrancar
  por `util.styleText`).
- Los tests viven junto al código, `*.test.js` bajo `src/module/**` (32 archivos): cálculo de
  combate (`combat/utils/__test__`), masas (`actor/utils/*Mass*`), importador de Excel
  (`excelImporter/combatEquipment/*`), `effectFlow` (`buildActiveEffectOps`), efectos vinculados
  (`ensureLinkedEffectForItem`, `findEffectLinkedToItem`), rolls (`ABFExploderRoll`,
  `ABFInitiativeRoll`), efecto externo aplicado (`effectApplicationCheck`,
  `buildEffectDataFromActiveEffect`, `getBestPsychicEffectKey`, `pickExternalEffectExecutor`,
  `buildAttackEffectPayload`, `applyOnHitEffects`, `externalEffectRounds`,
  `syncPrimaryEffectTier`, migraciones 20 y 25), orden de items (`buildItemSortUpdates`) y trazas de chat
  (`chatFlavorTrace.integration.test.js`).
- Comandos y archivos de test de la feature de efectos externos aplicados:
  [../../qa/applied-external-effect/automated-checks.md](../../qa/applied-external-effect/automated-checks.md).
- Los tests no arrancan Foundry; los globals de Foundry (`game`, `foundry`, `Hooks`...) se
  simulan dentro de cada test cuando se necesitan. Los archivos `*.test.js` quedan fuera del
  descubrimiento de migraciones ([../Migraciones/migrations.md](../Migraciones/migrations.md)).

## Jest (restos)

`jest.config.cjs` y las dependencias `jest`/`@types/jest` siguen en el repositorio; el script
`test` usa Vitest, que reutiliza `jest.setup.js` como archivo de preparación.

## Cypress (`integration/`)

Proyecto propio (`integration/cypress.json`, `tsconfig.json`, `.eslintrc`) con specs
`cypress/integration/Module.spec.ts` y `Actor.spec.ts`, utilidades en `cypress/util`,
`cypress/support`. Requiere un `integration/cypress.env.json` (plantilla
`cypress.env.example.json`) con `foundryAdminPassword` y un Foundry en marcha. Se abre con
`npm run cypress:open`. Dependencia: `cypress` ^7.5.

## Lint y formato

| Herramienta | Configuración |
|---|---|
| ESLint (`.eslintrc`) | `@typescript-eslint/recommended` + `airbnb-typescript/base`; `no-console` es error salvo `warn`/`error`; `max-len` 120 (aviso); `import/no-cycle` desactivado; en `scripts/**/*.js` se permiten `console` y `require` |
| Prettier (`.prettierrc`) | `singleQuote`, `printWidth` 90, `tabWidth` 2, `trailingComma` none, `arrowParens` avoid |
| TypeScript (`tsconfig.json`) | `ES2020`, `moduleResolution` node, `allowJs` true, `checkJs` false, `noEmit`, incluye `src/**/*` |
| lint-staged (`package.json`) | `src/**/*.ts` -> `eslint --fix --cache`; `src/**/*.{ts,tsx}` -> `tsc --noEmit`. El código fuente es `.js`/`.mjs`, así que no coincide con ningún archivo |
| sass-lint | `sasslintConfig` apunta a `./.sass-lint.yml` |

`.nvmrc` indica Node `v18.12.1`; el workflow de release usa Node 20.
