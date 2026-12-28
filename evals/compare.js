// The quality gate: may the new version replace the old one? Ends with an error code when it may not.
//
//   npm run compare -- summary-v1 summary-v2
const { load } = require('./results');
const { gate, passRate } = require('../judge/stats');

const percent = (value) => `${Math.round(value * 100)}%`;
const points = (value) => `${value > 0 ? '+' : ''}${Math.round(value * 100)}`;

try {
  const [oldName, newName] = process.argv.slice(2);
  if (!newName) throw new Error('Use: npm run compare -- OLD NEW');
  const before = load(oldName);
  const after = load(newName);
  if (before.suite !== after.suite) throw new Error('These two runs are from different evaluations.');
  const result = gate(before.rows, after.rows);
  console.log(`${oldName}: ${percent(passRate(before.rows))} passed`);
  console.log(`${newName}: ${percent(passRate(after.rows))} passed`);
  console.log(`Change: ${points(result.change)} points (95% range ${points(result.low)} to ${points(result.high)})`);
  console.log(`\n${result.verdict}: ${result.stopped ? 'the update is STOPPED' : 'the update may go in'}`);
  if (result.stopped) {
    console.log('\nExamples of what went wrong:');
    for (const row of after.rows.filter((one) => !one.passed).slice(0, 5)) {
      const why = Object.entries(row.marks).filter(([, mark]) => !mark.passed).map(([name, mark]) => `${name}: ${mark.why}`);
      console.log(`- ${row.case} #${row.try}. ${why.join(' | ')}`);
    }
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
