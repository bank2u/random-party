/* Robots never touch a party that people made: one name that is not theirs, and they stop before they change anything.
   Started by: node tools/test.js robots */
const { spawn } = require('node:child_process'),
  assert = require('node:assert'),
  path = require('node:path');
const [url, key] = process.argv.slice(2),
  nap = (ms) => new Promise((r) => setTimeout(r, ms));
if (!/^http:\/\/127\.0\.0\.1:/.test(url))
  throw new Error('It writes over what is on the server, so only on this machine');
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
  const list = [
      { name: 'แขก 1' },
      { name: 'Somebody real' },
      ...Array.from({ length: 68 }, (_, i) => ({ name: 'แขก ' + (i + 3) })),
    ],
    real = () => !!desk.d && desk.d.guests[1].name === list[1].name,
    save = () => order({ type: 'setup', guests: list, rounds: [{ game: 'stop', prizes: ['Cup'] }], quiz: {} }),
    now = () => JSON.stringify([desk.d.guests.map((p) => [p.name, p.here, p.won]), desk.codes, desk.d.phase]);
  const stopped = ({ code, out }) => {
    assert.equal(code, 1, out);
    assert.match(out, /รายชื่อที่หุ่นยนต์ไม่ได้สร้าง/);
    assert.ok(!out.includes('Somebody') && !out.includes(key), 'they print no name and no key');
  };

  // the real list is there before they come
  save();
  await until(real, 'a party');
  let before = now();
  const [wrong, ...tried] = await Promise.all([
    robots('alone', 'nope'),
    ...['alone', 'host', 'play'].map((m) => robots(m, key)),
  ]);
  tried.forEach(stopped);
  assert.equal(wrong.code, 1);
  assert.match(wrong.out, /รหัสพิธีกรไม่ตรง/);
  await nap(300);
  assert.equal(now(), before, 'the party is as it was');
  order({ type: 'erase', word: 'RESET' });
  await until(() => desk.empty, 'an empty server');

  // the owner saves it while they are at it
  const busy = robots('alone', key);
  await until(() => desk.d && desk.d.guests.filter((p) => p.phone === 'on').length > 60, 'the robots');
  save();
  await until(real, 'the real list');
  before = JSON.parse(now());
  stopped(await busy);
  await nap(300);
  const after = JSON.parse(now());
  assert.deepEqual(after, before, 'and it stays as it was saved');
  order({ type: 'erase', word: 'RESET' });
  await until(() => desk.empty, 'an empty server');
  process.exit(0);
})().catch((e) => {
  console.error(e.stack || e);
  process.exit(1);
});
