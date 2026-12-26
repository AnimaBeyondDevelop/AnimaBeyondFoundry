# Anima Beyond Foundry - CLAUDE.md

## Resumen del proyecto

Sistema no oficial de **Foundry VTT** para *Anima Beyond Fantasy* (`id: animabf`, versión
`2.2.3`, Foundry **v13**). JavaScript ESM (`"type": "module"`), empaquetado con **Vite**,
tests con **Vitest**, estilos SCSS, plantillas Handlebars. Hay compendios en español
(armas, armaduras, magia, mentalismo, NPCs, efectos y macros) y traducciones `es`, `en`, `fr`.

Punto de entrada: `src/animabf.mjs`. Código en `src/module/` y `src/utils/`; plantillas en
`src/templates/`; estilos en `src/scss/`; idiomas en `src/lang/`; datos del sistema en
`src/template.json` y `src/system.json`; compendios fuente (JSON) en `src/packs/`.

## Documentación -- PASO OBLIGATORIO

**Antes de hacer nada en una sesión, lee `system-docs/README.md`.** Es corto, explica qué
documentación existe y te enruta (vía `system-docs/index.md`) a uno o dos docs por sistema
relevantes para tu tarea. No explores el código a ciegas cuando un doc ya lo mapea. Si tu
trabajo cambia algo que un doc describe, actualízalo según `system-docs/update-docs.md`. Antes de
dar una tarea por terminada, comprueba si lo que cambiaste aparece descrito en `system-docs/`,
`qa/` o `TODO.md` y actualízalo en la misma sesión.

**Pendientes:** las tareas por hacer, bugs conocidos y deuda técnica se apuntan en
[`TODO.md`](TODO.md) (archivo único para la IA; su formato, incluido el campo `GitHub:` que lo
relaciona con una issue del Project de los devs, está en la sección "Cómo usar este archivo").
Nunca van dentro de `system-docs/`. Puedes consultar esas issues con `gh` en solo lectura; escribir
en GitHub requiere que el usuario lo pida (reglas en la sección "Vínculo con GitHub" de
`TODO.md`).

**Verificación:** los procedimientos para comprobar una feature (QA manual en Foundry y
comprobaciones automáticas) viven en [`qa/`](qa/README.md), una subcarpeta por feature.

Las guías para personas (instalación, git, releases, Cypress) están en `docs/develop/`.

---

## Arquitectura del código

### Ciclo de vida

`src/animabf.mjs` registra todo: en `init` fija las clases de documento (`ABFActor`,
`ABFItem`, `ABFCombat`, `ABFCombatant`), las hojas (`ABFActorSheet`, `ABFItemSheet`), los
`Roll` (`ABFFoundryRoll`), plantillas, partials, ajustes y helpers; en `ready` registra las
rutas websocket de combate, ejecuta migraciones y expone `game.animabf.*`.

### Sistemas principales

| Área | Ubicación |
|------|-----------|
| Actor (preparación, typed nodes, effectFlow, hoja) | `src/module/actor/` |
| Items y sus configuraciones (`ABFItemConfigFactory`) | `src/module/items/`, `src/module/types/` |
| Registro de items internos y externos | `src/module/actor/utils/prepareItems/constants.js` |
| Combate (websocket y chat `ABFAttackData`) | `src/module/combat/`, `src/module/dialogs/combat/`, `src/utils/chatActionHandlers/` |
| Tiradas | `src/module/rolls/` |
| Efectos externos aplicados | `src/module/effects/`, `src/module/types/common/effectApplicationCheck.js` |
| Migraciones de datos | `src/module/migration/` |
| Diálogos | `src/module/dialogs/` |
| Macros | `src/module/macros/`, `src/utils/macroCreators/`, `src/packs/macros/` |
| Ajustes del sistema | `src/utils/registerSettings.js`, `src/utils/settingKeys.js` |
| Importador Excel | `src/module/actor/utils/parseExcelToActor.js`, `.../excelImporter/` |

### Datos

