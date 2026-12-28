// The three AI features of the app. Each one only makes something. Checking it is the guard's job.
const fs = require('fs');
const path = require('path');
const { ROOT, day, json, momentLines, prompt } = require('./data');
const { ask } = require('./models');
const versions = require('./versions');

async function writeText(version, dayId, request, seed) {
  const { model, prompt: name, temperature } = version;
  const user = `MOMENTS OF ${day(dayId).date}\n${momentLines(day(dayId))}\n\nREQUEST\n${request}`;
  return ask({ model, system: prompt(name), user, seed, temperature, longest: 220 });
}

const summarize = (version, dayId, request, seed = 1) => writeText(versions.summary[version], dayId, request, seed);
const answer = (version, dayId, question, seed = 1) => writeText(versions.answer[version], dayId, question, seed);

// Finds the picture that was made for a request.
function picture(version, requestId, number = 1) {
  const file = path.join(ROOT, 'data', 'pictures', versions.picture[version].folder, `${requestId}-${number}.jpg`);
  return { file, bytes: fs.readFileSync(file) };
}

const STYLES = ['photograph', 'watercolor painting', 'oil painting', 'pencil drawing'];
const LABEL_SCHEMA = {
  type: 'object',
  properties: {
    subject: { type: 'string' },
    count: { type: 'integer' },
    place: { type: 'string' },
    style: { type: 'string', enum: STYLES },
  },
  required: ['subject', 'count', 'place', 'style'],
};

// Writes the labels (the "classification metadata") that search uses to find a picture later.
async function label(bytes) {
  const reply = await ask({
    model: versions.LABELER,
    user: prompt('label-picture'),
    images: [bytes.toString('base64')],
    schema: LABEL_SCHEMA,
    longest: 120,
  });
  return JSON.parse(reply);
}

const pictureRequest = (id) => json('picture-requests').find((one) => one.id === id);

module.exports = { summarize, answer, picture, label, pictureRequest };
