# Items de efecto y tope de copias: QA manual en Foundry

## A. Fieldset "Acumulación" en el panel del Active Effect

1. Abre un item `effect` (mundo o en un actor) o pulsa "Configurar efecto" en un tramo de efecto
   aplicado. **Esperado:** en Details, debajo de Status Conditions, aparece "Acumulación" con máximo
   de copias, política al tope y clave opcional.
2. Pon máximo 1, política "No aplicar el nuevo", guarda (Submit Changes). Reabre. **Esperado:** los
   valores siguen ahí.

## B. Aplicar el mismo efecto dos veces (flujo de efecto externo)

1. En un hechizo, configura el efecto embebido con máximo 1 y "No aplicar el nuevo". Aplícalo a un
   actor y vuelve a aplicarlo. **Esperado:** aviso y una sola copia de ese efecto (otro tramo con
   otro nombre no comparte el tope salvo que usen la misma clave).
2. Cambia a "Sustituir el más antiguo", máximo 1, aplica de nuevo. **Esperado:** desaparece la copia
   anterior y aparece la nueva.
3. Máximo 2 y "Quedarse con el de mayor margen de fallo": aplica con fallo bajo y luego con fallo
   mayor. **Esperado:** se sustituye la de menor margen. Un intento con margen menor no cambia nada.

## C. Soltar el mismo `effect` dos veces

1. Un `effect` de mundo/compendio con máximo 1 y "No aplicar el nuevo". Suéltalo en un actor y
   otra vez. **Esperado:** aviso y un solo item en la lista de efectos.
2. Con "Sustituir el más antiguo", el segundo drop reemplaza al primero.
