const { user, credentials, products, activationCodes } = require('./mock-scenarios.cjs');
const { TextEncoder } = require('node:util');

const encoder = new TextEncoder();
const validText = (value, min, max) => typeof value === 'string' && value.trim() !== '' &&
  !/[\u0000-\u001f\u007f]/.test(value) && encoder.encode(value).length >= min && encoder.encode(value).length <= max;

// Estado en memoria del simulador; no se crean cookies ni sesiones reales.
function createMockSession(scenario) {
  const demoUser = scenario.admin ? { id: '9007199254740993', username: user.username } : user;
  const accounts = new Map([[credentials.username, { user: demoUser, password: credentials.password, courseIds: [...scenario.courseIds], enabled: true }]]);
  const codes = new Map(Object.entries(activationCodes));
  let current = scenario.expired || scenario.signedOut ? null : accounts.get(credentials.username);
  let nextId = 1;
  let expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
  return {
    isAuthenticated: () => current !== null && Date.now() < Date.parse(expiresAt),
    identity: () => current,
    allAccounts: () => [...accounts.values()],
    addAccount(account) { accounts.set(account.user.username, account); },
    setEnabled(id, enabled) { const account = [...accounts.values()].find(a => a.user.id === id); if (!account) return false; account.enabled = enabled; if (!enabled && current === account) current = null; return true; },
    session: () => ({ role: 'student', user: current.user, courseIds: [...current.courseIds], expiresAt }),
    register(body) {
      const { code, username, password, course_id: courseId } = body || {};
      const productCourses = products[codes.get(code)];
      if (!validText(code, 1, 256) || !validText(username, 1, 128) || !validText(password, 8, 72) ||
          !productCourses || !productCourses.includes(courseId))
        return { status: 400, data: { error: 'Datos inválidos' } };
      if (accounts.has(username)) return { status: 409, data: { error: 'Usuario ya existe' } };
      const account = { user: { id: scenario.admin ? String(100 + nextId++) : `preview-student-${String(nextId++).padStart(3, '0')}-new`, username },
        password, courseIds: [...productCourses], enabled: true, registeredAt: new Date().toISOString() };
      accounts.set(username, account);
      codes.delete(code);
      return { status: 200, data: { message: 'Usuario registrado con éxito' } };
    },
    activate(code, outcome) {
      const productCourses = products[codes.get(code)];
      if (!productCourses) return { status: 400, data: { error: 'Código de activación inválido', code: 'INVALID_ACTIVATION_CODE' } };
      const missing = productCourses.filter(id => !current.courseIds.includes(id));
      if (!missing.length) return { status: 409, data: { error: 'La cuenta no recibe nuevos accesos', code: 'NO_NEW_ACCESS' } };
      if (outcome !== 'unconfirmed-no-change') {
        current.courseIds.push(...missing);
        codes.delete(code);
      }
      if (outcome === 'unconfirmed-granted' || outcome === 'unconfirmed-no-change')
        return { status: 503, data: { error: 'No se pudo confirmar la activación', code: 'ACTIVATION_UNCONFIRMED' } };
      return { status: 200, data: { status: 'activated', grantedCount: missing.length } };
    },
    login(body) {
      const account = body && accounts.get(body.username);
      if (!account || account.enabled === false || body.password !== account.password) return null;
      current = account;
      expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
      return { message: 'Login correcto', user: current.user, expiresAt };
    },
    logout() { current = null; return { local: true, remoteRevoked: true }; }
  };
}
module.exports = { createMockSession };
