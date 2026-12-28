const assert = require('node:assert/strict');
const { agreement, change, gate } = require('../../judge/stats');

// Makes results for 12 cases with 2 tries each. "passes" says how many of the 24 tries pass.
const run = (passes) => Array.from({ length: 24 }, (_, i) => ({ case: `case-${i % 12}`, passed: i < passes }));

describe('The quality gate', () => {
  it('stops an update that is clearly worse', () => {
    const result = gate(run(22), run(8));
    assert.equal(result.verdict, 'REGRESSION');
    assert.equal(result.stopped, true);
  });

  it('lets a small wobble through, because it could be luck', () => {
    const result = gate(run(20), run(19));
    assert.equal(result.verdict, 'NO CLEAR CHANGE');
    assert.equal(result.stopped, false);
  });

  it('recognizes an update that is clearly better', () => {
    assert.equal(gate(run(8), run(22)).verdict, 'BETTER');
  });

  it('gives the same verdict every time for the same results', () => {
    assert.deepEqual(change(run(20), run(15)), change(run(20), run(15)));
  });

  it('refuses to compare runs with different cases', () => {
    assert.throws(() => gate(run(20), run(20).slice(0, 5)), /same cases/);
  });
});

describe('Grading the judge', () => {
  it('counts agreement, and separates the two kinds of mistake', () => {
    const result = agreement([true, true, false, false], [true, false, true, false]);
    assert.deepEqual(result, { agree: 0.5, kappa: 0, badPassed: 0.5, goodFailed: 0.5 });
  });
});
