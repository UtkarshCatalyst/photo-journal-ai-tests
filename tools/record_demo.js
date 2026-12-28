// Records the model replies that the saved demo and the full user flow tests play back.
// Run it again after changing a prompt, a model or a demo request:  node tools/record_demo.js
process.env.MODELS = 'record';
const { json } = require('../app/data');
const { guardedAnswer, guardedPicture, guardedSummary } = require('../app/guard');

const examples = json('demo-requests');
const requests = json('picture-requests');

async function main() {
  for (const { day, request } of examples.answer) console.log(request, await guardedAnswer('answer-v1', day, request));
  for (const version of ['summary-v1', 'summary-v2']) {
    for (const { day, request } of examples.summary) console.log(version, request, await guardedSummary(version, day, request));
  }
  for (const version of ['picture-v1', 'picture-v2']) {
    for (const { request } of examples.picture) {
      const { id } = requests.find((one) => one.request === request);
      console.log(version, request, await guardedPicture(version, id));
    }
  }
}

main();
