// The three evaluations. Each one says which cases to run, how to make one result, and how to mark it.
const { day, json } = require('../app/data');
const features = require('../app/features');
const checks = require('../judge/checks');
const { judgeAnswer, judgeGrounded, judgeLabels, judgePicture, judgeRequest } = require('../judge/judge');

const code = (problems) => ({ passed: problems.length === 0, why: problems.join(' ') });

const question = {
  cases: () => json('question-cases'),
  tries: 2,
  async run(version, one, attempt) {
    const output = await features.answer(version, one.day, one.question, attempt);
    return {
      output,
      marks: {
        correct: await judgeAnswer(one.question, one.reference, output),
        grounded: await judgeGrounded(day(one.day), output, one.question),
      },
      // Not part of the score. Saved to show what the usual ways of comparing text would have said.
      compared: { exact: checks.exactMatch(output, one.reference), contains: checks.containsMatch(output, one.reference) },
    };
  },
};

const summary = {
  cases: () => json('summary-cases'),
  tries: 2,
  async run(version, one, attempt) {
    const output = await features.summarize(version, one.day, one.request, attempt);
    return {
      output,
      marks: {
        length: code(checks.textProblems(output, one)),
        grounded: await judgeGrounded(day(one.day), output),
        ...(await judgeRequest(one, output)),
      },
    };
  },
};

const picture = {
  cases: () => json('picture-requests'),
  tries: 2,
  async run(version, one, attempt) {
    const { bytes } = features.picture(version, one.id, attempt);
    const labels = await features.label(bytes);
    const { seen, marks, quality } = await judgePicture(one, bytes);
    return {
      output: { picture: `${version}/${one.id}-${attempt}.jpg`, labels, seen },
      marks: { file: code(checks.pictureProblems(bytes)), ...marks, labels: await judgeLabels(one, bytes, labels, seen) },
      quality, // not part of the score
    };
  },
};

module.exports = { question, summary, picture };
