# effectFlow: cálculo ordenado por dependencias

Cómo `runEffectFlow` junta cambios de ActiveEffects, nodos tipados y calculadoras `mutate*` en
una lista de operaciones ordenadas topológicamente. Contexto del pipeline:
[data-preparation.md](data-preparation.md); nodos: [typed-nodes.md](typed-nodes.md); origen de los
ActiveEffects: [../Efectos/active-effects.md](../Efectos/active-effects.md). Octubre 2026,
Foundry v13, system animabf 2.2.3.

Código: `src/module/actor/utils/effectFlow/` (`index.js`, `runFlow.js`, `toposort.js`,
`pathMatching.js`, `ops/`, `applicators/`).

## Ejecución

`runEffectFlow(actor, { derivedFns })` (`runFlow.js`): `buildAllFlowOps` -> `orderFlowOps` -> para
cada op en orden, `await op.apply(actor)`.

Forma de una op (`ops/types.js`): `{ id, deps: string[], writes: [{ path, kind: 'overwrite' |
'modify' }], apply(actor), _tie? }`.

## Constructores de ops (`ops/buildOps.js`)

| Constructor | Archivo | Una op por | Notas |
|---|---|---|---|
| `buildActiveEffectChangeOps` | `ops/builders/buildActiveEffectOps.js` | cambio de cada ActiveEffect de `actor.effects` | Dependencias: flag `animabf.flowChangeDeps[index]` o rutas `@path` inferidas del valor. `kind` = overwrite si `change.type === 'override'` o `mode === 5`, si no modify. Desempate: `effect.priority`, id del efecto, índice |
| `buildTypedOps` | `ops/builders/buildTypedOps.js` | spec de `getDerivedFlowSpecs()` de cada nodo tipado | Rutas relativas se hacen absolutas con el `systemPath` del nodo; `kind` por defecto overwrite |
| `buildDerivedOps` | `ops/builders/buildDerivedOps.js` | función de `derivedFns` | Lee `fn.abfFlow = { deps, mods }`; id `derived:<nombre>`; cada `mods` es una escritura overwrite |

Una `mutateX` se declara así (ejemplo en `mutateAllActionsModifier.js`):
`mutateX.abfFlow = { deps: [...], mods: [...] }`. Rutas normalizadas por `ops/normalizePaths.js`.

## Ordenación (`toposort.js`, `orderFlowOps`)

1. Regla 1: los escritores de la misma ruta se ordenan por tipo: overwrite antes que modify.
2. Regla 2: si una escritura afecta a la ruta de una dependencia (`pathAffects`), el
   escritor va antes que el dependiente.
3. Desempate entre ops listas: `compareTie` (prioridad descendente, id, índice).
4. Con un ciclo se emite `console.warn` y `ui.notifications.warn`, y se devuelve el orden
   parcial calculado hasta ese punto.

Efecto neto: overwrites de AE, luego calculadoras tipadas y heredadas, luego modifies de AE,
todo ordenado por dependencias declaradas.

## Aplicadores (`applicators/`)

| Archivo | Función |
|---|---|
| `activeEffectApplicator.js` (`applySingleActiveEffectChange`) | Modos add, multiply, override y default. Acepta `change.type` en texto y `change.mode` numérico (1 multiplica, 2 suma, 3-5 sobrescribe). Los valores pasan por `actor._applyDynamicEffectValue` |
| `typedDerivedApplicator.js` | Lee entradas por la última clave de la ruta (`.../base.value` -> `base`) y escribe las salidas en `.../<clave>.value` |
| `derivedApplicator.js` (`applyDerived`) | Llama a `fn(actor.system)` |

## Notas

- Una `mutateX` sin `abfFlow` no tiene dependencias ni escrituras; se ordena entre sus iguales
  por id (`derived:<nombre>`), no por su posición en `DERIVED_DATA_FUNCTIONS`.
- Las ops que quedan fuera de un orden parcial (ciclo) no se aplican.
