// Loads the journal, the test cases and the prompts from their files.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const json = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', `${name}.json`), 'utf8'));
const prompt = (name) => fs.readFileSync(path.join(ROOT, 'prompts', `${name}.txt`), 'utf8');

// Puts values into a prompt: fill('Hello {name}', { name: 'Maya' }) gives 'Hello Maya'.
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? values[key] : whole));

const days = () => json('days');
const day = (id) => {
  const found = days().find((one) => one.id === id);
  if (!found) throw new Error(`There is no day called "${id}".`);
  return found;
};

// The moments of a day as numbered lines. The app's model and the judge both read this same text.
const momentLines = (one) => one.moments.map((m, i) => `${i + 1}. ${m.time}, ${m.place}: ${m.note}`).join('\n');

module.exports = { ROOT, json, prompt, fill, days, day, momentLines };
