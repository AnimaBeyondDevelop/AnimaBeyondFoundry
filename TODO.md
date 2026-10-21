# TODO

Pendientes de Anima Beyond Foundry: lo que falta por implementar o corregir. Este archivo es el
**único sitio** donde se apuntan, y está pensado para la IA (detalle técnico, archivos, criterio de
fin). La documentación de `ai-docs/` describe solo lo que existe
(ver [ai-docs/update-docs.md](ai-docs/update-docs.md)); cómo verificar una feature vive en
[`qa/`](qa/README.md). El GitHub Project del repositorio es la vista desglosada para las personas
(ver "Vínculo con GitHub").

## Cómo usar este archivo

Formato único de cada pendiente (los cortos usan solo los campos que necesitan):

```markdown
- [ ] **Título** (Prioridad) - GitHub: #123
  - Qué pasa: ...
  - Archivos: ...
  - Terminar cuando: ...
  - Verificar: manual escenario X / automático ...
```

- Prioridad: Critica, Alta, Media, Baja.
- `GitHub:` es obligatorio en todos los pendientes (`#N` o `-`).
- Al completar un pendiente, bórralo y, si cambia el comportamiento del sistema, actualiza el doc
  correspondiente de `ai-docs/`. Cómo se verifica va en `qa/`, nunca en el pendiente.
- Al descubrir algo nuevo durante un trabajo, añádelo aquí en lugar de dejar comentarios sueltos.

## Vínculo con GitHub

Repositorio: `AnimaBeyondDevelop/AnimaBeyondFoundry`. El Project de GitHub sirve a los devs para ver
el trabajo desglosado; este archivo sirve a la IA.

- Campo `GitHub: #123` = issue del repositorio relacionada (el Project muestra esa issue).
  `GitHub: -` = sin tarea relacionada (trabajo interno de la IA/agente).
- Varios pendientes pueden compartir la misma issue (p. ej. una issue por tema) y un pendiente puede
  citar varias (`GitHub: #12, #15`).
- La issue lleva el resumen para devs y puede enlazar a este archivo por título o sección; no se
  copia aquí el texto de la issue ni allí el detalle técnico.
- Al crear una issue (la crea el usuario, o la IA si se lo piden), apunta su número en el
  pendiente. Al completar el pendiente, bórralo y cierra la issue desde el PR (`Closes #N`).
- Si una issue se cierra sin tocar el código, revisa el pendiente (bórralo o cambia a `-`).
- No se sincroniza de forma automática: la referencia es manual.

## Índice

