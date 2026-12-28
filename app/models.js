// The one place that talks to a language model.
//
//   MODELS=saved   (default) replays replies that were recorded earlier. No model needed, always the same result.
//   MODELS=live    asks a real model on this computer through Ollama.
//   MODELS=record  asks the real model and saves the reply for "saved" mode.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { ROOT } = require('./data');

const URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const RECORDINGS = path.join(ROOT, 'data', 'recordings.json');

class ModelError extends Error {}

const readRecordings = () => (fs.existsSync(RECORDINGS) ? JSON.parse(fs.readFileSync(RECORDINGS, 'utf8')) : {});

async function askOllama({ model, system, user, images, seed, temperature, schema, longest }) {
  // Every setting that changes the choice of words is spelled out. Models come with their own defaults,
  // and one of them (presence_penalty, which punishes repeated words) makes a judge worse.
  const body = {
    model,
    stream: false,
    think: false, // answer directly, without a hidden reasoning step
    messages: [
      ...(system ? [{ role: 'system', content: system }] : []),
      { role: 'user', content: user, ...(images ? { images } : {}) },
    ],
    options: {
      seed, temperature, top_k: 40, top_p: 0.9, repeat_penalty: 1, presence_penalty: 0, frequency_penalty: 0,
      num_ctx: 4096, num_predict: longest,
    },
    ...(schema ? { format: schema } : {}),
  };
  let response;
  try {
    response = await fetch(`${URL}/api/chat`, { method: 'POST', body: JSON.stringify(body) });
  } catch (error) {
    throw new ModelError(`Cannot reach Ollama at ${URL}. Open the Ollama app and try again.`);
  }
  if (!response.ok) throw new ModelError(`Ollama refused the request: ${await response.text()}`);
  return (await response.json()).message.content.trim();
}

async function ask({ model, system = '', user, images, seed = 1, temperature = 0, schema, longest = 300 }) {
  const mode = process.env.MODELS || 'saved';
  const request = { model, system, user, images, seed, temperature, schema, longest };
  if (mode === 'live') return askOllama(request);

  // A recording is found by a fingerprint of the whole request, so a changed prompt never gets an old reply.
  const key = crypto.createHash('sha256').update(JSON.stringify(request)).digest('hex').slice(0, 16);
  if (mode === 'record') {
    const reply = await askOllama(request);
    const recordings = readRecordings();
    recordings[key] = { model, reply };
    fs.writeFileSync(RECORDINGS, `${JSON.stringify(recordings, null, 2)}\n`);
    return reply;
  }
  const recording = readRecordings()[key];
  if (!recording) throw new ModelError('This request is not in the saved demo. Pick one of the examples, or start the app with "npm run start:live".');
  return recording.reply;
}

module.exports = { ask, ModelError };
