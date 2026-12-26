# Diálogos

Inventario de las clases de diálogo (`src/module/dialogs/`), los diálogos sin clase propia y los
helpers de `src/module/utils/dialogs/`. Flujos de combate que los usan:
[../Combate/websocket-combat.md](../Combate/websocket-combat.md) y
[../Combate/chat-combat.md](../Combate/chat-combat.md). Plantillas:
[handlebars-templates.md](handlebars-templates.md). Octubre 2026, Foundry v13, system animabf 2.2.3.

Todos son AppV1 (`FormApplication`) o `Dialog` jQuery.

## Clases (`src/module/dialogs/`)

| Clase (archivo) | Plantilla (`Templates.Dialog.*`) | Función |
|---|---|---|
| `GenericDialog.js` | `GenericDialog` | Base por botones; `PromptDialog.js` y `ConfirmationDialog.js` la extienden |
| `ABFDialogs.js` | - | Objeto auxiliar `prompt(body)` y `confirm(title, body, { onConfirm, onCancel })` |
| `combat/CombatAttackDialog.js` | `Combat.CombatAttackDialog` (+ partes combat, mystic, psychic) | Diálogo del atacante (flujo websocket) |
| `combat/CombatDefenseDialog.js` | `Combat.CombatDefenseDialog` (+ combat, damageResistance, mystic, psychic) | Diálogo del defensor (flujo websocket) |
| `combat/GMCombatDialog.js` | `Combat.GMCombatDialog` | Resolución del combate por el GM |
| `AttackConfigurationDialog.js` | `Combat.AttackConfigDialog` | Configuración de ataque (flujo chat) |
| `DefenseConfigurationDialog.js` | `Combat.DefenseConfigDialog` (+ partes) | Configuración de defensa (flujo chat) |
| `SpellAttackConfigurationDialog.js` | `SpellAttackConfigDialog` | Ataque de conjuro con diálogo |
| `SpellGradeConfigDialog.js` | `SpellGradeConfigDialog` | Edita un grado de conjuro; se abre desde el menú contextual de `ABFItemSheet` |
| `PsychicEffectConfigDialog.js` | `PsychicEffectConfigDialog` | Edita el efecto de un poder psíquico por dificultad |
| `EntityPowerConfigDialog.js` | `EntityPowerConfigDialog` | Configura un poder de entidad (sustituye a su hoja) |
| `AllActionsBreakdownDialog.js` | `AllActionsBreakdownDialog` | Desglose del modificador a todas las acciones; el resultado de cada fila se recalcula al editar y Guardar lo persiste |
| `RolePermissionsConfig.js` | `Config.RolePermissions` | Base de los menús de ajustes con tabla de permisos por rol (`{[rol]: bool}`); las subclases definen `settingKey` y `hintKey` |
| `ModifyDicePermissionsConfig.js` | `Config.RolePermissions` | Menú de ajustes: permiso de editar fórmulas de dado |
| `ToggleExternalEffectPermissionsConfig.js` | `Config.RolePermissions` | Menú de ajustes: quién puede activar/desactivar efectos externos (el GM siempre puede) |
| `utils/appliedExternalEffectUi.js` | `AppliedExternalEffectFields` | No es diálogo: listeners y lectura de formulario compartidos por los diálogos de efecto aplicado ([../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md)) |

## Diálogos sin clase en `dialogs/`

| Plantilla | Se abre desde |
|---|---|
| `dialog/new-*.hbs`, `new-supernatural-shield/` | `openComplexInputDialog` (jQuery `Dialog` con pestañas) |
| `dialog/mod-dialog.html` | `openSimpleInputDialog` / `openModDialog` |
| `dialog/damage-calculator.hbs` | `src/module/macros/functions/damageCalculatorMacro.js` |
| `dialog/spell-shield-config-dialog.hbs` | `actor/utils/buttonCallbacks/castSpellGrade.js` |
| `dialog/invoke-entity-power-dialog.hbs` | `actor/utils/buttonCallbacks/invokeEntityPower.js` |
| `dialog/external-effect-accept-resist-dialog.hbs` | `src/module/effects/applyExternalEffect.js` (variantes `initial`, `resourceTick`, `liberation`; textos en `promptText` / `acceptLabel` / `resistLabel`) |
| `dialog/combat/combat-request-dialog.hbs` | `src/module/combat/websocket/dialogs/CombatDialogs.js` |

## Helpers (`src/module/utils/dialogs/`)

| Archivo | Exporta |
|---|---|
| `openSimpleInputDialog.js` | `openSimpleInputDialog`, `openModDialog` |
| `openComplexInputDialog.js` | `openComplexInputDialog` |
| `openCalculateMassLifeDialog.js` | `openCalculateMassLifeDialog` |

## Copy path

El editor genérico de nodos tipados, el desglose de modificadores a toda acción y los
diálogos de grado de conjuro, efecto psíquico y poder de entidad escuchan el mismo helper
que la ficha ([../Actor/actor-sheet.md](../Actor/actor-sheet.md)). En el editor, un campo
calculado es el que lleva `disabled` o `readonly` (`final`, `mod`, `delta`, y `base` mientras
la fórmula lo bloquea); el `name` relativo se prefija con la ruta del nodo. En el desglose,
cada resultado deshabilitado lleva `data-path` (`allActionsPenalties.<clave>.final.value`,
`allActions.bonus.final.value`, `allActions.final.value` y las bases calculadas). Las hojas
de item no ofrecen la opción.

## Apps hijas

Las apps abiertas desde la hoja de actor se apilan sobre ella con
`src/module/actor/utils/childAppStacking.js` ([../Actor/actor-sheet.md](../Actor/actor-sheet.md)).
`close()` de `CombatAttackDialog` y `CombatDefenseDialog` solo cierra con `{ force: true }`.
