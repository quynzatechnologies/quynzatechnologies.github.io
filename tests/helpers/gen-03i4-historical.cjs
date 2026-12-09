// Construye únicamente los cambios autorizados sobre cada referencia histórica.
const assert = require('node:assert/strict');

function replaceOnce(source, oldValue, newValue, label) {
  assert.equal(source.split(oldValue).length - 1, 1, label);
  return source.replace(oldValue, newValue);
}

function withAuthorizedChanges(path, source) {
  if (path === 'js/load_html_created.js') {
    const oldBlock = `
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
    }`;
    return replaceOnce(source, oldBlock, '', path + ': retirada del control de registro');
  }
  if (path === 'js/auth_session.js') {
    const shared = '    function withSharedSession(role, operation) { path(role); return coordinate(role, "shared", operation); }';
    source = replaceOnce(source, shared, shared + '\n    function withExclusiveSession(role, operation) { path(role); return coordinate(role, "exclusive", operation); }', path + ': bloqueo');
    const exported = '    window.QuynzaSession = { login, getSession, logout, identity, isBlocked, block, invalidate, generation, withSharedSession };';
    return replaceOnce(source, exported, '    window.QuynzaSession = { login, getSession, logout, identity, isBlocked, block, invalidate, generation, withSharedSession, withExclusiveSession };', path + ': exportación');
  }
  if (path === 'js/api_client.js') {
    const oldBlock = '                    if (typeof value === "string" && /^\\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 900)\n                        retryAfter = Number(value);';
    const newBlock = `                    if (options.retryAfterMode === "activation" && typeof value === "string") {
                        if (/^\\d+$/.test(value)) {
                            const seconds = Number(value);
                            // Un intervalo enorme se conserva como espera máxima representable.
                            retryAfter = Number.isSafeInteger(seconds) ? seconds : Math.floor(Number.MAX_SAFE_INTEGER / 1000);
                        } else if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \\d{2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \\d{4} \\d{2}:\\d{2}:\\d{2} GMT$/.test(value)) {
                            const date = Date.parse(value);
                            if (Number.isFinite(date)) retryAfter = Math.max(0, Math.ceil((date - Date.now()) / 1000));
                        }
                    } else if (typeof value === "string" && /^\\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 900)
                        retryAfter = Number(value);`;
    return replaceOnce(source, oldBlock, newBlock, path + ': Retry-After');
  }
  return require('./gen-04c-historical.cjs')(path, source);
}

module.exports = { withAuthorizedChanges };
