# Items de efecto y ActiveEffects

Cómo los items `effect` y `externalEffect` se reflejan en documentos `ActiveEffect` del actor,
cómo se sincronizan en ambos sentidos y cómo se desglosan los modificadores en el chat. El
cálculo de los cambios está en [../Actor/effect-flow.md](../Actor/effect-flow.md); los efectos
externos aplicados en [applied-external-effect.md](applied-external-effect.md). Octubre 2026,
Foundry v13, system animabf 2.2.3.

## Dos tipos de item

| Tipo | Datos | Config |
|---|---|---|
| `effect` | `system.effectData` (`icon`, `disabled`, `changes`, `duration`, `transfer`, `flags`) y `system.active` | `src/module/types/effects/EffectItemConfig.js` |
| `externalEffect` | `system.effect` (mismo contenido que `effectData` más `name`), `system.active` y los campos de efecto aplicado | `src/module/types/effects/ExternalEffectItemConfig.js` |

La hoja de un `effect` abre un `ActiveEffectConfig`; los efectos de un actor se gestionan en la
pestaña de efectos de la hoja ([../Actor/actor-sheet.md](../Actor/actor-sheet.md)). El hook
`renderActiveEffectConfig` ([`src/module/effects/injectActiveEffectStackFields.js`](../../src/module/effects/injectActiveEffectStackFields.js))
inyecta en la pestaña Details un fieldset "Acumulación":

| Flag `flags.animabf.*` | Significado |
|---|---|
| `maxStacks` | Tope de copias en el mismo actor (`0` = ilimitado) |
| `stackOverflow` | `skip`, `replaceOldest` o `keepHighest` cuando ya hay `maxStacks` copias |
| `stackKey` | Identidad opcional; si está vacía se usa `name:<nombre del efecto>` |

Los flags viajan con el snapshot (`buildEffectDataFromActiveEffect` conserva `flags`). El tope se
aplica al crear el item: `applyExternalEffectToActor` (tramo de un efecto externo) y `preCreateItem`
para items `effect` en un actor. Cada item `effect` o `externalEffect` con la misma clave cuenta
como una copia (`src/module/effects/effectStacks.js`).

## Vínculo item -> ActiveEffect

| Pieza | Ruta | Función |
|---|---|---|
| `ensureLinkedEffectForItem(actor, item)` | `src/module/actor/utils/ensureLinkedEffectForItem.js` | Devuelve el AE enlazado o lo crea desde `system.effectData` (`effect`) o `system.effect` (`externalEffect`): `origin: item.uuid`, `transfer: false`, `disabled: !active`, `flags.animabf.external: true` para externos |
| `findEffectLinkedToItem(actor, item)` | `src/module/actor/utils/findEffectLinkedToItem.js` | Busca `effect.origin === item.uuid`; si no, compara el sufijo `.Item.<id>` (válido en tokens no enlazados) |
| Hook `createItem` | `src/animabf.mjs` | Crea el AE al crearse un `effect` o `externalEffect` en un actor (soltar sobre token, macro, programático) |
| Hook `dropCanvasData` | `src/animabf.mjs` | Soltar un `effect` o `externalEffect` sobre un token lo crea en su actor |

`transfer` es siempre `false`: el efecto vive en el actor que contiene el item.

## Sincronización AE -> item (`src/module/items/ABFItem.js`)

| Método | Función |
|---|---|
| `toActiveEffectData()` | Construye el payload del AE desde el item (`effect` o `externalEffect`) |
| `applyActiveEffectToSource(ae)` | Refleja el AE en el source en memoria (`updateSource`), p. ej. antes de arrastrar o exportar |
| `fromActiveEffect(ae)` | Persiste el AE en el item (`update`): `name`, `system.active = !disabled`, `system.effectData` o `system.effect` (en `externalEffect` también el tramo `failBy: 0` de `system.effects`, vía `syncPrimaryEffectTier`) |

`buildEffectDataFromActiveEffect` (`src/module/items/utils/buildEffectDataFromActiveEffect.js`)
conserva solo `icon`, `disabled`, `changes`, `duration`, `transfer: false` y `flags`. La hoja usa
`_setupEffectSync` para llamar a `fromActiveEffect` al editar un AE, y `ABFItemSheet` crea un AE
temporal embebido para items `effect` de mundo y lo borra al cerrar.

## Desglose de modificadores en tiradas

| Pieza | Ruta | Función |
|---|---|---|
| `getActiveEffectsBreakdownForPaths/ForAttribute/ForPath` | `src/module/actor/utils/activeEffectsBreakdown.js` | Recoge los cambios de AE activos que tocan un conjunto de rutas; cada coincidencia es un `BreakdownItem` (`effectId`, `effectName`, `path`, `mode`, `value`, `isLinear`) |
| `ATTRIBUTE_DERIVATION_MAP`, `inferAttributeFromFlavor` | `src/module/actor/utils/attributeDerivationMap.js` | Qué rutas alimentan cada atributo de tirada (ataque, parada, esquiva, iniciativa, proyecciones, acciones físicas) y cómo inferir el atributo del `flavor` |
| `formatAeBreakdownForFlavor` | `src/module/actor/utils/aeBreakdownFormat.js` | Texto que se añade al `flavor` |
| Hook `preCreateChatMessage` | `src/animabf.mjs` | Añade el texto al mensaje de cualquier tirada del sistema (omite si ya contiene `<small><em>Mod`) |
| `openAllActionsBreakdown` + `AllActionsBreakdownDialog` | `actor/utils/buttonCallbacks/openAllActionsBreakdown.js` | Desglose del modificador a todas las acciones desde el menú de `.modifiers .all-actions` |

`normalizeChangeMode` del desglose usa la misma resolución de modo que
`activeEffectApplicator.js` (`change.type` en texto o `change.mode` numérico). Los valores no
numéricos (fórmulas, como las de los modificadores por fallo) se resuelven con
`actor._applyDynamicEffectValue` antes de decidir si el cambio es lineal.

## Tests

`ensureLinkedEffectForItem.test.js`, `findEffectLinkedToItem.test.js`,
`activeEffectsBreakdown.test.js`, `chatFlavorTrace.integration.test.js` (en
`src/module/actor/utils/`), `buildEffectDataFromActiveEffect.test.js` (en
`src/module/items/utils/`) y `effectStacks.test.js` (en `src/module/effects/`).
