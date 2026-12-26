# Regeneración diaria — QA manual en Foundry

## Preparación

1. Importa la macro "Regeneración diaria" del compendio `Macros` (o usa
   `game.animabf.macros.dailyRegeneration()` en consola tras recargar el world).
2. Prepara un actor con vida, cansancio, zeon, ki y CV por debajo del máximo, y valores
   visibles de regen. de vida / regen. de zeon en la hoja.

## Escenarios

### A. Día de descanso completo

1. Selecciona el token del actor (o, como jugador sin selección, deja que tome tus actores
   owned). Ejecuta la macro. Deja `Días` en 1, marcado "Días de descanso" y ningún check de
   "No regenerar". Confirma.
2. **Esperado:** suben vida (tabla *descansando*), cansancio (hacia el máximo), zeon
   (`zeonRegeneration.final`), ki y CV (tope en máximo). Chat con el resumen.

### A2. Varios días

1. Con vida y zeon lejos del máximo, pon `Días` = 3 y confirma.
2. **Esperado:** las ganancias son ≈ 3× las de un día (con tope en máximos).

### B. Sin descanso

1. Repite con vida por debajo del máximo. Desmarca "Día de descanso".
2. **Esperado:** vida usa la columna *sin descanso*; cansancio no sube; zeon/ki/CV sí.

### C. Omitir recursos

1. Marca p. ej. "Zeon" y "Ki" en "No regenerar", con día de descanso.
2. **Esperado:** esos dos no cambian; el resto sí. El chat lista los omitidos.
