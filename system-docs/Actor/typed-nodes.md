# Nodos tipados (typed nodes)

Qué es un nodo con marcador `__type`, cómo se registra, se infla y se edita. Pipeline de
preparación: [data-preparation.md](data-preparation.md); cálculo de los nodos:
[effect-flow.md](effect-flow.md). Skill de apoyo: `.cursor/skills/adding-new-type`. Octubre 2026,
Foundry v13, system animabf 2.2.3.

## Concepto

Un nodo del árbol de datos con la forma `{ "__type": "{\"type\":\"X\", ...overrides}" }` que en
ejecución se convierte en un objeto plano con los valores por defecto del tipo, más una
instancia de `BaseType` con la lógica de cálculo. `__type` solo persiste en
`actor._source.system`; el `actor.system` vivo no lo conserva. No hay paso inverso (deflate):
`prepareActor` vuelve a mezclar `_source` y a inflar en cada preparación.

Los marcadores se declaran **en dos sitios con la misma ruta**: `INITIAL_ACTOR_DATA`
(`src/module/actor/constants.js`) y `src/template.json`. Si falta uno, el campo se pierde.

## Archivos (`src/module/actor/types/`)

| Archivo | Responsabilidad |
|---|---|
| `BaseType.js` | Clase abstracta: `_get(rel, fallback)` (valor vivo -> overrides de `INITIAL_ACTOR_DATA` -> fallback), `_set`, `key`, `getDerivedFlowSpecs()`, dependencias de instancia; estáticos `defaults`, `normalizeInflateInput`, `inflate`, `pruneToDefaults`, `sanitize`, `editorConfig` |
| `TypeRegistry.js` | Registro nombre -> clase |
| `typeRegistryLoader.js` | `import.meta.glob('./concreteTypes/*.js', { eager: true })`: registra todo export con `static type` |
| `typedTemplateIndex.js` | `collectTypedFromTemplate(INITIAL_ACTOR_DATA, 'system')` -> exporta `TYPED_PATHS` (ruta -> tipo) y `TYPED_DEFAULTS` |
| `inflateSystemFromTypeMarkers.js` | Recorre el árbol y, en cada nodo con `__type`, llama a `ctor.inflate(overrides, rest)`; lanza `Unknown type` si el nombre no está registrado |
| `runtimeTypedNodes.js` | `buildTypedNodes`: crea `actor.typedNodes` (Map ruta -> instancia; incluye marcadores persistidos en `_source.system`, p. ej. atributos personalizados) y `actor.typedRepo` (tipo -> key -> nodo) |
| `typedNodeSheetMenuConfig.js` | `TYPED_NODE_DELETABLE_CONFIG`: rutas cuyo nodo se puede borrar desde el menú contextual (`secondarySpecialSkills`, `customAttributes`) |
| `GenericBaseTypeEditor.js`, `TypeEditorRegistry.js`, `collectEditablePaths.js` | Editor genérico (`FormApplication`) y registro de editores propios |

Dentro de `inflate`: se mezcla overrides + nodo, `normalizeInflateInput`, se vuelca sobre
`commonDefaults()` (`{ key: '' }`) más `defaults()` y se aplica `pruneToDefaults`.

## Tipos concretos (`concreteTypes/`)

| Tipo | Extiende | Aporta |
|---|---|---|
| `NumericalValue` | `BaseType` | base + special = final; `formula` / `calculateBaseFromFormula` (vía `FormulaEvaluator`) |
| `AffectedByCharacteristicValue` | `NumericalValue` | `attribute` y delta de la característica |
| `Ability` | `AffectedByCharacteristicValue` | modificadores de todas las acciones y acciones físicas; manejo de aguantar el dolor |
| `SecondaryAbility` | `Ability` | penalizadores naturales y de percepción, bonos naturales |
| `Characteristic` | `BaseType` | `final` acotado 0-20, `mod`, `delta` |
| `Resistance` | `BaseType` | base = presencia + mod de característica (`characteristicKey`); final = base + special |
| `CustomAttribute` | `BaseType` | `dataType` string/bool/number con `stringData`, `boolData`, `numberData`; `locked` (bool): si es true solo el GM puede editarlo o borrarlo desde la hoja (`customAttributeLock.js`: la plantilla deshabilita los campos, `_openBaseTypeEditor`, el menú de borrar y `deleteCustomAttribute` lo comprueban; el GM ve una casilla para activarlo). Sin specs de flujo. Los efectos externos lo usan para `fallo_*` ([../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md)) |

## Reglas de cálculo

- `compute()` de un spec devuelve claves **sin** `.value`.
- `deps` y `mods` de un spec son relativos al nodo o absolutos con prefijo `system.`.
- Los overrides de `__type` pueden llegar como string (`"applyNaturalPenalty":"true"`);
  `Ability.normalizeInflateInput` solo convierte `applyAllActionMod` y
  `applyPhysicalActionMod` a boolean.

## Edición desde la hoja

- Plantilla de un nodo: partial `ui/base-type-wrapper`, que pinta `<div class="base-type-row"
  data-path="...">`. Un partial por tipo en `src/templates/common/ui/types/*.hbs`
  (`ui/types/characteristic`, `numerical-value`, `ability`, `secondary-ability`,
  `affected-by-characteristic-value`, `resistance`, `custom-attribute`).
- `ABFActorSheet._activateTypedNodeContextMenu` añade un menú a `.base-type-row` con Editar
  (abre `GenericBaseTypeEditor`), Copiar ruta (el `.final.value` del nodo, o la ruta de un
  control calculado) y Borrar (solo rutas de `TYPED_NODE_DELETABLE_CONFIG`).
- El editor genérico infiere el tipo de campo del valor por defecto (número, boolean, texto);
  `overrides` con `kind: 'select'` toma opciones de `getEditorFieldOptions(actor)` de la clase.
  Guarda con `actor.update({ [path.campo]: valor })`.

## Añadir un tipo

Solo se toca: `concreteTypes/<Tipo>.js` (con `static type`), los marcadores en
`INITIAL_ACTOR_DATA` y `template.json`, el partial HBS (registrado según
[../Interfaz/handlebars-templates.md](../Interfaz/handlebars-templates.md)) y, si hay datos
existentes, una migración ([../Migraciones/migrations.md](../Migraciones/migrations.md)). No se
modifican `TypeRegistry`, `typeRegistryLoader`, `inflateSystemFromTypeMarkers`,
`runtimeTypedNodes` ni `runFlow`. Guía complementaria:
`docs/develop/es/adding-new-type-playbook.md`.
