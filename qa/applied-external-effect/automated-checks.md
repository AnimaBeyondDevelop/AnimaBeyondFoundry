# Efectos externos aplicados: comprobaciones automáticas

Tests y comprobaciones de repo que no requieren Foundry. Los procedimientos que sí lo requieren
están en [manual-foundry.md](manual-foundry.md). Los pendientes que remiten a este archivo:
[../../TODO.md](../../TODO.md) (sección "Applied external effect").

## Tests

Archivos de la feature:

```bash
npm run test:run -- \
  src/module/migration/migrations/20-applied-external-effect.test.js \
  src/module/migration/migrations/25-applied-external-effect-liberation.test.js \
  src/module/types/common/effectApplicationCheck.test.js \
  src/module/types/common/effectApplicationCheck.liberation.test.js \
  src/module/types/common/effectApplicationCheck.opposed.test.js \
  src/module/psychic/utils/getBestPsychicEffectKey.test.js \
  src/module/items/utils/buildEffectDataFromActiveEffect.test.js \
  src/module/items/utils/syncPrimaryEffectTier.test.js \
  src/module/effects/pickExternalEffectExecutor.test.js \
  src/module/effects/buildAttackEffectPayload.test.js \
  src/module/effects/applyOnHitEffects.test.js \
  src/module/effects/externalEffectRounds.test.js \
  src/module/effects/resourceEffectRounds.test.js \
  src/module/types/mystic/entityPowerScale.test.js \
  src/module/dialogs/utils/appliedExternalEffectUi.test.js \
  src/module/effects/externalEffectMessageData.test.js \
  src/module/effects/externalEffectPermissions.test.js \
  src/module/effects/resolveExternalEffectTargets.test.js \
  src/module/effects/resolveAcceptedFailMargin.test.js \
  src/module/effects/resistanceScore.test.js \
  src/module/effects/tickPhase.test.js \
  src/module/effects/effectRecovery.test.js \
  src/module/effects/findActorCombat.test.js \
  src/module/effects/applyResourceEffects.test.js \
  src/module/effects/removeSpellEffects.test.js \
  src/module/types/common/effectApplicationCheck.resources.test.js \
  src/module/types/common/effectApplicationCheck.defaults.test.js \
  src/module/effects/migrateEffectDefaults.test.js
```

Suite completa: `npm run test:run` (la configuración de Vitest está en `vite.config.js`, clave `test`).

| Archivo | Qué comprueba |
|---|---|
| `20-applied-external-effect.test.js` | `updateItem` **devuelve** el item; `resistanceEffect` / `resistance` desaparecen y aparece `appliedEffect` |
| `25-applied-external-effect-liberation.test.js` | La liberación heredada (`interval` / `condition` en texto) pasa a `{ mode, interval, condition, resist }`; idempotencia; items sin `appliedEffect` no se tocan |
| `effectApplicationCheck.test.js` | `ensureAppliedExternalEffect` (prioriza `effects[]`), `selectEffectsForFailure` (incluido `failTierMode: 'highest'`), `resolveFailScaledValue`, `resolveEffectDurationRounds`, `scaledStacking` y `output` (normalización y ida y vuelta del formulario), `appliedEffectFromResistanceCheck` |
| `failureAttribute.test.js` (en `src/module/effects/`) | Saneado y nombre de la clave `fallo_*`, cambios de AE con fórmula, resolución `replace` / `keepHighest`, propiedad y limpieza del atributo, evaluación de la fórmula con `FormulaEvaluator` (fallo 0, 9, 10, 20, 25) |
| `customAttributeLock.test.js` (en `src/module/actor/utils/`) | `CustomAttribute.locked` y permisos de GM / jugador sobre atributos bloqueados |
| `effectApplicationCheck.liberation.test.js` | Modelo de liberación (`ensureEffectLiberation`, `buildLiberationResistDefinition`, ida y vuelta por formulario) y helpers `resolveResistDifficultyValue`, `adjustOpposedCharacteristicValues`, `hasExternalEffectResistCheck`, `resolveResourceEffectDelta` |
| `effectApplicationCheck.opposed.test.js` | Flags `applyStatDifference` / `applyAttackDifferenceModifier` (defaults, ensure, formulario), `maybeAdjustOpposedCharacteristicValues`, `resolveAttackDifferenceModifier` (±3, acumulación, sin %) |
| `getBestPsychicEffectKey.test.js` | Contrato del helper compartido (clave numérica más alta <= potencial tirado) |
| `buildEffectDataFromActiveEffect.test.js` | Construcción de `effectData` desde un ActiveEffect |
| `syncPrimaryEffectTier.test.js` | El tramo `failBy: 0` de `effects[]` sigue al AE sin tocar los demás tramos |
| `pickExternalEffectExecutor.test.js` | Prioridad del ejecutor: propietario no GM actual, otro propietario activo, GM actual, GM activo, nadie |
| `buildAttackEffectPayload.test.js` | `hasAppliedEffectContent` (una resistencia sola no tiene payload; un `output` no vacío sí), `hasMechanicalEffectPayload` y el payload `onHit` de un ataque |
| `applyOnHitEffects.test.js` | Regla de impacto del flujo de chat (`damagePercentage >= 10`) y petición de efectos al defensor |
| `externalEffectRounds.test.js` | Base de ronda, expiración por duración finita y vencimiento de la liberación por intervalo |
| `entityPowerScale.test.js` (en `src/module/types/mystic/`) | `readScaleMax`, normalización de `scale.max`, tope (techo / suelo / base ya por encima / sin incremento), desglose y ida y vuelta de `...ScaleMax` por formulario en `resistanceCheck` y `effectApplicationCheck` |
| `resourceEffectRounds.test.js` | Recursos Ki / CV / clave libre (`resolveResourceEffectPath`), normalización y formulario de `everyRounds` / `failureMode` / checkboxes, intervalo de ticks y resultado del reroll (fallar / superar / liberar) |
| `externalEffectMessageData.test.js` | Filas del mensaje de efecto (aplicación, resistencia, dificultad, duración, nombre), `output` y `hasResist` (solo con resistencia configurada) |
| `externalEffectPermissions.test.js` | `canToggleExternalEffect`: tabla por rol, GM siempre, sin tabla |
| `resolveAcceptedFailMargin.test.js` | Margen de fallo al aceptar sin tirar: 0 sin resistencia, dificultad - valor de resistencia, nunca negativo; ±3 de diferencia de ataque onHit y exclusión de acumulación |
| `resolveExternalEffectTargets.test.js` | Objetivos de los botones del mensaje: tokens controlados sin duplicados, personaje de respaldo, GM sin selección |
| `appliedExternalEffectUi.test.js` (en `src/module/dialogs/utils/`, jsdom) | Renderiza el partial y comprueba que la Dif. de resistencia escrita se conserva al pulsar una acción que re-renderiza (`captureFormState`), con y sin `scalable` |

