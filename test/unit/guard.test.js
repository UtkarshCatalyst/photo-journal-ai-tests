const assert = require('node:assert/strict');
const { guardedText } = require('../../app/guard');

const day = { moments: [{ note: 'Fish tacos with Maya.' }] };
const honest = async () => ({ passed: true, why: '' });
const catches = (word) => async (_, text) => ({ passed: !text.includes(word), why: `Not in the journal: ${word}` });

describe('The guard in front of the screen', () => {
  it('shows a text that passes, without a second try', async () => {
    const result = await guardedText(day, async () => 'You had tacos with Maya.', {}, honest);
    assert.deepEqual(result, { shown: true, text: 'You had tacos with Maya.', blocked: [] });
  });

  it('tries once more when the first text invents something', async () => {
    const texts = { 1: 'You had tacos and champagne.', 2: 'You had tacos.' };
    const result = await guardedText(day, async (attempt) => texts[attempt], {}, catches('champagne'));
    assert.equal(result.text, 'You had tacos.');
    assert.deepEqual(result.blocked, [{ text: texts[1], problems: ['Not in the journal: champagne'] }]);
  });

  it('shows nothing when both tries fail', async () => {
    const result = await guardedText(day, async () => 'You had champagne.', {}, catches('champagne'));
    assert.equal(result.shown, false);
    assert.equal(result.text, undefined);
    assert.equal(result.blocked.length, 2);
  });

  it('does not ask the judge about a text that code already rejected', async () => {
    let asked = 0;
    const judge = async () => { asked += 1; return { passed: true, why: '' }; };
    await guardedText(day, async () => 'one two three', { maxWords: 2 }, judge);
    assert.equal(asked, 0);
  });
});
