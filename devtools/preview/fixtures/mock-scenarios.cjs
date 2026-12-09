// Identidad, credenciales y derechos exclusivamente ficticios.
const user = Object.freeze({ id: 'preview-student-001', username: 'estudiante-demo' });
const credentials = Object.freeze({ username: 'estudiante-demo', password: 'demo-local' });
const products = Object.freeze({
  'QLT-010': Object.freeze(['logica']),
  'QMT-020': Object.freeze(['micropython', 'iot'])
});
const activationCodes = Object.freeze({ QZDEMA2345: 'QLT-010', QZDEMB2345: 'QMT-020', QZDEMC2345: 'QMT-020' });
const scenarios = Object.freeze({
  'admin-codigos-error': { courseIds: [], signedOut: true, admin: true, codeDatesError: true },
  'admin-codigos-conflicto': { courseIds: [], signedOut: true, admin: true, codeDatesConflict: true },
  'admin-local': { courseIds: [], signedOut: true, admin: true, availability: true },
  'admin-analitica-error': { courseIds: [], signedOut: true, admin: true, analyticsError: true },
  'admin-curriculo': { courseIds: [], signedOut: true, admin: true, availability: true },
  'admin-curriculo-error-lectura': { courseIds: [], signedOut: true, admin: true, courseReadError: true },
  'admin-curriculo-error-guardado': { courseIds: [], signedOut: true, admin: true, courseWriteError: true },
  'micropython-iot': { courseIds: ['micropython', 'iot'] },
  'logica': { courseIds: ['logica'] },
  'tres-cursos': { courseIds: ['logica', 'micropython', 'iot'] },
  'curso-no-disponible': { courseIds: ['logica'], partial: true, unavailableCourse: 'logica' },
  'progreso-parcial': { courseIds: ['logica', 'micropython', 'iot'], partial: true },
  'disponibilidad-curricular': { courseIds: ['logica', 'micropython', 'iot'], availability: true },
  'curriculo-error-lectura': { courseIds: ['logica'], courseReadError: true },
  'sin-sesion': { courseIds: ['micropython', 'iot'], signedOut: true },
  'sin-cursos': { courseIds: [] },
  'activacion-limite': { courseIds: ['logica'], activation: 'rate-limit' },
  'activacion-incierta-con-derechos': { courseIds: ['logica'], activation: 'unconfirmed-granted' },
  'activacion-incierta-sin-cambios': { courseIds: ['logica'], activation: 'unconfirmed-no-change' },
  'backend-indisponible': { courseIds: [], unavailable: true },
  'sesion-expirada': { courseIds: ['logica', 'micropython', 'iot'], expired: true }
});
module.exports = { user, credentials, products, activationCodes, scenarios };