| `resistanceScore.test.js` | Puntuación de resistencia / característica siempre con `.final` (sin caer al base), Frialdad, presencia y formato del modificador |
| `tickPhase.test.js` | Normalización de fases y `resolveTickPhase` (efecto > global > por defecto) |
| `effectRecovery.test.js` | Recuperación por efecto y por modificador (herencia, `0`), `recoverValue`, `isRecoveryDue`, `applyRecoveryTick` (horneado y fin) |
| `findActorCombat.test.js` | Elección del combate del actor (preferido, iniciado, cualquiera) |
| `applyResourceEffects.test.js` | `applyResourceDelta` (valor guardado vs. preparado, claves inválidas), escalado por fallo, solo entradas `once` y mensaje de cambio |
| `effectApplicationCheck.resources.test.js` | Ida y vuelta del formulario: recursos (checkboxes, clave libre), fase y recuperaciones |
| `removeSpellEffects.test.js` | Efectos de un conjuro y lanzador (`isEffectFromSpell`, `collectSpellEffects`) y `resolveSelectedSpellUuid` |

| `effectApplicationCheck.defaults.test.js` | Defaults de creación (incluido `output` vacío) y regla `ensure`: definición vacía = defaults nuevos, definición parcial = relleno antiguo |
| `migrateEffectDefaults.test.js` | La macro de defaults: solo cambia valores antiguos sin tocar, idempotente, respeta casillas y `collectDefinitions` por tipo de item |

Criterio de OK: los archivos listados en verde.

## Comprobaciones de repo

Desde la raíz del repo:

```bash
# Packs sin esquema viejo (vacío = OK) y ya migrados
rg -l '"resistanceEffect"' src/packs || true
rg -l '"appliedEffect"' src/packs/magic | head

# Conversión de packs (informa de cuántos archivos cambiaría)
node --import ./scripts/utils/extensionless-resolver.mjs scripts/convert-packs-applied-effect.mjs --dry

# Partial legacy (vacío = OK)
rg 'resistance-check-fields' src/

# Nombre de la migración 20
rg Migration23AppliedExternalEffect src/
```

Claves FR del bloque `externalEffect` sin traducir (vacío = OK; `Rounds`, `Zeon` y `Fatigue`
coinciden con EN a propósito):

```bash
node -e "
const en=require('./src/lang/en.json');
const fr=require('./src/lang/fr.json');
const keys=Object.keys(en).filter(k=>k.startsWith('anima.ui.externalEffect.'));
const pending=keys.filter(k=>fr[k]===en[k] || !fr[k]);
console.log(pending.length ? pending.join('\n') : 'OK: no English leftovers');
"
```

Versión del system frente a las migraciones nuevas:

```bash
node -e "
const sys=require('./src/system.json');
console.log('system', sys.version, '(migraciones 2.2.4 / 2.2.5: el system debe ser >= al publicar)');
"
```

## Checklist antes de un PR

- [ ] Los tests de la feature en verde.
- [ ] Migración 20 y 25 verificadas en un mundo de prueba (`manual-foundry.md`, escenario J).
- [ ] Matriz de `application` (`manual-foundry.md`) para el camino que hayas tocado.
- [ ] Si tocaste combate psíquico: potencial 135 -> dificultad 120 (escenario F).
- [ ] Si tocaste ejecución, expiración o liberación: escenarios P, R y S.
- [ ] Si tocaste repeticiones, recuperación o conjuros mantenidos: escenarios AD, AE, AF y AG.
