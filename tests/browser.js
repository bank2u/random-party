/* Browser checks. Run: node tests/browser.js, or node tests/browser.js shots to save pictures too. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const { pathToFileURL } = require('node:url');
require('../js/xlsx.js');

const URL_ = pathToFileURL(path.join(__dirname, '..', 'index.html')).href,
  KEY = 'gift-board-v1';
const PROJECTOR = { width: 1920, height: 1080 },
  LAPTOP = { width: 1366, height: 768 },
  PHONE = { width: 390, height: 844 };
const problems = [];
let browser;

async function open(viewport = LAPTOP) {
  const page = await (await browser.newContext({ viewport })).newPage();
  page.on('pageerror', (e) => problems.push('page error: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push('console: ' + m.text());
  });
  page.on('request', (r) => {
    if (!/^(file|blob|data):/.test(r.url())) problems.push('network request: ' + r.url());
  });
  await page.goto(URL_);
  return page;
}
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage[k]), KEY);
async function change(page, fn, arg) {
  await page.evaluate(
    ([k, code, a]) => {
      const s = JSON.parse(localStorage[k]);
      new Function('s', 'a', code)(s, a);
      localStorage[k] = JSON.stringify(s);
    },
    [KEY, fn, arg],
  );
  await page.reload();
  await page.waitForTimeout(500);
}
/* The board with this many of the 10 sample sets already drawn. */
async function board(shown, viewport) {
  const page = await open(viewport);
  await page.click('#sample');
  await page.click('#toStage');
  if (shown) await change(page, 's.shown = a', shown);
  return page;
}
async function load(page, rows, name = 'guests.xlsx') {
  const buffer = Buffer.from(await Xlsx.write(rows, [6, 6, 6, 30, 20], 'Guests').arrayBuffer());
  await page.setInputFiles('#file', { name, mimeType: 'application/octet-stream', buffer });
}
const running = (page) => page.waitForSelector('#stage.running', { timeout: 3000 });

const checks = {
  async 'reads columns A, D and E from an Excel file'() {
    const page = await open();
    await load(page, [
      [1, 'x', 'y', 'Mr. Somchai Jaidee', 'Finance'],
      [2, '', '', 'น.ส. มาลี ใจดี', 'IT'],
      [3, '', '', 'Ms. Anna Lee', 'HR'],
    ]);
    await page.waitForSelector('#check:visible');
    const { people } = await saved(page);
    assert.deepEqual(
      people.map((p) => [p.no, p.label, p.dept]),
      [
        ['1', 'Somchai J.', 'Finance'],
        ['2', 'มาลี จ.', 'IT'],
        ['3', 'Anna L.', 'HR'],
      ],
    );
  },
  async 'a bad file keeps the draw'() {
    const page = await board(3),
      before = await saved(page);
    await page.setInputFiles('#file', {
      name: 'bad.xlsx',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('not a workbook'),
    });
    await page.waitForSelector('#notice:visible');
    assert.deepEqual(await saved(page), before);
  },
  async 'a refresh in the middle of a set keeps the draw'() {
    const page = await board(2),
      before = await saved(page);
    await page.keyboard.press('Space');
    await running(page);
    await page.reload();
    assert.deepEqual((await saved(page)).sets, before.sets);
  },
  async 'the board shows the saved pairs, and the counter is right'() {
    const page = await board(6);
    await page.keyboard.press('Space');
    await page.waitForSelector('#draw:visible', { timeout: 45000 });
    await page.waitForTimeout(900);
    const { people, sets } = await saved(page),
      set = sets[6];
    const want = set.map((p, i) => people[p].label + ' > ' + people[set[(i + 1) % set.length]].label).sort();
    const seen = await page.$$eval('.row', (rows) =>
      rows.map((r) => [...r.querySelectorAll('.flap')].map((f) => f.querySelector('b').textContent).join(' > ')).sort(),
    );
    assert.deepEqual(seen, want);
    assert.equal(
      await page.$$eval('#counter .flap .sheet:first-child b', (b) => b.map((x) => x.textContent).join('')),
      '030',
    );
  },
  async 'Space still draws after a button was clicked'() {
    const page = await board(3);
    await page.click('#menu summary');
    await page.click('#sound');
    await page.keyboard.press('Space');
    await running(page);
  },
  async 'a clicker goes through the swap list to the closing screen'() {
    const page = await board(10);
    await page.click('#bigGo');
    for (let i = 0; i < 10; i++) await page.keyboard.press('PageDown');
    assert.ok(await page.isVisible('#words'));
  },
  async 'starting over needs RESET'() {
    const page = await board(4),
      before = await saved(page);
    await page.click('#menu summary');
    await page.click('#reset');
    await page.waitForSelector('dialog[open]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    assert.deepEqual((await saved(page)).sets, before.sets);
  },
  async 'every department can be reached on the check screen'() {
    for (const n of [13, 28, 45]) {
      const page = await open();
      await load(
        page,
        Array.from({ length: 100 }, (_, i) => [
          i + 1,
          '',
          '',
          `Mr. Person${i} Surname${i}`,
          'Department ' + ((i % n) + 1),
        ]),
      );
      await page.waitForSelector('#check:visible');
      await page.waitForTimeout(300);
      const r = await page.$eval('#depts', (d) => {
        const box = d.getBoundingClientRect(),
          inside = (x) => {
            const q = x.getBoundingClientRect();
            return q.right <= box.right + 2 && q.bottom <= box.bottom + 2;
          };
        const seen = [...d.children].filter(inside).length;
        d.scrollTop = 1e5;
        return { seen, last: inside(d.lastElementChild) };
      });
      assert.ok(r.last, `${n} departments: the last cannot be reached`);
      assert.ok(r.seen >= Math.min(n, 28), `${n} departments: only ${r.seen} in view`);
      await page.close();
    }
  },
};

async function shots() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-board-'));
  for (const [name, size] of Object.entries({ projector: PROJECTOR, laptop: LAPTOP, phone: PHONE })) {
    const page = await open(size),
      snap = (n) => page.screenshot({ path: path.join(dir, `${name}-${n}.png`) });
    await snap('1-setup');
    await page.click('#sample');
    await page.waitForTimeout(400);
    await snap('2-check');
    await page.click('#toStage');
    await page.waitForTimeout(900);
    await snap('3-ready');
    await change(page, 's.shown = 4');
    await snap('4-board');
    await page.click('#toSwap');
    await page.waitForTimeout(400);
    await snap('5-swap');
    await change(page, 's.shown = 10');
    await page.waitForTimeout(1500);
    await snap('6-closing');
  }
  console.log('pictures: ' + dir);
}

(async () => {
  browser = await chromium.launch();
  let failed = 0;
  const queue = Object.entries(checks);
  const worker = async () => {
    for (let next; (next = queue.shift()); ) {
      try {
        await next[1]();
        console.log('ok    ' + next[0]);
      } catch (e) {
        failed++;
        console.log('FAIL  ' + next[0] + '\n      ' + e.message.split('\n').slice(0, 12).join('\n      '));
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker(), process.argv[2] === 'shots' ? shots() : null]);
  await browser.close();
  problems.forEach((p) => console.log('FAIL  ' + p));
  process.exitCode = failed || problems.length ? 1 : 0;
})();
