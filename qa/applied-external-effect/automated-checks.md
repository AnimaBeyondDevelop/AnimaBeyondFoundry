# Efectos externos aplicados: comprobaciones automáticas

Tests y comprobaciones de repo que no requieren Foundry. Los procedimientos que sí lo requieren
están en [manual-foundry.md](manual-foundry.md). Los pendientes que remiten a este archivo:
[../../TODO.md](../../TODO.md) (sección "Applied external effect").

## Tests

Los cuatro archivos de la feature:

```bash
npm run test:run -- \
  src/module/migration/migrations/20-applied-external-effect.test.js \
  src/module/types/common/effectApplicationCheck.test.js \
  src/module/psychic/utils/getBestPsychicEffectKey.test.js \
  src/module/items/utils/buildEffectDataFromActiveEffect.test.js
```

Suite completa: `npm run test:run`.

| Archivo | Qué comprueba |
|---|---|
| `20-applied-external-effect.test.js` | `updateItem` **devuelve** el item; `resistanceEffect` / `resistance` desaparecen y aparece `appliedEffect` |
| `effectApplicationCheck.test.js` | `ensureAppliedExternalEffect` (prioriza `effects[]`), `selectEffectsForFailure`, `resolveFailScaledValue`, `resolveEffectDurationRounds`, `bakeScaledModifiersToChanges`, `appliedEffectFromResistanceCheck` |
| `getBestPsychicEffectKey.test.js` | Contrato del helper compartido (clave numérica más alta <= potencial tirado) |
| `buildEffectDataFromActiveEffect.test.js` | Construcción de `effectData` desde un ActiveEffect |

Criterio de OK: los archivos listados en verde.

## Comprobaciones de repo

Desde la raíz del repo:

```bash
# Packs que aún usan el esquema viejo / ya migrados
rg -l 'resistanceEffect' src/packs || true
rg -l '"appliedEffect"' src/packs/magic | head

# Partial legacy
rg 'resistance-check-fields' src/

# Nombre de la migración 20
rg Migration23AppliedExternalEffect src/
```

Claves FR del bloque `externalEffect` sin traducir (vacío = OK):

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

- [ ] Los cuatro tests de la feature en verde.
- [ ] Migración 20 verificada en un mundo de prueba (`manual-foundry.md`, escenario J).
- [ ] Matriz de `application` (`manual-foundry.md`) para el camino que hayas tocado.
- [ ] Si tocaste combate psíquico: potencial 135 -> dificultad 120 (escenario F).
