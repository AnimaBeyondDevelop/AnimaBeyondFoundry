# Importador de personajes desde Excel

Cómo se importa una hoja Excel de personaje (y su equipo de combate) a un actor. Ajustes
relacionados: [../Arquitectura/startup-lifecycle.md](../Arquitectura/startup-lifecycle.md)
(`NOTIFY_ON_MISSING_EXCEL_MATCH`). Octubre 2026, Foundry v13, system animabf 2.2.3.

## Puntos de entrada

| Pieza | Ruta | Función |
|---|---|---|
| Menú del directorio | `src/module/SidebarDirectories/ABFActorDirectory.js` | Entrada "Importar desde Excel": lee el `.xlsx` con `xlsx` y llama a `parseExcelToActor(rows, document, { workbook })` |
| Importador principal | `src/module/actor/utils/parseExcelToActor.js` | `parseExcelToActor(excelData, actor, options)` |
| Equipo de combate | `src/module/actor/utils/excelImporter/combatEquipment/index.js` | `importCombatEquipment(actor, workbook)` |

## `parseExcelToActor`

- Acepta las versiones de Excel `8.6.4` y `8.7.0` (`requiredExcelVersions`).
- Lee la lista plana de rangos con nombre (`NamedRangesList`) y calcula bonos sobre las reglas
  base: movimiento, regeneración, resistencias, presencia, etc.
- Conserva los deltas actuales de vida, fatiga, zeón, ki y CV del actor.
- Separa las habilidades de Ki y Némesis y parsea las listas separadas por comas.
- Crea los items del actor.

## Equipo de combate (`excelImporter/combatEquipment/`)

| Archivo | Responsabilidad |
|---|---|
| `index.js` | `importCombatEquipment`: importa munición primero para enlazar `system.ammoId` de las armas con el mapa de ids devuelto |
| `parseWeapons.js` | `readWeaponsFromWorkbook`, `importWeaponsToActor(actor, weapons, ammoIdMap)` |
| `parseArmors.js` | `readArmorsFromWorkbook`, `importArmorsToActor` |
| `parseAmmo.js` | `importAmmoToActor` |
| `compendiumMatch.js` | `normalize`, `findExistingEmbeddedItem`, `findInCompendium`, `cloneCompendiumItem`: reutiliza items del actor o de los compendios por nombre normalizado |
| `constants.js` | `WEAPON_TABLE_NAMED_RANGE = 'Tabla_Combate'`, `WEAPON_ROW`, bloque de armadura (`ARMOR_BLOCK_HEADER = 'Armadura'`, columnas C/F/H, `ARMOR_MAX_SLOTS = 6`) |
| `__fixtures__/buildWorkbook.js` | Libros de prueba para los tests (`buildWeaponsWorkbook`, `buildArmorsWorkbook`) |

Las armas y armaduras se leen de la hoja "Combate" y del rango `Tabla_Combate`. Si no hay
coincidencia en compendio y `NOTIFY_ON_MISSING_EXCEL_MATCH` está activo, se avisa al usuario.
Tests: `parseWeapons.test.js`, `parseArmors.test.js`, `parseAmmo.test.js` (misma carpeta).
