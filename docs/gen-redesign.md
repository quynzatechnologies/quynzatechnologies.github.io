# Fundamentos del rediseño Quynza

## Identidad

La paleta corporativa usa verde `#BFD730`, cian `#5DC8DA` y rojo `#EF3F45`; se complementa con blanco `#FFFFFF`, gris claro `#F4F7F8`, grafito `#30343B` y petróleo oscuro `#142F36`. Alternar superficies blancas, neutras, corporativas y oscuras para crear ritmo sin saturar. El verde y el cian pueden ocupar secciones o bloques representativos; sus variantes suaves sirven como fondos secundarios. Reservar el rojo para franjas y detalles gráficos. Usar texto oscuro sobre fondos claros o corporativos y texto claro sobre fondos oscuros; verificar el contraste de textos, controles y estados de foco en cada combinación. Montserrat define títulos y Lato el texto general. Las fuentes se solicitan a Google Fonts desde `tokens.css`, con alternativas sans-serif si no están disponibles. Los logotipos existentes se usan sin recolorear ni alterar su proporción.

## Arquitectura CSS

En `src/frontend/css/`, cargar en este orden: `core/tokens.css` (variables y fuentes), `core/base.css` (base, tipografía, contenedor y foco), `components/buttons.css`, `components/cards.css` y, cuando corresponda, una hoja de `pages/`. Los componentes no dependen de Bootstrap ni de JavaScript. Los CSS heredados siguen disponibles para las páginas actuales.

## Organización objetivo y migración

Mantener recursos compartidos en `css/core/` y `css/components/`, estilos particulares en `css/pages/`, imágenes en `img/` y documentos por ruta en el frontend existente. Migrar una página o sección a la vez, validar diseño adaptable, contraste y teclado, y comprobar sus flujos antes de retirar sus dependencias heredadas. Evitar cargar simultáneamente bases incompatibles sin revisar la cascada. No retirar hojas anteriores hasta que sus consumidores se hayan migrado.

Reutilizar los servicios funcionales existentes de `js/`, incluidos cliente API, sesión, guardas, contacto y progreso, y los scripts de cursos y administración cuando corresponda; preservar sus contratos, orden de carga y selectores necesarios. La presentación nueva no cambia autenticación, API ni comportamiento del servidor. Véase [arquitectura](architecture.md) y la documentación de cada flujo antes de migrarlo.

## Previsualización temporal

`src/frontend/_preview/index.html` es una página independiente de evaluación, sin enlaces desde el sitio público y con `noindex, nofollow`. Servir `src/frontend` localmente y abrir `http://localhost:8000/_preview/`, por ejemplo con `npx http-server src/frontend -p 8000` si esa herramienta está instalada. Sus enlaces apuntan a páginas existentes; las muestras de botones no realizan acciones. `noindex` no restringe el acceso y el flujo actual empaqueta todo `src/frontend`: **eliminar `_preview/` antes del lanzamiento definitivo**. Revisar también si `css/pages/design-preview.css` sigue siendo necesario y retirarlo junto con la previsualización cuando deje de utilizarse.