- [Applied external effect](#applied-external-effect) (19 pendientes)
  - [Lanzamiento y combate](#lanzamiento-y-combate)
  - [Ciclo de vida del efecto](#ciclo-de-vida-del-efecto)
  - [Ficha del actor, UI e i18n](#ficha-del-actor-ui-e-i18n)
  - [Datos legacy y migraciones](#datos-legacy-y-migraciones)
  - [Cobertura de tests](#cobertura-de-tests)
- [Migraciones y datos](#migraciones-y-datos)
- [Combate](#combate)
- [Actor y tipos](#actor-y-tipos)
- [Items, UI e i18n](#items-ui-e-i18n)
- [Herramientas y limpieza](#herramientas-y-limpieza)
- [Documentación](#documentación)
- [Ideas / backlog](#ideas--backlog)

---

## Applied external effect

Feature de efectos externos aplicados (`appliedEffect` / item `externalEffect`). Cómo funciona hoy:
[ai-docs/Efectos/applied-external-effect.md](ai-docs/Efectos/applied-external-effect.md).
Verificación: [qa/applied-external-effect/manual-foundry.md](qa/applied-external-effect/manual-foundry.md) (escenarios en
Foundry) y [qa/applied-external-effect/automated-checks.md](qa/applied-external-effect/automated-checks.md) (tests y
comprobaciones de repo).

Orden sugerido de trabajo: lanzamiento y combate -> ciclo de vida -> ficha/UI -> datos legacy y
versión -> tests.

### Lanzamiento y combate

Cómo se dispara y se aplica el efecto al lanzar un hechizo/poder o resolver un combate. Orden
sugerido: lookup psíquico -> unificar `application` -> `onHit` desde casteo rápido y defensa -> sin
targets -> `sourceUuid`.

- [ ] **Combate psíquico: lookup del efecto incorrecto** (Critica) - GitHub: -
  - Qué pasa: en la ficha se elige la dificultad más alta <= potencial tirado (`80`, `120`, `140`; 135 -> `120`) con `getBestPsychicEffectKey`. `CombatAttackDialog` usa `effects[psychicPotentialRoll.total]` (clave exacta) y casi nunca coincide, así que el efecto no se aplica en combate.
  - Archivos: `src/module/dialogs/combat/CombatAttackDialog.js`, `src/module/psychic/utils/getBestPsychicEffectKey.js`.
  - Terminar cuando: el camino de combate usa el mismo helper y elige la misma dificultad que la ficha.
  - Verificar: manual escenario F; automático `getBestPsychicEffectKey.test.js`.

- [ ] **Modo `application` (`onHit` vs `automatic`) no unificado** (Critica) - GitHub: -
  - Diseño esperado: `automatic` aplica al castear; `onHit` aplica solo si el ataque impacta.
  - Qué pasa: ficha (hechizo/psíquico) actúa solo si `automatic`; combate GM ignora el modo y aplica tras hit; poder de entidad pregunta siempre al éxito de invocación. Un `automatic` en combate espera el hit, un `onHit` en poder de entidad se aplica antes del ataque y hay riesgo de doble aplicación (invocación + combate).
  - Archivos: `src/module/effects/maybePromptAutomaticExternalEffect.js`, `src/module/dialogs/combat/GMCombatDialog.js`, `src/module/actor/utils/buttonCallbacks/invokeEntityPower.js`, `src/module/types/common/effectApplicationCheck.js` (`EffectApplicationModes`).
  - Terminar cuando: una única regla respetada en los tres caminos y documentada en `ai-docs/Efectos/applied-external-effect.md`.
  - Verificar: manual escenarios D y E y matriz de `application`.

- [ ] **`onHit` desde casteo rápido / chat no llega a nada** (Critica) - GitHub: -
  - Qué pasa: el ataque rápido de hechizo publica `ABFAttackData` sin adjuntar el efecto; `onHitEffects` existe en `ABFAttackData` pero solo hay un ejemplo comentado; `maybePromptAutomaticExternalEffect` sale si no es `automatic`. Con `onHit` + ataque desde la ficha el efecto nunca se aplica, salvo con el flujo completo de `CombatAttackDialog`.
  - Archivos: `src/module/actor/utils/buttonCallbacks/castSpellGrade.js`, `src/module/combat/ABFAttackData.js` (`onHitEffects`), `src/module/actor/utils/buttonCallbacks/createDefaultWeaponAttack.js` (ejemplo comentado).
  - Terminar cuando: se rellena el payload de ataque con `appliedEffect`/`resistanceEffect`, o esos ataques pasan por el diálogo de combate con los datos del grado; tras el impacto el defensor tiene el item `externalEffect` y su AE.
  - Verificar: manual escenario D.

- [ ] **Hechizos: defensa y diálogo de ataque no promptan** (Alta) - GitHub: -
  - Qué pasa: en `castSpellGrade`, `defense` crea el escudo y hace `return`; `useDialog` abre `SpellAttackConfigurationDialog` y hace `return`; solo el ataque rápido llama a `maybePromptAutomaticExternalEffect`. El psíquico sí lo llama en ataque, defensa y otros. Un conjuro automático con efecto no se aplica si se lanza como defensa o con Shift + diálogo.
  - Archivos: `src/module/actor/utils/buttonCallbacks/castSpellGrade.js`, `src/module/actor/utils/buttonCallbacks/castPsychicPower.js` (referencia del camino completo).
  - Terminar cuando: defensa y diálogo de ataque enganchan el mismo prompt que el psíquico (o el de `onHit`).
  - Verificar: manual escenario G.

- [ ] **Sin targets en AUTOMATIC: silencio** (Alta) - GitHub: -
  - Qué pasa: `maybePromptAutomaticExternalEffect` e `invokeEntityPower` hacen `if (!targets.length) return` sin notificar; el jugador cree que se aplicó.
  - Archivos: `src/module/effects/maybePromptAutomaticExternalEffect.js`, `src/module/actor/utils/buttonCallbacks/invokeEntityPower.js`.
  - Terminar cuando: `ui.notifications.warn` cuando hay efecto activo, modo `automatic` y 0 targets; no se crea ningún efecto fantasma.
  - Verificar: manual escenario C.

- [ ] **`sourceUuid` no se pasa desde `GMCombatDialog`** (Media) - GitHub: -
  - Qué pasa: `promptExternalEffectApplication` acepta `sourceUuid` (queda en flags del item creado). Ficha y poder de entidad lo pasan (`spell.uuid`, `power.uuid`); las dos llamadas de `GMCombatDialog` no, y se pierde la trazabilidad del origen.
  - Archivos: `src/module/dialogs/combat/GMCombatDialog.js`, `src/module/effects/applyExternalEffect.js` (`promptExternalEffectApplication`).
  - Terminar cuando: se pasa el uuid del item atacante (spell/power/weapon) cuando esté en `attacker.result`.
  - Verificar: manual escenario K.

### Ciclo de vida del efecto

Cuánto dura un efecto aplicado y cómo termina. Orden sugerido: fin de vida -> liberación.

- [ ] **Fin de vida del efecto** (Media) - GitHub: -
  - Qué pasa: al aplicar se calcula la duración del AE (`fixed` / `byFailure`). `removeExternalEffect` borra item + AE vinculados, pero nadie la llama al expirar el AE ni existe hook de "AE duration ended"; el item `externalEffect` puede quedar huérfano.
  - Archivos: `src/module/effects/applyExternalEffect.js` (`removeExternalEffect`), `src/module/actor/utils/ensureLinkedEffectForItem.js`.
  - Terminar cuando: un listener (delete/update del AE, o combate) limpia el item ligado; opcionalmente se desactiva en vez de borrar.
  - Verificar: manual escenario I.

- [ ] **Liberación (WIP explícito)** (Media) - GitHub: -
  - Qué pasa: `liberation: { interval, condition }` está marcado WIP y la UI lo muestra deshabilitado con hint i18n, pero la duración `indefinite` dice que dura hasta cumplir liberación, que no existe.
  - Archivos: `src/module/types/common/effectApplicationCheck.js` (`EffectLiberationData`), `src/templates/dialog/parts/applied-external-effect-fields.hbs`, claves `anima.ui.externalEffect.liberation.*` en `src/lang/*.json`.
  - Terminar cuando: se implementa la evaluación de liberación (turno/asalto + condición) con `removeExternalEffect`, o se oculta/bloquea `indefinite` hasta entonces.
  - Verificar: manual escenario I.

### Ficha del actor, UI e i18n

Lista de efectos externos en la ficha, sincronización con el ActiveEffect, diálogos y
traducciones. Cómo funciona hoy: [ai-docs/Efectos/active-effects.md](ai-docs/Efectos/active-effects.md).
Orden sugerido: lista del actor y sincronía `effect` / `effects[]` -> FR -> limpieza de UI.

- [ ] **Lista de external effects en el actor** (Media) - GitHub: -
  - Qué pasa: `external-effects-list.hbs` solo lista nombre + checkbox; no tiene `addRowButtonData="add-external-effect"` (definido en `ExternalEffectItemConfig`) ni botones editar/borrar como la lista de effects normales.
  - Archivos: `src/templates/actor/parts/effects/parts/external-effects-list.hbs`, `src/templates/actor/parts/effects/parts/effects-list.hbs` (referencia de paridad), `src/module/types/effects/ExternalEffectItemConfig.js`, `src/module/actor/ABFActorSheet.js` (`_onExternalEffectControl`).
  - Terminar cuando: paridad con `effects-list.hbs` (añadir, abrir hoja, borrar item y AE ligado).
  - Verificar: manual escenario H.

- [ ] **Sincronía `effect` vs `effects[]`** (Media) - GitHub: -
  - Qué pasa: `ensureAppliedExternalEffect` prioriza `effects[]`, pero `ABFItem.applyActiveEffectToSource` / `fromActiveEffect` solo escriben `system.effect` (rama `externalEffect`), no `effects[0]`. `prepareItem` puede machacar los cambios al reconstruir desde un `effects[]` viejo.
  - Archivos: `src/module/items/ABFItem.js`, `src/module/types/common/effectApplicationCheck.js` (`ensureAppliedExternalEffect`), `src/module/types/effects/ExternalEffectItemConfig.js` (`prepareItem`).
  - Terminar cuando: al sincronizar desde el AE se actualiza también `effects[0]` (con `failBy: 0`), o hay una única fuente de verdad.
  - Verificar: manual escenario M.

- [ ] **FR incompleto en `anima.ui.externalEffect.*`** (Media) - GitHub: -
  - Qué pasa: el bloque está mezclado: duración/recursos parcialmente en francés; títulos de resist, drop hint, accept/resist, liberation WIP, etc. en inglés.
  - Archivos: `src/lang/fr.json` (referencia: `en.json`, `es.json`).
  - Terminar cuando: el bloque está traducido con la misma estructura que EN/ES.
  - Verificar: automático (script de claves FR).

- [ ] **Partial/SCSS legacy `resistance-check-fields`** (Baja) - GitHub: -
  - Qué pasa: el partial viejo sigue registrado y ningún template lo incluye (sustituido por `applied-external-effect-fields`); puede quedar SCSS asociado.
  - Archivos: `src/templates/dialog/parts/resistance-check-fields.hbs`, registro en `src/module/utils/constants.js`, `src/scss/dialog/generic-dialog.scss`.
  - Terminar cuando: quitados registro, template y estilos huérfanos.
  - Verificar: automático (`rg 'resistance-check-fields' src/`).

- [ ] **Stacking del diálogo efímero de AE** (Baja) - GitHub: -
  - Qué pasa: al configurar el efecto embebido se abre un ActiveEffect/config temporal que no usa `renderChildAppAboveParent` / `childAppStacking`, y puede quedar detrás de la ficha o del diálogo.
  - Archivos: `src/module/dialogs/utils/appliedExternalEffectUi.js`, `src/module/actor/utils/childAppStacking.js`.
  - Terminar cuando: esa config se abre con el mismo helper de stacking.
  - Verificar: manual escenario N.

- [ ] **`dropCanvasData` solo trata `effect`** (Baja) - GitHub: -
  - Qué pasa: en `animabf.mjs`, el hook tiene lógica especial para `type === 'effect'`; `externalEffect` no se trata igual.
  - Archivos: `src/animabf.mjs` (`Hooks.on('dropCanvasData', ...)`).
  - Terminar cuando: se soporta `externalEffect` igual que `effect`, o se documenta que solo se suelta sobre actores/hojas.
  - Verificar: manual escenario O.

### Datos legacy y migraciones

Datos que siguen en el esquema viejo (`resistanceEffect`) y migraciones asociadas. Cómo funcionan hoy
las migraciones: [ai-docs/Migraciones/migrations.md](ai-docs/Migraciones/migrations.md). Orden sugerido: packs del
sistema -> camino legacy en combate -> subir versión antes de publicar.

- [ ] **Packs del sistema siguen en `resistanceEffect`** (Alta) - GitHub: -
  - Qué pasa: las migraciones no reescriben los packs del sistema (`animabf.magic`, etc.) y muchos JSON siguen con el esquema viejo. El runtime tiene fallback (`resistanceEffectCheck`), pero el camino legacy no crea items `externalEffect` ricos (ver el siguiente pendiente).
  - Archivos: `src/packs/magic/*.json` (y otros packs relevantes), `src/module/migration/migrations/`.
  - Terminar cuando: packs actualizados en el repo, o conversión al importar/crear desde pack, o lectura dual completa hasta que el apply nuevo cubra el caso.
  - Verificar: automático (`rg` de `resistanceEffect` en `src/packs`) y manual escenario L.

- [ ] **Camino legacy en `GMCombatDialog`** (Alta) - GitHub: -
  - Qué pasa: con `appliedEffect` se llama a `promptExternalEffectApplication`; sin él se tira `1d100 + resist - value` y solo se aplica daño si falla. Conjuros/poderes en esquema viejo nunca materializan item + AE + tiers / recursos / duración.
  - Archivos: `src/module/dialogs/combat/GMCombatDialog.js` (`.roll-resistance` y camino sin `appliedEffect`), `src/module/combat/utils/resistanceEffectCheck.js`.
  - Terminar cuando: se convierte al vuelo con `appliedEffectFromResistanceCheck` antes de aplicar, o la migración de packs (pendiente anterior) hace que el caso ya no ocurra; ningún camino "resiste" sin materializar el efecto cuando hay definición.
  - Verificar: manual escenario L.

- [ ] **Subir la versión del system** (Media) - GitHub: -
  - Qué pasa: las migraciones 20, 23 y 24 declaran `2.2.4` / `2.2.5`; `src/system.json` y `package.json` siguen en `2.2.3`. Sin subir la versión, quien actualice no migrará cuando se espera.
  - Archivos: migraciones 20 / 23 / 24, `src/system.json`, `package.json`.
  - Terminar cuando: al publicar, la versión del system es >= la de esas migraciones.
  - Verificar: automático (comprobación de versión).

- [ ] **Nombres confusos en migraciones** (Baja) - GitHub: -
  - Qué pasa: `20-applied-external-effect.js` exporta `Migration23AppliedExternalEffect`; patrón parecido en 17, 18 y 19. El autodescubrimiento va por la forma del export, no por el nombre, así que no rompe nada.
  - Archivos: `src/module/migration/migrations/20-applied-external-effect.js` (y 17, 18, 19).
  - Terminar cuando: se renombra archivo o export (cosmético).
  - Verificar: automático (`rg Migration23AppliedExternalEffect` y el `id` en `APPLIED_MIGRATIONS`).

### Cobertura de tests

- [ ] **Cobertura de tests de helpers puros** (Baja) - GitHub: -
  - Qué pasa: `effectApplicationCheck.test.js` ya cubre `ensureAppliedExternalEffect`, `selectEffectsForFailure`, `resolveFailScaledValue`, `resolveEffectDurationRounds`, `bakeScaledModifiersToChanges` y `appliedEffectFromResistanceCheck`. Faltan `resolveResistDifficultyValue`, `adjustOpposedCharacteristicValues`, `hasExternalEffectResistCheck`, `resolveResourceEffectDelta` y `resolveExternalEffectResist` (en `applyExternalEffect.js`, necesita mocks de rolls).
  - Archivos: `src/module/types/common/effectApplicationCheck.js`, `src/module/effects/applyExternalEffect.js`.
  - Terminar cuando: esos helpers tienen tests unitarios.
  - Verificar: automático (`npm run test:run`).

---

## Migraciones y datos

Otros pendientes de migraciones, sin relación con applied external effect.

- [ ] **Id duplicado entre migraciones 2 y 3** (Alta) - GitHub: -
  - Qué pasa: ambas usan `migration_fix-magic-projection`; la última registrada sustituye a la otra y solo se ejecuta una.
  - Archivos: `src/module/migration/migrations/2-fix-magic-projection.js`, `3-fix-alternative-act.js`.
- [ ] **Colisión de `order: 10`** (Baja) - GitHub: -
  - Qué pasa: 18, 19, 20 y 23 comparten versión 2.2.4 / 2.2.5 y orden; asignar órdenes distintas si importa la secuencia.
- [ ] **`updateToken` sin implementar** (Baja) - GitHub: -
  - Qué pasa: `migrateTokens` lanza error si una migración lo define.

## Combate

- [ ] **Typo `'defener'`** (Media) - GitHub: -
  - Qué pasa: en `GMCombatDialog.executeCombatMacro`.
- [ ] **`computeCombatResult` con efecto lateral** (Media) - GitHub: -
  - Qué pasa: el desgaste de escudos se produce al calcular el resultado; separar cálculo y aplicación.
- [ ] **Dado por defecto `1d100` sin `xa`** (Baja) - GitHub: -
  - Qué pasa: en `DefenseConfigurationDialog`.
- [ ] **Listener por render** (Baja) - GitHub: -
  - Qué pasa: `_handleChatMessage` añade un listener de clic en cada render.
- [ ] **Claves de objetivo mezcladas** (Baja) - GitHub: -
  - Qué pasa: `tokenUuid` frente a `actorUuid` en los datos de objetivo.

## Actor y tipos

- [ ] **`normalizeInflateInput` duplicado** (Baja) - GitHub: -
  - Qué pasa: está duplicado en `SecondaryAbility`.
- [ ] **Comentario de orden engañoso** (Baja) - GitHub: -
  - Qué pasa: el comentario sobre el orden de `DERIVED_DATA_FUNCTIONS` no se corresponde con el código.
- [ ] **Ciclos en `orderFlowOps`** (Baja) - GitHub: -
  - Qué pasa: los ciclos descartan operaciones sin avisar.
  - Terminar cuando: se registra un error al detectar un ciclo.

## Items, UI e i18n

- [ ] **`Templates.Items` sin precarga** (Media) - GitHub: -
  - Qué pasa: faltan invocation, externalEffect, effect y entityPower.
- [ ] **Enum huérfano `skill`** (Baja) - GitHub: -
  - Qué pasa: queda en `ABFItems`/constantes sin uso.
- [ ] **Claves EN en otro idioma** (Media) - GitHub: -
  - Qué pasa: p. ej. `anima.ui.general.regeneration.all.title: "Todos"` en `src/lang/en.json`.
- [ ] **FR incompleto en general** (Media) - GitHub: -
  - Qué pasa: `src/lang/fr.json` frente a `en.json`/`es.json` (el bloque `externalEffect` está en la sección de applied external effect).
- [ ] **`dialog/import-data-from-excel.html` sin registrar** (Baja) - GitHub: -
  - Terminar cuando: se comprueba si se usa y se registra o se elimina.
- [ ] **Hook `renderActiveEffectConfig` muerto** (Baja) - GitHub: -
  - Terminar cuando: se elimina o se completa.

## Herramientas y limpieza

- [ ] **Restos de Jest** (Baja) - GitHub: -
  - Qué pasa: `jest.config.cjs`, `jest.setup.js` y dependencias `jest`, `@types/jest`.
- [ ] **`scripts/utils/getSystemMeta.mjs` roto y `scripts/compendia/updateCompendiums.mjs` obsoleto** (Baja) - GitHub: -
  - Terminar cuando: se arreglan o se eliminan.
- [ ] **Versión de Node** (Media) - GitHub: -
  - Qué pasa: `.nvmrc` v18.12.1 frente a Node 20 en CI.
- [ ] **`foundry-vtt-types#v12`** (Baja) - GitHub: -
  - Qué pasa: el sistema apunta a Foundry v13.
- [ ] **CI sin lint ni tests** (Media) - GitHub: -
  - Terminar cuando: un workflow ejecuta `npm run test:run`.
- [ ] **Documentación de release incoherente** (Baja) - GitHub: -
  - Qué pasa: `docs/releasing.md` frente a los workflows y a `release.cjs` (exige rama `main`).
- [ ] **`lint-staged` sin archivos** (Baja) - GitHub: -
  - Qué pasa: solo coincide con `.ts`, y el código es `.js`/`.mjs`.
## Documentación

- [ ] **Actualizar `docs/develop/es/migrations.md`** (Media) - GitHub: -
  - Qué pasa: aún menciona `migrations/index.js`; hoy las migraciones se autodescubren.
- [ ] **Actualizar `docs/develop/es/add-new-item.md` y `publish-new-version.md`** (Baja) - GitHub: -
  - Terminar cuando: se revisan contra el código actual.

---

## Ideas / backlog

Ideas sin priorizar (mismo formato; `GitHub:` puede ser `-`):

- (vacío)
