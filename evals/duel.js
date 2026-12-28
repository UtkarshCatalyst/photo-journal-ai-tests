// Puts the pictures of two image model versions next to each other and asks the judge which one looks better.
// It finds a loss of quality that shows in no single check. Ends with an error code when the new version loses.
//
//   npm run duel -- picture-v1 picture-v2          asks the judge and saves the votes
//   npm run duel -- picture-v1 picture-v2 saved    shows the saved votes again, without a model
process.env.MODELS ||= 'live';
const fs = require('fs');
const path = require('path');
const { ROOT, json } = require('../app/data');
const { picture } = require('../app/features');
const { judgePair } = require('../judge/judge');
const { decide, mean } = require('../judge/stats');

async function vote(oldVersion, newVersion) {
  const votes = [];
  for (const request of json('picture-requests')) {
    for (const number of [1, 2]) {
      const before = picture(oldVersion, request.id, number).bytes;
      const after = picture(newVersion, request.id, number).bytes;
      for (const newIsFirst of [false, true]) {
        const verdict = await (newIsFirst ? judgePair(request, after, before) : judgePair(request, before, after));
        // An unreadable verdict counts against the new version.
        const newWins = verdict.winner === (newIsFirst ? 'first' : 'second');
        votes.push({ case: request.id, number, newIsFirst, newWins, verdict });
        console.log(`${newWins ? 'new' : 'old'}  ${request.id} #${number}, new one shown ${newIsFirst ? 'first' : 'second'}`);
      }
    }
  }
  return votes;
}

async function main([oldVersion, newVersion, saved]) {
  if (!newVersion) throw new Error('Use: npm run duel -- OLD NEW [saved]');
  const file = path.join(ROOT, 'results', `duel-${oldVersion}-${newVersion}.json`);
  if (!saved) {
    const votes = await vote(oldVersion, newVersion);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify({ votes }, null, 1)}\n`);
  }
  const { votes } = JSON.parse(fs.readFileSync(file, 'utf8'));

  // With equal quality the new version wins half of the votes. The gate looks at how far each request is from half.
  const cases = [...new Set(votes.map((one) => one.case))];
  const result = decide(cases.map((id) => mean(votes.filter((one) => one.case === id).map((one) => one.newWins)) - 0.5));
  const percent = (value) => `${Math.round((value + 0.5) * 100)}%`;
  console.log(`\n${newVersion} wins ${percent(result.change)} of ${votes.length} votes against ${oldVersion} (95% range ${percent(result.low)} to ${percent(result.high)}, equal is 50%)`);
  console.log(`${result.verdict}: ${result.stopped ? 'the update is STOPPED' : 'the update may go in'}`);
  if (result.stopped) process.exitCode = 1;
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 2;
});
