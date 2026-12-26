# Copiar ruta: comprobaciones automáticas

```bash
npm run test:run -- src/module/actor/utils/copyDataPath.test.js
```

| Archivo | Qué comprueba |
|---|---|
| `copyDataPath.test.js` | `final.value` del objeto, hoja de un campo concreto, `final` numérico, ruta ausente, item embebido (`system.dynamic`), índice de item interno, control editable oculto, clase `disabled`, `disabled` de permiso frente al del editor, `data-path` de un input deshabilitado, etiqueta de un grupo que no es nodo tipado |
