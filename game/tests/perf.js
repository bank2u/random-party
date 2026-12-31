/* How hard a slow phone and a slow computer have to work. It plays one round of each game with 70 guests, exactly as the server
   would send it, to the real play.html and screen.html, with the processor slowed down. Not a test: it prints numbers to compare
   before and after a change. Run it alone, twice, on the same machine:
   node game/tests/perf.js [phone,screen,host] [games, such as minority,sell] [folder of another copy of game/] */
const { chromium } = require('playwright'),
  path = require('node:path');
const [views, some, other] = process.argv.slice(2),
  home = path.resolve(other || path.join(__dirname, '..')),
  { E, seeded, party } = require('./load.js'),
  GAMES = some ? some.split(',') : require('../games/order.json'),
  SEEN = 6000, // of a longer scene only its first seconds
  VIEWS = {
    phone: { page: 'play.html', slow: 6, size: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 } },
    screen: { page: 'screen.html', slow: 2, size: { viewport: { width: 1920, height: 1080 } } },
    host: { page: 'host.html', slow: 4, size: { viewport: { width: 1440, height: 900 } } },
  };

/* one round as the server sends it: a list of scenes, each with its messages and when they come */
function record(game, view) {
  const rng = seeded(7),
    s = party(70, [game, game], [7, 4], { phones: view === 'phone' }),
    scenes = [];
  let was = '',
    names = '';
  const push = (scene, at) => {
    const v = E.view(s);
    let out;
    if (view === 'screen') out = JSON.stringify({ v, turn: 1 });
    else if (view === 'host') out = JSON.stringify({ d: E.desk(s), codes: {}, turn: 1 });
    else {
      const all = JSON.stringify(v.names),
        m = E.mine(s, 2, v);
      out = `{"m":${JSON.stringify(m)},"v":${JSON.stringify(E.show(v))}${all === names ? '' : `,"names":${all}`}}`;
      names = all;
    }
    const same = out.replace(/"left":[\d.]+/g, '').replace(/"ran":[\d.]+/g, '');
    if (view === 'phone' && same === was) return;
    was = same;
    scene.list.push([at, out]);
  };
  for (let i = 0; i < 12 && s.phase !== 'settled'; i++) {
    const scene = { phase: s.phase, list: [], ms: 0 };
    scenes.push(scene);
    const here = s.phase + (s.g ? s.g.q : '');
    for (let t = 0; t < 60000 && s.phase + (s.g ? s.g.q : '') === here; t += 100) {
      if (t % 200 === 0 && t <= SEEN) push(scene, (scene.ms = t));
      if (E.step(s) && s.phase !== 'offer' && t >= (s.phase === 'winners' ? 700 : 2500))
        E.act(s, { type: 'next' }, rng);
      E.tick(s, 100, rng);
      globalThis.Sample.play(s, (a) => E.act(s, a, rng) && t <= SEEN && push(scene, t), 0, rng);
    }
  }
  return scenes;
}

/* what the browser says it did. `paint` is the drawing that the main thread orders, `raster` the drawing itself, on other threads.
   `work` is the true total. `script` counts a function that a timer calls twice */
const KINDS = {
  work: ['RunTask'],
  script: ['FunctionCall', 'TimerFire', 'EvaluateScript', 'FireAnimationFrame'],
  style: ['UpdateLayoutTree', 'RecalculateStyles'],
  layout: ['Layout'],
  paint: ['PrePaint', 'Paint', 'Layerize', 'Commit', 'UpdateLayer'],
  raster: ['RasterTask'],
};
function count(trace, marks) {
  const main = trace.find(
      (e) =>
        e.name === 'thread_name' &&
        e.args.name === 'CrRendererMain' &&
        trace.some((x) => x.pid === e.pid && x.tid === e.tid && x.name === 'TimerFire'),
    ),
    out = marks.map(() => ({ worst: 0, long: 0 }));
  for (const e of trace) {
    if (!e.dur || e.pid !== main.pid) continue;
    const kind = Object.keys(KINDS).find((k) => KINDS[k].includes(e.name)),
      i = marks.findIndex((m) => e.ts >= m.from && e.ts < m.to);
    if (!kind || i < 0 || (kind !== 'raster' && e.tid !== main.tid)) continue;
    const ms = e.dur / 1000;
    out[i][kind] = (out[i][kind] || 0) + ms;
    if (kind === 'work') {
      out[i].worst = Math.max(out[i].worst, ms);
      if (ms > 50) out[i].long++;
    }
  }
  return out;
}

(async () => {
  const browser = await chromium.launch();
  for (const view of views ? views.split(',') : Object.keys(VIEWS)) {
    const { page, slow, size } = VIEWS[view];
    console.log(
      `\n${view}, ${slow} times slower. Milliseconds of work for each second, the longest single task, and how many took over 50 ms`,
    );
    for (const game of GAMES) {
      const p = await (await browser.newContext(size)).newPage(),
        cdp = await p.context().newCDPSession(p);
      p.on('pageerror', (e) => console.log('ERROR', e.message));
      await p.addInitScript(() => {
        localStorage.setItem('lucky-key', 'x');
        window.WebSocket = class {
          constructor() {
            this.readyState = 1;
            window.line = this;
          }
          send(x) {
            if (x === 'ping') setTimeout(() => this.onmessage && this.onmessage({ data: 'pong' }));
          }
          close() {}
        };
      });
      await p.goto(`file://${home}/${page}#ABCD2345`);
      if (view === 'screen') await p.evaluate(() => (document.getElementById('begin').style.display = 'none'));
      await p.waitForTimeout(500);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
      await browser.startTracing(p, {
        categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'blink.user_timing'],
      });
      const scenes = record(game, view);
      for (const [i, scene] of scenes.entries())
        await p.evaluate(
          ({ list, ms, i }) =>
            new Promise((done) => {
              performance.mark('scene' + i);
              for (const [at, data] of list) setTimeout(() => window.line.onmessage({ data }), at);
              setTimeout(done, ms);
            }),
          { ...scene, i },
        );
      await p.evaluate(() => performance.mark('scene99'));
      const { traceEvents } = JSON.parse(await browser.stopTracing()),
        at = traceEvents
          .filter((e) => /^scene\d+$/.test(e.name))
          .map((e) => e.ts)
          .sort((a, b) => a - b),
        found = count(
          traceEvents,
          scenes.map((x, i) => ({ from: at[i], to: at[i + 1] })),
        ),
        all = {};
      const line = (name, x, ms) => {
        const n = (k) => String(Math.round(((x[k] || 0) / ms) * 1000)).padStart(4);
        console.log(
          `${name.padEnd(14)} main ${n('work')} = script${n('script')} style${n('style')} layout${n('layout')} paint${n('paint')} | raster ${n('raster')} | longest ${String(Math.round(x.worst)).padStart(4)} | over 50: ${x.long}`,
        );
      };
      scenes.forEach((x, i) => {
        for (const k in found[i])
          all[k] = k === 'worst' ? Math.max(all[k] || 0, found[i][k]) : (all[k] || 0) + found[i][k];
        line('  ' + x.phase, found[i], (at[i + 1] - at[i]) / 1000);
      });
      line(game + ' ALL', all, (at[at.length - 1] - at[0]) / 1000);
      await p.context().close();
    }
  }
  await browser.close();
})();
