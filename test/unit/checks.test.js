const assert = require('node:assert/strict');
const jpeg = require('jpeg-js');
const { containsMatch, exactMatch, pictureProblems, sentences, textProblems } = require('../../judge/checks');

describe('Checks made by code', () => {
  it('counts sentences without tripping over times and decimals', () => {
    assert.equal(sentences('You paid $8.50 at the shop. You left at 5:50 PM.'), 2);
  });

  it('reports a text that is longer than the user asked for', () => {
    assert.deepEqual(textProblems('One. Two. Three.', { maxSentences: 2 }), ['Too long: 3 sentences, the limit is 2.']);
    assert.deepEqual(textProblems('one two three', { maxWords: 2 }), ['Too long: 3 words, the limit is 2.']);
  });

  it('reports text that is not ready for a user', () => {
    assert.equal(textProblems('').length, 1);
    assert.equal(textProblems('Here is your summary: You went kayaking.').length, 1);
    assert.equal(textProblems('**Your day** at {place}').length, 1);
    assert.deepEqual(textProblems('You went kayaking with Sam.'), []);
  });

  it('shows why string matching is not enough', () => {
    const right = 'It cost you eight dollars.';
    const wrong = 'It cost you $80.';
    assert.equal(exactMatch(right, '$8'), false, 'a right answer fails an exact match');
    assert.equal(containsMatch(right, '$8'), false, 'a right answer fails a "contains" match too');
    assert.equal(containsMatch(wrong, '$8'), true, 'a wrong answer passes, because $80 contains $8');
  });

  const picture = (size, color) => {
    const data = Buffer.alloc(size * size * 4);
    for (let i = 0; i < size * size; i += 1) data.fill(color(i), i * 4, i * 4 + 3);
    return jpeg.encode({ width: size, height: size, data }, 90).data;
  };

  it('accepts a real picture and rejects a blank, wrong-sized or broken one', () => {
    const striped = (i) => ((i >> 4) % 2 ? 20 : 220);
    assert.deepEqual(pictureProblems(picture(64, striped), 64), []);
    assert.deepEqual(pictureProblems(picture(64, () => 128), 64), ['The picture is blank.']);
    assert.deepEqual(pictureProblems(picture(32, striped), 64), ['Wrong size: 32 x 32.']);
    assert.deepEqual(pictureProblems(Buffer.from('not a picture'), 64), ['The file is not a readable picture.']);
  });
});
