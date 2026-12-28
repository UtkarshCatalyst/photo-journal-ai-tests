// Component checks: each AI feature on its own, called directly, with the real models. No screen involved.
// They use a few cases that should always work, so they are quick enough to run on every change.
process.env.MODELS = 'live';
const assert = require('node:assert/strict');
const suites = require('../../evals/suites');

const QUICK = {
  question: { version: 'answer-v1', cases: ['taco-friend', 'lighthouse-steps', 'atlas-price'] },
  summary: { version: 'summary-v1', cases: ['lake-formal', 'bike-formal'] },
  picture: { version: 'picture-v1', cases: ['red-bicycle', 'lighthouse'] },
};

for (const [name, { version, cases }] of Object.entries(QUICK)) {
  describe(`Component: ${name} (${version})`, () => {
    for (const id of cases) {
      it(id, async () => {
        const suite = suites[name];
        const result = await suite.run(version, suite.cases().find((one) => one.id === id), 1);
        const failed = Object.entries(result.marks).filter(([, mark]) => !mark.passed).map(([key, mark]) => `${key}: ${mark.why}`);
        assert.deepEqual(failed, [], `Output: ${JSON.stringify(result.output)}`);
      });
    }
  });
}
