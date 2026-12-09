# GEN-04.D: gestión de cursos

El listado permite buscar por nombre o identificador y filtrar por estado. Nuevo curso prepara un currículo mínimo con inicio; el editor visual y el JSON avanzado comparten el borrador. Es posible pegar JSON o importar un archivo, validarlo y registrarlo. Un duplicado no se sobrescribe y un error conserva el borrador. La aplicación no crea aulas ni modifica Git.

Los cursos históricos sin metadato se consideran activos. Los nuevos son borradores. Las acciones publican un borrador, archivan un borrador o activo, y restauran un archivado como borrador. El archivado requiere confirmación y advierte del posible impacto sobre productos. El estado no se administra editando el JSON: el servidor conserva el estado previo al guardar o importar y verifica la versión también en las transiciones.

El derecho académico y la disponibilidad son conceptos distintos. El dashboard conserva el derecho e informa cuando el curso no está disponible; no ofrece entrada al aula en ese caso. El progreso histórico autorizado permanece consultable. Una activación de producto puede conceder un derecho sobre un curso temporalmente no disponible; el archivado no modifica asociaciones, códigos, derechos ni progreso.

Solo se prevén integraciones para `iot`, `logica` y `micropython`. Para incorporar electrónica se requieren rutas y recursos del aula, integración de navegación y dashboard, persistencia de progreso y sus autorizaciones, revisión de productos y activaciones, una incorporación explícita a la lista de integraciones del backend y validación coordinada de ambos repositorios. Crear el JSON en Supabase no realiza ninguno de estos pasos.

El simulador incluye cursos ficticios activos, borradores y archivados, duplicados y transición con versiones; `curso-no-disponible` representa un derecho concedido sin disponibilidad. Los escenarios `admin-curriculo-error-lectura` y `admin-curriculo-error-guardado` siguen disponibles. La vista de aula es una instantánea; los archivos HTML estáticos publicados directamente no están protegidos por este estado. Para la condición de carrera entre archivado y escritura de progreso véase la documentación técnica del backend.

## GEN-04.D.R2: editor curricular

El catálogo y el editor son vistas separadas. El explorador permite buscar por título o identificador sin cambiar el orden, expandir ramas y seleccionar elementos para editar título, archivo y habilitación propia. Como el esquema solo define nodos anidados y no un tipo formal para cada nivel, la interfaz presenta módulos, secciones y elementos según su estructura, sin imponer niveles nuevos. La búsqueda muestra las ramas necesarias para encontrar coincidencias; al limpiarla se recupera la expansión anterior.

Se pueden agregar elementos en la raíz o dentro de otro nodo, y reordenarlos entre hermanos. La eliminación del borrador requiere confirmación y no permite retirar `inicio`. Los identificadores existentes no son editables visualmente; el JSON avanzado advierte sobre cambios o eliminaciones de identificadores antes de guardar. Eliminar una rama retira también sus descendientes y propiedades del borrador, mientras deshabilitarla conserva su contenido y la configuración individual de sus descendientes. Ambas operaciones conservan el historial académico, aunque eliminar o cambiar identificadores puede desvincularlo de la estructura actual.

Los campos contextuales se validan y se aplican al borrador explícitamente. Los campos aún sin aplicar requieren confirmación antes de abandonarlos. El texto JSON sigue siendo el único borrador curricular: un JSON inválido permanece disponible para corregirlo, y la importación válida requiere confirmar el reemplazo completo. No hay guardado automático. Ante conflicto o respuesta incierta, «Consultar versión actual conservando el borrador» muestra la versión del servidor y exige una confirmación adicional antes de guardar con su nueva precondición. Las verificaciones de recursos y las restricciones de publicación, archivado y restauración siguen vigentes.


## GEN-04.J.1

La revisión de estabilización y sus verificaciones pendientes se recogen en [el informe consolidado](gen-04j1-estabilizacion.md). La solución preparada no ha sido validada mediante SQL ni pruebas; las notas anteriores describen el estado previo.
