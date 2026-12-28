const assert = require('node:assert/strict');
const http = require('node:http');

// Tests the code around the judge with a pretend Ollama, so that the judge's reply is known.
describe('Reading the judge', () => {
  const day = { moments: [{ time: '1 PM', place: 'Home', note: 'Baked cupcakes.' }] };
  let pretend;
  let reply;
  let judge;
  const saved = { MODELS: process.env.MODELS, OLLAMA_URL: process.env.OLLAMA_URL };

  // app/models.js reads the address when it is loaded, so the modules are loaded fresh here and again afterwards.
  const forget = () => {
    for (const file of Object.keys(require.cache)) if (/\/(app|judge)\/\w+\.js$/.test(file)) delete require.cache[file];
  };

  before((done) => {
    pretend = http.createServer((request, response) => {
      request.resume();
      response.end(JSON.stringify({ message: { content: typeof reply === 'string' ? reply : JSON.stringify(reply) } }));
    });
    pretend.listen(0, () => {
      process.env.MODELS = 'live';
      process.env.OLLAMA_URL = `http://localhost:${pretend.address().port}`;
      forget();
      judge = require('../../judge/judge');
      done();
    });
  });

  after(() => {
    pretend.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    forget();
  });

  const fine = { proof: 'Baked cupcakes', invented: 'none', supported: true };

  it('passes a text when every sentence is supported', async () => {
    reply = { sentences: [fine, fine] };
    assert.equal((await judge.judgeGrounded(day, 'You baked. It was at home.')).passed, true);
  });

  it('fails a text when one of its sentences invents something', async () => {
    reply = { sentences: [fine, { proof: 'none', invented: 'won a prize', supported: false }] };
    const mark = await judge.judgeGrounded(day, 'You baked cupcakes. You won a prize.');
    assert.deepEqual(mark, { passed: false, why: 'Not in the journal: "won a prize"' });
  });

  it('fails a text when the judge skipped a sentence', async () => {
    reply = { sentences: [fine] };
    assert.equal((await judge.judgeGrounded(day, 'You baked cupcakes. You won a prize.')).passed, false);
  });

  it('counts an unreadable verdict as a fail', async () => {
    reply = 'Looks great to me!';
    assert.equal((await judge.judgeGrounded(day, 'any text')).passed, false);
    assert.equal((await judge.judgeAnswer('q', 'r', 'a')).passed, false);
    assert.equal((await judge.judgePicture({ subject: 'dog', count: 2 }, Buffer.from('x'))).marks.count.passed, false);
  });

  it('compares the tone and the number of things in code', async () => {
    reply = { points: [{ proof: 'cupcakes', mentioned: true }], casualWords: 'yum', tone: 'casual', offTopic: { proof: 'none', mentioned: false }, sensible: true };
    const marks = await judge.judgeRequest({ keyPoints: ['cupcakes'], tone: 'formal' }, 'any text');
    assert.equal(marks.tone.why, 'Asked for formal, got casual.');
    reply = { count: 1, place: true, style: true, flaws: 'none', usable: true };
    const picture = await judge.judgePicture({ subject: 'dog', count: 2, place: 'a beach', style: 'photograph' }, Buffer.from('x'));
    assert.equal(picture.marks.count.why, 'Asked for 2 (dog), got 1.');
  });
});
