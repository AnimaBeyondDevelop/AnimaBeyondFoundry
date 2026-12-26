# Items de efecto y tope de copias: comprobaciones automáticas

```bash
npm run test:run -- src/module/effects/effectStacks.test.js
```

| Archivo | Qué comprueba |
|---|---|
| `effectStacks.test.js` | `readEffectStackConfig`, identidad por `stackKey` o nombre, cada item `effect`/`externalEffect` es una copia, `resolveStackOverflow` (skip / replaceOldest / keepHighest, `maxStacks: 0`) |
