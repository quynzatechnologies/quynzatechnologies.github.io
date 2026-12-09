// Validación local, sin acceso a servicios ni persistencia externa.
function valid(data) {
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const path = value => typeof value === 'string' && /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.html$/i.test(value);
  if (!object(data) || !Array.isArray(data.estructura) || !data.estructura.some(node => object(node) && node.id === 'inicio')) return false;
  const ids = new Set(), stack = [...data.estructura];
  while (stack.length) {
    const node = stack.pop();
    if (!object(node) || !text(node.id) || !text(node.titulo) || !path(node.archivo) || ids.has(node.id) ||
      (Object.hasOwn(node, 'enabled') && typeof node.enabled !== 'boolean')) return false;
    ids.add(node.id);
    if (node.items !== undefined) { if (!Array.isArray(node.items)) return false; stack.push(...node.items); }
  }
  return true;
}
function availability(data, id) {
  const stack = data.estructura.map(node => ({node, enabled:true}));
  while (stack.length) {
    const {node, enabled} = stack.pop(), effective = enabled && node.enabled !== false;
    if (node.id === id) return effective ? 'enabled' : 'disabled';
    if (node.items) stack.push(...node.items.map(child => ({node:child, enabled:effective})));
  }
  return 'missing';
}
module.exports = { valid, availability };
