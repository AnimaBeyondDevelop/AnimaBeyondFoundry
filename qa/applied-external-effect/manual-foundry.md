# Efectos externos aplicados: QA manual en Foundry

Guía para verificar la feature **en el cliente Foundry** (no en Vitest). Describe qué hacer y el
**resultado esperado**; el estado de cada bug está en
[../../TODO.md](../../TODO.md) (sección "Applied external effect"), cuyos pendientes remiten a estos escenarios.
Comprobaciones automáticas: [automated-checks.md](automated-checks.md). Herramientas de
depuración: [../../ai-docs/Herramientas/debug-helpers.md](../../ai-docs/Herramientas/debug-helpers.md).

---

## 0. Preparación

1. Compila y copia el system (`npm run dev` o `npm run build:dev`) y entra a un **mundo de prueba**
   como GM.
2. Abre una **escena** con grid (para colocar tokens).
3. Abre la consola del navegador (**F12**). Tras cargar el mundo debe verse:

```text
[animabf] QA External Effects listo
  await game.animabf.debug.externalEffects.seed()
  ...
```

Si no aparece, recarga el mundo (F5) con el build nuevo.

### Sembrar el escenario

```js
await game.animabf.debug.externalEffects.seed();
```

Crea o reemplaza:

| Pieza | Nombre |
|-------|--------|
| Actor atacante | `QA Attacker (External Effect)` |
| Actor defensor | `QA Defender (External Effect)` |
| Hechizo | `QA Spell Automatic` - `application: automatic` + resist RM 80 |
| Hechizo | `QA Spell OnHit` - `application: onHit` + resist RM 80 |
| Hechizo | `QA Spell NoResist` - automatic + sin resist |
| Poder psíquico | `QA Psychic Power` - tiers; el **120** se llama `QA Psychic MID-120` (-50 ataque) |
| Tokens | atacante y defensor en la escena activa |

### Inspeccionar efectos aplicados

Selecciona el token del **defensor** y ejecuta:

```js
game.animabf.debug.externalEffects.inspect();
```

Lista en consola los items `externalEffect` y los AE ligados.

### Limpiar

```js
await game.animabf.debug.externalEffects.cleanup();
```

---

## Escenarios (clic a clic)

En todos: token del **defensor seleccionado** (target) salvo que se indique lo contrario. Abre la
ficha del **attacker** y usa sus items.

### A. Automatic + aceptar / resistir

1. Target: defensor.
2. Desde la ficha del attacker, lanza **`QA Spell Automatic`** (grado base, ataque rápido).
3. Se abre el diálogo **Accept / Resist**. Pulsa **Accept**.
4. Selecciona el defensor y ejecuta `inspect()`.
5. **Esperado:** un `externalEffect` ("QA Auto Debuff" o similar) + AE con change de ataque -25.
6. Repite con **Resist**: tira RM; si falla, mismo item; si pasa, no se aplica.

### B. Automatic sin resist (aplicación inmediata)

1. Target: defensor. Lanza **`QA Spell NoResist`**.
2. **Esperado:** se aplica **sin** diálogo accept/resist; `inspect()` muestra "QA No-Resist Debuff".

### C. Automatic sin targets

1. **Deselecciona** todos los targets. Lanza **`QA Spell Automatic`** (o un poder de entidad
   `automatic` con efecto activo).
2. **Esperado:** notificación de aviso pidiendo targets; no se crea ningún efecto.

### D. OnHit desde la ficha (quick cast)

1. Target: defensor. Lanza **`QA Spell OnHit`** (ataque rápido, sin diálogo de combate).
2. **Esperado:** no hay diálogo al castear; cuando el ataque se resuelva como hit (flujo de combate
   o de chat) el defensor recibe el `externalEffect` + AE.

### E. OnHit vía combate websocket

1. Target: defensor. Abre el flujo de combate habitual (`CombatAttackDialog`) con
   **`QA Spell OnHit`**.
2. Haz que el ataque **impacte** (>= 10 contra la AT).
3. Si hay resist: botón roll resistance / diálogo accept-resist.
4. **Esperado:** tras fallar la resistencia (o `mode` none) el defensor tiene el external effect.
5. Repite con el mismo hechizo en modo **automatic** vía combate: debe aplicarse según la regla
   de `application` y no depender del hit igual que `onHit`.

### F. Psíquico: misma dificultad en ficha y en combate

El poder QA tiene el tier **120** (`QA Psychic MID-120`, -50 ataque) y el **140** (-5).

1. Target: defensor.
2. Desde la ficha, lanza **`QA Psychic Power`** con potencial **~135** (potencial base 140 y resta
   el modificador necesario).
3. **Esperado en ficha:** se aplica **MID-120** (-50), no el 140.
4. Repite el mismo potencial vía **CombatAttackDialog**.
5. **Esperado en combate:** el mismo efecto MID-120; confirma el nombre con `inspect()`.

### G. Defensa mística y diálogo Shift (hechizo)

1. Cambia un hechizo QA a `combatType: defense` (en la hoja) o crea uno de defensa con
   `appliedEffect` automatic.
