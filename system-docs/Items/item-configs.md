# Configuración de items (`ItemConfig`)

Cómo se definen y registran los tipos de item (internos y externos), tabla de tipos con su
configuración y plantilla, y pasos para añadir uno. Hoja de actor:
[../Actor/actor-sheet.md](../Actor/actor-sheet.md); plantillas y partials:
[../Interfaz/handlebars-templates.md](../Interfaz/handlebars-templates.md). Skill:
`.cursor/skills/adding-new-item`. Octubre 2026, Foundry v13, system animabf 2.2.3.

## Conceptos

| Concepto | Dónde |
|---|---|
| Ids de tipo | `src/module/items/ABFItems.js` (`ABFItems`) |
| Fábrica | `ABFItemConfigFactory` (`src/module/types/ABFItemConfig.js`): exige `fieldPath` y aporta `getFromDynamicChanges`, `cleanFieldPath`, `addToFieldPath`, `resetFieldPath`, `onUpdate` |
| Configuraciones | `src/module/types/<carpeta>/*ItemConfig.js` (`combat`, `mystic`, `psychic`, `domine`, `general`, `effects`) |
| Registro | `src/module/actor/utils/prepareItems/constants.js`: `INTERNAL_ITEM_CONFIGURATIONS`, `ITEM_CONFIGURATIONS`, `ALL_ITEM_CONFIGURATIONS` |
| Tipos TS | `src/module/types/Items.d.ts` y `src/animabf.types.ts` (`ABFItemsDataSource`, solo externos) |
| Clase de documento | `ABFItem` (`src/module/items/ABFItem.js`), hoja `ABFItemSheet` (`src/module/items/ABFItemSheet.js`) |

- **Externo:** documento `Item` embebido en el actor. Su id está en `Item.types` de
  `src/template.json`. `onCreate` llama a `actor.createItem`.
- **Interno:** objeto `{ _id (nanoid), type, name, system }` dentro de un array de
  `actor.system` indicado por `fieldPath`. `onCreate` llama a `actor.createInnerItem`; `onUpdate`
  a `actor.updateInnerItem`.

Opciones de `ABFItemConfigFactory`: `type`, `isInternal`, `fieldPath`, `defaultValue?`,
`hasSheet?`, `selectors: { addItemButtonSelector, containerSelector, rowSelector }`, `onCreate`,
`prepareItem?`, `onAttach?`, `hideDeleteRow?`, `contextMenuConfig?`.

`ABFItemSheet` resuelve la plantilla en `systems/animabf/templates/items/<type>/<type>.hbs`
(carpeta y archivo con el id exacto del tipo, p. ej. `psychicPower`). `ENTITY_POWER` abre
`EntityPowerConfigDialog` y `EFFECT` abre un `ActiveEffectConfig` en lugar de su propia hoja.

## Tipos

Rutas de `ItemConfig` relativas a `src/module/types/`; partials de pestaña relativos a
`src/templates/actor/parts/`.

| Tipo (id) | ItemConfig | Clase | Pestaña / hoja de item |
|---|---|---|---|
| `advantage`, `disadvantage` | `general/AdvantageItemConfig`, `DisadvantageItemConfig` | ext | `general/parts/advantages.hbs`, `disadvantages.hbs` |
| `ammo` | `combat/AmmoItemConfig` | ext | `combat/parts/ammo.hbs`; hoja `items/ammo/ammo.hbs` |
| `armor` | `combat/ArmorItemConfig` | ext | `combat/parts/armors.hbs`; hoja `items/armor/armor.hbs` |
| `weapon` | `combat/WeaponItemConfig` | ext | `combat/parts/weapons.hbs`; hoja `items/weapon/weapon.hbs` |
| `supernaturalShield` | `combat/SupernaturalShieldItemConfig` | ext | `combat/parts/supernatural-shields.hbs`; hoja `items/supernaturalShield/` |
| `spell` | `mystic/SpellItemConfig` | ext | `mystic/parts/spells/spells.hbs` (+ `grade/grade.hbs`); hoja `items/spell/spell.hbs` |
| `invocation` | `mystic/InvocationItemConfig` | ext | `mystic/parts/invocations.hbs`; hoja `items/invocation/invocation.hbs` |
| `entityPower` | `mystic/EntityPowerItemConfig` | ext | dentro de `invocations.hbs`; abre `EntityPowerConfigDialog` |
| `mentalPattern` | `psychic/MentalPatternItemConfig` | ext | `psychic/parts/mental-patterns.hbs` |
| `psychicDiscipline` | `psychic/PsychicDisciplineItemConfig` | ext | `psychic/parts/psychic-disciplines.hbs` |
| `psychicPower` | `psychic/PsychicPowerItemConfig` | ext | `psychic/parts/psychic-powers.hbs`; hoja `items/psychicPower/` |
| `technique` | `domine/TechniqueItemConfig` | ext | `domine/parts/techniques.hbs` |
| `effect` | `effects/EffectItemConfig` | ext | `effects/parts/effects-list.hbs` |
| `externalEffect` | `effects/ExternalEffectItemConfig` | ext | `effects/parts/external-effects-list.hbs`; hoja `items/externalEffect/externalEffect.hbs` |
| `note` | `general/NoteItemConfig` | int | `general/parts/notes.hbs` |
| `level`, `language`, `title`, `contact`, `inventoryItem`, `elan` | `general/LevelItemConfig`, `LanguageItemConfig`, `TitleItemConfig`, `ContactItemConfig`, `InventoryItemItemConfig`, `ElanItemConfig` | int | partials homónimos en `general/parts/` |
| `elan_power` | `general/ElanPowerItemConfig` | int | anidado en `elan` (`fieldPath: []`; `onCreate(actor, elanId)`) |
| `combatSpecialSkill`, `combatTable` | `combat/CombatSpecialSkillItemConfig`, `CombatTableItemConfig` | int | `combat/parts/combat-special-skills.hbs`, `combat-tables.hbs` |
| `spellMaintenance`, `selectedSpell`, `preparedSpell`, `metamagic` | `mystic/*ItemConfig` | int | `mystic/parts/` |
| `actVia`, `innateMagicVia` | `mystic/ActViaItemConfig`, `InnateMagicViaItemConfig` | int | `mystic/parts/act.hbs`, `innate-magic.hbs` |
| `innatePsychicPower` | `psychic/InnatePsychicPowerItemConfig` | int | `psychic/parts/innate-psychic-powers.hbs` |
| `kiSkill`, `nemesisSkill`, `arsMagnus`, `martialArt`, `creature`, `specialSkill` | `domine/*ItemConfig` | int | `domine/parts/` |

