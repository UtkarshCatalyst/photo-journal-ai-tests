// Runs one evaluation with the real models and saves every result with its marks.
//
//   npm run evaluate -- summary summary-v1
//   npm run evaluate -- summary summary-v1 my-run-name
process.env.MODELS ||= 'live';
const fs = require('fs');
const path = require('path');
const { ROOT } = require('../app/data');
const { passRate } = require('../judge/stats');
const suites = require('./suites');

async function main([suiteName, version, name = version]) {
  const suite = suites[suiteName];
  if (!suite || !version) throw new Error('Use: npm run evaluate -- question|summary|picture VERSION [NAME]');
  const rows = [];
  for (const one of suite.cases()) {
    for (let attempt = 1; attempt <= suite.tries; attempt += 1) {
      const result = await suite.run(version, one, attempt + Number(process.env.SEED_OFFSET || 0));
      const failed = Object.entries(result.marks).filter(([, mark]) => !mark.passed);
      rows.push({ case: one.id, try: attempt, passed: failed.length === 0, ...result });
      console.log(`${failed.length ? 'FAIL' : 'pass'}  ${one.id} #${attempt}  ${failed.map(([key, mark]) => `${key}: ${mark.why}`).join(' | ')}`);
    }
  }
  const file = path.join(ROOT, 'results', `${name}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ suite: suiteName, version, rows }, null, 1)}\n`);
  console.log(`\n${Math.round(passRate(rows) * 100)}% passed. Saved in results/${name}.json`);
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
