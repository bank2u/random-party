/* The paper chain, the confetti and the sound. */
(function (root) {
  'use strict';
  const COLORS = ['#ffb800', '#ff7352', '#ffffff', '#ff9ec4'];
  /* the last link must not match the first one it closes onto */
  const color = (i) => COLORS[i && i === chain.total - 1 && i % COLORS.length === 0 ? 2 : i % COLORS.length];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.getElementById('paper'), g = canvas.getContext('2d');
  const chain = { total: 0, links: [], ring: 0, ringTo: 0 };
  let W = 0, H = 0, bits = [], frame = 0, before = 0, snow = false, due = 0;

  function resize() {
    const r = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * r; canvas.height = H * r;
    g.setTransform(r, 0, 0, r, 0, 0);
    wake();
  }

  /* Where link i hangs (three swags along the top), and where it sits once the circle is closed. */
  function place(i) {
    const n = Math.max(chain.total, 1), small = W <= 900;
    const pitch = Math.min((W * 0.94) / n, Math.max(26, W * 0.038)), span = pitch * n;
    const u = (i + 0.5) / n, top = small ? 26 : H * 0.045, sag = (small ? 56 : H * 0.095) * Math.min(1, span / (W * 0.5));
    const v = (u * 3) % 1;
    const hang = { x: (W - span) / 2 + u * span, y: top + sag * 4 * v * (1 - v), a: Math.atan((sag * 4 * (1 - 2 * v) * 3) / span), s: Math.max(pitch * 1.6, 13) };
    if (!chain.ring) return hang;
    const R = Math.min(W * 0.44, H * 0.38), a = u * Math.PI * 2 - Math.PI / 2, t = chain.ring < 0.5 ? 4 * chain.ring ** 3 : 1 - (-2 * chain.ring + 2) ** 3 / 2;
    const mix = (p, q) => p + (q - p) * t;
    return { x: mix(hang.x, W / 2 + R * Math.cos(a)), y: mix(hang.y, H * (small ? 0.4 : 0.43) + R * Math.sin(a)), a: mix(hang.a, a + Math.PI / 2), s: mix(hang.s, Math.min(((Math.PI * 2 * R) / n) * 1.6, R * 0.5)) };
  }

  function arc(i, p, lower) {
    const flat = i % 2;
    g.save();
    g.translate(p.x, p.y); g.rotate(p.a);
    g.strokeStyle = color(i); g.lineWidth = p.s * (flat ? 0.2 : 0.24);
    g.beginPath();
    g.ellipse(0, 0, p.s * 0.44, p.s * (flat ? 0.17 : 0.4), 0, lower ? -0.06 : Math.PI - 0.06, lower ? Math.PI + 0.06 : Math.PI * 2 + 0.06);
    g.stroke();
    g.restore();
  }

  function draw(now) {
    frame = 0;
    const dt = Math.min((now - before) / 1000 || 0, 0.05);
    before = now;
    g.clearRect(0, 0, W, H);
    let busy = false;
    if (chain.ring !== chain.ringTo) {
      chain.ring = calm.matches ? chain.ringTo : Math.min(chain.ringTo, chain.ring + dt / 1.9);
      busy = true;
    }
    if (chain.total) {
      if (chain.links.length < chain.total) {
        g.beginPath(); g.strokeStyle = 'rgb(213 220 255 / .6)'; g.lineWidth = Math.max(2, W / 900);
        for (let i = 0; i < chain.total; i += 0.25) { const p = place(Math.min(i, chain.total - 1)); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }
        g.stroke();
      }
      const at = chain.links.map((l, i) => {
        const p = place(i);
        if (!l.from) return p;
        const t = Math.min((now - l.start) / 750, 1);
        if (t >= 1) { l.from = null; return p; }
        busy = true;
        const k = t < 0 ? 0 : 1 - (1 - t) ** 3;
        return { x: l.from.x + (p.x - l.from.x) * k, y: l.from.y + (p.y - l.from.y) * k - Math.sin(Math.PI * k) * H * 0.05, a: p.a + (1 - k) * 5, s: l.from.s + (p.s - l.from.s) * k };
      });
      at.forEach((p, i) => arc(i, p, false));
      at.forEach((p, i) => arc(i, p, true));
    }
    if (snow && !calm.matches && (due -= dt) <= 0) {
      due = 0.09;
      const u = Math.max(W / 1920, 0.5);
      bits.push({ x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * 90, vy: 60, drift: 170 + Math.random() * 90, r: Math.random() * 6, vr: (Math.random() - 0.5) * 3, f: Math.random() * 6, vf: 2 + Math.random() * 4, w: (12 + Math.random() * 12) * u, h: (8 + Math.random() * 8) * u, c: color(Math.floor(Math.random() * 4)), life: 14 });
    }
    bits = bits.filter((b) => b.y < H + 40 && (b.life -= dt) > 0);
    for (const b of bits) {
      b.vy += (b.drift || 900) * dt; b.vx *= 1 - 1.4 * dt; b.vy *= 1 - 1.4 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.f += b.vf * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.f));
      g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore();
    }
    if (busy || bits.length || (snow && !calm.matches)) wake();
  }
  function wake() { if (!frame) frame = requestAnimationFrame(draw); }

  function setChain(total, done, closed) {
    chain.total = total;
    chain.links = Array.from({ length: done }, () => ({ from: null }));
    chain.ring = chain.ringTo = closed ? 1 : 0;
    wake();
  }
  function addLink(box) {
    chain.links.push(box && !calm.matches ? { from: { x: box.right - box.height / 2, y: box.top + box.height / 2, s: Math.min(box.height * 0.9, 200) }, start: performance.now() + 250 } : { from: null });
    wake();
  }
  function closeRing() { chain.ringTo = 1; before = performance.now(); wake(); }

  /* Paper falling slowly while the room waits, and after the circle closes. */
  function snowfall(v) { snow = v; if (v) { before = performance.now(); wake(); } }
  function sweep() { bits = []; snow = false; wake(); }

  function confetti(x, y, count, power, spread) {
    if (calm.matches) return;
    const u = Math.max(W / 1920, 0.5);
    for (let i = 0; i < count && bits.length < 900; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread, v = power * u * (0.35 + Math.random() * 0.9);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, f: Math.random() * 6, vf: 4 + Math.random() * 10, w: (10 + Math.random() * 12) * u, h: (7 + Math.random() * 8) * u, c: color(i), life: 4.5 });
    }
    before = performance.now();
    wake();
  }

  /* Sound is made here, so there are no audio files to load. */
  let ac, out, noise, on = true;
  function wakeSound() {
    if (!on) return;
    try {
      if (!ac) {
        ac = new (root.AudioContext || root.webkitAudioContext)();
        out = ac.createDynamicsCompressor(); out.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { ac = null; }
  }
  const ready = () => on && ac && ac.state === 'running';
  function tone(freq, at, len, vol, type) {
    const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + at;
    o.type = type || 'triangle'; o.frequency.value = freq;
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(v).connect(out); o.start(t); o.stop(t + len);
  }
  function hiss(at, len, vol, freq) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime + at;
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(v).connect(out); s.start(t, Math.random() * 0.5, len);
  }
  const sound = {
    wake: wakeSound,
    set(v) { on = v; if (!v && ac) ac.suspend(); },
    tick(p) { if (ready()) { hiss(0, 0.05, 0.35 + p * 0.3, 1400 + p * 1200); tone(300 + p * 420, 0, 0.06, 0.12, 'square'); } },
    beat(n) { if (ready()) { tone(130, 0, 0.5, 0.6, 'sine'); hiss(0, 0.18, 0.5, 400); tone(440 + (3 - n) * 110, 0, 0.3, 0.2); } },
    land(i) { if (ready()) { hiss(0, 0.35, 0.8, 2600); const b = 392 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12); [1, 1.25, 1.5, 2].forEach((m, k) => tone(b * m, k * 0.05, 0.7, 0.22)); } },
    finale() { if (ready()) { [0, 0.18, 0.36, 0.54, 0.9].forEach((t, k) => { [1, 1.25, 1.5].forEach((m) => tone([392, 392, 392, 523.25, 783.99][k] * m, t, k === 4 ? 2 : 0.3, 0.2, 'sawtooth')); hiss(t, k === 4 ? 0.9 : 0.12, 0.6, 3000); }); } },
  };

  addEventListener('resize', resize);
  resize();
  root.Stage = { setChain, addLink, closeRing, confetti, snowfall, sweep, color, calm, sound };
})(globalThis);
