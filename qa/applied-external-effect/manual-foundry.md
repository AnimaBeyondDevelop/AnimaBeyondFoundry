# Efectos externos aplicados: QA manual en Foundry

Guía para verificar la feature **en el cliente Foundry** (no en Vitest). Describe qué hacer y el
**resultado esperado**; el estado de cada bug está en
[../../TODO.md](../../TODO.md) (sección "Applied external effect"), cuyos pendientes remiten a estos escenarios.
Comprobaciones automáticas: [automated-checks.md](automated-checks.md). Herramientas de
depuración: [../../system-docs/Herramientas/debug-helpers.md](../../system-docs/Herramientas/debug-helpers.md).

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
2. **Esperado:** no hay diálogo al castear (el ataque rápido publica un mensaje de ataque con el
   efecto adjunto). Si el defensor lo resuelve con un impacto (>= 10% de daño) el defensor recibe
   el `externalEffect` + AE; con un fallo del ataque no recibe nada (ver escenario Q).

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
3. **Esperado:** la defensa con efecto `automatic` lo aplica al lanzar; el diálogo Shift aplica
   `automatic` al enviar y adjunta `onHit` al ataque, igual que el ataque rápido y el psíquico.

### H. Lista de external effects en el actor

1. Abre la ficha del defensor, pestaña Effects / external effects.
2. Tras aplicar un efecto (escenario A), el toggle debe desactivar el AE.
3. **Esperado:** botón **add** (crea un external effect), asa de arrastre para reordenar, clic
   derecho -> editar abre la hoja y **delete** borra el item **y** el AE ligado (paridad con la
   lista de effects normales).

### I. Duración y expiración

1. Aplica un efecto (A o B); el seed usa **2 rounds**. Para el caso de 1 round, edítalo en el item.
2. Inicia combate con el defensor como combatiente y avanza asaltos.
3. **Esperado:** en el primer cambio de asalto tras aplicarlo no ocurre nada (se fija la ronda base);
   al cumplirse las rondas de duración el item `externalEffect` y su AE se borran juntos y llega
   un mensaje de chat "termina en" a los propietarios del defensor.
4. Un efecto con `eachRound` en `resourceEffects` descuenta el recurso cada asalto mientras dura y
   deja de hacerlo al expirar (ver escenario U para intervalo, reroll y recursos nuevos).
5. Borra a mano el AE ligado de un efecto activo: el item `externalEffect` desaparece de la lista.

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

1. Importa un hechizo del compendio del sistema (`animabf.magic`; recompila con
   `npm run compendia:pack`) y comprueba que sus grados tienen `appliedEffect` y no
   `resistanceEffect`.
2. Úsalo en combate (`CombatAttackDialog`); para el camino heredado fuerza un ataque con
   `resistanceEffect` legacy en `attacker.result.values.resistanceEffect`.
3. Con el ataque impactando, pulsa roll resistance.
4. **Esperado:** se tira la resistencia contra su dificultad (RM 140 en "Ataque Fantasmal"); si el
   defensor falla recibe el daño del hechizo. Si el grado además tiene cambios o recursos, se
   abre el flujo de efecto (accept/resist) en lugar de la tirada simple.

### M. Edición del AE ligado

1. Con un external effect en el actor, edita los `changes` del AE ligado.
2. Recarga la ficha / fuerza un re-prepare (cerrar y abrir la ficha, o F5).
3. **Esperado:** los changes editados persisten y `system.effects[0].effect.changes` del item
   (tramo `failBy: 0`) coincide con los del AE; aplicar ese item a otro actor usa los cambios nuevos.

### N. Stacking del diálogo efímero de AE

1. Abre `SpellGradeConfigDialog` y pulsa **Configure effect**.
2. **Esperado:** el diálogo de AE queda **encima** de la ficha y del diálogo de configuración.

### O. Soltar `externalEffect` en el canvas

