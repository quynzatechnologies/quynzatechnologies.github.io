const { user, credentials, products, activationCodes } = require('./mock-scenarios.cjs');
const { TextEncoder } = require('node:util');

const encoder = new TextEncoder();
const validText = (value, min, max) => typeof value === 'string' && value.trim() !== '' &&
  !/[\u0000-\u001f\u007f]/.test(value) && encoder.encode(value).length >= min && encoder.encode(value).length <= max;

// Estado en memoria del simulador; no se crean cookies ni sesiones reales.
function createMockSession(scenario) {
  const demoUser = scenario.admin ? { id: '9007199254740993', username: user.username } : user;
  const accounts = new Map([[credentials.username, { user: demoUser, password: credentials.password, courseIds: [...scenario.courseIds], enabled: true }]]);
  const codes = new Map(Object.entries(activationCodes).map(([code,product],i)=>[code,{id:String(9007199254740993n+BigInt(i)),code,product,equipment:'DEMO-'+(i+1),used:false,created_at:'2026-01-01T12:00:00.000Z',sold_at:i===0?'2026-01-02T00:00:00.000Z':null,used_at:null}]));
  if (scenario.admin) for (const [code,product,equipment,kind] of [['USADO-REGISTRO','QLT-010','DEMO-REGISTRO','registration'],['USADO-ACTIVACION','QMT-020','DEMO-ACTIVACION','activation']]) codes.set(code,{id:String(9007199254740993n+BigInt(codes.size)),code,product,equipment,used:true,created_at:'2026-01-01T12:00:00.000Z',sold_at:null,used_at:'2026-02-01T12:00:00.000Z',kind});
  let current = scenario.expired || scenario.signedOut ? null : accounts.get(credentials.username);
  let nextId = 1;
  let expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
  return {
    isAuthenticated: () => current !== null && Date.now() < Date.parse(expiresAt),
    identity: () => current,
    allAccounts: () => [...accounts.values()],
    allCodes: () => [...codes.values()],
    addCode(record) { if (codes.has(record.code)) return 'code_conflict'; if ([...codes.values()].some(x=>x.equipment===record.equipment)) return 'equipment_conflict'; codes.set(record.code,{...record,id:String(9007199254740993n+BigInt(codes.size)),used:false,created_at:new Date().toISOString(),used_at:null}); return 'created'; },
    addAccount(account) { accounts.set(account.user.username, account); },
    setEnabled(id, enabled) { const account = [...accounts.values()].find(a => a.user.id === id); if (!account) return false; account.enabled = enabled; if (!enabled && current === account) current = null; return true; },
    session: () => ({ role: 'student', user: current.user, courseIds: [...current.courseIds], expiresAt }),
    register(body) {
      const { code, username, password, course_id: courseId } = body || {};
      const productCourses = products[codes.get(code)?.used ? undefined : codes.get(code)?.product];
      if (!validText(code, 1, 256) || !validText(username, 1, 128) || !validText(password, 8, 72) ||
          !productCourses || !productCourses.includes(courseId))
        return { status: 400, data: { error: 'Datos inválidos' } };
      if (accounts.has(username)) return { status: 409, data: { error: 'Usuario ya existe' } };
      const account = { user: { id: scenario.admin ? String(100 + nextId++) : `preview-student-${String(nextId++).padStart(3, '0')}-new`, username },
        password, courseIds: [...productCourses], enabled: true, registeredAt: new Date().toISOString() };
      accounts.set(username, account);
      Object.assign(codes.get(code),{used:true,used_at:new Date().toISOString(),version:String(BigInt(codes.get(code).version||'0')+1n),kind:'registration'});
      return { status: 200, data: { message: 'Usuario registrado con éxito' } };
    },
    activate(code, outcome) {
      const productCourses = products[codes.get(code)?.used ? undefined : codes.get(code)?.product];
      if (!productCourses) return { status: 400, data: { error: 'Código de activación inválido', code: 'INVALID_ACTIVATION_CODE' } };
      const missing = productCourses.filter(id => !current.courseIds.includes(id));
      if (!missing.length) return { status: 409, data: { error: 'La cuenta no recibe nuevos accesos', code: 'NO_NEW_ACCESS' } };
      if (outcome !== 'unconfirmed-no-change') {
        current.courseIds.push(...missing);
        Object.assign(codes.get(code),{used:true,used_at:new Date().toISOString(),version:String(BigInt(codes.get(code).version||'0')+1n),kind:'activation'});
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
