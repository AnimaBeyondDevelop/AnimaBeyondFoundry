# TODO

Pendientes de Anima Beyond Foundry: lo que falta por implementar o corregir. Este archivo es el
**único sitio** donde se apuntan, y está pensado para la IA (detalle técnico, archivos, criterio de
fin). La documentación de `system-docs/` describe solo lo que existe
(ver [system-docs/update-docs.md](system-docs/update-docs.md)); cómo verificar una feature vive en
[`qa/`](qa/README.md). El GitHub Project del repositorio es la vista desglosada para las personas
(ver "Vínculo con GitHub").

## Cómo usar este archivo

Formato único de cada pendiente (los cortos usan solo los campos que necesitan):

```markdown
- [ ] **Título** (Prioridad) - GitHub: [#123](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/123)
  - Qué pasa: ...
  - Archivos: ...
  - Terminar cuando: ...
  - Verificar: manual escenario X / automático ...
```

- Prioridad: Critica, Alta, Media, Baja.
- `GitHub:` es obligatorio en todos los pendientes. Con issue se escribe como enlace clicable
  (`[#N](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/N)`, que abre la issue en
  el navegador); sin issue, `-`.
- Al completar un pendiente, bórralo y, si cambia el comportamiento del sistema, actualiza el doc
  correspondiente de `system-docs/`. Cómo se verifica va en `qa/`, nunca en el pendiente.
- Al descubrir algo nuevo durante un trabajo, añádelo aquí en lugar de dejar comentarios sueltos.

## Vínculo con GitHub

Repositorio: `AnimaBeyondDevelop/AnimaBeyondFoundry`. El Project de GitHub sirve a los devs para ver
el trabajo desglosado; este archivo sirve a la IA.

- Campo `GitHub: [#123](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/123)` =
  issue del repositorio relacionada (el Project muestra esa issue); el enlace la abre en el
  navegador. `GitHub: -` = sin tarea relacionada (trabajo interno de la IA/agente).
- Varios pendientes pueden compartir la misma issue (p. ej. una issue por tema) y un pendiente puede
  citar varias, separadas por coma (`GitHub: [#12](.../issues/12), [#15](.../issues/15)`).
- La issue lleva el resumen para devs y puede enlazar a este archivo por título o sección; no se
  copia aquí el texto de la issue ni allí el detalle técnico.
- Al crear una issue (la crea el usuario, o la IA si se lo piden), apunta su número en el
  pendiente. Al completar el pendiente, bórralo; si ya ningún otro pendiente cita esa issue,
  ciérrala desde el PR (`Closes #N`).
- Si una issue se cierra sin tocar el código, revisa el pendiente (bórralo o cambia a `-`).

### Consulta con `gh` (solo lectura)

La IA puede consultar GitHub con `gh` sin pedir permiso especial, solo para leer:

- Antes de trabajar un pendiente que enlaza una issue (`GitHub: [#N](...)`), mirar el estado de la issue y su item en el
  Project.
- Detectar discrepancias: issue cerrada con el pendiente aún aquí, o pendiente sin issue cuando
  debería tenerla.
- Cuenta esperada: `JulenBordonaba` (`gh auth status --active`). Si no es la activa, avisar y no
  seguir. Cada llamada a `gh` sale del sandbox y pide aprobación.
- Comandos de referencia (Project nº 2 "System Development" de la organización):
  - `gh issue list -R AnimaBeyondDevelop/AnimaBeyondFoundry --state all --limit 200 --json number,title,state,labels`
  - `gh issue view <N> -R AnimaBeyondDevelop/AnimaBeyondFoundry --json title,body,state`
  - `gh project item-list 2 --owner AnimaBeyondDevelop --limit 200 --format json`
- Estado y asignación mandan en GitHub; el detalle técnico, en este archivo. Si discrepan, avisar al
  usuario en lugar de resolverlo en silencio.
