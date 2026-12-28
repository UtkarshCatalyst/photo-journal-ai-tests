// The versions of each AI feature. A "model update" in this project means changing which one is current.
// Temperature is how freely a model picks its words: 0 is always the safest word, 1 is quite free.
const summary = {
  'summary-v1': { model: 'llama3.2:3b', prompt: 'summary-v1', temperature: 0.7 }, // the first prompt
  'summary-v2': { model: 'llama3.2:3b', prompt: 'summary-v2', temperature: 0.4 }, // stricter, with an example
  'summary-v3': { model: 'llama3.2:3b', prompt: 'summary-v3', temperature: 0.7 }, // asks for vivid storytelling
  'summary-small': { model: 'llama3.2:1b', prompt: 'summary-v2', temperature: 0.4 }, // a smaller, faster model
};
const answer = {
  'answer-v1': { model: 'llama3.2:3b', prompt: 'answer-v1', temperature: 0.7 },
  'answer-small': { model: 'llama3.2:1b', prompt: 'answer-v1', temperature: 0.7 },
};
// Pictures are made ahead of time by tools/make_pictures.py, because that is too slow for a laptop.
const picture = {
  'picture-v1': { folder: 'picture-v1' },
  'picture-v2': { folder: 'picture-v2' }, // the same model, made to draw in fewer steps
  'picture-v1-rerun': { folder: 'picture-v1-rerun' }, // version 1 again with other random seeds
};
const LABELER = 'gemma3:4b'; // writes the labels under each picture
const JUDGE = 'qwen3.5:4b'; // marks everything. It comes from a different model family than the models it marks.

module.exports = { summary, answer, picture, LABELER, JUDGE };
