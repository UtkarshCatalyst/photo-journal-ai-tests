// Helpers that use the app the way a person does: by looking at the page, typing and clicking.
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');
const { server } = require('../../app/server');
const { ROOT } = require('../../app/data');

const WATCH = process.env.WATCH === '1';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Journal {
  static async start() {
    const journal = new Journal();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    journal.url = `http://localhost:${server.address().port}`;
    journal.browser = await puppeteer.launch({
      headless: !WATCH,
      defaultViewport: { width: 1280, height: 900 },
      executablePath: process.env.CHROME_PATH || undefined,
      args: process.env.CI || process.env.CHROME_PATH ? ['--no-sandbox'] : [],
    });
    return journal;
  }

  async stop() {
    await this.browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }

  async open() {
    await this.page?.close();
    this.page = await this.browser.newPage();
    this.pageErrors = [];
    this.page.on('pageerror', (error) => this.pageErrors.push(error.message));
    await this.page.goto(this.url);
    await this.page.waitForSelector('body[data-ready]');
  }

  // Picks a feature, a day and an AI version, types the request and waits for the result.
  async ask(feature, request, { day, release = 'current' } = {}) {
    await this.page.click(`[data-feature="${feature}"]`);
    if (day) await this.page.click(`[data-day="${day}"]`);
    await this.page.select('#release', release);
    await this.page.type('#request', request, { delay: WATCH ? 25 : 0 });
    await this.page.click('#send');
    await this.page.waitForSelector('#send:not(:disabled)');
    await this.page.waitForSelector('#result:not(:empty)');
    if (WATCH) await pause(2500);
  }

  text(selector) {
    return this.page.$eval(selector, (node) => node.innerText.trim());
  }

  texts(selector) {
    return this.page.$$eval(selector, (nodes) => nodes.map((node) => node.innerText.trim()));
  }

  exists(selector) {
    return this.page.$(selector).then(Boolean);
  }

  // Opens "What the guard blocked" and returns its lines.
  async blocked() {
    if (await this.page.$eval('#blocked', (node) => node.hidden)) return [];
    await this.page.click('#blocked summary');
    if (WATCH) await pause(2500);
    return this.texts('#blocked li');
  }

  pictureLoaded() {
    return this.page.waitForFunction(() => {
      const image = document.querySelector('#result img');
      return image?.complete && image.naturalWidth > 0;
    });
  }

  // Keeps a screenshot of a failed test, so there is something to look at afterwards.
  async keepScreenshot(name) {
    const folder = path.join(ROOT, 'videos');
    fs.mkdirSync(folder, { recursive: true });
    await this.page.screenshot({ path: path.join(folder, `${name.replace(/\W+/g, '-')}.png`), fullPage: true });
  }
}

module.exports = { Journal };
