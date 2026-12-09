const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const baseline = 'b9662dbcb6ea9d9f38d41080de4d581e0d23c23d';
const sharedRedesignBase = 'aab0890e8a5e1d99b561548ac8b7011335d27ed7';
const redesignedFragments = new Set(['html/header_comm.html', 'html/nav_header_main.html', 'html/footer_main.html', 'html/footer_copyright.html']);
// Estos dos índices fueron reemplazados por catálogos GEN-02.B-R3.B; las demás páginas siguen comparándose.
const redesignedIndexes = new Set(['products/index.html', 'servicios/index.html']);
const initialRenderCommit = '3bc46d4d54954e9eb42d300f545c6036dcb13dc3';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
const read = p => fs.readFileSync(path.join(root, p.startsWith('tests/') ? p : path.join('src', 'frontend', p)), 'utf8').replace(/\r\n/g, '\n');
// Conservar las comparaciones anteriores de las páginas reconstruidas en sus versiones previas.
const productDetails = new Set(['products/entrenadoresp32/index.html', 'products/entrenadorlogica/index.html', 'products/tractomula/index.html']);
const serviceDetails = new Set(['servicios/consultoria_ia/index.html', 'servicios/consultoria_robotica/index.html', 'servicios/sistemas_embebidos/index.html', 'servicios/impresion_3d/index.html', 'servicios/escaner_3d/index.html']);
const courseDetails = new Set(['products/curso_logica/index.html', 'products/curso_micropython/index.html', 'products/curso_iot/index.html', 'products/curso_ia/index.html']);
const institutionalPages = new Set(['quehacemos/index.html', 'quienessomos/index.html']);
const compatibilityPages = new Set(['iot', 'logica', 'micropython'].map(course => `products/curso_${course}/login.html`));
const academicCoursePages = new Set(['iot', 'logica', 'micropython'].map(course => `products/curso_${course}/contenido/index.html`));
const adminPages = new Set(['dashboard', 'login', 'courses', 'messages', 'stats'].map(name => `admin/${name}_admin.html`));
const comparison = p => {
  const commit = adminPages.has(p) ? '4fa789b342c2b50597c171c3bbaebb817c6654d1' : compatibilityPages.has(p) ? '9795d83' : academicCoursePages.has(p) ? 'e7b478e' : p === '404.html' ? 'ab85c70' : p === 'index.html' ? '0531971' : p === 'contact/index.html' ? 'dbe3473' : productDetails.has(p) ? '7f114a04bbdbcdb1648c1991457eb63993f58c18' : serviceDetails.has(p) ? '8777bfac492f8a69371292c459dd96cac149cdaf' : courseDetails.has(p) ? 'dc19855' : institutionalPages.has(p) ? '73a3f7c' : null;
  return commit ? git('show', `${commit}:src/frontend/${p}`).replace(/\r\n/g, '\n') : read(p);
};
const original = p => git('show', `${baseline}:${p}`).replace(/\r\n/g, '\n');
const files = git('ls-tree', '-r', '--name-only', baseline).trim().split('\n').filter(p => p.endsWith('.html'));
const loader = '/js/load_html_created.js';
const affected = files.filter(p => original(p).includes(loader));
const config = original('html/head_config.html');
const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1">';
const block = config.replace(/^<meta charset="utf-8">\n/, '').replace(viewport + '\n', '').trim();
const inserted = block.split('\n').map(line => line ? '    ' + line : '').join('\n') + '\n';
const scripts = s => [...s.matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi)].map(m => m[0]);
const head = s => (s.match(/<head\b[^>]*>[\s\S]*?<\/head\s*>/i) || [])[0] || '';
const links = s => [...s.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]);
function replaceOnce(s, current, previous, p) {
  assert.equal(s.split(current).length - 1, 1, p + ': diferencia autorizada única');
  return s.replace(current, previous);
}
function normalizeAccessibility(s, p) {
  const replace = (current, previous) => { s = replaceOnce(s, current, previous, p); };
  const labelInput = (id, text, input) => {
    assert.equal(s.split(`id="${id}"`).length - 1, 1, p + ': campo ' + id);
    replace(`<label class="sr-only" for="${id}">${text}</label>\n${input}`, input.trimStart());
  };
  if (p === 'html/nav_header_main.html') {
    labelInput('navbar-search', 'Buscar', '                    <input type="text" id="navbar-search" class="form-control" placeholder="Search">');
    replace('<input type="text" id="navbar-search" class="form-control" placeholder="Search">', '<input type="text" class="form-control" placeholder="Search">');
    replace('<button type="submit" class="btn btn-neutral" aria-label="Buscar"><i class="fas fa-search"></i></button>', '<button type="submit" class="btn btn-neutral"><i class="fas fa-search"></i></button>');
  } else if (p === 'admin/login_admin.html') {
    labelInput('admin-usuario', 'Usuario', '                                            <input placeholder="Usuario" type="text" id="admin-usuario"');
    labelInput('admin-contraseña', 'Contraseña', '                                            <input placeholder="Contraseña" type="password" id="admin-contraseña"');
    replace('<p id="admin-login-error" role="alert" style="color:red; margin-top:10px;"></p>', '<p id="admin-login-error" style="color:red; margin-top:10px;"></p>');
  } else if (p === 'admin/messages_admin.html') {
    for (const [id, text, control] of [
      ['search-input', 'Buscar:', '<input id="search-input"'],
      ['filter-subject', 'Motivo:', '<select id="filter-subject"'],
      ['filter-date-from', 'Fecha desde:', '<input id="filter-date-from"'],
      ['filter-date-to', 'Fecha hasta:', '<input id="filter-date-to"']
    ]) {
      assert.equal(s.split(`id="${id}"`).length - 1, 1, p + ': campo ' + id);
      replace(`<label for="${id}"><strong>${text}</strong></label>\n                                    ${control}`, `<label><strong>${text}</strong></label>\n                                    ${control}`);
    }
    replace('<button id="refresh-messages" type="button" onclick="cargarMensajes()">Actualizar mensajes</button>', '<button type="button" onclick="cargarMensajes()">Actualizar mensajes</button>');
  } else if (['iot', 'logica', 'micropython'].some(course => p === `products/curso_${course}/login.html`)) {
    for (const [id, text, type, indent] of [
      ['usuario', 'Usuario', 'text', 44], ['contraseña', 'Contraseña', 'password', 44],
      ['code', 'Código de activación', 'text', 48], ['new-usuario', 'Usuario', 'text', 48],
      ['new-contraseña', 'Contraseña', 'password', 48]
    ]) labelInput(id, text, ' '.repeat(indent) + `<input placeholder="${text}" type="${type}" id="${id}" name="${id}" required>`);
  }
  return s;
}
let fails = 0;
function test(id, label, fn) { try { fn(); console.log(`${id} OK ${label}`); } catch (e) { fails++; console.error(`${id} FAIL ${label}: ${e.message}`); } }
test('T01', 'inventario de documentos completos', () => {
  assert.equal(files.length, 279); assert.equal(affected.length, 33);
  for (const p of affected) assert.match(original(p), /<!doctype\s+html[\s\S]*<html\b[\s\S]*<head\b/i, p);
  const current = files.filter(p => fs.existsSync(path.join(root, 'src', 'frontend', p)) && read(p).includes(loader));
  assert.deepEqual(current, affected.filter(p => !compatibilityPages.has(p) && !adminPages.has(p)));
});
test('T02', 'UTF-8 temprano', () => { for (const p of affected) { const s = read(p); const m = /<meta\s+charset=["']UTF-8["']\s*\/?\s*>/i.exec(head(s)); assert.ok(m && s.indexOf(m[0]) + Buffer.byteLength(m[0]) <= 1024, p); } });
test('T03', 'viewport directo y único', () => { for (const p of affected) assert.equal(head(read(p)).split(viewport).length - 1, 1, p); });
test('T04', 'recursos esenciales directos', () => { for (const p of affected.filter(p => !redesignedIndexes.has(p))) for (const tag of links(config)) assert.ok(head(comparison(p)).includes(tag), p + ': ' + tag); });
test('T05', 'cascada original y estilos internos', () => { const expected = links(config); for (const p of affected.filter(p => !redesignedIndexes.has(p))) { const h = head(comparison(p)); assert.deepEqual(links(h), expected, p); const lastStyle = h.lastIndexOf('</style>'); assert.ok(lastStyle < h.indexOf(expected[0]), p); } });
test('T06', 'versiones, SRI, crossorigin y rutas originales', () => { for (const p of affected.filter(p => !redesignedIndexes.has(p))) assert.deepEqual(links(head(comparison(p))), links(config), p); });
test('T07', 'sin carga dinámica duplicada', () => { const s = read('js/load_html_created.js'); assert.doesNotMatch(s, /head_config\.html|fonts\.googleapis|fontawesome|bootstrap.*\.css|style\.(?:default|sections|navbar)/i); assert.ok(!fs.existsSync(path.join(root, 'src', 'frontend', 'html/head_config.html'))); });
test('T08', 'sin reconstrucción del head', () => assert.doesNotMatch(read('js/load_html_created.js'), /document\s*\.\s*head\s*\.\s*innerHTML/i));
test('T09', 'componentes compartidos conservados', () => { const s = read('js/load_html_created.js'); for (const name of ['nav_header_main', 'footer_main', 'footer_copyright', 'header_comm']) assert.ok(s.includes('/html/' + name + '.html'), name); for (const p of affected) for (const id of ['header-nav-main-container', 'footer-main-container', 'footer-copyright-container', 'header-comm-container']) assert.equal(read(p).includes(id), academicCoursePages.has(p) || compatibilityPages.has(p) || adminPages.has(p) ? false : original(p).includes(id), p + ': ' + id); });
test('T10', 'orden y atributos de scripts conservados en FE-ROB-01.A', () => { for (const p of affected) assert.deepEqual(scripts(git('show', `${initialRenderCommit}:${p}`).replace(/\r\n/g, '\n')), scripts(original(p)), p); });
test('T11', 'fragmentos y demás HTML sin cambios', () => { for (const p of files.filter(p => !affected.includes(p) && p !== 'html/head_config.html')) { assert.equal(git('show', `${initialRenderCommit}:${p}`).replace(/\r\n/g, '\n'), original(p), p + ': alcance histórico'); if (redesignedFragments.has(p)) { assert.equal(normalizeAccessibility(git('show', `${sharedRedesignBase}:src/frontend/${p}`).replace(/\r\n/g, '\n'), p), original(p), p + ': referencia historica'); } else { assert.equal(normalizeAccessibility(read(p), p), original(p), p); } } });
test('T12', 'rutas, contenido y resto del documento conservados', () => {
  const courses = ['iot', 'logica', 'micropython'];
  const coursePaths = new Map(courses.map(course => [`products/curso_${course}/contenido/index.html`, course]));
  for (const p of coursePaths.keys()) assert.ok(affected.includes(p), p);
  const registrationPaths = courses.map(course => `products/curso_${course}/login.html`);
  for (const p of registrationPaths) assert.ok(affected.includes(p), p);
  for (const p of affected.filter(p => !redesignedIndexes.has(p))) {
    let s = comparison(p);
    if (registrationPaths.includes(p)) {
      for (const [id, text, type, helpId, helpText] of [
        ['code', 'Código de activación', 'text', 'code-help', 'Introduce el código único de activación suministrado con tu producto, no el código identificador del equipo.'],
        ['new-contraseña', 'Contraseña', 'password', 'registration-password-help', 'Usa al menos 8 caracteres ASCII. La contraseña no debe superar los 72 bytes.']
      ]) {
        const input = `<input placeholder="${text}" type="${type}" id="${id}" name="${id}" required`;
        const help = `<span id="${helpId}" class="help-block">${helpText}</span>`;
        assert.equal(s.split(`id="${helpId}"`).length - 1, 1, p + ': ayuda ' + helpId);
        s = replaceOnce(s, `${input} aria-describedby="${helpId}">\n                                                ${help}`, `${input}>`, p);
      }
    }
    s = normalizeAccessibility(s, p);
    if (p === 'products/curso_micropython/contenido/index.html') {
      s = s.replace(/(<script src="https:\/\/(?:cdn\.jsdelivr\.net\/npm\/skulpt@1\.2\.0\/dist\/(?:skulpt\.min|skulpt-stdlib)\.js|cdnjs\.cloudflare\.com\/ajax\/libs\/ace\/1\.23\.4\/ace\.js)"[^>]*?) defer(><\/script>)/g, '$1$2');
    }
    assert.ok(s.includes(inserted), p);
    s = s.replace(inserted, '').replace('    ' + viewport + '\n', '');
    const course = coursePaths.get(p);
    if (course) {
      const oldButton = `<button id="toggle-sidebar-${course}">☰ Menú</button>`;
      const newButton = `<button type="button" id="toggle-sidebar-${course}" aria-label="Mostrar u ocultar menú académico" aria-controls="aside-nav-curso-${course}-container" aria-expanded="true">☰ Menú</button>`;
      assert.equal(original(p).split(oldButton).length - 1, 1, p + ': botón histórico');
      assert.equal(s.split(newButton).length - 1, 1, p + ': botón accesible');
      s = s.replace(newButton, oldButton);
    }
    if (p === 'products/curso_micropython/contenido/ejercicios.html') {
      s = replaceOnce(s, 'data-auth-login="/portal-academico/"', 'data-auth-login="/products/curso_micropython/login.html"', p);
      s = replaceOnce(s, '<a href="/portal-academico/">Ir a Mis cursos; cerrar sesión allí para cambiar de cuenta</a>', '<a href="/products/curso_micropython/login.html">Cambiar de cuenta</a>', p);
    }
    assert.equal(s, original(p), p);
  }
});
test('T13', 'garantías INT-09 conservadas en documentos', () => { const s = read('tests/int-09-dependencies.cjs'); for (const token of ["'T01'", "'T02'", "'T03'", "'T04'", "'T05'", "'T06'", "'T07'", "'T08'", "'T09'", "'T10'", "'T11'", "'T12'", "'T13'"]) assert.ok(s.includes(token), token); for (const p of affected) assert.ok(s.includes('"' + p + '"'), p); assert.ok(!s.includes('"html/head_config.html"')); });
console.log('Comprobaciones estáticas; no sustituyen la validación visual ni verifican bytes remotos.');
process.exitCode = fails ? 1 : 0;
