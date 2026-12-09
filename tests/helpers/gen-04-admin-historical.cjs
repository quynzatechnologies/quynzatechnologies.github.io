// Cambios autorizados GEN-04.C/D/F respecto a la referencia administrativa fija.
// Cada hunk debe coincidir una sola vez y la comparación posterior es íntegra.
const assert = require('node:assert/strict');
const { patch } = require('./gen-04-admin-authorized.json');

module.exports = function withGen04Admin(file, original) {
  const section = patch.split(/^diff --git /m).slice(1)
    .find(s => s.startsWith(`a/${file} b/${file}\n`));
  if (!section) return original;
  let result = original;
  const hunks = section.split(/^@@ [^\n]+ @@[^\n]*\n/m).slice(1);
  assert.ok(hunks.length, file);
  for (const hunk of hunks) {
    let oldText = '', newText = '';
    for (const line of hunk.split('\n')) {
      if (!line || line[0] === '\\') continue;
      if (line[0] === ' ' || line[0] === '-') oldText += line.slice(1) + '\n';
      if (line[0] === ' ' || line[0] === '+') newText += line.slice(1) + '\n';
    }
    assert.ok(oldText, file);
    assert.equal(result.split(oldText).length - 1, 1, file + ': bloque autorizado');
    result = result.replace(oldText, newText);
  }
  return result;
};
