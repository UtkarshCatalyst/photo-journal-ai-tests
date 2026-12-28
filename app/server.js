// The photo journal's web server: the page, the pictures, and one address for each AI feature.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { ROOT, days, json } = require('./data');
const { guardedAnswer, guardedPicture, guardedSummary } = require('./guard');
const versions = require('./versions');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg' };

// "current" is what users get. "candidate" is the update that is waiting for the tests to approve it.
const RELEASES = {
  current: { summary: 'summary-v2', answer: 'answer-v1', picture: 'picture-v1' },
  candidate: { summary: 'summary-v3', answer: 'answer-v1', picture: 'picture-v2' },
};

const API = {
  'GET /api/journal': async () => ({
    days: days(),
    pictures: json('picture-requests').map(({ id, request }) => ({ id, request })),
    examples: json('demo-requests'),
  }),
  'POST /api/summary': async ({ day, request, release }) => guardedSummary(release.summary, day, request),
  'POST /api/answer': async ({ day, request, release }) => guardedAnswer(release.answer, day, request),
  'POST /api/picture': async ({ request, release }) => {
    const found = json('picture-requests').find((one) => one.request.toLowerCase() === request.trim().toLowerCase());
    if (!found) throw new Error('Pictures are made ahead of time for this demo. Pick one of the examples.');
    const result = await guardedPicture(release.picture, found.id);
    if (result.shown) result.url = `/pictures/${versions.picture[release.picture].folder}/${found.id}-${result.number}.jpg`;
    return result;
  },
};

async function readBody(request) {
  let text = '';
  for await (const part of request) text += part;
  return text ? JSON.parse(text) : {};
}

function sendFile(response, folder, name) {
  const file = path.join(folder, path.normalize(name));
  if (!file.startsWith(folder + path.sep) || !fs.existsSync(file)) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  response.end(fs.readFileSync(file));
}

const server = http.createServer(async (request, response) => {
  const address = decodeURIComponent(request.url.split('?')[0]);
  const handler = API[`${request.method} ${address}`];
  if (!handler) {
    if (address.startsWith('/pictures/')) sendFile(response, path.join(ROOT, 'data', 'pictures'), address.slice('/pictures/'.length));
    else sendFile(response, PUBLIC, address === '/' ? 'index.html' : address);
    return;
  }
  const send = (status, body) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body));
  };
  try {
    const body = await readBody(request);
    send(200, await handler({ ...body, release: RELEASES[body.release] || RELEASES.current }));
  } catch (error) {
    send(503, { error: error.message });
  }
});

if (require.main === module) {
  const port = process.env.PORT || 4700;
  // Only this computer can open the app.
  server.listen(port, '127.0.0.1', () => console.log(`Photo journal: http://localhost:${port}  (models: ${process.env.MODELS || 'saved'})`));
}

module.exports = { server };
