# Compendios (packs)

Los siete compendios del sistema: dónde están las fuentes JSON, cómo se nombran los archivos,
cómo se compilan a LevelDB y cómo se declaran en `system.json`. Build:
[../Herramientas/build-and-deploy.md](../Herramientas/build-and-deploy.md); macros:
[../Macros/macros.md](../Macros/macros.md). Octubre 2026, Foundry v13, system animabf 2.2.3.

## Inventario (`src/packs/`, declarados en `src/system.json`)

| Carpeta fuente | `name` del pack | Tipo | Etiqueta | Contenido |
|---|---|---|---|---|
| `weapons` | `weapons` | Item | (ES) Armas | `weapon_*`, `ammo_*`, `folders_*` |
| `armors` | `armors` | Item | (ES) Armaduras | `armor_*`, `folders_*` |
| `magic` | `magic` | Item | (ES) Magia | `spell_*`, `folders_*` (carpetas por vía y rango de nivel) |
| `psychic_powers` | `psychic` | Item | (ES) Mentalismo | `psychicPower_*`, `folders_*` |
| `npcs` | `npcs` | Actor | (ES) NPCs Core Exxet | `character_*`, `folders_*` |
| `effects` | `effects` | Item | (ES) Efectos | `effect_*`, `folders_*` |
| `macros` | `macros` | Macro | (ES) Macros | `macros_*` |

Todos con `system: animabf`, `private: false` y `path: ./packs/<carpeta>` (nótese que la
carpeta fuente `psychic_powers` se compila a `packs/psychic_powers` mientras que el `name` del pack
es `psychic`). Los packs de módulos o del sistema no se migran
([../Migraciones/migrations.md](../Migraciones/migrations.md)).

## Archivos fuente

- Nombre: `<prefijo>_<nombre saneado>_<_id>.json`. Nombre saneado: todo carácter fuera de
  `[a-zA-Z0-9А-я]` pasa a `_` (se pierden las tildes). Prefijo: el `type` del documento para
  actores e items (`weapon`, `ammo`, `armor`, `spell`, `psychicPower`, `effect`, `character`); para
  el resto, el tipo de la clave (`folders`, `macros`).
- Cada JSON lleva `_id` (16 caracteres, sufijo del nombre) y `_key` (`!items!<id>`,
  `!actors!<id>`, `!folders!<id>`, `!macros!<id>`).
- Las carpetas son archivos propios `folders_*.json` con `{ name, type, folder (id del padre),
  sorting, color, _id, _key }`; la jerarquía sale del campo `folder`, no de la ruta. Pueden existir
  carpetas con el mismo nombre diferenciadas solo por id.
- Los `_stats` de cada documento registran `systemId`, `systemVersion` y `coreVersion`.

## Scripts (`scripts/compendia/`)

| Script | npm | Función |
|---|---|---|
| `packCompendia.mjs` | `compendia:pack` | `compilePack` de cada carpeta de `src/packs` a `packs/<carpeta>` (LevelDB, sin YAML). Parte de `build:prod` |
| `packMacrosOnly.mjs` | `compendia:pack:macros` | Compila solo `src/packs/macros` |
| `unpackCompendia.mjs` | `compendia:unpack` | Para cada carpeta de `packs/`: borra los archivos de `src/packs/<carpeta>` y ejecuta `extractPack` con `transformName` (formato de nombre de arriba) |

`packs/` (compilado) está en `.gitignore`; el plugin de copia de Vite lo lleva a `dist/packs`.
Edita siempre las fuentes de `src/packs/`.

## Datos de los items del compendio

Los hechizos y poderes del compendio usan la estructura de datos de `SpellItemConfig` y
`PsychicPowerItemConfig`; los efectos externos aplicados se describen en
[../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md). `resistanceEffectCheck`
interpreta tanto los datos estructurados como el esquema heredado.
