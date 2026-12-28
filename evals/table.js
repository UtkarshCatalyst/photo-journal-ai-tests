// Shows saved runs side by side, with the share of results that passed each check.
//
//   npm run table -- summary-v1 summary-v2
const { load } = require('./results');
const { mean, passRate } = require('../judge/stats');

const percent = (value) => `${Math.round(value * 100)}%`;
const report = {};
for (const name of process.argv.slice(2)) {
  const { rows } = load(name);
  report[name] = { passed: percent(passRate(rows)) };
  for (const check of Object.keys(rows[0].marks)) report[name][check] = percent(mean(rows.map((row) => row.marks[check].passed)));
  for (const way of Object.keys(rows[0].compared || {})) report[name][`(${way} match)`] = percent(mean(rows.map((row) => row.compared[way])));
}
console.table(report);