`ABFItems.SECONDARY_SPECIAL_SKILL` (`'skill'`) no tiene `ItemConfig`: las habilidades secundarias
especiales son nodos tipados `SecondaryAbility` en `system.secondaries.secondarySpecialSkills`.
`note` figura en `Item.types` de `template.json` pero su configuración es interna.

`fieldPath` especiales: `effect` usa `['_effectsDummy']` y `externalEffect`
`['_externalEffectsDummy']` (arrays solo de hoja); `entityPower` recibe `invocationId`;
los botones de añadir pasan `data-parent-id`.

## Añadir un tipo de item

1. Decide interno o externo.
2. `src/template.json` (solo externo): id en `Item.types`, bloque de datos del item y array de
   almacenamiento en el actor.
3. `src/module/items/ABFItems.js`: nueva entrada.
4. `src/module/types/<carpeta>/FooItemConfig.js` con `ABFItemConfigFactory`; copia el hermano más
   cercano (`AdvantageItemConfig` para externo, `ContactItemConfig` para interno). Exporta
   `INITIAL_FOO_DATA` si hay datos.
5. `src/module/types/Items.d.ts` (`FooItemData`, `FooItemConfig`) y `src/animabf.types.ts`
   (externo).
6. `prepareItems/constants.js`: importa y registra en el mapa correspondiente (el orden importa
   porque `resetFieldPath` recorre el mapa en orden).
7. Partial de pestaña `src/templates/actor/parts/<pestaña>/parts/foo.hbs`: usa `group`,
   `group-header` (`addRowButtonData="add-foo"`) y `group-body`; filas con
   `data-item-id='{{x._id}}'` y la clase de `rowSelector`; inputs
   `system.dynamic.<últimaClaveDeFieldPath>.{{id}}.<prop>`; inclúyelo desde el `.hbs` de la
   pestaña. `containerSelector` debe coincidir con un id del HBS y `rowSelector` con la clase de
   fila; deben ser únicos.
8. `src/module/utils/constants.js`: `Templates.Actor.<Pestaña>.<Foo>` con `T('actor/parts/...')`;
   `Templates.Items.Foo` si hay hoja; `HandlebarsPartials` solo si se usa `{{> nombre}}`.
9. Con hoja (`hasSheet: true`): `src/templates/items/foo/foo.hbs` envuelto en
   `{{#> ".../items/base/base-sheet.hbs"}}`, casos de tamaño en `getWidthFromType` y
   `getHeightFromType` de `ABFItemSheet.js` (por defecto 900x450) y
   `src/scss/items/foo/foo.scss` con `@use` en `src/scss/items/items-sheet.scss`.
10. i18n en `es`, `en` y `fr`: `dialogs.items.foo.content`, `anima.ui.<pestaña>.foo.*` y
    `TYPES.Item.foo` (externos).
11. Si cambian datos existentes, migración
    ([../Migraciones/migrations.md](../Migraciones/migrations.md)).

NOTA: `docs/develop/es/add-new-item.md` describe el procedimiento con rutas `.ts` y sin los
pasos de `Templates`, SCSS e i18n; esta tabla refleja el código actual.
