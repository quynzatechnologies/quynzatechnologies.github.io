# GEN-04.C: disponibilidad curricular

`enabled` es opcional y solo admite booleanos. Su ausencia equivale a `true`. Un nodo está disponible si él y todos sus antecesores están habilitados; cambiar el estado de un módulo no modifica los valores de sus descendientes. La estructura administrativa conserva todos los nodos y atributos. El contrato histórico sigue requiriendo `inicio`, identificadores únicos, títulos y archivos HTML relativos para cada nodo; `inicio` puede deshabilitarse sin eliminarse.

El editor visual y el JSON avanzado comparten el texto del borrador. El árbol solo se habilita si el JSON es válido. El archivo JSON importado modifica el borrador y requiere guardar explícitamente. Antes de abandonar o seleccionar otro curso se advierte si hay cambios. El guardado usa `updated_at` como precondición; un conflicto o respuesta incierta exige consultar nuevamente y conserva el borrador para revisión. Los clientes antiguos y la ruta histórica de carga no están obligados a enviar esa precondición.

Las aulas filtran una copia de la última estructura autoritativa antes de construir menú, selección y orden; el progreso cuenta IDs únicos disponibles con archivo y solo sus finalizaciones. El progreso histórico permanece en el servidor y reaparece al habilitar de nuevo. Si la última visita no está disponible se usa una alternativa válida determinística; sin lecciones se muestra un mensaje sin porcentaje. El dashboard aplica el mismo criterio. Los enlaces a archivos HTML publicados directamente no quedan protegidos por `enabled`.

La disponibilidad solo se verifica al consultar el backend. Si este falla no se utilizan ni la caché de sesión ni el JSON estático para presentar el aula: una copia anterior no demuestra el estado actual. La interfaz es una instantánea y no recibe invalidaciones durante una sesión abierta; una modificación posterior se refleja al recargar. El backend vuelve a consultar antes de cada escritura, pero la consulta y la transacción de progreso son operaciones separadas: una deshabilitación concurrente entre ambas puede permitir una escritura. Una garantía estricta requiere coordinación transaccional en el servidor de datos, fuera de esta intervención sin SQL.

Los indicadores históricos administrativos basados en vistas `vw_progreso_*` no filtran por disponibilidad y requieren adaptación en GEN-04.E; no son equivalentes a los indicadores académicos actuales.


## GEN-04.J.1

La revisión de estabilización y sus verificaciones pendientes se recogen en [el informe consolidado](gen-04j1-estabilizacion.md). La solución preparada no ha sido validada mediante SQL ni pruebas; las notas anteriores describen el estado previo.