1. Arrastra un item `externalEffect` desde el sidebar a un token del canvas.
2. **Esperado:** se comporta como un `effect`: se crea en el actor del token junto con su AE.

### P. Ejecución por el propietario (jugador no GM)

Requiere dos clientes: GM y un jugador que sea propietario del defensor.

1. Como GM, selecciona como target el token del defensor y lanza **`QA Spell Automatic`**.
2. **Esperado:** el GM ve una notificación de que la petición se envió al jugador; el diálogo
   accept/resist se abre en el cliente del jugador y el item + AE se crean en el defensor.
3. Desconecta al jugador y repite: el diálogo se abre en el GM.
4. Sin GM ni propietario conectados no hay ejecutor: aviso `noExecutor` y no se crea nada.

### Q. `onHit` por el flujo de chat

1. Target: defensor. Lanza **`QA Spell OnHit`** (ataque rápido) y defiende desde el chat con un
   resultado que deje al defensor sin daño (< 10%).
2. **Esperado:** no se aplica efecto.
3. Repite con una defensa que deje >= 10% de daño: se abre el accept/resist en el defensor (o su
   propietario) y el efecto se aplica según el resultado.
4. Con `auto-defend` de varios objetivos, el efecto se solicita solo a los objetivos impactados.

### R. Liberación

1. En un item `externalEffect` o en un grado, configura Liberación -> `resist` (intervalo 2,
   resistencia física, dificultad 60), duración **Indeterminada**, y aplícalo al defensor.
2. Inicia combate y avanza asaltos.
3. **Esperado:** el primer cambio de asalto fija la base; cada 2 asaltos (aplicado en el asalto 1,
   toca en el 3, no en el 4) el **propietario** del defensor recibe el diálogo "Intentar
   liberarse / No intentarlo" y, si intenta, el diálogo de modificadores; la tirada sale en el chat
   y, si supera la dificultad, item + AE se borran y llega el mensaje "se libera de".
4. Cambia a `manual` (intervalo 1, condición "matar al lanzador"): cada asalto los propietarios
   reciben un mensaje con la condición y el botón **Liberar**. Pulsarlo (GM o propietario) borra
   item + AE; un jugador sin permiso recibe un aviso.

### S. Efecto fuera de combate y fin del combate

1. Aplica un efecto de 3 asaltos **sin** combate activo.
2. Inicia un combate con el defensor: la base de rondas se fija en el primer cambio de asalto.
3. Borra el combate antes de que expire.
4. **Esperado:** el efecto con duración finita se elimina al borrar el combate; uno `indefinite`
   permanece.

### T. Modificador por fallo con atributo `fallo_*`

Prepara un hechizo con un modificador por fallo (p. ej. clave `system.combat.attack.final.value`,
modo Sumar, -5 cada 10) y resistencia `resistance`.

1. Con **Apilar efectos**: falla la resistencia con margen ~25 sobre el defensor.
2. **Esperado:** el defensor tiene el atributo personalizado `fallo_<hechizo>_<id>` (número = margen,
   con candado) y un `externalEffect` cuyo AE tiene el valor `(-5)*max(1,floor(@effects.customAttributes.<clave>.numberData/10))`;
   el ataque baja 10 (2 intervalos). La clave de la fila acepta texto libre.
3. Como jugador dueño del defensor, intenta editar el atributo (campos, menú de editar) y borrarlo
   (menú de borrar).
   **Esperado:** campos deshabilitados, aviso al editar y sin opción de borrar. Como GM sí puedes y
   ves la casilla de bloqueo.
4. Aplica el mismo efecto otra vez: **Esperado:** aparece un segundo atributo con otra id y los
   modificadores se suman.
5. Cambia a **No apilar: sustituir el anterior** y aplica dos veces: **Esperado:** solo queda un
   atributo `fallo_<hechizo>` con el margen de la última aplicación y un solo `externalEffect`.
