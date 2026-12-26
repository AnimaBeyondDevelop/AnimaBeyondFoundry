# Anima Beyond Foundry Docs - EMPIEZA AQUÍ

Eres un agente de IA (o una persona) que empieza a trabajar en Anima Beyond Foundry. Este
archivo se carga al inicio de la sesión. Explica qué documentación existe y cómo usarla sin
malgastar contexto. Octubre 2026, Foundry v13, system `animabf` 2.2.3.

## Cómo usar estos docs

1. NO leas la carpeta entera. Los docs son pequeños y autocontenidos; se consultan a demanda.
2. Abre [index.md](index.md): tabla de enrutado con una línea por documento que dice cuándo
   leerlo. Elige el doc o los dos que encajen con tu tarea y lee solo esos.
3. Fíate de los docs para orientarte (dónde está cada cosa, cómo se conectan los sistemas);
   verifica contra el código los detalles críticos antes de editar: los docs llevan sello de
   fecha y versión y el código se mueve más rápido.
4. Si cambias o descubres algo que deja un doc desactualizado, corrígelo siguiendo
   [update-docs.md](update-docs.md).
5. Los pendientes, bugs conocidos y deuda técnica están en [`TODO.md`](../TODO.md) (raíz).
   Consúltalo antes de empezar trabajo nuevo y apunta ahí lo que no resuelvas (cada pendiente
   indica su issue de GitHub o `GitHub: -`). Cómo verificar una feature (en Foundry y con tests)
   está en [`qa/README.md`](../qa/README.md).

## Qué hay aquí

| Área | Carpeta | Cubre |
|---|---|---|
| Arquitectura | `Arquitectura/` | Hooks `init`/`ready` de `src/animabf.mjs`, ajustes, API `game.animabf` |
| Actor | `Actor/` | Preparación de datos, typed nodes, effectFlow, hoja de actor, importador Excel |
| Items | `Items/` | Registro de `ItemConfig`, items internos y externos, pasos para añadir un tipo |
| Interfaz | `Interfaz/` | Plantillas y partials Handlebars, diálogos, SCSS, i18n |
| Combate | `Combate/` | Flujo por websocket, flujo por chat (`ABFAttackData`), defensas, escudos, masas |
| Rolls | `Rolls/` | `ABFFoundryRoll` y sus delegados (abiertas, pifias, iniciativa, psíquica) |
| Efectos | `Efectos/` | Vínculo item-ActiveEffect y efectos externos aplicados |
| Migraciones | `Migraciones/` | Autodescubrimiento, ajustes de estado y tabla de migraciones |
| Compendios | `Compendios/` | Packs, convención de nombres, pack/unpack |
| Macros | `Macros/` | Macros de sistema, creadores de macros, macros de combate |
| Herramientas | `Herramientas/` | Build y despliegue, release y CI, tests, ayudas de depuración |

Fuera de `system-docs/`: pendientes en [`TODO.md`](../TODO.md), verificación de features en
[`qa/`](../qa/README.md). Las guías para personas (instalación, flujo con git, Cypress,
releases) siguen en `docs/develop/{es,en,fr}/`; no se duplican aquí.

## Orientación rápida (si no lees nada más)

Sistema de Foundry VTT para Anima Beyond Fantasy (`id: animabf`, Foundry v13, JavaScript ESM
construido con Vite). Entrada: `src/animabf.mjs`. Código en `src/module/` y `src/utils/`;
plantillas en `src/templates/`; estilos en `src/scss/`; idiomas en `src/lang/{es,en,fr}.json`;
datos del sistema en `src/template.json`; compendios fuente (JSON) en `src/packs/`.

Hay un único tipo de actor (`character`) y no hay clases `DataModel`: los datos se declaran en
`src/template.json` y en `INITIAL_ACTOR_DATA` (`src/module/actor/constants.js`). Los nodos
tipados (`__type`) se inflan en cada preparación del actor y los cálculos derivados se
ordenan por dependencias (`effectFlow`).

Los items se dividen en externos (documentos `Item` embebidos) e internos (arrays dentro de
`actor.system`). Ambos se registran en `src/module/actor/utils/prepareItems/constants.js`.

La UI usa clases AppV1 (`FormApplication`, `ActorSheet` V1, `Dialog`) sobre Foundry v13.

## Mantenimiento

Reglas para añadir y actualizar docs: [update-docs.md](update-docs.md).
