# GEN-04.D: gestión de cursos

El listado permite buscar por nombre o identificador y filtrar por estado. Nuevo curso prepara un currículo mínimo con inicio; el editor visual y el JSON avanzado comparten el borrador. Es posible pegar JSON o importar un archivo, validarlo y registrarlo. Un duplicado no se sobrescribe y un error conserva el borrador. La aplicación no crea aulas ni modifica Git.

Los cursos históricos sin metadato se consideran activos. Los nuevos son borradores. Las acciones publican un borrador, archivan un borrador o activo, y restauran un archivado como borrador. El archivado requiere confirmación y advierte del posible impacto sobre productos. El estado no se administra editando el JSON: el servidor conserva el estado previo al guardar o importar y verifica la versión también en las transiciones.

El derecho académico y la disponibilidad son conceptos distintos. El dashboard conserva el derecho e informa cuando el curso no está disponible; no ofrece entrada al aula en ese caso. El progreso histórico autorizado permanece consultable. Una activación de producto puede conceder un derecho sobre un curso temporalmente no disponible; el archivado no modifica asociaciones, códigos, derechos ni progreso.

Solo se prevén integraciones para `iot`, `logica` y `micropython`. Para incorporar electrónica se requieren rutas y recursos del aula, integración de navegación y dashboard, persistencia de progreso y sus autorizaciones, revisión de productos y activaciones, una incorporación explícita a la lista de integraciones del backend y validación coordinada de ambos repositorios. Crear el JSON en Supabase no realiza ninguno de estos pasos.

El simulador incluye cursos ficticios activos, borradores y archivados, duplicados y transición con versiones; `curso-no-disponible` representa un derecho concedido sin disponibilidad. Los escenarios `admin-curriculo-error-lectura` y `admin-curriculo-error-guardado` siguen disponibles. La vista de aula es una instantánea; los archivos HTML estáticos publicados directamente no están protegidos por este estado. Para la condición de carrera entre archivado y escritura de progreso véase la documentación técnica del backend.

## Mejora aplazada GEN-04.D.R2

Prevista después de GEN-04.G y GEN-04.H: simplificar el editor curricular, mejorar las etiquetas de disponibilidad, permitir expandir y contraer módulos, facilitar la navegación de currículos extensos y mejorar la jerarquía visual de controles y acciones. Este refinamiento todavía no está implementado.