6. Cambia a **No apilar: conservar el fallo más alto**: aplica con margen mayor (sustituye) y luego
   con menor (aviso "se mantiene el efecto anterior", sin cambios).
7. Borra el `externalEffect` (hoja, expiración o liberación).
   **Esperado:** desaparece su atributo `fallo_*`; en modo stack no se tocan los de otras
   aplicaciones.
8. Con la tirada de ataque del defensor, el desglose del chat muestra el modificador ya evaluado
   (no la fórmula).

### U. Recursos por fallo: Ki, CV, clave libre y reroll

Prepara un hechizo con resistencia `resistance` (dificultad conocida) y, en "Recursos por fallo",
varias filas. Inicia un combate con el defensor.

1. Fila Ki, cantidad fija -5, "Una vez"; fila CV, fija -3, "Una vez"; fila "Otro (clave
   personalizada)" con `system.characteristics.secondaries.lifePoints.value`, fija -2, "Una vez".
   **Esperado:** al fallar, bajan Ki generic (`Ki acu.` reserva), CV y vida. Elegir "Otro" muestra el
   input de clave; con una clave inexistente sale una notificación y no cambia nada.
2. Fila vida -10 "Cada asalto", "Repetir cada" 2, "Conservar el fallo inicial".
   **Esperado:** tras aplicar, resta 10 cada 2 asaltos exactos, no en los intermedios.
