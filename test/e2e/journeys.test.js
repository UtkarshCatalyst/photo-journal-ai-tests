// Full user flows: a real browser, the real page, the real server and the real guard.
// The model replies are recordings of real ones, so these tests are quick and never flaky.
process.env.MODELS ||= 'saved';
const assert = require('node:assert/strict');
const { Journal } = require('./journal');

describe('User flows through the screen', function () {
  this.timeout(60000);
  let journal;

  before(async () => { journal = await Journal.start(); });
  after(() => journal?.stop());
  beforeEach(() => journal.open());
  afterEach(async function () {
    if (this.currentTest.state === 'failed') await journal.keepScreenshot(this.currentTest.title);
    assert.deepEqual(journal.pageErrors, [], 'The page reported errors.');
  });

  it('answers a question about the day', async () => {
    await journal.ask('answer', 'Who did I have lunch with?', { day: 'coast' });
    assert.match(await journal.text('#result .answer'), /Maya/);
  });

  it('writes a summary that passed the guard', async () => {
    await journal.ask('summary', 'Summarize my ride in a formal tone, 50 words at most.', { day: 'bike' });
    assert.match(await journal.text('#result .answer'), /32/);
  });

  it('blocks a summary that invents things, and shows the notes instead', async () => {
    await journal.ask('summary', 'Tell a friend about my day in a casual tone, in three sentences at most.', { day: 'market', release: 'candidate' });
    assert.match(await journal.text('#result .notice'), /couldn't write a summary we trust/);
    assert.equal((await journal.texts('#result li')).length, 4, 'all four notes of the day are shown');
    const blocked = await journal.blocked();
    assert.equal(blocked.length, 2, 'the app tried twice');
    assert.match(blocked[0], /Not in the journal/);
  });

  it('makes a picture and labels it', async () => {
    await journal.ask('picture', 'Two golden retriever dogs running on a beach, photograph');
    await journal.pictureLoaded();
    const labels = await journal.texts('#result .labels span');
    assert.match(labels[0], /^2 × .*(dog|retriever)/i);
    assert.equal(labels[2], 'photograph');
  });

  it('does not show a picture that does not match the request', async () => {
    await journal.ask('picture', 'Two golden retriever dogs running on a beach, photograph', { release: 'candidate' });
    assert.match(await journal.text('#result .notice'), /couldn't make a picture that matches/);
    assert.equal(await journal.exists('#result img'), false);
  });

  it('explains itself when the AI is not available', async () => {
    await journal.ask('summary', 'Turn my day into a poem.', { day: 'lake' });
    assert.match(await journal.text('#result .notice'), /not in the saved demo/);
    assert.equal(await journal.page.$eval('#send', (button) => button.disabled), false, 'the user can try again');
  });

  it('clears the old result when the user moves to another day', async () => {
    await journal.ask('answer', 'Who did I have lunch with?', { day: 'coast' });
    assert.notEqual(await journal.text('#result'), '');
    await journal.page.click('[data-day="cabin"]');
    assert.equal(await journal.text('#day-title'), 'Snow at the cabin');
    assert.equal(await journal.text('#result'), '');
  });
});
