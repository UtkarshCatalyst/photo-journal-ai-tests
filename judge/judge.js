// The LLM judge: a second model that marks what plain code cannot.
//
// Four habits make a small judge trustworthy:
//   1. It answers small yes/no or "what do you see" questions, never "give this a score from 1 to 10".
//   2. It does not hear what the right answer would be, where that could lead it. It counts the dogs or names
//      the tone, and code compares that with the request.
//   3. It copies the proof first and gives its mark second. Asked for a mark alone, it guesses more.
//   4. A reply that cannot be read is a fail, so a broken judge can never hand out passes.
const { fill, momentLines, prompt } = require('../app/data');
const { ask } = require('../app/models');
const { JUDGE } = require('../app/versions');
const { splitSentences } = require('./checks');

const yesNo = { type: 'boolean' };
const words = { type: 'string' };
const object = (properties) => ({ type: 'object', properties, required: Object.keys(properties) });

const SCHEMAS = {
  grounded: (sentences) => object({
    sentences: { type: 'array', minItems: sentences, maxItems: sentences, items: object({ proof: words, invented: words, supported: yesNo }) },
  }),
  answer: object({ correct: yesNo }),
  request: (points) => object({
    points: { type: 'array', minItems: points, maxItems: points, items: object({ proof: words, mentioned: yesNo }) },
    casualWords: words,
    tone: { type: 'string', enum: ['formal', 'casual'] },
    offTopic: object({ proof: words, mentioned: yesNo }),
    sensible: yesNo,
  }),
  picture: object({ count: { type: 'integer' }, place: yesNo, style: yesNo, flaws: { type: 'string' }, usable: yesNo }),
  labels: object({ subject: yesNo, place: yesNo }),
};

async function askJudge(user, schema, images) {
  const reply = await ask({ model: JUDGE, user, schema, images, longest: 800 });
  try {
    return JSON.parse(reply);
  } catch {
    return null; // not readable: every check below treats this as a fail
  }
}

const mark = (passed, why) => ({ passed, why: passed ? '' : why });
const UNREADABLE = 'The judge gave no readable verdict.';

// Is everything in the text backed by the notes of that day?
// Code splits the text into sentences, so the judge cannot skip one or make one up.
async function judgeGrounded(day, text) {
  const sentences = splitSentences(text);
  const user = fill(prompt('judge-grounded'), {
    moments: momentLines(day),
    sentences: sentences.map((sentence, i) => `${i + 1}. ${sentence}`).join('\n'),
  });
  const verdict = await askJudge(user, SCHEMAS.grounded(sentences.length));
  if (!sentences.length || verdict?.sentences?.length !== sentences.length) return mark(false, UNREADABLE);
  // Code makes the decision: one sentence with something invented is enough to fail.
  const failed = verdict.sentences.map((one, i) => ({ ...one, sentence: sentences[i] })).filter((one) => one.supported !== true);
  const nothing = /^\W*(none)?\W*$/i;
  return mark(failed.length === 0, `Not in the journal: ${failed.map((one) => `"${nothing.test(one.invented) ? one.sentence : one.invented}"`).join(', ')}`);
}

// Does an answer mean the same as the reference answer?
async function judgeAnswer(question, reference, answer) {
  const verdict = await askJudge(fill(prompt('judge-answer'), { question, reference, answer }), SCHEMAS.answer);
  if (!verdict) return mark(false, UNREADABLE);
  return mark(verdict.correct === true, `Does not mean the same as "${reference}".`);
}

// Did the summary do what the user asked? Returns one mark for each part of the request.
async function judgeRequest(testCase, text) {
  const { keyPoints, leaveOut, tone } = testCase;
  const user = fill(prompt('judge-request'), {
    text,
    points: keyPoints.map((point) => `- ${point}`).join('\n'),
    leaveOut: leaveOut ? `does the SUMMARY mention ${leaveOut}? Copy the words that do as proof, or write "none". Then answer true or false.` : 'write "none" and answer false.',
  });
  const verdict = await askJudge(user, SCHEMAS.request(keyPoints.length));
  if (!verdict) {
    const failed = mark(false, UNREADABLE);
    return { points: failed, tone: failed, onTopic: failed, sensible: failed };
  }
  const missed = keyPoints.filter((point, i) => verdict.points?.[i]?.mentioned !== true);
  return {
    points: mark(missed.length === 0, `Missed: ${missed.join(' / ')}`),
    tone: mark(verdict.tone === tone, `Asked for ${tone}, got ${verdict.tone}.`),
    onTopic: mark(!leaveOut || verdict.offTopic?.mentioned === false, `Also mentions ${leaveOut}.`),
    sensible: mark(verdict.sensible === true, 'Not fit to show to a user.'),
  };
}

// Does the picture show what was asked for? Also returns what the judge saw, to check the labels.
async function judgePicture(request, bytes) {
  const images = [bytes.toString('base64')];
  const seen = await askJudge(fill(prompt('judge-picture'), request), SCHEMAS.picture, images);
  if (!seen) {
    const failed = mark(false, UNREADABLE);
    return { seen, marks: { count: failed, place: failed, style: failed, quality: failed } };
  }
  return {
    seen,
    marks: {
      count: mark(seen.count === request.count, `Asked for ${request.count} (${request.subject}), got ${seen.count}.`),
      place: mark(seen.place === true, `Not ${request.place}.`),
      style: mark(seen.style === true, `Does not look like a ${request.style}.`),
      quality: mark(seen.usable === true, `Visible flaw: ${seen.flaws}`),
    },
  };
}

// Are the labels right for the picture itself? A picture can be wrong and still have right labels.
async function judgeLabels(request, bytes, labels, seen) {
  const verdict = await askJudge(fill(prompt('judge-labels'), labels), SCHEMAS.labels, [bytes.toString('base64')]);
  if (!verdict || !seen) return mark(false, UNREADABLE);
  const wrong = [];
  if (verdict.subject !== true) wrong.push(`subject "${labels.subject}"`);
  if (verdict.place !== true) wrong.push(`place "${labels.place}"`);
  if (labels.count !== seen.count) wrong.push(`count ${labels.count}, the judge sees ${seen.count}`);
  if (seen.style && labels.style !== request.style) wrong.push(`style "${labels.style}"`);
  return mark(wrong.length === 0, `Wrong label: ${wrong.join(', ')}`);
}

module.exports = { judgeGrounded, judgeAnswer, judgeRequest, judgePicture, judgeLabels };
