// Identidad, credenciales y derechos exclusivamente ficticios.
const user = Object.freeze({ id: 'preview-student-001', username: 'estudiante-demo' });
const credentials = Object.freeze({ username: 'estudiante-demo', password: 'demo-local' });
const products = Object.freeze({
  'QLT-010': Object.freeze(['logica']),
  'QMT-020': Object.freeze(['micropython', 'iot'])
});
const activationCodes = Object.freeze({ QZDEMA2345: 'QLT-010', QZDEMB2345: 'QMT-020', QZDEMC2345: 'QMT-020' });
const scenarios = Object.freeze({
  'admin-local': { courseIds: [], signedOut: true, admin: true },
  'micropython-iot': { courseIds: ['micropython', 'iot'] },
  'logica': { courseIds: ['logica'] },
  'tres-cursos': { courseIds: ['logica', 'micropython', 'iot'] },
  'progreso-parcial': { courseIds: ['logica', 'micropython', 'iot'], partial: true },
  'sin-sesion': { courseIds: ['micropython', 'iot'], signedOut: true },
  'sin-cursos': { courseIds: [] },
  'activacion-limite': { courseIds: ['logica'], activation: 'rate-limit' },
  'activacion-incierta-con-derechos': { courseIds: ['logica'], activation: 'unconfirmed-granted' },
  'activacion-incierta-sin-cambios': { courseIds: ['logica'], activation: 'unconfirmed-no-change' },
  'backend-indisponible': { courseIds: [], unavailable: true },
  'sesion-expirada': { courseIds: ['logica', 'micropython', 'iot'], expired: true }
});
module.exports = { user, credentials, products, activationCodes, scenarios };
