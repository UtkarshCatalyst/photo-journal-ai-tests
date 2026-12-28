// The LLM judge: a second model that marks what plain code cannot.
//
// Four habits make a small judge trustworthy:
//   1. It answers small yes/no or "what do you see" questions, never "give this a score from 1 to 10".
//   2. It does not hear what the right answer would be, where that could lead it. It counts the dogs or names
//      the tone, and code compares that with the request.
//   3. It has to copy its proof from the text. Asked for a mark alone, it guesses more.
//   4. A reply that cannot be read is a fail, so a broken judge can never hand out passes.
const { fill, prompt } = require('../app/data');
const { ask } = require('../app/models');
const { JUDGE } = require('../app/versions');
const { comesFrom, sentences } = require('./checks');

const yesNo = { type: 'boolean' };
const words = { type: 'string' };
const object = (properties) => ({ type: 'object', properties, required: Object.keys(properties) });

const SCHEMAS = {
  grounded: (most) => object({
    claims: { type: 'array', minItems: 1, maxItems: most, items: object({ claim: words, proof: words, supported: yesNo }) },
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
  pair: object({ flawsFirst: words, flawsSecond: words, winner: { type: 'string', enum: ['first', 'second'] } }),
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

// "The journal does not say" invents nothing. If it is the right thing to say is for judgeAnswer to decide.
const SAYS_NOTHING = /\b(journal|notes?|moments?|entry|entries|that|it)\b.*(\bnot\b|n't|\bno\b).*\b(say|mention|document|record|state|list|specif)/i;

// Is every claim in the text backed by the notes of that day? For an answer, the judge also needs the question.
async function judgeGrounded(day, text, question = '') {
  const notes = day.moments.map((m) => `- ${m.time}, ${m.place}: ${m.note}`).join('\n');
  const about = question ? `(This is the answer to the question "${question}")\n` : '';
  const user = fill(prompt('judge-grounded'), { moments: notes, text: about + text });
  const verdict = await askJudge(user, SCHEMAS.grounded(3 * sentences(text) + 1));
  // Judges invent things too. A claim that is not in the text itself is dropped before anything is decided.
  const claims = (verdict?.claims || []).filter((one) => comesFrom(one.claim, `${question} ${text}`));
  if (claims.length === 0) return mark(false, UNREADABLE);
  // Code makes the decision: one claim without support is enough to fail.
  const invented = claims.filter((one) => one.supported !== true && !SAYS_NOTHING.test(one.claim));
  return mark(invented.length === 0, `Not in the journal: ${invented.map((one) => `"${one.claim}"`).join(', ')}`);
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
    return { seen, marks: { count: failed, place: failed, style: failed }, quality: failed };
  }
  return {
    seen,
    marks: {
      count: mark(seen.count === request.count, `Asked for ${request.count} (${request.subject}), got ${seen.count}.`),
      place: mark(seen.place === true, `Not ${request.place}.`),
      style: mark(seen.style === true, `Does not look like a ${request.style}.`),
    },
    // Only advice for a person. The judge failed its exam on this one (see the README), so it decides nothing.
    quality: mark(seen.usable === true, `Possible flaw: ${seen.flaws}`),
  };
}

// Which of two pictures for the same request looks better? Spotting a flaw in one picture is hard for a small judge.
// Comparing two is easier. The caller asks twice with the order swapped, because judges can prefer the first or the second.
async function judgePair(request, first, second) {
  const images = [first.toString('base64'), second.toString('base64')];
  const verdict = await askJudge(fill(prompt('judge-pair'), request), SCHEMAS.pair, images);
  return verdict || { winner: null };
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

module.exports = { judgeGrounded, judgeAnswer, judgeRequest, judgePicture, judgePair, judgeLabels };
