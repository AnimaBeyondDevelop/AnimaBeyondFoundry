# Copiar ruta: QA manual en Foundry

Abre la ficha de un personaje con permiso de edición. El clic derecho es el menú contextual
del sistema.

## A. Característica

1. Clic derecho en la etiqueta de Agilidad. **Esperado:** el menú incluye "Copiar ruta".
   Al elegirla, el portapapeles queda `system.characteristics.primaries.agi.final.value` y
   aparece un aviso con esa ruta.
2. Clic derecho en la casilla de final (la deshabilitada). **Esperado:** la misma ruta.
3. Clic derecho en la casilla de base y en la de special. **Esperado:** el menú de editar
   y borrar sigue, sin "Copiar ruta".
4. Clic derecho en el modificador de Agilidad. **Esperado:** "Copiar ruta" copia
   `system.characteristics.primaries.agi.mod.value`.
5. Clic derecho en la etiqueta de Turno, de Presencia o de Tipo de movimiento.
   **Esperado:** "Copiar ruta" copia `system.characteristics.secondaries.initiative.final.value`,
   `system.general.presence.final.value` o
   `system.characteristics.secondaries.movementType.final.value`. La casilla de base o de
   special editable no muestra la opción. La base deshabilitada de Presencia copia
   `system.general.presence.base.value`.

## B. Arma y desglose de toda acción

1. En la ficha, clic derecho en la integridad, el nombre o la calidad de un arma, y en una
   armadura. **Esperado:** el menú de editar y borrar, sin "Copiar ruta".
2. Editar el arma y clic derecho en el daño base. **Esperado:** sin "Copiar ruta".
3. Clic derecho en el modificador a toda acción y abre el desglose. Clic derecho en el
   final de fatiga. **Esperado:** "Copiar ruta" copia
   `system.general.modifiers.allActionsPenalties.fatigue.final.value`. El total de todas
   las acciones copia `system.general.modifiers.allActions.final.value`. El special o el
   multiplicador de fatiga no muestran la opción.

## C. Grado de conjuro y editor de un nodo

1. En la hoja de un conjuro, clic derecho en un grado y abre Editar. Clic derecho en
   inteligencia requerida o en el daño del grado. **Esperado:** sin "Copiar ruta".
2. En la ficha, clic derecho en Agilidad → Editar. Clic derecho en Final. **Esperado:**
   "Copiar ruta" copia `system.characteristics.primaries.agi.final.value`. Clic derecho en
   Base. **Esperado:** sin la opción. Si "calcular la base con fórmula" está activo y Base
   queda deshabilitado, Base sí muestra la opción y copia
   `system.characteristics.primaries.agi.base.value`.

## D. Ficha sin permiso de edición

1. Abre la misma ficha con un usuario que no puede editarla. Clic derecho en la etiqueta
   de Agilidad. **Esperado:** un menú con solo "Copiar ruta" y la ruta del final. Clic
   derecho en la casilla de base. **Esperado:** no aparece "Copiar ruta".