3. Misma fila con "Volver a tirar", sin marcar liberar. **Esperado:** cada vez que toca, el
   propietario del afectado recibe el diálogo aceptar/resistir (cerrarlo = aceptar) y, si resiste,
   el diálogo de modificadores; sale una tirada de resistencia en el chat con el valor **final**
   de la resistencia (no el base); al fallar resta con el nuevo margen (en modo "según el
   fallo"); al superarla no resta y el efecto sigue. Cada resta deja un susurro con el recurso,
   el cambio y antes/después.
4. Marca "Superar la tirada libera del efecto". **Esperado:** al superar la tirada se borran el
   item, su AE y el atributo `fallo_*`, con mensaje "se libera".
5. Con modificador por fallo y "Actualizar el atributo de fallo" marcado: tras cada reroll el valor
   `numberData` del atributo `fallo_*` cambia al nuevo margen (0 si se supera). Sin marcar, no cambia.
6. Pon la resistencia del efecto en "Ninguna". **Esperado:** el selector de fallo se oculta con un
   aviso, y el efecto se comporta como "conservar el fallo inicial".
7. Reabre el diálogo / la hoja del item: los checkboxes, el intervalo y la clave se conservan;
   desmarcar un checkbox y guardar lo deja desmarcado.

### V. Escalado con máximo ("base + X cada Y hasta Z")

1. Abre un poder de entidad y mira las filas Hab. ataque, Hab. defensa, Daño, Reducción de armadura,
   Bono al crítico y Escudo (y Área con "¿Área?" marcado). **Esperado:** se leen como
   `base + X cada Y hasta Z`, sin "/"; el campo "hasta" está vacío (placeholder `∞`).
2. Hab. ataque `200 + 10 cada 20 hasta 300`. Invoca el poder con margen 50 y luego con margen 500.
   **Esperado:** 220 y 300 (nunca más de 300).
3. Borra el máximo y guarda. **Esperado:** vuelve a crecer sin límite (margen 500 -> 450).
4. Dif. resistencia del efecto aplicado de un poder de entidad / invocación (campo escalable):
   `100 + 10 cada 20 hasta 150` con margen 200. **Esperado:** dificultad 150.
5. Reabre el diálogo: el máximo se conserva; con el campo vacío sigue vacío (no se guarda como 0).

### W. Dif. resistencia no se pierde al guardar ni al re-renderizar

0. En modo "Resistencia" y en modo "Característica" (dificultad fija) escribe una Dif. (p. ej. 80)
   y pulsa Guardar directamente. Reabre. **Esperado:** 80 persistido (antes siempre quedaba 0
   porque dos inputs compartían `name`). Con escalado, comprueba también `+ X cada Y hasta Z`.

1. Abre un poder de entidad, pon el efecto aplicado en resistencia "Resistencia" con Dif. `80`.
2. Sin guardar, pulsa "Añadir efecto de recurso" (o añadir tramo, o suelta un efecto).
   **Esperado:** el diálogo se redibuja y la Dif. sigue en `80` (igual los tipos marcados).
3. Guarda y reabre. **Esperado:** `80` persistido. Repite en el diálogo de grado de conjuro, de
   efecto psíquico y en la hoja de un `externalEffect`.

### Y. Un efecto = un ActiveEffect, sin error al caducar

1. Aplica un efecto con duración de 1-2 asaltos y con cambios (p. ej. -10 a una habilidad).
   **Esperado:** en la pestaña de efectos del actor hay **un** AE y un item `externalEffect`; el
   modificador se aplica una sola vez.
2. Pasa asaltos hasta que caduque. **Esperado:** desaparecen item y AE, mensaje de caducidad y
   sin `Item "..." does not exist!` en consola. Repite borrando el efecto desde la hoja.

### X. Tirada de resistencia normal + mensaje resumen

1. Aplica un efecto con resistencia "Resistencia" (p. ej. Mágica, dificultad 240) y pulsa
   "Resistir" en el diálogo. **Esperado:** primer mensaje = tirada normal del defensor
   (`1d100xa + valor`, sin "- 240") con flavor "Resistencia: Mágica".
2. **Esperado:** segundo mensaje con título "Resistencia a <efecto>", "Mágica: tirada T contra
   dificultad 240" y "<actor> resiste el efecto" o "no resiste (falla por N)". Con fallo se aplica
   el efecto con margen N.
3. Repite en modo característica (y con dificultad "tirada del atacante" o "valor base + dado":
   sale la tirada del atacante con el **total** en la fórmula, flavor "Tirada del atacante: …").
   Al resistir, el dueño del atacante recibe su propio diálogo de mod y el defensor el suyo.
   Con "Aplicar diferencia de característica" (default on) una diferencia de finales >4 cuenta
   doble; con "Aplicar modificador por diferencia de ataque" (default off) y un onHit: −3 si el
   % de daño <100, +3 si >200 (siempre ±0 en seres de acumulación o fuera de onHit). Repite en
   la liberación por tirada y en el reroll de recursos (sin ±3 de ataque).

### Z. Mensaje de efecto con botones Resistir / Aceptar

1. Lanza un hechizo (o poder) con efecto y resistencia como GM. **Esperado:** mensaje "Efecto: <nombre>" con
   filas de datos (aplicación, resistencia, dificultad, duración, efectos) y botones "Resistir" y "Aceptar".
2. Entra como jugador no propietario del lanzador. **Esperado:** ves el título y los botones, pero no las
   filas de datos. Como propietario o GM sí ves las filas.
3. Sin ningún token seleccionado pulsa "Resistir" (GM). **Esperado:** aviso de seleccionar un token. Como jugador
   sin selección usa tu personaje asignado.
4. Los botones "Intentar resistir" y "Aplicar efecto" están en la misma fila. Selecciona un token y pulsa
   "Intentar resistir". **Esperado:** tirada normal + mensaje resumen (escenario X); con fallo se aplica el
   efecto. Pulsa "Aplicar efecto": se aplica sin tirada, con margen de fallo = dificultad - valor de resistencia
   (dado = 0); con un efecto "según el fallo" la duración / tramo refleja ese margen. Un efecto sin resistencia
   solo muestra "Aplicar efecto".
5. Desactiva el ajuste "Preguntar al aplicar efectos externos" y lanza el hechizo. **Esperado:** no se abre el
   popup; el mensaje sigue funcionando (los botones ignoran el ajuste).

### ZA. Descripción en el chat (`output`)

1. En un hechizo, abre el efecto aplicado y escribe un texto en "Descripción en el chat". Deja la
   resistencia por defecto (sin tipos ni dificultad) y no configures cambios, modificadores ni
   recursos. Aplicación: automático. Guarda.
2. Selecciona un token y lanza el hechizo. **Esperado:** mensaje "Efecto: ..." con el texto visible
   también para quien no ve las filas de datos, y sin botón "Intentar resistir". Al llegar al
   objetivo, un segundo mensaje "<nombre> sobre <actor>" con el mismo texto. El actor no gana item
   `externalEffect` ni Active Effect.
3. Añade un cambio de Active Effect y vuelve a lanzarlo. **Esperado:** el segundo mensaje y, además,
   el item y el Active Effect en el objetivo.
4. Quita el cambio, configura una RM con tipo y dificultad, y deja solo el texto. Lanza y resiste con
   éxito. **Esperado:** el mensaje de lanzamiento muestra el texto; no hay segundo mensaje ni item.
   Si falla la resistencia, sí hay segundo mensaje y sigue sin item.

### AA. Permiso para activar/desactivar efectos externos

1. Como jugador (rol Player) intenta desmarcar la casilla de un efecto externo (lista de la hoja y hoja del
   item). **Esperado:** casilla deshabilitada; no se puede cambiar. Editar el AE enlazado y alternar
   "deshabilitado" avisa y no cambia nada.
2. Como GM abre Ajustes del sistema > "Activar/desactivar efectos externos" y marca "Jugador". **Esperado:** el
   jugador ya puede activar/desactivar (recarga la hoja). El GM siempre puede.
3. Desmarca un efecto desde la hoja del item y guarda: se queda desmarcado (antes se reactivaba).

### AB. Efectos por margen: todos los tramos o solo el que corresponde

1. En un hechizo con resistencia, define un efecto base y tramos "falla por más de" 20 y 80. El selector
   "Efectos por margen" aparece junto al botón de añadir tramo. La sección de efectos tiene una línea
   sólida arriba y abajo; entre tramos hay una línea discontinua (distinta). Lo mismo para
   modificadores por fallo y cambios de recursos: línea sólida al empezar la sección, discontinua
   entre cada elemento de la lista.
2. Con "Todos los tramos superados" provoca un fallo de 40. **Esperado:** se crean el efecto base y el de 20.
3. Cambia a "Solo el tramo que corresponde", guarda y repite con fallo 40. **Esperado:** solo el efecto de 20.
   Con fallo 10 solo la base; con fallo 90 solo el de 80. Reabre el diálogo: la opción se conserva.

### AC. Máximo de copias (en el Active Effect)

El tope se configura en el panel nativo del efecto (fieldset "Acumulación"), no en el bloque de
efecto aplicado. Procedimiento: [../active-effects/manual-foundry.md](../active-effects/manual-foundry.md).

### AD. Modificadores en la tirada inicial y valor final

1. Un hechizo con resistencia `resistance` (o característica) y modo automático. Dale al defensor
   una resistencia con bono que haga distinto el `final` del `base`.
2. Lanza y, en el diálogo aceptar/resistir del propietario, elige **Resistir**.
3. **Esperado:** se abre el diálogo de modificadores (cerrarlo sin aceptar cancela el intento); la
   tirada usa el valor final de la resistencia y el modificador aparece en la fórmula
   (` + 10`, ` - 5`).

### AE. Fase de repetición y asalto exacto

1. Efecto de vida -10 "Cada asalto", repetir cada 5, aplicado en el asalto 1.
2. Con el ajuste global "Momento de repetición" en "Al inicio del asalto": **Esperado:** resta en
   el asalto 6 (no en el 7). Prueba con efecto sobrescrito a "Al inicio / al final del turno del
   afectado" (solo en el turno del afectado, mismo asalto 6) y "Al final del asalto" (al cerrar el
   asalto 6).
