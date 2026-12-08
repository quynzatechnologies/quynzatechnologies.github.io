// Los fragmentos son independientes y solo se solicitan si existe su contenedor.
(function () {
  if (window.__quynzaSharedComponentsStarted) return;
  window.__quynzaSharedComponentsStarted = true;

  const components = [
    { id: 'header-nav-main-container', url: '/html/nav_header_main.html', navigation: true },
    { id: 'footer-main-container', url: '/html/footer_main.html' },
    { id: 'footer-copyright-container', url: '/html/footer_copyright.html' },
    { id: 'header-comm-container', url: '/html/header_comm.html' }
  ];

  function navigationFallback(container) {
    // Enlaces locales fijos: no se incorpora contenido de la respuesta fallida.
    container.innerHTML = '<nav aria-label="Navegación principal" class="container">' +
      '<p>No se pudo cargar la navegación. <a href="/">Inicio</a> · ' +
      '<a href="/products/">Productos</a> · <a href="/servicios/">Servicios</a> · <a href="/cursos/">Cursos</a> · ' +
      '<a href="/quehacemos/">¿Qué hacemos?</a> · <a href="/quienessomos/">¿Quiénes somos?</a> · ' +
      '<a href="/contact/">Contacto</a> · <a href="/portal-academico/">Portal académico</a></p></nav>';
  }

  // Mejora progresiva: los detalles nativos funcionan sin esta función.
  function initializeNavigation(container) {
    const nav = container.querySelector('.q-nav');
    if (!nav) return;
    const groups = Array.from(nav.querySelectorAll('.q-nav__group'));
    const desktop = window.matchMedia && window.matchMedia('(min-width: 1200px)');
    const closeOthers = function (except) {
      groups.forEach(function (group) {
        const details = group.querySelector('details');
        if (details !== except) {
          const dropdown = details.querySelector('.q-nav__dropdown');
          if (dropdown.contains(document.activeElement)) details.querySelector('summary').focus();
          details.open = false;
          details.querySelector('summary').setAttribute('aria-expanded', 'false');
        }
      });
    };
    nav.querySelectorAll('details').forEach(function (item) {
      const summary = item.querySelector('summary');
      const isGroup = item.parentElement.classList.contains('q-nav__group');
      const sync = function () {
        if (isGroup && item.open) closeOthers(item);
        summary.setAttribute('aria-expanded', String(item.open));
      };
      item.addEventListener('toggle', sync);
      if (isGroup) item.open = false;
      sync();
      item.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && item.open && (isGroup || !desktop || !desktop.matches)) {
          event.preventDefault(); event.stopPropagation(); item.open = false; sync(); summary.focus();
        }
      });
    });
    groups.forEach(function (group) {
      const item = group.querySelector('details');
      const summary = item.querySelector('summary');
      const canHover = function () { return window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches; };
      group.addEventListener('pointerenter', function (event) {
        if (event.pointerType !== 'mouse' || !canHover()) return;
        closeOthers(item); item.open = true; summary.setAttribute('aria-expanded', 'true');
      });
      group.addEventListener('pointerleave', function (event) {
        if (event.pointerType !== 'mouse' || !canHover() || group.contains(document.activeElement)) return;
        item.open = false; summary.setAttribute('aria-expanded', 'false');
      });
      group.addEventListener('focusout', function (event) {
        if (!group.contains(event.relatedTarget) && !(canHover() && group.matches(':hover'))) {
          item.open = false; summary.setAttribute('aria-expanded', 'false');
        }
      });
    });
    const menu = nav.querySelector('.q-nav__menu');
    if (desktop && menu) {
      const keepDesktopMenuOpen = function () {
        if (desktop.matches) {
          menu.open = true;
          menu.querySelector('summary').setAttribute('aria-expanded', 'true');
        }
      };
      if (desktop.addEventListener) desktop.addEventListener('change', keepDesktopMenuOpen);
      keepDesktopMenuOpen();
    }
    document.addEventListener('click', function (event) {
      if (!nav.contains(event.target)) closeOthers(null);
    });
    const normalize = function (path) { return path.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/'; };
    nav.classList.add('q-nav--enhanced');
    const current = normalize(window.location.pathname);
    nav.querySelectorAll('a').forEach(function (link) {
      if (normalize(link.pathname) === current && !link.classList.contains('q-nav__brand')) link.setAttribute('aria-current', 'page');
    });
  }

  async function loadComponent(component, container) {
    let stage = 'red';
    try {
      const response = await fetch(component.url);
      stage = 'HTTP';
      if (!response.ok) throw new Error('HTTP');
      stage = 'lectura';
      const html = await response.text();
      stage = 'inserción';
      container.innerHTML = html;
      if (component.navigation) {
        try { initializeNavigation(container); }
        catch (navigationError) { console.error('No se pudo mejorar la navegación compartida.'); }
      }
    } catch (error) {
      // No incluir errores de red ni cuerpos de respuesta que puedan contener datos sensibles.
      console.error('No se pudo cargar el componente compartido ' + component.id + ' (' + stage + ').');
      if (component.navigation) {
        try { navigationFallback(container); }
        catch (fallbackError) { console.error('No se pudo mostrar la navegación alternativa.'); }
      }
    }
  }

  function initialize() {
    for (const component of components) {
      const container = document.getElementById(component.id);
      if (container) loadComponent(component, container);
    }

    // El control y el formulario de registro pertenecen al documento, no a un fragmento.
    if (document.getElementById('toggle-register')) {
      try {
        $('#toggle-register').click(function (event) {
          event.preventDefault();
          const panel = document.getElementById('register-form-container');
          const toggle = document.getElementById('toggle-register');
          if (panel && panel.contains(document.activeElement)) toggle.focus();
          const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (reduced) $('#register-form-container').slideToggle(0);
          else $('#register-form-container').slideToggle();
        });
      } catch (error) {
        console.error('No se pudo inicializar el control de registro.');
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
}());
