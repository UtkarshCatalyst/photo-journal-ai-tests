// Reads saved evaluation results, by name or by file.
const fs = require('fs');
const path = require('path');
const { ROOT } = require('../app/data');

function load(name) {
  const file = path.join(ROOT, 'results', `${path.basename(name, '.json')}.json`);
  if (!fs.existsSync(file)) throw new Error(`There are no results called "${name}" in the results folder.`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

module.exports = { load };