3. Con el combate en otra escena distinta de la vista, aplica el efecto: sigue contando desde el
   asalto de ese combate.

### AF. Recuperación gradual

1. Efecto con modificador por fallo `system.combat.attack.base.value`, modo Sumar, -28 fijo, y
   recuperación del efecto: 5 cada 1 asalto.
2. **Esperado:** cada asalto el modificador pasa a -23, -18, -13, -8, -3 y al llegar a 0 el efecto
   desaparece con un mensaje. El valor deja de depender del atributo `fallo_*`.
3. Pon en el modificador una recuperación propia (3 cada 2 asaltos): anula la del efecto. Con
   `0`, ese modificador no se recupera. Con el campo vacío hereda la del efecto.
4. Reabre el diálogo / hoja: fase y recuperaciones se conservan.

### AH. Valores por defecto y macro de migración

1. Crea un hechizo nuevo y abre el diálogo de un grado. **Esperado:** Efectos por margen = "Solo el
   tramo que corresponde"; Modo de resistencia = "Control de resistencia"; Duración = "Indeterminada";
   Si se aplica de nuevo = "No apilar: conservar el fallo más alto"; Liberación > Modo de resistencia
   = "Igual que la resistencia del efecto". Al añadir un recurso, "Repetir tirada" = "Volver a tirar" y
   el selector de repetición dice "Cada X asaltos".
