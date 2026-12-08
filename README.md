# Frontend de Quynza

Sitio corporativo y plataforma educativa estática de Quynza. El sitio está disponible en [quynza.co](https://quynza.co); el cierre operativo del 7 de diciembre de 2026 se detalla en la documentación.

## Capacidades principales

Presentación corporativa, contacto, registro, cursos, progreso académico y panel administrativo.

## Arquitectura

GitHub Pages sirve recursos estáticos; servicios JavaScript consumen la API del backend. La autorización efectiva corresponde al servidor. Véase [arquitectura](docs/architecture.md).

## Estructura

```text
src/frontend/         Raíz HTTP del sitio estático
  admin/              Panel administrativo
  html/               Componentes compartidos
  js/ css/ img/       Servicios, estilos y recursos gráficos
  contact/ products/  Contacto y productos
  quienessomos/       Información corporativa
  quehacemos/ servicios/ Secciones corporativas
tests/                Pruebas automatizadas
docs/                 Guías técnicas
```

## Entorno local y requisitos

Usar un navegador moderno, Python 3 para el comando local propuesto y un servidor HTTP local; las sesiones requieren un contexto seguro compatible con Web Locks, `localStorage` y `crypto.randomUUID`. Los archivos se mantienen en UTF-8. Consultar [dependencias](docs/dependencies.md).

## Ejecución en desarrollo

Desde la raíz del repositorio, ejecutar `python -m http.server 8000 --directory src/frontend` y abrir `http://localhost:8000`. La integración de sesión depende de orígenes, HTTPS y backend compatibles; usar un entorno aislado configurado para ello.

## Versionado y flujo Git

`develop` integra cambios; `main` es la rama principal. Revisar compatibilidad con backend y esquema antes de promover versiones. La publicación efectiva debe comprobarse independientemente.

## Pruebas

Consultar [pruebas y validaciones](docs/testing.md), incluidos los límites de mocks y comprobaciones de navegador.

## Despliegue

El sitio utiliza GitHub Pages. El workflow `.github/workflows/deploy-pages.yml` prepara `src/frontend/` como raíz del sitio: en `feature/gen-web-redesign` solo empaqueta el artefacto y en `main` también permite desplegarlo. La configuración productiva actual no se ha modificado.

Al finalizar la reconstrucción visual, registrar la fuente y rama/carpeta de publicación actuales, integrar el workflow y el sitio en `main` y seleccionar GitHub Actions como fuente en Settings > Pages. Ejecutar el workflow en `main` y comprobar el dominio, las rutas existentes y los recursos: al publicar el contenido de `src/frontend/` en la raíz se conservan sus rutas relativas y el archivo `CNAME`. La conservación efectiva de las URLs debe verificarse tras la transición.

Si surgen problemas, restaurar en Settings > Pages la fuente y rama/carpeta registradas y republicar una revisión estable compatible con esa ubicación; verificar de nuevo el dominio y las rutas. Para cambios posteriores de progreso, coordinar el esquema y el backend compatible; consultar [plataforma académica](docs/academic-platform.md) y el [runbook del backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/docs/operations-runbook.md).

## Documentación / cómo orientarse

- [Sesiones y acceso](docs/authentication.md).
- [Cursos, derechos y progreso](docs/academic-platform.md).
- [Administración](docs/administration.md) y [contacto](docs/contact.md).
- [Dependencias externas](docs/dependencies.md) y [pruebas](docs/testing.md).
- [Backend: autoridad de contratos y datos](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md).
