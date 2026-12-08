// Identidad, credenciales y derechos exclusivamente ficticios.
const user = Object.freeze({ id: 'preview-student-001', username: 'estudiante-demo' });
const credentials = Object.freeze({ username: 'estudiante-demo', password: 'demo-local' });
const scenarios = Object.freeze({
  'micropython-iot': { courseIds: ['micropython', 'iot'] },
  'logica': { courseIds: ['logica'] },
  'tres-cursos': { courseIds: ['logica', 'micropython', 'iot'] },
  'progreso-parcial': { courseIds: ['logica', 'micropython', 'iot'], partial: true },
  'sin-cursos': { courseIds: [] },
  'backend-indisponible': { courseIds: [], unavailable: true },
  'sesion-expirada': { courseIds: ['logica', 'micropython', 'iot'], expired: true }
});
module.exports = { user, credentials, scenarios };
