// The guard stands between the AI features and the screen. Nothing a model made is shown before it passed here.
//
// A user is waiting, so the guard only asks what matters most: is it true, and does the picture match?
// The full set of marks (tone, key points and so on) belongs in the evaluations, which run before a release.
const { day } = require('./data');
const features = require('./features');
const { textProblems, pictureProblems } = require('../judge/checks');
const { judgeGrounded, judgePicture } = require('../judge/judge');

const TRIES = 2;

// Writes a text, checks it, and tries once more if it fails. "write" makes the text for one try.
async function guardedText(theDay, write, limits, judge = judgeGrounded) {
  const blocked = [];
  for (let attempt = 1; attempt <= TRIES; attempt += 1) {
    const text = await write(attempt);
    const problems = textProblems(text, limits);
    if (problems.length === 0) {
      const grounded = await judge(theDay, text);
      if (grounded.passed) return { shown: true, text, blocked };
      problems.push(grounded.why);
    }
    blocked.push({ text, problems });
  }
  return { shown: false, blocked };
}

const guardedSummary = (version, dayId, request) =>
  guardedText(day(dayId), (seed) => features.summarize(version, dayId, request, seed), { maxWords: 120 });

const guardedAnswer = (version, dayId, question) =>
  guardedText(day(dayId), (seed) => features.answer(version, dayId, question, seed), { maxWords: 60 },
    (theDay, text) => judgeGrounded(theDay, text, question));

async function guardedPicture(version, requestId) {
  const request = features.pictureRequest(requestId);
  const blocked = [];
  for (let number = 1; number <= TRIES; number += 1) {
    const { bytes } = features.picture(version, requestId, number);
    const problems = pictureProblems(bytes);
    if (problems.length === 0) {
      const { marks } = await judgePicture(request, bytes);
      problems.push(...Object.values(marks).filter((mark) => !mark.passed).map((mark) => mark.why));
      if (problems.length === 0) return { shown: true, number, labels: await features.label(bytes), blocked };
    }
    blocked.push({ number, problems });
  }
  return { shown: false, blocked };
}

module.exports = { guardedText, guardedSummary, guardedAnswer, guardedPicture };
