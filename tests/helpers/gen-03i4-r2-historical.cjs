// GEN-03.I.4.R2: referencia explícita anterior a la retirada.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const repo = path.resolve(__dirname, '../..');
module.exports = file => execFileSync('git', ['show', `9795d83:src/frontend/${file}`], { cwd: repo, encoding: 'utf8' });
