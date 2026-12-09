// Aplicar únicamente el diff autorizado de GEN-04.C a una referencia fija.
// Cada bloque incluye contexto y debe coincidir exactamente una vez.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const patch = JSON.parse(fs.readFileSync(path.join(__dirname, 'gen-04c-authorized.json'), 'utf8')).join('\n');

module.exports = function withGen04c(file, original) {
  const target = 'src/frontend/' + file;
  const sections = patch.split(/^diff --git /m).slice(1);
  const section = sections.find(s => s.startsWith(`a/${target} b/${target}\n`));
  if (!section) return original;
  let result = original;
  const hunks = section.split(/^@@ [^\n]+ @@[^\n]*\n/m).slice(1);
  assert.ok(hunks.length, target);
  for (const hunk of hunks) {
    let oldText = '', newText = '';
    for (const line of hunk.split('\n')) {
      if (!line || line[0] === '\\') continue;
      if (line[0] === ' ' || line[0] === '-') oldText += line.slice(1) + '\n';
      if (line[0] === ' ' || line[0] === '+') newText += line.slice(1) + '\n';
    }
    assert.ok(oldText, target);
    assert.equal(result.split(oldText).length - 1, 1, target + ': bloque autorizado');
    result = result.replace(oldText, newText);
  }
  return result;
};
