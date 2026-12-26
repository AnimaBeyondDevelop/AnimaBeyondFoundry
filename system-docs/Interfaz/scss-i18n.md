# SCSS e i18n

Estructura de los estilos y cómo se compilan, y estructura de las claves de traducción de
`src/lang/*.json`. Plantillas: [handlebars-templates.md](handlebars-templates.md). Build:
[../Herramientas/build-and-deploy.md](../Herramientas/build-and-deploy.md). Octubre 2026, Foundry v13,
system animabf 2.2.3.

## SCSS

- Entrada: `src/scss/animabf.scss`, importada desde `src/animabf.mjs` (`import './scss/animabf.scss'`).
- Build: Vite en modo librería con `sass` (`api: 'modern-compiler'`); la salida es
  `dist/animabf.css` (`assetFileNames: 'animabf.[ext]'`). `src/system.json` declara
  `styles: ["animabf.css"]`.
- Lint: `.sass-lint.yml`.

### Disposición

| Carpeta / archivo | Contenido |
|---|---|
| `util/spacing-helpers.scss`, `util/display-helpers.scss` | Utilidades |
| `mixin.scss`, `variable.scss`, `common.scss` | Mixins, variables (`$red`, `$light-cream`, `$border-radius`...), estilos comunes |
| `actor/actor-sheet.scss` | Usa `actor/parts/{main,header,general,secondaries,combat,mystic,domine,psychic,settings,effects}.scss` |
| `items/items-sheet.scss` | Usa `items/base/main`, `weapon`, `ammo`, `armor`, `spell`, `psychic-power`, `supernatural-shield` |
| `chat/` | `combat-result-message.scss`, `attack-data-message.scss` |
| `custom-hotbar/custom-hotbar.scss` | Barra de macros |
| `dialog/` | `gm-combat-dialog`, `combat-request-dialog`, `combat-attack-dialog`, `combat-defense-dialog`, `defense-config-dialog`, `generic-dialog`, `confirmation-prompt-dialog`, `new-supernatural-shield` |

En `generic-dialog.scss`, los diálogos de configuración (`abf-entity-power-config`,
`abf-spell-grade-config`, `abf-psychic-effect-config`, `abf-all-actions-breakdown`) fijan su
`<footer class="sheet-footer">` con `position: sticky; bottom: 0` (el formulario usa `height: auto`),
de modo que el botón de guardar queda siempre visible aunque el contenido haga scroll. Su
`.window-content` usa `justify-content: flex-start`: con `center`, el contenido que desborda se
sale por arriba y no se puede alcanzar con el scroll.

Convenciones: `@use` con `@use '../../variable' as *;`; los nombres de clase coinciden con los
del HBS (`.advantages`, `.base-item`); las carpetas de item van en kebab-case
(`psychic-power`) aunque el id del tipo sea camelCase. Un archivo SCSS nuevo solo se compila si
algún índice lo `@use` (`animabf.scss`, `actor-sheet.scss` o `items-sheet.scss`).

## i18n

- Idiomas: `src/lang/es.json`, `en.json`, `fr.json` (declarados en `src/system.json`). JSON
  plano con claves punteadas (no anidado).
- Uso: `{{localize 'clave'}}` en HBS; `game.i18n.localize` / `game.i18n.format` en JS.
- Toda clave nueva se añade en los tres idiomas.

### Prefijos de clave

| Prefijo | Uso |
|---|---|
| `anima.ui.<pestaña>.<sección>.<campo>.title` | Etiquetas de la hoja (`characteristics`, `general`, `combat`, `mystic`, `psychic`, `domine`, `effects`, `externalEffect`, `tooltips`, `common`, `systemSettings`, `tabs`) |
| `anima.ui.externalEffect.*`, `anima.ui.effects.*` | UI de efectos externos aplicados (`acceptResist`, `resist`, `duration`, `resourceEffect`, `scaledModifier` incl. `stacking`) |
| `dialogs.*` | Botones genéricos, `dialogs.items.<tipo>.content` (texto al pedir nombre de un item), `dialogs.migrations.*`, `dialogs.castSpell.*`, `dialogs.spellGrade.*`, `dialogs.spellCasting.warning.*`, `dialogs.invokeEntityPower.*` |
| `macros.combat.dialog.*`, `macros.damageCalculator.dialog.*` | Diálogos de combate y calculadora de daño |
| `chat.*` | Mensajes de chat (`chat.attackData.*`, `chat.common.*`) |
| `contextualMenu.*` | Menús contextuales (`common.options.edit/delete`, `elan.*`, `invocation.*`) |
| `customHotbar.*`, `keyBindings.*` | Barra de macros y atajos |
| `anima.permissions.*`, `anima.effects.*` | Permisos de fórmulas y efectos |
| `TYPES.Item.<tipo>` | Nombre de tipo de item de Foundry (`invocation`, `entityPower`) |

La mayoría de hojas de clave acaban en `.title`; los items, diálogos y macros no siempre lo
siguen, así que conviene revisar las claves hermanas.
