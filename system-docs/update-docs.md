# Reglas de actualización de la documentación

Alcance: cómo añadir, cambiar y retirar documentos en `system-docs/`. Aplica a agentes de IA y
a personas. Puntos de entrada: [README.md](README.md) (inicio de sesión) e
[index.md](index.md) (tabla de enrutado). Octubre 2026, Foundry v13, system `animabf` 2.2.3.

## Primer principio: los docs solo contienen lo que HAY

Documenta la forma actual del sistema, en términos positivos, y nada más:

- Sin secciones de "huecos conocidos", "trabajo pendiente", "TODO" ni "diferido". Lo que no
  está construido no está en el doc.
- Sin historia: nada de "cómo llegó el código a ser así", "antes X / ahora Y", "corregido",
  "resuelto", "solía". Un lector sin historial del repositorio no debe necesitar saber qué
  cambió.
- Sin describir ausencias: no digas lo que un sistema NO hace, ya no tiene o no registra.
  Describe solo el mecanismo actual.

Si un hecho no forma parte de cómo funciona el sistema ahora mismo, no va en un doc.
Única excepción: una nota de migración de versión/API que el lector necesite para no
confundirse (p. ej. "renombrado desde X en 2.2"). Es un hecho del presente, no una historia.

## Dónde van los pendientes

Los pendientes, bugs conocidos, deuda técnica e ideas viven en [`TODO.md`](../TODO.md) (raíz)
(archivo único, pensado para la IA), nunca en `system-docs/`. El formato de cada pendiente (incluido
el campo `GitHub:` que lo enlaza con una issue del Project) está en la sección "Cómo usar este
archivo" de `TODO.md`. La IA puede consultar esas issues con `gh` en solo lectura; las reglas
completas (y que escribir en GitHub requiere permiso explícito) están en la sección "Vínculo con
GitHub" de `TODO.md`. Al descubrir un fallo mientras trabajas:

- Si lo arreglas, no lo documentes aquí; la historia va en el mensaje de commit / PR.
- Si no lo arreglas, apúntalo en `TODO.md` con el formato del propio archivo, una sola vez.

## Dónde va la verificación

Los procedimientos para comprobar una feature (QA manual en Foundry, tests y comprobaciones de
repo) viven en [`qa/`](../qa/README.md) según las reglas de ese archivo. No se copian en
`system-docs/` ni en `TODO.md`; si una feature cambia, actualiza su `qa/` junto con su doc.

Las guías de instalación y flujo de trabajo para personas siguen en `docs/develop/`; no se
duplican aquí.

## Cuándo actualizar

- Has cambiado código o assets que un doc describe (clase renombrada, ruta movida, flujo
  distinto) -> corrige el doc en la misma sesión.
- Descubres que un doc es erróneo o está obsoleto -> corrígelo; si queda fuera de tu tarea,
  añade una única línea `NOTA:` en el doc señalando la discrepancia observada.
- Construyes un sistema nuevo -> añade un doc nuevo (ver ubicación abajo).
- Las aclaraciones pequeñas son siempre bienvenidas; no reescribas docs sanos por estilo.

## Ubicación y granularidad

- UN tema por documento. Los límites del tema deciden la división; el tamaño es secundario.
- Objetivo ~100 líneas. Si un doc crece más y existe un límite de subtema limpio, divídelo
  (mejor un doc pequeño nuevo que engordar uno existente).
- Un doc puede pasar de 100 líneas cuando dividirlo partiría un único tema: una tabla que va
  junta, un flujo leído de arriba abajo, un procedimiento cuyos pasos se necesitan juntos.
- Pasar de 100 líneas nunca autoriza relleno: cada línea es un hecho, un paso, un ancla
  exacta o un valor.
- Coloca el doc en la carpeta del área dueña del código:
  `Arquitectura/` (ciclo de arranque, hooks, ajustes),
  `Actor/` (datos del actor, typed nodes, effectFlow, hoja, importador),
  `Items/` (configuraciones de item y tipos),
  `Interfaz/` (Handlebars, diálogos, SCSS, i18n),
  `Combate/` (flujos de ataque/defensa, escudos, masas),
  `Rolls/` (clases de tirada),
  `Efectos/` (ActiveEffects y efectos externos aplicados),
  `Migraciones/` (migraciones de datos),
  `Compendios/` (packs),
  `Macros/` (macros de sistema y de combate),
  `Herramientas/` (build, release, tests, depuración).
- Área nueva con 3+ docs -> crea una subcarpeta y dale su sección en `index.md`.
- No documentes estado transitorio (ayudas de depuración temporales, experimentos, listas
  de TODO) ni cosas trivialmente derivables de un único archivo que el lector abriría igual.

## Estructura obligatoria por documento

1. `# Título` que nombre el sistema.
2. Párrafo de alcance (2-4 líneas): qué cubre, enlaces a docs hermanos para temas
   adyacentes y un sello: mes año, versión de Foundry y del system (p. ej. "Octubre 2026,
   Foundry v13, system animabf 2.2.3"). Refresca el sello en revisiones sustanciales.
3. Cuerpo: secciones densas; tablas para hechos enumerables (clases, rutas, claves) con
   nombres y rutas exactos; prosa corta solo donde haga falta explicar relaciones.

## Reglas de estilo (optimizadas para IA)

- Anclas exactas antes que prosa: nombres de clase, rutas (`src/module/...`), claves de
  ajustes, campos serializados, literalmente y verificados contra el código, no de memoria.
- Texto en español con UTF-8 (tildes y eñes permitidas). Sin comillas tipográficas, sin
  rayas largas y sin flechas salvo `->`.
- Sin tono de marketing, sin relleno, sin primera persona. Hechos y ubicaciones.
- Enlaza docs relacionados con rutas relativas en vez de duplicar contenido. Cada hecho
  vive en un único doc.
- Señala inconsistencias conocidas con `NOTA:` en lugar de elegir bando en silencio.
- Sin bugs ni trabajo pasado (ver primer principio). Nunca describas ausencias.

## Mantener los puntos de entrada sincronizados

- Todo doc añadido, renombrado o eliminado DEBE actualizar su línea en `index.md`
  (formato: enlace | "léelo cuando necesites ..."). Una línea por entrada: el índice
  enruta, no enseña.
- `README.md` se mantiene corto (se carga cada sesión): tócalo solo si se añade o elimina
  una carpeta de área o cambian las reglas de uso.
- `CLAUDE.md` (raíz) apunta a `system-docs/README.md`; actualízalo solo si cambian los nombres
  de los puntos de entrada.

## Excepción: `KnownIssues/`

Si algún día se crea `system-docs/KnownIssues/`, registrará bugs importantes ya diagnosticados:
un doc por incidencia con síntoma, causa, conclusiones y arreglo aplicado. Ahí no rigen las
reglas de "sin historia" ni "sin bugs". Cada registro es breve (causa y arreglo simplificados,
sin diario de investigación). Siguen vigentes estructura, anclas y entrada en el índice.

## Retirar docs

Elimina los docs de sistemas eliminados; no dejes lápidas. Quita su línea del índice. Si un
sistema fue reemplazado, el doc del reemplazo lleva una línea "reemplaza a X (eliminado
<fecha>)".
