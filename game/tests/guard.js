/* Robots never touch a party that people made: one name that is not theirs, and they stop before they change anything.
   Started by: node tools/test.js robots */
const { spawn } = require('node:child_process'),
  assert = require('node:assert'),
  path = require('node:path');
const [url, key] = process.argv.slice(2),
  nap = (ms) => new Promise((r) => setTimeout(r, ms));
let desk = null;
const until = async (f, what) => {
  for (const end = Date.now() + 15000; !f(); await nap(30))
    if (Date.now() > end) throw new Error('Waited too long: ' + what);
};
const robots = (mode, pass) =>
  new Promise((done) => {
    const p = spawn('node', [path.join(__dirname, 'robots.js'), url, mode], {
      env: { ...process.env, HOST_KEY: pass, GITHUB_STEP_SUMMARY: '' },
    });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (x) => (out += x));
    const late = setTimeout(() => p.kill('SIGKILL'), 15000); // it should have stopped at once
    p.on('close', (code) => {
      clearTimeout(late);
      done({ code, out });
    });
  });

(async () => {
  const w = new WebSocket(url.replace(/^http/, 'ws') + '/ws', { headers: { Origin: url } }),
    order = (a) => w.send(JSON.stringify({ a }));
  w.onmessage = (e) => (desk = JSON.parse(e.data));
  await new Promise((r) => (w.onopen = r));
  w.send(JSON.stringify({ hello: 'host', key }));
  await until(() => desk, 'the desk');
  const guests = [
    { name: 'แขก 1' },
    { name: 'Somebody real' },
    ...Array.from({ length: 68 }, (_, i) => ({ name: 'แขก ' + (i + 3) })),
  ];
  order({ type: 'setup', guests, rounds: [{ game: 'stop', prizes: ['Cup'] }], quiz: {} });
  await until(() => desk.d && desk.d.guests[1].name === guests[1].name, 'a party');
  const before = JSON.stringify([desk.d.guests, desk.codes, desk.turn]);
  const tried = await Promise.all([...['alone', 'host', 'play'].map((m) => robots(m, key)), robots('alone', 'nope')]);
  for (const { code, out } of tried) assert.equal(code, 1, out);
  for (const { out } of tried.slice(0, 3)) {
    assert.match(out, /รายชื่อที่หุ่นยนต์ไม่ได้สร้าง/);
    assert.ok(!out.includes('Somebody'), 'they print no names');
  }
  assert.match(tried[3].out, /รหัสพิธีกรไม่ตรง/);
  assert.ok(!tried.some((x) => x.out.includes(key)), 'they print no key');
  await nap(300);
  assert.equal(JSON.stringify([desk.d.guests, desk.codes, desk.turn]), before, 'the party is as it was');
  order({ type: 'erase', word: 'RESET' });
  await until(() => desk.empty, 'an empty server');
  process.exit(0);
})().catch((e) => {
  console.error(e.stack || e);
  process.exit(1);
});
