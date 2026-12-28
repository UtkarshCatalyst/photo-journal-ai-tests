// The arithmetic: pass rates, judge agreement, and telling a real change from random luck.

const mean = (values) => (values.length ? values.reduce((sum, value) => sum + Number(value), 0) / values.length : 0);

const passRate = (rows) => mean(rows.map((row) => row.passed));

// Groups the marks by test case: { 'coast-formal': [true, false, true], ... }
function byCase(rows) {
  const groups = {};
  for (const row of rows) (groups[row.case] ??= []).push(row.passed);
  return groups;
}

// Random numbers that are the same on every run, so the gate always gives the same verdict for the same results.
function dice(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Takes one number per case and gives their average with a 95% range.
// We ask: with a slightly different set of cases, would the result hold? So we redraw the cases at random
// 10,000 times (a "bootstrap") and keep the middle 95% of the results.
// Whole cases are redrawn, not single tries, because two tries at one case are not two separate facts.
function range(moves, rounds = 10000) {
  const roll = dice(7);
  const draws = [];
  for (let i = 0; i < rounds; i += 1) draws.push(mean(moves.map(() => moves[Math.floor(roll() * moves.length)])));
  draws.sort((a, b) => a - b);
  return { change: mean(moves), low: draws[Math.floor(rounds * 0.025)], high: draws[Math.floor(rounds * 0.975) - 1] };
}

// The verdict. An update is stopped when the whole range is below zero: worse, however the dice fall.
function decide(moves) {
  const moved = range(moves);
  if (moved.high < 0) return { verdict: 'REGRESSION', stopped: true, ...moved };
  if (moved.low > 0) return { verdict: 'BETTER', stopped: false, ...moved };
  return { verdict: 'NO CLEAR CHANGE', stopped: false, ...moved };
}

// The quality gate: how far did the pass rate of each case move from the old version to the new one?
function gate(baseline, candidate) {
  const before = byCase(baseline);
  const after = byCase(candidate);
  const cases = Object.keys(before).sort();
  if (cases.join() !== Object.keys(after).sort().join()) throw new Error('The two runs did not use the same cases.');
  return decide(cases.map((one) => mean(after[one]) - mean(before[one])));
}

// Compares the judge's marks with the known marks. Both are lists of true and false.
// badPassed matters most: it is the share of bad results that the judge let through.
// kappa is the agreement left after taking away what two markers would agree on by luck (0 is luck, 1 is perfect).
function agreement(known, judged) {
  const pairs = known.map((truth, i) => [truth, judged[i]]);
  const agree = mean(pairs.map(([truth, given]) => truth === given));
  const luck = mean(known) * mean(judged) + (1 - mean(known)) * (1 - mean(judged));
  return {
    agree,
    kappa: luck < 1 ? (agree - luck) / (1 - luck) : 1,
    badPassed: mean(pairs.filter(([truth]) => !truth).map(([, given]) => given)),
    goodFailed: mean(pairs.filter(([truth]) => truth).map(([, given]) => !given)),
  };
}

module.exports = { mean, passRate, byCase, decide, gate, agreement };
