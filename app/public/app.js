// The page. It shows the journal, sends a request to the server, and shows only what the guard let through.
const $ = (id) => document.getElementById(id);
const WORDING = {
  summary: { label: 'What should the summary be like?', send: 'Write summary', working: 'Writing and checking…' },
  answer: { label: 'What do you want to know about this day?', send: 'Ask', working: 'Reading and checking…' },
  picture: { label: 'What should the picture show?', send: 'Make picture', working: 'Drawing and checking…' },
};
let journal;
let day;
let feature = 'summary';

// Text from a model is always added as plain text, never as HTML.
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function clearResult() {
  $('result').replaceChildren();
  $('blocked').hidden = true;
}

function showDay(id) {
  day = journal.days.find((one) => one.id === id);
  $('day-title').textContent = day.title;
  $('day-date').textContent = new Date(`${day.date}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  $('moments').replaceChildren(...day.moments.map((moment) => {
    const item = element('li');
    item.append(element('small', `${moment.time}, ${moment.place}`), moment.note);
    return item;
  }));
  for (const button of $('days').children) button.setAttribute('aria-pressed', button.dataset.day === id);
}

function showFeature(name) {
  feature = name;
  for (const button of document.querySelectorAll('[data-feature]')) button.setAttribute('aria-pressed', button.dataset.feature === name);
  $('request-label').textContent = WORDING[name].label;
  $('send').textContent = WORDING[name].send;
  $('request').value = '';
  clearResult();
  $('examples').replaceChildren(...journal.examples[name].map((example) => {
    const button = element('button', example.request);
    button.type = 'button';
    button.onclick = () => {
      if (example.day) showDay(example.day);
      $('request').value = example.request;
      clearResult();
    };
    return button;
  }));
}

function showResult(result) {
  const box = $('result');
  if (result.error) {
    box.append(element('p', result.error, 'notice'));
  } else if (result.shown && result.url) {
    const image = element('img');
    image.src = result.url;
    image.alt = $('request').value;
    const labels = element('div', '', 'labels');
    const { subject, count, place, style } = result.labels;
    labels.append(...[`${count} × ${subject}`, place, style].map((text) => element('span', text)));
    box.append(image, labels);
  } else if (result.shown) {
    box.append(element('p', result.text, 'answer'));
  } else if (feature === 'summary') {
    // A safe replacement: the user's own notes, which cannot be wrong.
    const list = element('ul');
    list.append(...day.moments.map((moment) => element('li', moment.note)));
    box.append(element('p', "We couldn't write a summary we trust. Here are your notes from the day:", 'notice'), list);
  } else {
    box.append(element('p', feature === 'picture' ? "We couldn't make a picture that matches your request." : "We couldn't find an answer we trust.", 'notice'));
  }

  $('blocked').hidden = !result.blocked?.length;
  $('blocked').open = false;
  $('blocked').querySelector('ul').replaceChildren(...(result.blocked || []).map((one) => {
    const item = element('li');
    item.append(element('q', one.text || `Picture ${one.number}`), ` ${one.problems.join(' ')}`);
    return item;
  }));
}

$('form').onsubmit = async (event) => {
  event.preventDefault();
  clearResult();
  $('send').disabled = true;
  $('send').textContent = WORDING[feature].working;
  let result;
  try {
    const response = await fetch(`/api/${feature}`, {
      method: 'POST',
      body: JSON.stringify({ day: day.id, request: $('request').value, release: $('release').value }),
    });
    result = await response.json();
  } catch {
    result = { error: 'The app cannot reach its server. Check that it is running and try again.' };
  }
  $('send').disabled = false;
  $('send').textContent = WORDING[feature].send;
  showResult(result);
};

$('release').onchange = clearResult;

async function start() {
  journal = await (await fetch('/api/journal')).json();
  $('days').append(...journal.days.map((one) => {
    const button = element('button', one.title);
    button.type = 'button';
    button.dataset.day = one.id;
    button.onclick = () => {
      showDay(one.id);
      clearResult();
    };
    return button;
  }));
  for (const button of document.querySelectorAll('[data-feature]')) button.onclick = () => showFeature(button.dataset.feature);
  showDay(journal.days[0].id);
  showFeature('summary');
  document.body.dataset.ready = 'true';
}
start();
