// Component checks: each AI feature on its own, called directly, with the real models. No screen involved.
// They use a few cases that should always work, so they are quick enough to run on every change.
// A model does not write the same thing on every computer, so each case gets two tries, like in the app.
process.env.MODELS = 'live';
const assert = require('node:assert/strict');
const suites = require('../../evals/suites');

const QUICK = {
  question: { version: 'answer-v1', cases: ['taco-friend', 'lighthouse-steps', 'atlas-price'] },
  summary: { version: 'summary-v2', cases: ['market-formal', 'bike-formal'] },
  picture: { version: 'picture-v1', cases: ['red-bicycle', 'lighthouse'] },
};

for (const [name, { version, cases }] of Object.entries(QUICK)) {
  describe(`Component: ${name} (${version})`, () => {
    for (const id of cases) {
      it(id, async () => {
        const suite = suites[name];
        const one = suite.cases().find((item) => item.id === id);
        const problems = [];
        for (const attempt of [1, 2]) {
          const result = await suite.run(version, one, attempt);
          const failed = Object.entries(result.marks).filter(([, mark]) => !mark.passed);
          if (failed.length === 0) return;
          problems.push(`${JSON.stringify(result.output)} ${failed.map(([key, mark]) => `${key}: ${mark.why}`).join(' | ')}`);
        }
        assert.fail(`Both tries failed.\n${problems.join('\n')}`);
      });
    }
  });
}
