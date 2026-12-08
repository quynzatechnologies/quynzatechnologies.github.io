const { user, credentials, activationCodes } = require('./mock-scenarios.cjs');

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
      if (typeof code !== 'string' || !code.trim() || typeof username !== 'string' || !username.trim() ||
          typeof password !== 'string' || !password.trim() || Buffer.byteLength(password, 'utf8') < 8 ||
          Buffer.byteLength(password, 'utf8') > 72 || typeof courseId !== 'string' || codes.get(code) !== courseId)
        return { status: 400, data: { error: 'Datos inválidos' } };
      if (accounts.has(username)) return { status: 409, data: { error: 'Usuario ya existe' } };
      const account = { user: { id: `preview-student-${String(nextId++).padStart(3, '0')}-new`, username },
        password, courseIds: [courseId] };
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