- **Escribir en GitHub** (crear, cerrar, comentar o mover issues/items, cambiar campos) requiere
  que el usuario lo pida antes, y el token necesita el permiso `project`
  (`gh auth refresh -s project`).

## Índice

- [Applied external effect](#applied-external-effect) (5 pendientes)
  - [Lanzamiento y combate](#lanzamiento-y-combate)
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
[system-docs/Efectos/applied-external-effect.md](system-docs/Efectos/applied-external-effect.md).
Verificación: [qa/applied-external-effect/manual-foundry.md](qa/applied-external-effect/manual-foundry.md) (escenarios en
Foundry) y [qa/applied-external-effect/automated-checks.md](qa/applied-external-effect/automated-checks.md) (tests y
comprobaciones de repo).

### Lanzamiento y combate

Cómo se dispara y se aplica el efecto al lanzar un hechizo/poder o resolver un combate.

- [ ] **Resistencia sin efecto en el flujo de chat** (Media) - GitHub: -
  - Qué pasa: una definición `appliedEffect` que solo tiene resistencia (los hechizos de los packs, p. ej. "RM 140 / Daño 100") no lleva payload de efecto. En el flujo websocket el botón `.roll-resistance` tira la resistencia y aplica el daño si falla; en el flujo de chat (`ABFAttackData` + defensa) no hay tirada de resistencia ni daño por fallo.
  - Archivos: `src/module/effects/applyOnHitEffects.js`, `src/module/effects/buildAttackEffectPayload.js` (`hasAppliedEffectContent`), `src/module/dialogs/combat/GMCombatDialog.js` (`.roll-resistance`).
  - Terminar cuando: el flujo de chat resuelve la resistencia de esos ataques con la misma regla (daño si falla) o se decide y documenta que solo existe en el flujo websocket.
  - Verificar: manual escenario L.

- [ ] **Margen del impacto en el mensaje de efecto** (Baja) - GitHub: -
  - Qué pasa: el mensaje de efecto que se publica al lanzar usa el margen de lanzamiento (0 salvo poderes de entidad); en efectos `onHit` los valores escalables por margen del impacto no se pueden reflejar ahí, y los botones Resistir/Aceptar los evalúan con ese margen.
  - Archivos: `src/module/effects/postExternalEffectMessage.js`, `src/module/effects/applyOnHitEffects.js`.
  - Terminar cuando: el margen real del impacto se refleja en el mensaje o se decide y documenta que no.
  - Verificar: manual escenario Z.

- [ ] **Elegir característica en tiradas periódicas** (Baja) - GitHub: -
  - Qué pasa: las repeticiones de resistencia (reroll de recursos y liberación `resist`) ya las pide el sistema al propietario, con diálogo aceptar/resistir y modificadores, pero con varias características de defensa posibles se usa la primera (el diálogo de la tirada inicial sí deja elegir).
  - Archivos: `src/module/effects/periodicExternalEffect.js` (`runPeriodicResist`), `src/module/effects/applyExternalEffect.js` (`resolveAcceptResistChoice`).
  - Terminar cuando: las repeticiones permiten elegir la característica o se decide y documenta que la primera es suficiente.
  - Verificar: manual escenario U.

- [ ] **Quitar de mantenimiento: sin distinguir grados** (Baja) - GitHub: -
  - Qué pasa: al dejar de mantener un conjuro se ofrece eliminar todos los efectos que el lanzador creó con ese conjuro; no se distingue el grado ni la tirada que los generó, y las filas de mantenimiento antiguas se enlazan con el conjuro por nombre.
  - Archivos: `src/module/effects/removeSpellEffects.js`, `src/module/types/mystic/SelectedSpellItemConfig.js`.
  - Terminar cuando: se guarda el grado en el efecto y la fila de mantenimiento o se decide que no hace falta.
  - Verificar: manual (apartado de conjuros mantenidos en `qa/applied-external-effect/manual-foundry.md`).

### Datos legacy y migraciones

Migraciones del feature. Cómo funcionan hoy las migraciones: [system-docs/Migraciones/migrations.md](system-docs/Migraciones/migrations.md).

- [ ] **Subir la versión del system** (Media) - GitHub: -
  - Qué pasa: las migraciones 20, 23, 24 y 25 declaran `2.2.4` / `2.2.5`; `src/system.json` y `package.json` siguen en `2.2.3`. Sin subir la versión, quien actualice no migrará cuando se espera.
  - Archivos: migraciones 20 / 23 / 24 / 25, `src/system.json`, `package.json`.
  - Terminar cuando: al publicar, la versión del system es >= la de esas migraciones.
  - Verificar: automático (comprobación de versión).

- [ ] **Nombres confusos en migraciones** (Baja) - GitHub: -
  - Qué pasa: `20-applied-external-effect.js` exporta `Migration23AppliedExternalEffect`; patrón parecido en 17, 18 y 19. El autodescubrimiento va por la forma del export, no por el nombre, así que no rompe nada.
  - Archivos: `src/module/migration/migrations/20-applied-external-effect.js` (y 17, 18, 19).
  - Terminar cuando: se renombra archivo o export (cosmético).
  - Verificar: automático (`rg Migration23AppliedExternalEffect` y el `id` en `APPLIED_MIGRATIONS`).

### Cobertura de tests

- [ ] **Test de `resolveExternalEffectResist`** (Baja) - GitHub: -
  - Qué pasa: los helpers puros del feature ya tienen tests; falta `resolveExternalEffectResist` (en `applyExternalEffect.js`), que necesita mocks de `ABFFoundryRoll`.
  - Archivos: `src/module/effects/applyExternalEffect.js`.
  - Terminar cuando: hay un test unitario con rolls simulados para los modos `characteristic` y `resistance`.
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

### Issues de GitHub pendientes (combate)

Pendientes que vienen de issues abiertas; el estado se comprobó contra el código el 21/10/2026.
Las issues #190 y #191 se dejan fuera a propósito (parten de una migración a Svelte que no se hará).

- [ ] **Contraataque solo con ataque físico** (Media) - GitHub: [#247](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/247), [#241](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/241)
  - Qué pasa: el bono de contraataque ya solo se suma al ataque físico, pero el diálogo sigue ofreciendo las pestañas de magia y psíquico al contraatacar. En el flujo por chat no hay botón de contraataque (solo se muestra `counterAttackValue`).
  - Archivos: `src/templates/dialog/combat/combat-attack/combat-attack-dialog.hbs`, `src/module/dialogs/combat/CombatAttackDialog.js` (`.send-mystic-attack`, `.send-psychic-attack`).
  - Terminar cuando: con `counterAttackBonus` activo solo se puede enviar ataque físico.

- [ ] **Daño a escudos sobrenaturales por TA reducida en el flujo websocket** (Media) - GitHub: [#248](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/248), [#219](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/219)
  - Qué pasa: el flujo por chat suma `reducedArmor * 10` al daño del escudo (`tryApplySupernaturalShieldWear`); el flujo websocket llama a `applyDamageSupernaturalShield` solo con `damage`, sin esa suma ni `ignoreArmor`.
  - Archivos: `src/module/dialogs/combat/GMCombatDialog.js` (`applyDamageSupernaturalShieldIfBeAble`), `src/module/actor/ABFActor.js` (`applyDamageSupernaturalShield`), `src/module/combat/computeCombatResult.js` (referencia).
  - Terminar cuando: ambos flujos aplican la misma regla (10 por punto de TA reducida, y el caso `ignoreArmor`).

- [ ] **Sistema de críticos de combate** (Media) - GitHub: [#243](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/243)
  - Qué pasa: solo existe el check `automaticCrit` y la visualización de `isCritical` / `baseCriticalValue`. Faltan: selector de punto (normal, vulnerable, crítico automático), botón de tiradas (nivel, localización, resistencia) o petición a jugadores, ajuste del sistema para tiradas automáticas y mostrar las consecuencias. La issue depende de #242.
  - Archivos: `src/module/combat/computeCombatResult.js`, `src/module/combat/ABFAttackData.js`, `src/templates/chat/combat-result.hbs`, `src/utils/settingKeys.js`.
  - Terminar cuando: se cubren los cinco puntos de la issue.

- [ ] **Posición superior automática** (Media) - GitHub: [#207](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/207)
  - Qué pasa: `highGround` es un checkbox manual (+20) y solo dentro del bloque de proyectiles en `CombatAttackDialog`; en el diálogo de ataque del chat el checkbox está comentado. No se compara la elevación entre tokens ni se aplica a cuerpo a cuerpo.
  - Archivos: `src/module/dialogs/combat/CombatAttackDialog.js`, `src/templates/dialog/attack-config-dialog.hbs`, `src/module/dialogs/AttackConfigurationDialog.js`.
  - Terminar cuando: el bono se calcula (o se propone) a partir de la elevación de los tokens en ataques cuerpo a cuerpo, en ambos flujos.

- [ ] **Índice de recarga: reducción automática por HA / T. Manos** (Media) - GitHub: [#223](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/223)
  - Qué pasa: `calculateWeaponReload` resta `floor(max(HA, T. Manos) / 100)` siempre. La regla pide mantener la recarga base (ballesta de mano: 2) y ofrecer un -30 acumulativo por ataque, por cada 100 de HA o T. Manos (la mayor), para reducir la recarga en 1.
  - Archivos: `src/module/actor/utils/prepareActor/calculations/items/weapon/calculations/calculateWeaponReload.js`, `mutateWeaponsData.js`.
  - Terminar cuando: el índice no se reduce solo y existe la opción del -30 acumulativo al atacar.

- [ ] **Gastar munición al atacar** (Media) - GitHub: [#77](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/77)
  - Qué pasa: `AmmoItemConfig` tiene `amount.value` pero nada lo decrementa tras un ataque con arma de proyectiles.
  - Archivos: `src/module/dialogs/combat/CombatAttackDialog.js`, `src/module/actor/utils/buttonCallbacks/createDefaultWeaponAttack.js`, `src/module/dialogs/AttackConfigurationDialog.js`.
  - Terminar cuando: cada ataque completado resta 1 a la munición equipada, en ambos flujos.

- [ ] **Crítico de arma a distancia sin munición equipada** (Baja) - GitHub: [#76](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/76)
  - Qué pasa: `mutateWeaponsData` solo copia el crítico de la munición si el arma tiene `ammo`; sin munición equipada el daño es 0 y el crítico no se ve bien, sin aviso.
  - Archivos: `src/module/actor/utils/prepareActor/calculations/items/weapon/mutateWeaponsData.js`, `calculateWeaponDamage.js`.
  - Terminar cuando: se avisa o se resuelve el caso de arma `SHOT` sin `ammoId`.

- [ ] **Gestor de turnos en `ABFCombat`** (Baja) - GitHub: [#245](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/245)
  - Qué pasa: `ABFCombat` solo reinicia el contador de defensas y mantiene zeon y escudos por ronda. No lleva ataques o acciones por turno, movimiento ni acumulación de zeon por combatiente. El contra encadenado (#189) tampoco comprueba si al defensor le quedan ataques.
  - Archivos: `src/module/combat/ABFCombat.js`, `src/module/dialogs/combat/GMCombatDialog.js` (`prepareForCounterAttack`).
  - Terminar cuando: hay estado de turno por combatiente y el contra encadenado lo respeta.

- [ ] **Invocaciones como ataque o defensa en los diálogos de combate** (Baja) - GitHub: [#211](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/211)
  - Qué pasa: `invokeEntityPowerAt` ya convoca, escala los stats con el margen y publica ataque o crea escudo, pero solo desde la pestaña de misticismo o una macro. No se pueden elegir desde `AttackConfigurationDialog` / `CombatAttackDialog` / `DefenseConfigurationDialog`, no hay bonos a TA ni tirada de HD en defensa, y no hay compendio de invocaciones.
  - Archivos: `src/module/actor/utils/buttonCallbacks/invokeEntityPower.js`, `src/module/types/mystic/entityPowerScale.js`, diálogos de combate, `src/system.json` (packs).
  - Terminar cuando: se puede elegir una invocación en los diálogos de combate y existe un compendio base.

- [ ] **Firma antigua en `SupernaturalShieldItemConfig.onCreate`** (Baja) - GitHub: -
  - Qué pasa: llama a `actor.newSupernaturalShield('mystic', {}, 0, spell, spellGrade)` con la firma antigua; la actual es `newSupernaturalShield(shieldData)`.
  - Archivos: `src/module/types/combat/SupernaturalShieldItemConfig.js`, `src/module/actor/ABFActor.js`.
  - Terminar cuando: la llamada usa la firma actual (o se elimina si no es alcanzable).

- [ ] **Filtro de `psychicShieldsMaintenance` probablemente muerto** (Baja) - GitHub: -
  - Qué pasa: filtra por `s.system.type === 'psychic'`, pero el item no guarda `type` en `system` (solo en flags), así que el filtro quizá nunca coincide.
  - Archivos: `src/module/actor/ABFActor.js` (~l.349).
  - Terminar cuando: se comprueba y se corrige el filtro, o se descarta.

- [ ] **Indicador visual de tirada abierta y pifia (dados y total)** (Media) - GitHub: [#187](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/187), [#258](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/258)
  - Qué pasa: ya existe parte. `ABFExploderRoll` marca los dados de pifia con `failure = true` (`_markFumblesBaseOnly`) y los abiertos con `success`/`exploded`, y Foundry los pinta con su color nativo en el desglose del chat. Falta lo que piden las dos issues: el **total** no se colorea (rojo pifia, verde abierta) ni en el chat (`combat-result.hbs`) ni en el diálogo del GM (`gm-combat-dialog.hbs`), no hay texto, icono ni estilo propio en `src/scss`, y en el flujo por chat la pifia no se anuncia (`fumble` solo se usa en el diálogo websocket).
  - Archivos: `src/module/rolls/ABFExploderRoll/ABFExploderRoll.js`, `src/module/rolls/ABFFoundryRoll.js` (`fumbled`), `src/templates/chat/combat-result.hbs`, `src/templates/dialog/combat/gm-combat-dialog.hbs`, `src/scss/`.
  - Terminar cuando: el total se muestra en rojo en pifia y en verde en abierta en el chat y en el diálogo del GM, y la pifia se indica también en el flujo por chat.

- [ ] **Topes de tirada sin inhumanidad / zen** (Baja) - GitHub: [#188](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/188)
  - Qué pasa: ya hay topes en el alcance de armas (`calculateWeaponRange.js`) y en el potencial psíquico (`psychicPotentialEffect.js`). Faltan: topes en tiradas secundarias (físicas y percepción, detección y ocultación del ki; `SecondaryAbility.js` solo limita la penalización natural), tope de la diferencia ataque - defensa en combate (útil contra seres de acumulación, que no tiran defensa) y la regla de armas a distancia (capada a 280 sin extensión del alcance). Los diálogos de combate ya reciben `zen` e `inhuman` en el estado.
  - Archivos: `src/module/actor/types/concreteTypes/SecondaryAbility.js`, `src/module/combat/computeCombatResult.js`, `src/module/dialogs/combat/CombatAttackDialog.js`, `src/module/dialogs/combat/CombatDefenseDialog.js`.
  - Terminar cuando: los tres topes se aplican según la issue (con los valores acordados en la reunión del 13/11/2023 enlazada en ella).

## Actor y tipos

- [ ] **`normalizeInflateInput` duplicado** (Baja) - GitHub: -
  - Qué pasa: está duplicado en `SecondaryAbility`.
- [ ] **Comentario de orden engañoso** (Baja) - GitHub: -
  - Qué pasa: el comentario sobre el orden de `DERIVED_DATA_FUNCTIONS` no se corresponde con el código.
- [ ] **Ciclos en `orderFlowOps`** (Baja) - GitHub: -
  - Qué pasa: los ciclos descartan operaciones sin avisar.
  - Terminar cuando: se registra un error al detectar un ciclo.
- [ ] **Check para desactivar los cálculos automáticos de la ficha** (Baja) - GitHub: [#90](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/90)
  - Qué pasa: no existe ningún flag de modo manual. Hay que saltar el cálculo de datos derivados (`prepareDerivedData` / `effectFlow`) cuando esté activo y desbloquear los inputs `disabled` de las plantillas.
  - Archivos: `src/template.json` (`general.settings`), `src/module/actor/`, `src/templates/actor/`.
  - Terminar cuando: con el check activo el usuario puede editar los valores finales y el sistema no los recalcula.
- [ ] **Migrar a DataModels** (Baja) - GitHub: [#244](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/244)
  - Qué pasa: no hay clases `DataModel` ni `TypeDataModel`; los datos viven en `template.json` e `INITIAL_ACTOR_DATA` con typed nodes `__type`, y `template.json` quedará deprecado en Foundry v14.
  - Archivos: `src/template.json`, `src/module/actor/constants.js`, `src/system.json`, migraciones.
  - Terminar cuando: actor e items usan `TypeDataModel` con `documentTypes` y las migraciones y el inflado de typed nodes están adaptados.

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
- [ ] **Pedir tiradas a los jugadores** (Baja) - GitHub: [#212](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/212)
  - Qué pasa: no existe. El único socket (`system.animabf`) solo gestiona `updateAttackTargets`; no hay macro, ALT+click ni atajo para pedir una tirada (resistencias, secundarias) con popup de bono/penalizador.
  - Archivos: `src/animabf.mjs` (socket), `src/utils/registerKeyBindings.js`, `src/module/dialogs/` (reutilizar `openModDialog`).
  - Terminar cuando: el GM puede pedir una tirada y el jugador recibe un diálogo con modificador.
- [ ] **Campo "Especial" en armaduras** (Baja) - GitHub: [#36](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/36)
  - Qué pasa: las armaduras no tienen campo `special` (texto libre) para cualidades como "barrera de daño 80"; se mostraría en el chat al defender.
  - Archivos: `src/template.json` (item `armor`), `src/module/types/combat/ArmorItemConfig.js`, `src/templates/actor/parts/combat/parts/armors.hbs`, hoja del item, `src/lang/{es,en,fr}.json`.
  - Terminar cuando: el campo se edita, se guarda y aparece en el chat de defensa.
- [ ] **Árboles de habilidades de Ki y Némesis** (Baja) - GitHub: [#34](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/34)
  - Qué pasa: `ki-skills.hbs` y `nemesis-skills.hbs` son listas planas de items internos sin desplegables, checkboxes ni automatización.
  - Archivos: `src/templates/actor/parts/domine/parts/ki-skills.hbs`, `nemesis-skills.hbs`, `NemesisSkillItemConfig`, `kiSkill`.
  - Terminar cuando: existe el árbol con desplegables y checkboxes y las automatizaciones (daño, turno...) lo usan.
- [ ] **Equipo de artes marciales** (Baja) - GitHub: [#200](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/200)
  - Qué pasa: la issue es escueta (sugerida en Discord; nota: "los beneficios por calidad funcionan diferente"). Hoy los compendios ya incluyen armas de artes marciales (Tonfa, Nunchaku, Sai, Kama, Katar, Jutte, Shuriken...) y armaduras orientales, pero no hay carpeta o categoría específica ni se contempla que la calidad funcione distinto. `ABFItems.MARTIAL_ART` es la técnica, no el equipo.
  - Archivos: `src/packs/weapons/`, `src/packs/armors/`, cálculo de calidad en `src/module/actor/utils/prepareActor/calculations/items/`.
  - Terminar cuando: se aclara con los devs qué falta (equipo, categoría o reglas de calidad) y se implementa.
- [ ] **Anclas psíquicas separadas de los Patrones Mentales** (Baja) - GitHub: [#276](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/276)
  - Qué pasa: las anclas no existen en el código; los Patrones Mentales sí (item externo `mentalPattern`). La issue pide una parte para Patrones Mentales con toggle en ajustes (regla opcional) y otra para listar las anclas. `castPsychicPower.js` deja `mentalPatternImbalance = false` con un TO-DO.
  - Archivos: `src/module/types/psychic/MentalPatternItemConfig.js`, `src/templates/actor/parts/psychic/parts/mental-patterns.hbs`, `src/templates/actor/parts/settings/parts/tabVisibility.hbs`, `src/module/actor/utils/buttonCallbacks/castPsychicPower.js`.
  - Terminar cuando: hay modelo y lista de anclas y el toggle oculta los Patrones Mentales.

## Herramientas y limpieza

- [ ] **Automatizar la publicación de betas** (Baja) - GitHub: [#251](https://github.com/AnimaBeyondDevelop/AnimaBeyondFoundry/issues/251)
  - Qué pasa: `scripts/release/release.cjs` solo hace releases estables (pide versión, actualiza `package.json` y `system.json`, commit, tag `v<ver>`, push a `main` y `gh release create --draft`). `.github/workflows/release.yml` se dispara con tags `v*` y no marca prerelease; `main.yml` solo omite la publicación en Foundry si la release es prerelease. No hay flag ni script de beta.
  - Archivos: `scripts/release/release.cjs`, `.github/workflows/release.yml`, `.github/workflows/main.yml`, `package.json`.
  - Terminar cuando: existe un comando (p. ej. `npm run release:beta`) que versiona con sufijo `-beta.N`, genera el zip, crea el tag y marca la release como prerelease sin publicarla en Foundry.
- [ ] **Restos de Jest** (Baja) - GitHub: -
  - Qué pasa: `jest.config.cjs` y dependencias `jest`, `@types/jest`. `jest.setup.js` lo usa Vitest como `setupFiles` en `vite.config.js` (`test`); renombrarlo al limpiar.
- [ ] **`scripts/utils/getSystemMeta.mjs` roto y `scripts/compendia/updateCompendiums.mjs` obsoleto** (Baja) - GitHub: -
  - Terminar cuando: se arreglan o se eliminan.
- [ ] **Versión de Node** (Media) - GitHub: -
  - Qué pasa: `.nvmrc` v18.12.1 frente a Node 20 en CI. Además Vitest 4 no arranca en Node 20.12.1 (`util.styleText` no acepta arrays); hace falta una versión más reciente de Node 20/22.
- [ ] **`foundry-vtt-types#v12`** (Baja) - GitHub: -
  - Qué pasa: el sistema apunta a Foundry v13.
- [ ] **CI sin lint ni tests** (Media) - GitHub: -
  - Terminar cuando: un workflow ejecuta `npm run test:run`.
- [ ] **Tests de la suite que fallan** (Media) - GitHub: -
  - Qué pasa: con `npm run test:run` fallan `buildItemSortUpdates.test.js` (`getSortSiblingsFromDom`), `calculateMassAttackBonus.test.js` (reduce el bono con más objetivos) y `chatFlavorTrace.integration.test.js` (error de parseo de import).
  - Archivos: `src/module/actor/utils/buildItemSortUpdates.test.js`, `src/module/actor/utils/calculateMassAttackBonus.test.js`, `src/module/actor/utils/chatFlavorTrace.integration.test.js`.
  - Terminar cuando: la suite completa pasa en verde.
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
