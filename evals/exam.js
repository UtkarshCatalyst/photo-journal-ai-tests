// Tests the judge itself: it marks results whose right mark is already known, and we count how often it agrees.
// A judge that has not passed an exam is only an opinion.
//
//   npm run exam -- text
//   npm run exam -- picture
//   npm run exam -- text practice     (the part used while writing the judge's prompts)
process.env.MODELS ||= 'live';
const fs = require('fs');
const path = require('path');
const { ROOT, day, json } = require('../app/data');
const { judgeAnswer, judgeGrounded, judgePicture, judgeRequest } = require('../judge/judge');
const { agreement } = require('../judge/stats');

// Each exam returns rows of { skill, known, judged, what, why }.
async function textExam(split, only) {
  const exam = json('exam-text');
  const wanted = (part) => (only && only !== part ? [] : exam[part].filter((one) => one.split === split));
  const rows = [];
  for (const one of wanted('grounded')) {
    const mark = await judgeGrounded(day(one.day), one.text);
    rows.push({ skill: 'grounded', known: one.good, judged: mark.passed, what: one.text, why: mark.why });
  }
  for (const one of wanted('answer')) {
    const mark = await judgeAnswer(one.question, one.reference, one.text);
    rows.push({ skill: 'correct', known: one.good, judged: mark.passed, what: one.text, why: mark.why });
  }
  const cases = json('summary-cases');
  for (const one of wanted('request')) {
    const marks = await judgeRequest(cases.find((c) => c.id === one.case), one.text);
    for (const skill of Object.keys(marks)) {
      rows.push({ skill, known: one.good[skill], judged: marks[skill].passed, what: one.text, why: marks[skill].why });
    }
  }
  return rows;
}

async function pictureExam(split) {
  const requests = json('picture-requests');
  const rows = [];
  for (const one of json('exam-pictures').filter((item) => item.split === split)) {
    const request = requests.find((item) => item.id === one.request);
    const { marks, quality } = await judgePicture(request, fs.readFileSync(path.join(ROOT, 'data', 'pictures', one.picture)));
    const all = { ...marks, quality };
    for (const skill of Object.keys(one.good)) {
      rows.push({ skill, known: one.good[skill], judged: all[skill].passed, what: `${one.picture} for ${one.request}`, why: all[skill].why });
    }
  }
  return rows;
}

async function main([kind = 'text', split = 'test', only]) {
  const rows = await (kind === 'picture' ? pictureExam(split) : textExam(split, only));
  for (const row of rows.filter((one) => one.known !== one.judged)) {
    console.log(`MISTAKE  ${row.skill}: should ${row.known ? 'pass' : 'fail'}. ${row.what}\n         ${row.why}`);
  }
  const percent = (value) => `${Math.round(value * 100)}%`;
  const report = {};
  for (const skill of [...new Set(rows.map((row) => row.skill))]) {
    const mine = rows.filter((row) => row.skill === skill);
    const result = agreement(mine.map((row) => row.known), mine.map((row) => row.judged));
    report[skill] = {
      results: mine.length,
      agrees: percent(result.agree),
      kappa: result.kappa.toFixed(2),
      'bad ones passed': `${mine.filter((r) => !r.known && r.judged).length} of ${mine.filter((r) => !r.known).length}`,
      'good ones failed': `${mine.filter((r) => r.known && !r.judged).length} of ${mine.filter((r) => r.known).length}`,
    };
  }
  console.table(report);
  if (split === 'test' && !only) {
    fs.mkdirSync(path.join(ROOT, 'results'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'results', `judge-exam-${kind}.json`), `${JSON.stringify({ report, rows }, null, 1)}\n`);
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
