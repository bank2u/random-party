/* One command for every test. Prints one line for each part, and the end of the output only when a part fails.
   node tools/test.js            everything except the server
   node tools/test.js rules      only the rules, about a second
   node tools/test.js board      only the gift board
   node tools/test.js sell       one lucky draw game: its rules, and every scene of it in a browser
   node tools/test.js trial      the lucky draw around the games
   node tools/test.js online     80 phones on the real server code, on this machine, with a big screen and then with
                                 phones only. Add a game, screen or phones to play only that: online sell phones
   node tools/test.js line       the line to the server, also a phone on a bad one. It is part of `online` too
   node tools/test.js robots     the robots of docs/rehearsal.md, alone on a server on this machine. Add games to play only
                                 those. `online` plays one game with them
   Browser tests need Playwright: npm install --no-save --no-package-lock playwright && npx playwright install chromium */
const { spawn, execSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
/* Everything runs on a copy, taken now. Files may then change while the tests run: without this, one save makes the
   server start again and cuts off every phone, which looks like a test that waited too short a time. */
const here = path.join(__dirname, '..'),
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'party-test-')),
  root = path.join(home, 'copy'),
  servers = new Set(),
  tests = new Set();
for (const f of execSync('git ls-files -coz --exclude-standard', { cwd: here }).toString().split('\0'))
  if (f && fs.existsSync(path.join(here, f))) fs.cpSync(path.join(here, f), path.join(root, f));
/* however this ends, no server and no copy stay behind */
process.on('exit', () => {
  for (const t of tests) t.kill();
  for (const s of servers)
    try {
      process.kill(-s.pid, 'SIGKILL');
    } catch (e) {
      /* it had stopped */
    }
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
});
for (const sign of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sign, () => process.exit(1));
const games = require('../game/games/order.json'),
  MODES = { screen: '', phones: 'phones' }, // as online.js calls them
  [what, ...rest] = process.argv.slice(2),
  only = rest.filter((x) => games.includes(x)),
  modes = rest.filter((x) => x in MODES);
const env = {
  ...process.env,
  NODE_PATH: [process.env.NODE_PATH, path.join(here, 'node_modules'), execSync('npm root -g').toString().trim()]
    .filter(Boolean)
    .join(path.delimiter),
};

let failed = 0;
const run = (name, cmd, args, more) =>
  new Promise((done) => {
    const began = Date.now(),
      p = spawn(cmd, args, { cwd: root, env: { ...env, ...more } });
    let out = '';
    tests.add(p);
    for (const s of [p.stdout, p.stderr]) s.on('data', (x) => (out += x));
    p.on('close', (code) => {
      tests.delete(p);
      console.log(`${code ? 'FAILED' : 'ok    '} ${name} (${Math.round((Date.now() - began) / 1000)} s)`);
      if (code) {
        failed++;
        const lines = out
          .split('\n')
          .filter((l) => !/^\s*(# Subtest|ok \d|duration_ms|type:|---|\.\.\.|1\.\.)/.test(l));
        console.log(lines.slice(-40).join('\n'));
      }
      done(!code);
    });
  });

const rules = (names) =>
  run('rules', 'node', [
    '--test',
    'game/tests/engine.test.js',
    'game/tests/line.test.js',
    'game/tests/server.test.js',
    'game/tests/chaos.test.js',
    ...(names === games ? ['tests/draw.test.js'] : []),
    ...names.map((g) => `game/games/${g}/test.js`),
  ]);
const board = () => run('gift board', 'node', ['tests/browser.js']);
const browser = (part) => run(part, 'node', ['game/tests/browser.js', '-', part]);

/* Two ports that nobody uses. Not ones that the system picks: it also gives those to every other program that asks for any port,
   and between our look and the start of the server one of them was given away. From 32768 on they are the system's */
const taken = new Set();
async function ports() {
  const net = require('net'),
    list = [];
  while (list.length < 2) {
    const port = 20000 + Math.floor(Math.random() * 12000);
    if (taken.has(port)) continue;
    taken.add(port);
    const free = await new Promise((r) => {
      const s = net.createServer();
      s.once('error', () => r(false));
      s.listen(port, '127.0.0.1', () => s.close(() => r(true)));
    });
    if (free) list.push(port);
  }
  return list;
}

/* the real server code on this machine, for as long as `work(url)` takes. It gives false when a test failed */
async function served(name, work) {
  const [port, inspector] = await ports(),
    data = path.join(home, name),
    log = data + '.log',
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
      data,
      '--var',
      'HOST_KEY:test-key',
      '--var',
      'CHECKIN_KEY:door-key',
    ],
    {
      cwd: path.join(root, 'game'),
      env,
      detached: true,
      stdio: ['ignore', fs.openSync(log, 'w'), fs.openSync(log, 'a')],
    },
  );
  servers.add(server);
  const tail = () => 'The end of its log:\n' + fs.readFileSync(log, 'utf8').split('\n').slice(-30).join('\n');
  const up = async () => {
    for (let i = 0; i < 120 && server.exitCode == null; i++) {
      if ((await fetch(url + '/play').catch(() => ({}))).ok) return true;
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  try {
    if (!(await up()))
      throw new Error(
        `The server for ${name} did not start${server.exitCode == null ? '' : ', it ended with ' + server.exitCode}. ${tail()}`,
      );
    if (!(await work(url))) console.log(tail());
  } finally {
    try {
      process.kill(-server.pid);
    } catch (e) {
      /* it had stopped */
    }
  }
}

const online = (g) =>
  served(g, async (url) => {
    let ok = true;
    for (const mode of modes.length ? modes : Object.keys(MODES))
      ok =
        (await run(`online ${g} ${mode}`, 'node', ['game/tests/online.js', url, 'test-key', '-', g, MODES[mode]])) &&
        ok;
    return ok;
  });
const weak = () => served('line', (url) => run('a bad line', 'node', ['game/tests/weak.js', url, 'test-key']));
const robots = (names) =>
  served('robots', async (url) => {
    const args = ['game/tests/robots.js', url, 'alone', 'games=' + names],
      more = { HOST_KEY: 'test-key', GITHUB_STEP_SUMMARY: '' }; // its report is for a real server
    return (
      (await run('robots and a real party', 'node', ['game/tests/guard.js', url, 'test-key'])) &&
      (await run('robots ' + names.join(', '), 'node', args, more))
    );
  });

(async () => {
  const odd = rest.find(
    (x) => !(games.includes(x) && ['online', 'robots'].includes(what)) && !(x in MODES && what === 'online'),
  );
  if (odd) throw new Error(`I do not know "${odd}" here`);
  if (!what) await Promise.all([rules(games), board(), browser('trial'), ...games.map(browser)]);
  else if (what === 'rules') await rules(games);
  else if (what === 'board') await Promise.all([run('rules', 'node', ['--test', 'tests/draw.test.js']), board()]);
  else if (what === 'trial') await browser('trial');
  else if (what === 'line') await Promise.all([rules([]), weak()]);
  else if (what === 'robots') await robots(only.length ? only : games);
  else if (what === 'online') {
    // fetched once, before any server: four npx at the same time install into one folder and delete each other's files
    execSync('npx --yes wrangler --version', { cwd: path.join(root, 'game'), env, stdio: 'pipe' });
    const once = !only.length && modes[0] !== 'screen' ? [weak(), robots(games.slice(0, 1))] : [];
    await Promise.all([...once, ...(only.length ? only : games).map(online)]);
  } else if (games.includes(what)) await Promise.all([rules([what]), browser(what)]);
  else throw new Error('Say nothing, or one of: rules, board, trial, line, robots, online, ' + games.join(', '));
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
