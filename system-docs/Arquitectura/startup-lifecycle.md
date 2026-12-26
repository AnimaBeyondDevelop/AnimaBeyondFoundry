# Ciclo de arranque y hooks globales

Qué registra `src/animabf.mjs` y en qué orden: hooks `init`/`ready`, hooks de módulo, ajustes
del sistema y la API expuesta en `game.animabf`. Para migraciones ver
[../Migraciones/migrations.md](../Migraciones/migrations.md); para combate ver
[../Combate/websocket-combat.md](../Combate/websocket-combat.md). Octubre 2026, Foundry v13,
system animabf 2.2.3.

## Hook `init`

En este orden:

1. `registerSystemOnGame()` (`src/utils/systemMeta.js`, expone `System.id`).
2. `CONFIG.Dice.rolls = [ABFFoundryRoll, ...]` y `window.ABFFoundryRoll`.
3. `loadTemplates(TEMPLATE_PATHS)` y `registerHandlebarsPartials(HandlebarsPartials)`
   (ver [../Interfaz/handlebars-templates.md](../Interfaz/handlebars-templates.md)).
4. Clases de documento: `CONFIG.Actor.documentClass = ABFActor`, `CONFIG.Item.documentClass =
   ABFItem`, `CONFIG.Combat.documentClass = ABFCombat`, `CONFIG.Combatant.documentClass =
   ABFCombatant`, `CONFIG.ui.actors = ABFActorDirectory`, `CONFIG.config = ABFConfig`.
5. Hojas: se desregistran las del core y se registran `ABFActorSheet` y `ABFItemSheet` como
   predeterminadas, usando las clases V1 (`foundry.appv1?.sheets?.ActorSheet ?? ActorSheet`).
6. `registerSettings(System.id)`, `registerHelpers()`, `registerKeyBindings()` y
   `preloadClickHandlers()` (calienta la caché de `createClickHandlers`).

El hook `setup` está vacío.

## Hook `ready`

1. GM: si `WORLD_CREATION_SYSTEM_VERSION` está vacío, lo fija a `game.system.version`.
2. `registerCombatWebsocketRoutes()`, `applyMigrations()`, `registerGlobalTypes()`.
3. Import dinámico de `module/effects/externalEffectLifecycle.js`
   (`registerExternalEffectLifecycle`: hooks `deleteCombat`, `deleteActiveEffect` y `deleteItem`;
   las repeticiones por asalto/turno ya no usan el hook `combatRound`: las lanzan los eventos
   `_onStartRound`, `_onEndRound`, `_onStartTurn` y `_onEndTurn` de `ABFCombat`),
   de `module/effects/requestExternalEffectApplication.js` (`registerExternalEffectSocket`:
   operaciones `applyExternalEffect`, `periodicExternalEffect` y `removeExternalEffects`) y de
   `module/debug/externalEffectQa.js` (`registerExternalEffectQaApi`).
4. API pública: `game.animabf.api.ABFAttackData`, `game.animabf.migrations.{list, run,
   promptSelectAndRun}`, `game.animabf.macros.execute({ id, actorUuid, itemUuid, ... })`
   (resuelve `macroExecutors[id]` de `src/utils/macroCreatorRegistry.js`).
5. Socket `system.animabf`, lado GM: operación `updateAttackTargets` que actualiza el flag
   `targets` del mensaje `attackData` (ver [../Combate/chat-combat.md](../Combate/chat-combat.md)).
   Operación `applyExternalEffect`: la atiende el cliente cuyo `userId` coincide (ver
   [../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md)).

## Hooks de módulo en `animabf.mjs`

