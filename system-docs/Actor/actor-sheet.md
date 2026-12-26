# Hoja de actor (`ABFActorSheet`)

Estructura de la hoja AppV1, cómo viaja un cambio de formulario hasta el actor y los items, y
cómo se enlazan clics y menús. Registro de items: [../Items/item-configs.md](../Items/item-configs.md);
plantillas: [../Interfaz/handlebars-templates.md](../Interfaz/handlebars-templates.md). Octubre 2026,
Foundry v13, system animabf 2.2.3.

Clase: `src/module/actor/ABFActorSheet.js` (extiende `ActorSheet` V1). Plantilla raíz:
`src/templates/actor/actor-sheet.hbs`.

## Estructura de pestañas

- Cabecera (`parts/header/header.hbs`) y `<nav class="animabf-tabs">` con: main (general),
  secondaries, combat, mystic, domine, psychic, effects y settings.
- mystic, domine, psychic y effects solo se muestran si `system.ui.tabVisibility.<pestaña>.value`.
  mystic, domine y psychic parten de `false`; effects parte de `true` (`template.json` e
  `INITIAL_ACTOR_DATA`). Ocultar effects guarda `false` en el actor.
- Grupos de pestañas en `defaultOptions.tabs`: `.sheet-tabs` (inicial `main`), `.mystic-tabs`
  (`mystic-main`), `.general-tabs` (`general-first`), `.psychic-tabs` (`psychic-main`).
- Cada pestaña: `templates/actor/parts/<pestaña>/<pestaña>.hbs`, que incluye
  `parts/<pestaña>/parts/*.hbs`.

## `getData`

Vuelve a ejecutar `await actor.prepareDerivedData()` y trabaja con `deepClone(actor.system)`.
Añade `sheet.config`, `canModifyDice`, `effects` y `externalEffects`.

## Ruta de actualización

1. Un manejador con debounce de 150 ms en `change.animabf` acumula `el.name` en
   `_pendingUpdate`.
2. `_applyFlatChanges` -> `splitAsActorAndItemChanges`: las claves que empiezan por
   `system.dynamic` van a los items; el resto al actor.
3. Items: `unflat` (`actor/utils/unflat.js`), luego `ItemConfig.getFromDynamicChanges` y
   `ItemConfig.onUpdate`.
4. Actor: `augmentActorChangesWithMassAttackBonus(augmentActorChangesWithMassMemberCount(...))`
   y `actor.update`.

Los nombres de input de items siguen `system.dynamic.<últimaClaveDeFieldPath>.<id>.<prop>`; si
se renombra el `fieldPath`, las plantillas deben seguirlo.

`close()` vuelca los cambios pendientes, cierra apps hijas y cierra con `submit: false`, de modo
que los valores derivados o aplicados por AE no se guardan.

## Click handlers

`html.find('[data-on-click]')` busca el valor en `createClickHandlers(sheet)`
(`src/module/actor/utils/createClickHandlers.js`).

- Carga con glob todos los módulos de `actor/utils/buttonCallbacks/**/*.js`. El id sale de
  `default`, de `mod.handlers`, de `fn.action` o del **nombre del export**.
- Cada handler se invoca `fn(sheet, event, dataset)`.
- `preloadClickHandlers()` se llama en `init`.
- Handlers actuales: `castSpellGrade`, `castPsychicPower`, `castPsychicPowerDifficulty`,
  `invokeEntityPower`, `createWeaponAttack`, `createDefaultWeaponAttack`, `calculateMassLife`,
  `addCustomAttribute`, `deleteCustomAttribute`, `addSecondarySpecialSkill`,
  `deleteSecondarySpecialSkill`, `openAllActionsBreakdown`. Todo export con nombre de
  `buttonCallbacks/*.js` queda registrado como id (incluidos helpers como `invokeEntityPowerAt`).

## Otros listeners

| Selector | Efecto |
|---|---|
| `.rollable` | `_onRoll`: lee `data-roll`, `data-roll-path`, `data-extra-path`, muestra el diálogo de modificador y construye un `ABFFoundryRoll` |
| `.contractible-button` | Alterna `ui.contractibleItems` |
| `.base-type-row` | Menú contextual de nodos tipados ([typed-nodes.md](typed-nodes.md)) |
| `.modifiers .all-actions` | Menú que abre el desglose (`openAllActionsBreakdown`) |

## Copy path

Clic derecho en un dato calculado muestra **Copiar ruta** (`actor/utils/copyDataPath.js`).
Copia una ruta que `foundry.utils.getProperty` lee en el documento dueño. Quien mira la
ficha sin poder editarla usa el mismo menú.

- La etiqueta de un nodo con `data-path` cuyo objeto tiene `final` copia `ruta.final.value`
  (o `ruta.final` si `final` es un número). La etiqueta de un campo que no es nodo tipado
  (Turno, Presencia, Tipo de movimiento y el mismo patrón de varias casillas) copia el
  `.final.value` calculado de ese grupo.
- Un control con la clase `disabled` de la plantilla (final, mod, totales del actor) copia
  su `name`, o su `data-path` si lo tiene. La señal es esa clase: el atributo `disabled` que
  Foundry pone al bloquear la ficha, o el de un atributo personalizado bloqueado, no marca un
  cálculo.
- Las filas de item (armas, armaduras y el resto) no ofrecen la opción. En un nodo tipado o
  en el bloque de todas las acciones, la entrada se añade al menú que ya existe. En el resto
  de la ficha se abre un menú de una sola entrada.

## Items en la hoja

- `_activateItemsDragAndContextMenus` recorre `ALL_ITEM_CONFIGURATIONS`: para cada config crea
  el menú contextual (`buildCommonContextualMenu`: Editar y Borrar con confirmación) y enlaza
  `[data-on-click="<addItemButtonSelector>"]` con `item.onCreate`.
- `activateItemReorder` (`actor/utils/activateItemReorder.js`) gestiona el reordenado por
  arrastre.
- Pestaña de efectos: `_onEffectControl` (crear, editar, borrar, alternar `effect` y su AE),
  `_onExternalEffectControl` (alternar `externalEffect`), `_onDropItem` (añade efectos nuevos
  inactivos y llama a `_ensureEffectForItem`), `_setupEffectSync` (copia ediciones del AE a
  `item.system.effectData` con `item.fromActiveEffect`). Ver
  [../Efectos/active-effects.md](../Efectos/active-effects.md).

## Ventanas hijas

`src/module/actor/utils/childAppStacking.js`: `renderChildAppAboveParent`, `trackChildApp`,
`bringChildAppsToTop`, `closeTrackedChildApps`. Las apps abiertas desde la hoja se registran
para quedar por encima de ella y cerrarse con ella.

## Directorio de actores

`src/module/SidebarDirectories/ABFActorDirectory.js` añade la entrada de menú "Importar desde
Excel" ([excel-importer.md](excel-importer.md)) y enruta la suelta de items `effect` sobre filas de
actor.
