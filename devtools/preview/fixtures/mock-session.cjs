const { user, credentials } = require('./mock-scenarios.cjs');

// Estado en memoria del simulador; no se crean cookies ni sesiones reales.
function createMockSession(scenario) {
  let authenticated = !scenario.expired;
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
  return {
    isAuthenticated: () => authenticated,
    session: () => ({ role: 'student', user, courseIds: [...scenario.courseIds], expiresAt }),
    login(body) {
      if (!body || body.username !== credentials.username || body.password !== credentials.password) return null;
      authenticated = true;
      return { message: 'Login correcto', user, expiresAt };
    },
    logout() { authenticated = false; return { local: true, remoteRevoked: true }; }
  };
}
module.exports = { createMockSession };