2. Castea la defensa y, aparte, abre el diálogo de configuración de ataque (Shift) y confírmalo.
3. **Esperado:** aparecen los mismos prompts que en el ataque rápido y en el psíquico.

### H. Lista de external effects en el actor

1. Abre la ficha del defensor, pestaña Effects / external effects.
2. Tras aplicar un efecto (escenario A), el toggle debe desactivar el AE.
3. **Esperado:** botón **add** (crea un external effect), clic en el nombre / editar abre la hoja,
   **delete** borra el item **y** el AE ligado (paridad con la lista de effects normales).

### I. Duración y liberación

1. Aplica un efecto (A o B); el seed usa **2 rounds**. Para el caso de 1 round, edítalo en el item.
2. Inicia combate y avanza asaltos hasta que expire el AE.
3. **Esperado:** el item `externalEffect` no queda huérfano (se borra o se desactiva con el AE) y la
   lista del actor es coherente.
4. Abre la config de applied effect: los campos de liberación deben estar deshabilitados con hint
   de WIP, o no poder elegirse la duración `indefinite` mientras no exista liberación.

### J. Migración 20 en un mundo real

1. Fuerza un hechizo al esquema legacy:

```js
const spell = game.items.getName('QA Spell Automatic');
await spell.update({
  'system.grades.base.resistanceEffect': {
    types: ['magic'],
    value: 120,
    selection: 'highest',
    application: 'onHit',
    allowComposure: false
  },
  'system.grades.base.-=appliedEffect': null
});
console.log(spell.system.grades.base);
```

2. Resetea las marcas y recarga:

```js
await game.animabf.debug.externalEffects.resetMigrations();
// luego F5
```

3. **Esperado:** `spell.system.grades.base.appliedEffect` existe y **no** hay `resistanceEffect`.

### K. `sourceUuid` desde combate

1. Aplica un efecto vía combate (escenario E).
2. Selecciona el defensor y ejecuta:

```js
const ee = canvas.tokens.controlled[0]?.actor?.items.find(i => i.type === 'externalEffect');
ee?.flags?.animabf?.externalEffectSourceUuid; // uuid del spell/power
```

3. **Esperado:** el flag está presente y apunta al item origen.

### L. Camino legacy y packs del sistema

1. Importa un hechizo de un compendio del sistema (`animabf.magic`) que aún tenga
   `resistanceEffect` y úsalo en combate (`CombatAttackDialog`), o fuerza un ataque con
   `resistanceEffect` legacy en `attacker.result.values.resistanceEffect`.
2. Usa el botón roll resistance / apply.
3. **Esperado:** al fallar la resistencia se crea el `externalEffect` (por conversión al vuelo o
   porque el pack ya está migrado), no solo daño.

### M. Edición del AE ligado

1. Con un external effect en el actor, edita los `changes` del AE ligado.
2. Recarga la ficha / fuerza un re-prepare (cerrar y abrir la ficha, o F5).
3. **Esperado:** los changes editados persisten y no vuelven al snapshot viejo de `effects[0]`.

### N. Stacking del diálogo efímero de AE

1. Abre `SpellGradeConfigDialog` y pulsa **Configure effect**.
2. **Esperado:** el diálogo de AE queda **encima** de la ficha y del diálogo de configuración.

### O. Soltar `externalEffect` en el canvas

1. Arrastra un item `externalEffect` desde el sidebar a un token del canvas.
2. **Esperado:** se comporta como un `effect` (se crea en el actor del token), o la operación
   queda documentada como no soportada.

---

## Matriz de `application`

| Caso | Configuración | Esperado |
|------|---------------|----------|
| 1 | Hechizo `automatic`, targets seleccionados, quick cast | Diálogo accept/resist **sin** pasar por combate |
| 2 | Hechizo `onHit`, quick cast | **Sin** diálogo al castear; sí al impactar en combate |
| 3 | Mismo hechizo `automatic` vía `CombatAttackDialog` | Se aplica según la regla única de `application`, sin doble aplicación |
| 4 | Poder de entidad `onHit` de tipo ataque | Diálogo **solo** tras el hit, no al invocar |
| 5 | Poder de entidad `automatic` | Diálogo al invocar con éxito |

---

## Macro rápida (opcional)

Crea una macro tipo **script** en Foundry:

```js
const qa = game.animabf?.debug?.externalEffects;
if (!qa) return ui.notifications.error('QA API no cargada. ¿Build actualizado?');

new Dialog({
  title: 'QA External Effects',
  content: '<p>Sembrar / inspeccionar / limpiar escenario de prueba.</p>',
  buttons: {
    seed: {
      label: 'Seed',
      callback: () => qa.seed()
    },
    inspect: {
      label: 'Inspect selected',
      callback: () => qa.inspect()
    },
    cleanup: {
      label: 'Cleanup',
      callback: () => qa.cleanup()
    }
  }
}).render(true);
```

---

## Qué mirar si "no pasa nada"

1. ¿Hay **target** seleccionado? (excepto escenario C)
2. ¿El grado/efecto tiene contenido real? Abre el item, sección applied effect: changes / resist.
3. ¿Hay errores en consola al castear?
4. Tras aplicar: `inspect()` en el defensor, no en el atacante.
5. Rebuild + F5 si acabas de cambiar código.
