/* One command for every test. Prints one line for each part, and the end of the output only when a part fails.
   node tools/test.js            everything except the server
   node tools/test.js rules      only the rules, about a second
   node tools/test.js board      only the gift board
   node tools/test.js sell       one lucky draw game: its rules, and every scene of it in a browser
   node tools/test.js trial      the lucky draw around the games
   node tools/test.js online     70 phones on the real server code, on this machine. Add a game to play only that one
   Browser tests need Playwright: npm install --no-save --no-package-lock playwright && npx playwright install chromium */
const { spawn, execSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const root = path.join(__dirname, '..'),
  games = require('../game/games/order.json'),
  [what, only] = process.argv.slice(2);
const env = {
  ...process.env,
  NODE_PATH: [process.env.NODE_PATH, execSync('npm root -g').toString().trim()].filter(Boolean).join(path.delimiter),
};

let failed = 0;
const run = (name, cmd, args) =>
  new Promise((done) => {
    const began = Date.now(),
      p = spawn(cmd, args, { cwd: root, env });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (x) => (out += x));
    p.on('close', (code) => {
      console.log(`${code ? 'FAILED' : 'ok    '} ${name} (${Math.round((Date.now() - began) / 1000)} s)`);
      if (code) {
        failed++;
        const lines = out
          .split('\n')
          .filter((l) => !/^\s*(# Subtest|ok \d|duration_ms|type:|---|\.\.\.|1\.\.)/.test(l));
        console.log(lines.slice(-40).join('\n'));
      }
      done();
    });
  });

const rules = (names) =>
  run('rules', 'node', [
    '--test',
    'game/tests/engine.test.js',
    ...(names === games ? ['tests/draw.test.js'] : []),
    ...names.map((g) => `game/games/${g}/test.js`),
  ]);
const board = () => run('gift board', 'node', ['tests/browser.js']);
const browser = (part) => run(part, 'node', ['game/tests/browser.js', '-', part]);

/* two ports that nobody uses, held together until both are known, so that no two servers can get the same one */
const taken = new Set();
async function ports() {
  const net = require('net'),
    held = [];
  while (held.length < 2) {
    const s = net.createServer();
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    if (taken.has(s.address().port)) s.close();
    else {
      taken.add(s.address().port);
      held.push(s);
    }
  }
  const list = held.map((s) => s.address().port);
  await Promise.all(held.map((s) => new Promise((r) => s.close(r))));
  return list;
}

async function online(names) {
  const [port, inspector] = await ports(),
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'lucky-draw-')),
    url = `http://127.0.0.1:${port}`;
  const server = spawn(
    'npx',
    [
      '--yes',
      'wrangler',
      'dev',
      '--port',
      port,
      '--inspector-port',
      inspector,
      '--persist-to',
      home,
      '--var',
      'HOST_KEY:test-key',
    ],
    { cwd: path.join(root, 'game'), env, detached: true, stdio: 'ignore' },
  );
  const up = async () => {
    for (let i = 0; i < 120; i++) {
      if ((await fetch(url + '/play').catch(() => ({}))).ok) return true;
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  try {
    if (!(await up())) throw new Error('The server did not start. Try it by hand: cd game && npx wrangler dev');
    for (const mode of ['', 'phones'])
      await run(`online ${names.join(', ')} ${mode}`, 'node', [
        'game/tests/online.js',
        url,
        'test-key',
        '-',
        names.join(),
        mode,
      ]);
  } finally {
    process.kill(-server.pid);
    fs.rmSync(home, { recursive: true, force: true });
  }
}

(async () => {
  if (only && !games.includes(only)) throw new Error('No such game: ' + only);
  if (!what) await Promise.all([rules(games), board(), browser('trial'), ...games.map(browser)]);
  else if (what === 'rules') await rules(games);
  else if (what === 'board') await Promise.all([run('rules', 'node', ['--test', 'tests/draw.test.js']), board()]);
  else if (what === 'trial') await browser('trial');
  else if (what === 'online') await (only ? online([only]) : Promise.all(games.map((g) => online([g]))));
  else if (games.includes(what)) await Promise.all([rules([what]), browser(what)]);
  else throw new Error('Say nothing, or one of: rules, board, trial, online, ' + games.join(', '));
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
