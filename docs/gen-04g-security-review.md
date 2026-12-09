# GEN-04.G: revisión preliminar de seguridad

Esta nota recoge el análisis previo; no acredita que la gestión de estudiantes esté implementada.

La creación de sesiones y la validación de identidad actuales son consultas separadas. Comprobar únicamente un indicador de cuenta antes de insertar una sesión deja una carrera con la deshabilitación: la inserción puede terminar después de revocar las sesiones existentes. La creación de sesiones académicas y el cambio de estado necesitan serializarse en la misma fila de usuario; la deshabilitación debe cambiar el estado y revocar sesiones en la misma transacción. Rehabilitar no debe restaurar las sesiones revocadas.

El guard central recupera la cuenta en cada solicitud, pero una operación que ya superó esa comprobación puede continuar después de una deshabilitación. Las escrituras de progreso y activación necesitan comprobar el estado bajo un bloqueo compatible con el cambio de estado dentro de la transacción de escritura. Las lecturas ya autorizadas pueden terminar; la deshabilitación no puede retirar información ya entregada. Debe documentarse el punto de corte exacto tras diseñar y validar las transacciones.

La estructura histórica de `users` y los privilegios de las funciones deben verificarse en un entorno aislado antes de aplicar cualquier migración. La migración de activaciones adicionales GEN-03.I.1 ya fue aplicada en producción y sus permisos efectivos fueron verificados durante el cierre de GEN-03. La migración GEN-04.G continúa pendiente de aplicación y validación. Los recursos HTML estáticos publicados directamente son públicos; el control de cuenta protege las operaciones del backend, no archivos ya descargados.


## GEN-04.J.1

La revisión de estabilización y sus verificaciones pendientes se recogen en [el informe consolidado](gen-04j1-estabilizacion.md). La solución preparada no ha sido validada mediante SQL ni pruebas; las notas anteriores describen el estado previo.