Un único tipo de actor (`character`) y sin clases `DataModel`. La forma de los datos vive en
`src/template.json` y en `INITIAL_ACTOR_DATA` (`src/module/actor/constants.js`). Los nodos
con marcador `__type` son *typed nodes* (clases en `src/module/actor/types/concreteTypes/`).
Los cálculos derivados se ordenan por dependencias en `effectFlow`
(`src/module/actor/utils/effectFlow/`).

### Dependencias de terceros

| Paquete | Uso |
|---------|-----|
| `vite`, `sass` | Build del módulo y SCSS |
| `vitest` | Tests unitarios (`npm run test:run`) |
| `cypress` | Tests de integración en `integration/` |
| `@foundryvtt/foundryvtt-cli` | Compilar y extraer compendios (`compilePack`, `extractPack`) |
| `xlsx` (SheetJS) | Importador de personajes desde Excel |
| `jquery` | Utilidades de diálogos y hojas AppV1 |
| `rollup-plugin-copy` | Copia de assets, lang, packs y plantillas a `dist/` |

---

## Convenciones clave

- **i18n:** toda clave nueva se añade a `src/lang/es.json`, `en.json` y `fr.json` a la vez.
- **Partials Handlebars:** se registran en `src/module/utils/constants.js` (`Templates` para
  precarga y `HandlebarsPartials` para usarlos por nombre corto). Skill: `handlebars-partials`.
- **Typed nodes:** un nodo nuevo necesita el marcador `__type` en `INITIAL_ACTOR_DATA` **y**
  en `src/template.json` con la misma ruta. Skill: `adding-new-type`.
- **Items nuevos:** configuración en `src/module/types/<carpeta>/`, registro en
  `prepareItems/constants.js`, plantilla en `src/templates/`. Skill: `adding-new-item`.
- **Migraciones:** archivos en `src/module/migration/migrations/`, autodescubiertos por
  `import.meta.glob`; cada una exporta un objeto con `id`, `version` y `title`. Deben ser
  idempotentes. Skill: `data-migration`.
- **Compendios:** se editan como JSON en `src/packs/<pack>/` y se compilan a `packs/`
  (ignorado por git) con `npm run compendia:pack`. No edites `packs/` a mano.
- **Estado derivado:** `actor.system` se muta solo para valores derivados; los cambios reales
  van por `actor.update` / `updateSource` (la hoja se cierra con `submit: false`).
- **Estilo:** Prettier (`singleQuote`, `printWidth 90`, sin trailing commas). `no-console`
  es error salvo `warn` y `error`.
- Las skills están en `.cursor/skills/` (`adding-new-item`, `adding-new-type`,
  `data-migration`, `handlebars-partials`).

---

## Comandos

| Comando | Qué hace |
|---------|----------|
| `npm run dev` | `nodemon`: reconstruye y copia a Foundry al cambiar `src/` o `scripts/` |
| `npm run build:dev` | `build:prod` + copia de `dist/` a `<destPath>/animabf` |
| `npm run build:prod` | `compendia:pack` + `vite build` -> `dist/` |
| `npm run test:run` | Vitest una sola pasada (`npm test` queda en modo watch) |
| `npm run compendia:pack` / `compendia:pack:macros` / `compendia:unpack` | Compilar o extraer compendios |
| `npm run release` / `release:dry` | Flujo local de publicación (`scripts/release/release.cjs`) |

Requiere `foundryconfig.json` (copiado de `foundryconfig.example.json`) con `destPath` hacia la
carpeta `Data/systems` de Foundry. Detalles: `system-docs/Herramientas/build-and-deploy.md`.

## Control de versiones -- git

Repositorio **git**. La guía humana (`docs/develop/es/es.md`) trabaja con ramas desde
`develop` y fusiona a `master`; `scripts/release/release.cjs` exige estar en `main` salvo con
`--dry`. Comprueba la rama principal real antes de publicar.

## Build

Node 18+ (`.nvmrc` indica `v18.12.1`; el CI usa Node 20). `npm install`, luego `npm run dev`
o `npm run build:dev`. Salida en `dist/`; Foundry carga `systems/animabf`.