| Hook | Efecto |
|---|---|
| `renderChatMessageHTML` | `_handleChatMessage`: elimina `.only-if-gm` / `.only-if-owner` según permisos, enruta clics de `.chat-action-button` a `chatActionHandlers`, pinta los chips de targets de mensajes `attackData` |
| `getChatMessageContextOptions` | Añade las entradas de `getChatContextMenuFactories()` (`src/utils/buildChatContextMenu.js`) |
| `chatMessage` | Sustituye `@formula{...}` por `FormulaEvaluator.evaluate(inner, actor)` |
| `createItem` | Para `effect` y `externalEffect` crea el ActiveEffect enlazado (`ensureLinkedEffectForItem`) |
| `preUpdateActiveEffect`, `preUpdateItem` | Cancelan el cambio de `disabled` / `system.active` de un `externalEffect` si el usuario no tiene permiso (`canUserToggleExternalEffect`) |
| `updateItem` | Un `supernaturalShield` con `shieldPoints <= 0` se elimina (`actor.deleteSupernaturalShield`) |
| `dropCanvasData` | Suelta items `effect` y `externalEffect` sobre un token y los crea en su actor |
| `preCreateChatMessage` | Añade al `flavor` el desglose de ActiveEffects del atributo inferido (`inferAttributeFromFlavor`) |
| `renderTokenHUD` | Control "DEF" que edita el flag `defensesCounter.accumulated` |
| `drawToken`, `refreshToken`, `updateActor` | Insignia de miembros de masa (`drawMassMemberBadge`) |
| `preUpdateActor` | Sincroniza `massMemberCount` y bonus de ataque de masa (`buildMassMemberCountUpdate`, `buildMassAttackBonusUpdate`) |
| `hotbarDrop` | Crea macros con `macroCreators[resolveHotbarMacroCreatorId(item)]` y evita la macro por defecto |
Al final del archivo se parchea `Handlebars.JavaScriptCompiler.prototype.nameLookup` para que
`xRoot` en una plantilla resuelva a `data.root`.

## Ajustes (`src/utils/registerSettings.js`, claves en `src/utils/settingKeys.js`)

Todos con `scope: 'world'`.

| Clave `ABFSettingsKeys` | Tipo / defecto | Uso |
|---|---|---|
| `AUTO_ACCEPT_COMBAT_REQUESTS` | Boolean, true | El GM acepta solo las peticiones de ataque de jugadores |
| `ROUND_DAMAGE_IN_MULTIPLES_OF_5` | Boolean, false | Redondea el daño a múltiplos de 5 |
| `SEND_ROLL_MESSAGES_ON_COMBAT_BY_DEFAULT` | Boolean, true | Envía tiradas de combate al chat |
| `USE_DAMAGE_TABLE` | Boolean, false | `calculateDamage` usa la tabla de daño |
| `AUTOMATE_COMBAT_DISTANCE` | Boolean, false | Automatiza la distancia en combate |
| `MACRO_PREFIX_ATTACK` | String, '' | Prefijo del nombre de macro de ataque de arma |
| `MACRO_ATTACK_DEFAULT` / `MACRO_PROJECTILE_DEFAULT` / `MACRO_SHIELD_DEFAULT` | String | Macros por defecto ('Default Attack Macro', 'Atk Projectil Flecha', 'Default Shield Macro') |
| `MACRO_MISS_ATTACK_VALUE` | Number, 80 | Umbral de fallo para macros |
| `DEVELOP_MODE` | Boolean, false | Acceso a información de desarrollo |
| `NOTIFY_ON_MISSING_EXCEL_MATCH` | Boolean, true | Avisa al importar Excel sin coincidencia de compendio |
| `WITHSTAND_PAIN_IGNORES_FATIGUE_AND_PAIN` | Boolean, true | Aguantar el dolor ignora penalizadores de fatiga y dolor |
| `APPLIED_MIGRATIONS` | Object, `{}` (`config:false`) | Migraciones aplicadas: `{id: systemVersion}` |
| `WORLD_CREATION_SYSTEM_VERSION` | String (`config:false`) | Versión del sistema al crear el mundo |
| `MODIFY_DICE_FORMULAS_PERMISSION` | Object (`config:false`) | Rol -> permiso de editar fórmulas; menú `ModifyDicePermissionsConfig` |
| `TOGGLE_EXTERNAL_EFFECT_PERMISSION` | Object (`config:false`) | Rol -> permiso de activar/desactivar efectos externos (el GM siempre); menú `ToggleExternalEffectPermissionsConfig` |
| `EXTERNAL_EFFECT_PROMPT_ENABLED` | Boolean, true | Si es false no se abre el popup aceptar/resistir; solo los botones del mensaje de efecto |
| `EXTERNAL_EFFECT_TICK_PHASE` | String, `roundStart` | Fase del asalto en que se repiten por defecto los efectos externos (`roundStart`, `turnStart`, `turnEnd`, `roundEnd`); cada efecto puede sobrescribirla |

Atajos de teclado: `src/utils/registerKeyBindings.js` (Ctrl+1 calculadora de daño, Ctrl+2
ataque, ver [../Macros/macros.md](../Macros/macros.md) y websocket-combat).
