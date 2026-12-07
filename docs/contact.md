# Formulario de contacto

El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia.

## Comportamiento del formulario

El formulario envía `POST /contact` mediante `QuynzaAPI` a la URL centralizada, con JSON, `credentials: omit` y el plazo compartido de 12 segundos. Envía `name` (3–80), `email` ASCII convencional (máximo 254, parte local de hasta 64 y dominio de al menos dos etiquetas), `phone` opcional (7–20 caracteres y al menos siete dígitos), `company` opcional (máximo 80), `subject` (`soporte`, `cotizacion`, `capacitacion`, `cursos` u `otro`), `message` (10–2000), `privacyAccepted: true`, `source_page` interna de hasta 256 caracteres y `hp` vacío. Se comprueban controles, recorte y saltos de línea conforme al backend, y el JSON serializado en UTF-8 no debe superar 16 KiB. El backend sigue siendo la autoridad; las validaciones del navegador, el honeypot y los plazos locales no son defensas suficientes.

Solo `ok: true`, estado 200 y objeto con `success: true` confirman la recepción; esto no confirma entrega de correos. Se conservan los datos si no se confirma y se advierte del posible resultado incierto sin reintentos automáticos. Tras confirmar se espera localmente 30 segundos. En 429 se usa `Retry-After` entero entre 1 y 900 segundos, si está disponible; de otro modo se espera localmente 60 segundos. El limitador del backend es autoritativo. `localStorage` solo guarda la hora de recepción y es opcional. La opción `includeRetryAfter: true` agrega `retryAfter` al resultado de 429 únicamente si la cabecera es válida; los demás consumidores conservan el contrato anterior.

Pruebas focalizadas aisladas: `node --test tests/int-07b-contact.cjs` y `node --check` para los dos scripts y la prueba. Los mocks no hacen conexiones externas. El 7 de diciembre de 2026 se comprobó persistencia en Supabase, visualización administrativa, envío registrado en Resend y recepción de correo. La aceptación por el proveedor, por sí sola, no demuestra entrega; no hay evidencia individual de todos los escenarios de accesibilidad o concurrencia.
