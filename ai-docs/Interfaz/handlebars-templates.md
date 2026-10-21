# Plantillas y partials Handlebars

Cómo se declaran, precargan y registran las plantillas de `src/templates/`, y las dos formas de
invocar un partial. Items con hoja: [../Items/item-configs.md](../Items/item-configs.md); partials
de nodos tipados: [../Actor/typed-nodes.md](../Actor/typed-nodes.md). Skill:
`.cursor/skills/handlebars-partials`; regla: `.cursor/rules/handlebars-partials.mdc`.
Octubre 2026, Foundry v13, system animabf 2.2.3.

## Registro

| Pieza | Ruta | Función |
|---|---|---|
| `Templates` | `src/module/utils/constants.js` | Objeto anidado de rutas construidas con `T(p) = systems/<System.id>/templates/<p>` |
| `TEMPLATE_PATHS` | `src/utils/templatePaths.js` | Aplana todos los strings de `Templates` |
| Precarga | `src/animabf.mjs` (`init`) | `loadTemplates(TEMPLATE_PATHS)` precarga y cachea |
| `HandlebarsPartials` | `src/module/utils/constants.js` | Mapa `nombre -> ruta` |
| `registerHandlebarsPartials` | `src/utils/handlebarsPartials.js` | Compila cada ruta y hace `Handlebars.registerPartial(nombre, compilado)` |
| Helpers | `src/utils/handlebars-helpers/registerHelpers.js` (+ `helpers/*.js`) | `registerHelpers()` en `init` |

Ramas de `Templates`: `Dialog` (incluye `Combat`, `Icons`, `Config`), `CustomHotBar`, `Chat`
(`CombatResult`, `AutoCombatResult`, `AttackData`, `MultiDefenseResult`, `AttackTargetsChips`),
`UI` (+ `UI.Types`), `Apps`, `Domain` (`Weapon`, `Armor`, `SelectQuality`), `Items`, `Actor`
(`Header`, `General`, `Secondaries`, `Combat`, `Mystic`, `Domine`, `Psychic`, `Effects`,
`Settings`).

`Templates.Items` solo precarga `BaseSheet`, `ItemImage`, `Weapon`, `Ammo`, `Armor`, `Spell`,
`PsychicPower` y `SupernaturalShield`; el resto de hojas de item se cargan bajo demanda.

## Invocar un partial

1. **Por ruta absoluta** (no requiere entrada en `HandlebarsPartials`; la ruta debe estar en
   `Templates` para quedar precargada):
   `{{> "systems/animabf/templates/common/ui/group.hbs" class="x"}}`.
2. **Por nombre registrado** (requiere entrada en `HandlebarsPartials`):
   `{{> ui/group-header title=...}}`. Un nombre corto sin registrar falla en ejecución.
3. **Ruta dinámica:** `{{> (sysTpl "templates/actor/parts/header/header.hbs")}}` construye la
   ruta con `game.system.id`.

Partials de bloque: `{{#> ruta}}...{{/ruta}}` con `{{> @partial-block}}`; la etiqueta de cierre
repite exactamente la misma ruta o nombre. `group.hbs` y `group-body.hbs` se usan así;
`group-header.hbs` admite parámetros (`title`, `addRowButtonData`, `addRowButtonClass`,
`addRowButtonParentId`) o bloque.

## Nombres registrados en `HandlebarsPartials`

| Prefijo | Nombres |
|---|---|
| `ui/` | `group`, `group-header`, `group-body`, `group-footer`, `horizontal-titled-input`, `vertical-titled-input`, `custom-select`, `custom-select-choices`, `loading-indicator`, `horizontal-segmented-picker`, `group-header-title`, `add-item-button`, `base-type-wrapper` |
| `ui/types/` | `characteristic`, `numerical-value`, `ability`, `secondary-ability`, `affected-by-characteristic-value`, `resistance`, `custom-attribute` |
| `dialog/combat/defense-config/parts/` | `common-fields`, `multiple-defenses-fields`, `dodge`, `block`, `shield`, `fatigue-fields` |
| otros | `dialog/combat/mass-attack-bonus-fields`, `dialog/parts/resistance-check-fields`, `dialog/parts/applied-external-effect-fields`, `actor/parts/settings/parts/massSettings`, `actor/parts/settings/parts/diceSettings` |

## Reglas

- Partial nuevo usado por nombre: añadir la ruta en `Templates` **y** la clave en
  `HandlebarsPartials`; invocarlo por el nombre registrado.
- Los partials de tipos de UI usan `Templates.UI.Types` y el nombre `ui/types/...`.
- `xRoot` en una plantilla resuelve a `data.root` (parche de `nameLookup` en `animabf.mjs`).
- `ABFItemSheet` fija la ruta de la hoja del item; ver [../Items/item-configs.md](../Items/item-configs.md).
- `src/templates/dialog/import-data-from-excel.html` no figura en `Templates`.

## Estructura de `src/templates/`

| Carpeta | Contenido |
|---|---|
| `actor/` | `actor-sheet.hbs` y `parts/<pestaña>/...` |
| `items/` | Hojas de item (`base/`, `weapon/`, `ammo/`, `armor/`, `spell/`, `psychicPower/`, `supernaturalShield/`, `invocation/`, `externalEffect/`, `effect/`) |
| `dialog/` | Diálogos (ver [dialogs.md](dialogs.md)) |
| `chat/` | Plantillas de mensajes de chat |
| `common/ui`, `common/domain` | Partials reutilizables |
| `apps/` | `generic-base-type-editor.hbs` |
| `custom-hotbar/` | Barra de macros personalizada |
