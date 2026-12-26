# Ayudas de depuración y QA

Utilidades de consola para probar efectos externos aplicados y migraciones dentro de Foundry.
Modelo de efectos: [../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md);
migraciones: [../Migraciones/migrations.md](../Migraciones/migrations.md). Octubre 2026, Foundry v13,
system animabf 2.2.3.

## `game.animabf.debug.externalEffects`

Registrado en `src/animabf.mjs` (import dinámico de `src/module/debug/externalEffectQa.js` y
`registerExternalEffectQaApi()`); al registrarse, el GM ve en consola la lista de comandos.

| Función | Efecto |
|---|---|
| `await seed()` | Solo GM. Crea o reemplaza actores, items de mundo y tokens de prueba con el flag `animabf.externalEffectQa` (hechizo/poder psíquico con `appliedEffect`: penalizador de ataque `-20` en `system.combat.attack.final.value`, aplicación automática/manual y resistencia distintas) |
| `inspect()` | Informa (consola y notificación) de los items `externalEffect` del actor del token controlado |
| `await resetMigrations()` | Solo GM. Borra de `APPLIED_MIGRATIONS` las marcas `migration_applied-external-effect-v1`, `-v2` y `-fail-tiers`; recargar el mundo (F5) las reaplica |
| `await cleanup()` | Solo GM. Elimina actores, items de mundo y tokens de la escena con el flag de QA |

Los escenarios de prueba manual están en
[../../qa/applied-external-effect/manual-foundry.md](../../qa/applied-external-effect/manual-foundry.md) y las
comprobaciones automáticas en
[../../qa/applied-external-effect/automated-checks.md](../../qa/applied-external-effect/automated-checks.md).

## `game.animabf.migrations`

`list()`, `run(id)` y `promptSelectAndRun()` (GM). La macro del compendio "Ejecutar migración
seleccionada" abre el selector (ver [../Macros/macros.md](../Macros/macros.md)).

## Ajuste `DEVELOP_MODE`

Ajuste de mundo (`ABFSettingsKeys.DEVELOP_MODE`, booleano, por defecto false, "Activate certain
access to information. Only for developers"). El helper de Handlebars `settingBool` permite
condicionar plantillas a este ajuste.

## Registro

`src/utils/Logger` (`Logger.debug`) escribe en consola; la regla ESLint `no-console` solo permite
`warn` y `error` en `src`.