2. Con un hechizo antiguo (valores antiguos sin tocar), ejecuta la macro "Migrar valores por defecto de
   efectos" con "Solo simular" marcada. **Esperado:** mensaje susurrado con las definiciones afectadas
   y nada cambia. Desmarca la simulación y repite: los campos pasan a los nuevos defaults; los que
   tenían un valor explícito distinto (p. ej. duración de 3 asaltos) no cambian; ejecutarla otra vez
   no cambia nada.

### AG. Poder de invocación: duración y quitar mantenimiento

1. En la hoja, pestaña Invocaciones, la fila de cada poder muestra y edita **Duración**; coincide
   con el campo del diálogo del poder.
2. Mantén un conjuro cuyo efecto hayas aplicado a otro actor (varios, incluso un token no
   enlazado). Elimina la fila de conjuros mantenidos y confirma el borrado.
3. **Esperado:** aparece un diálogo con los efectos creados por ese conjuro y ese lanzador
   (casillas marcadas). "Eliminar efectos" borra los marcados (item + AE + `fallo_*`), también
   cuando el actor es de otro jugador (vía socket); "Mantenerlos" no toca nada. Sin efectos no
   aparece el diálogo. Una fila antigua (sin `spellUuid`) funciona si el conjuro sigue por nombre.

---

## Matriz de `application`

| Caso | Configuración | Esperado |
|------|---------------|----------|
| 1 | Hechizo `automatic`, targets seleccionados, quick cast | Diálogo accept/resist **sin** pasar por combate |
| 2 | Hechizo `onHit`, quick cast | **Sin** diálogo al castear; sí al impactar en combate |
| 3 | Mismo hechizo `automatic` vía `CombatAttackDialog` | Se aplica según la regla única de `application`, sin doble aplicación |
| 4 | Poder de entidad `onHit` de tipo ataque | Diálogo **solo** tras el hit, no al invocar |
| 5 | Poder de entidad `automatic` | Diálogo al invocar con éxito |
| 6 | Hechizo o poder `onHit` lanzado como defensa o sin tirada de impacto | Se aplica al lanzar (no hay impacto posible) |
| 7 | Hechizo `onHit` por el flujo de chat | Solo se aplica si el resultado deja >= 10% de daño |
| 8 | Hechizo `automatic` con diálogo de ataque (Shift) | Se aplica al lanzar; el flujo de combate no lo repite |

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
