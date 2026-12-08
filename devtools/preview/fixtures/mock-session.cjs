const { user, credentials, products, activationCodes } = require('./mock-scenarios.cjs');
const { TextEncoder } = require('node:util');

const encoder = new TextEncoder();
const validText = (value, min, max) => typeof value === 'string' && value.trim() !== '' &&
  !/[\u0000-\u001f\u007f]/.test(value) && encoder.encode(value).length >= min && encoder.encode(value).length <= max;

// Estado en memoria del simulador; no se crean cookies ni sesiones reales.
function createMockSession(scenario) {
  const accounts = new Map([[credentials.username, { user, password: credentials.password, courseIds: [...scenario.courseIds] }]]);
  const codes = new Map(Object.entries(activationCodes));
  let current = scenario.expired || scenario.signedOut ? null : accounts.get(credentials.username);
  let nextId = 1;
  let expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
  return {
    isAuthenticated: () => current !== null,
    identity: () => current,
    session: () => ({ role: 'student', user: current.user, courseIds: [...current.courseIds], expiresAt }),
    register(body) {
      const { code, username, password, course_id: courseId } = body || {};
      const productCourses = products[codes.get(code)];
      if (!validText(code, 1, 256) || !validText(username, 1, 128) || !validText(password, 8, 72) ||
          !productCourses || !productCourses.includes(courseId))
        return { status: 400, data: { error: 'Datos inválidos' } };
      if (accounts.has(username)) return { status: 409, data: { error: 'Usuario ya existe' } };
      const account = { user: { id: `preview-student-${String(nextId++).padStart(3, '0')}-new`, username },
        password, courseIds: [...productCourses] };
      accounts.set(username, account);
      codes.delete(code);
      return { status: 200, data: { message: 'Usuario registrado con éxito' } };
    },
    login(body) {
      const account = body && accounts.get(body.username);
      if (!account || body.password !== account.password) return null;
      current = account;
      expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
      return { message: 'Login correcto', user: current.user, expiresAt };
    },
    logout() { current = null; return { local: true, remoteRevoked: true }; }
  };
}
module.exports = { createMockSession };
