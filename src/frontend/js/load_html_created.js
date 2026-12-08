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
      '<a href="/products/">Productos</a> · <a href="/servicios/">Servicios</a> · ' +
      '<a href="/quehacemos/">¿Qué hacemos?</a> · <a href="/quienessomos/">¿Quiénes somos?</a> · ' +
      '<a href="/contact/">Contacto</a></p></nav>';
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
