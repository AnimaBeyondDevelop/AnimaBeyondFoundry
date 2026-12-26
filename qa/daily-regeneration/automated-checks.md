# Regeneración diaria — comprobaciones automáticas

## Tests

| Archivo | Qué cubre |
|---|---|
| `src/module/macros/functions/dailyRegeneration.test.js` | Conversión de periodos a un día; regen. con/sin descanso; flags `skip` |

```bash
npm run test:run -- src/module/macros/functions/dailyRegeneration.test.js
```

## Checklist de repo

- [ ] `game.animabf.macros.dailyRegeneration` expuesto en `ready` (`ABFMacros`)
- [ ] Macro de compendio `src/packs/macros/macros_Regeneracion_diaria_mDayRegen01AbfXX.json`
- [ ] Claves i18n `macros.dailyRegeneration.*` en `es`, `en` y `fr`
