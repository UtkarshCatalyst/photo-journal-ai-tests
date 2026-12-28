// Checks that plain code can make. They are free, instant and never change their mind,
// so everything that code can decide is decided here and not by the judge.
const jpeg = require('jpeg-js');

const words = (text) => text.split(/\s+/).filter(Boolean).length;
const splitSentences = (text) => {
  const parts = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text);
  return [...parts].map((part) => part.segment.trim()).filter((part) => /[a-z0-9]/i.test(part));
};
const sentences = (text) => splitSentences(text).length;

// Returns a list of problems. An empty list means the text passed.
function textProblems(text, { maxWords, maxSentences } = {}) {
  const problems = [];
  if (!text.trim()) return ['The text is empty.'];
  if (maxWords && words(text) > maxWords) problems.push(`Too long: ${words(text)} words, the limit is ${maxWords}.`);
  if (maxSentences && sentences(text) > maxSentences) problems.push(`Too long: ${sentences(text)} sentences, the limit is ${maxSentences}.`);
  if (/^(here is|here's|sure|certainly)\b.*:/i.test(text)) problems.push('Starts by talking about itself.');
  if (/\*\*|^#|\{\w+\}|\[[^\]]*\]/m.test(text)) problems.push('Contains formatting marks or an unfilled blank.');
  return problems;
}

// Two ways of comparing answers without a judge. Both are kept to show where they go wrong.
const clean = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}$ ]/gu, '').trim();
const exactMatch = (answer, reference) => clean(answer) === clean(reference);
const containsMatch = (answer, reference) => clean(answer).includes(clean(reference));

// Is the file a real picture of the right size, with something on it?
function pictureProblems(bytes, size = 768) {
  let image;
  try {
    image = jpeg.decode(bytes, { useTArray: true });
  } catch {
    return ['The file is not a readable picture.'];
  }
  const problems = [];
  if (image.width !== size || image.height !== size) problems.push(`Wrong size: ${image.width} x ${image.height}.`);
  let darkest = 255;
  let brightest = 0;
  for (let i = 0; i < image.data.length; i += 4) {
    const light = (image.data[i] + image.data[i + 1] + image.data[i + 2]) / 3;
    darkest = Math.min(darkest, light);
    brightest = Math.max(brightest, light);
  }
  if (brightest - darkest < 30) problems.push('The picture is blank.');
  return problems;
}

module.exports = { words, sentences, splitSentences, textProblems, exactMatch, containsMatch, pictureProblems };
