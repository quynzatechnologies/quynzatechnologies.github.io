# Pruebas y validaciones

El comportamiento descrito corresponde al código versionado; no acredita publicación ni validación contra servicios reales. El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia. Los resultados que siguen son históricos, con mocks y navegador simulado cuando se indica; no son validaciones de esta reorganización.

## INT-03.5A-R1.3B: cierre de pruebas administrativas

`node tests/int-03.5a-admin-auth.cjs` ejecuta P01–P48 y LOGIN_UNEXPECTED_200;
comprueba identificadores omitidos o duplicados y conserva los límites de tiempo.
Las pruebas usan DOM, red y coordinación simulados; no sustituyen la auditoría
final ni la validación en navegador real.

La cobertura existente de concurrencia se corresponde con estas propiedades:

- R01–R02: exclusión de login/login y login/logout del mismo rol; R03: independencia entre roles.
- R04, R06 y R08: exclusión entre cambios de identidad y consultas de sesión; R05: consultas compartidas simultáneas.
- R07: liberación tras errores; R09 y G09: bloqueo conservador sin Web Locks o almacenamiento.
- R10: invalidación de login anterior cuando se establece el bloqueo negativo.
- G01–G03: solicitudes administrativas compartidas, simultáneas y excluidas por cambios de identidad.
- G04–G07: generación por rol, invalidación, eventos de almacenamiento y descarte de respuestas tardías.
- G08: ocultación y recarga al regresar de bfcache; G10: semántica 401, 403 y 503.

Los enunciados originales C01–C12 no están en el repositorio, por lo que no es
posible asignarles números sin su texto. R01–R10 y G01–G10 prueban las propiedades
anteriores con simuladores cooperativos; no verifican el orden real de Set-Cookie,
el comportamiento entre navegadores o clientes externos, ni la entrega efectiva
de eventos y bloqueos entre pestañas reales. Las operaciones ya enviadas tampoco
se deshacen. Esas validaciones permanecen pendientes en navegador real.

## INT-03.6A: validación local y límites

Las regresiones automatizadas INT-03.5B.2, INT-03.5B.1, INT-03.5A, INT-03.5A-R1.2, INT-03.5A-R1.1, INT-03.4 e INT-02.3 pasaron; INT-02.3 incluye INT-02.1 e INT-02.2. La validación posterior en el commit `87198c0` aprobó en Edge IoT, Lógica y MicroPython con backend simulado.

Los fragmentos curriculares conservan comprobaciones históricas de `logueado-*`: los loaders las insertan mediante `innerHTML`, donde esos scripts no se ejecutan, pero pueden ejecutarse al abrir los archivos directamente. Los flags históricos no autorizan las páginas integradas; se conservan pruebas negativas. Los archivos estáticos no quedan protegidos de acceso directo por el guard visual.

Durante la activación controlada quedan por comprobar las cookies reales de `api.quynza.co`, CORS productivo, la revocación efectiva en Supabase, la coordinación real de `Set-Cookie` entre pestañas y la disponibilidad de las librerías CDN. Una prueba local de Edge con backend simulado no demuestra estas propiedades.
