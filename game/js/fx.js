/* Paper bits on the big screen, and sound made in the browser. */
(function (root) {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)'),
    PAPER = ['#ffd23f', '#ffffff', '#d93a1e', '#1f7a5a', '#8fc8f4'];
  let g,
    cv,
    bits = [],
    frame = 0,
    before = 0;
  const FINE = 0.5; // the paper falls fast, so half the points are enough, and that is a quarter of the work
  function attach(canvas) {
    cv = canvas;
    cv.width = 1920 * FINE;
    cv.height = 1080 * FINE;
    cv.hidden = true; // a sheet of glass over the whole picture costs something even when it is empty
    g = cv.getContext('2d');
  }
  function draw(now) {
    frame = 0;
    const dt = Math.min((now - before) / 1000 || 0, 0.05);
    before = now;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    bits = bits.filter((b) => b.y < 1120 && (b.life -= dt) > 0);
    for (const b of bits) {
      b.vy += 900 * dt;
      b.vx *= 1 - 1.4 * dt;
      b.vy *= 1 - 1.4 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      b.f += b.vf * dt;
      const c = Math.cos(b.r) * FINE,
        s = Math.sin(b.r) * FINE,
        f = Math.cos(b.f);
      g.setTransform(c, s, -s * f, c * f, b.x * FINE, b.y * FINE);
      g.fillStyle = b.c;
      g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    }
    if (bits.length) frame = requestAnimationFrame(draw);
    else cv.hidden = true;
  }
  function burst(x, y, count, power, spread) {
    if (calm.matches || !g) return;
    for (let i = 0; i < count && bits.length < 700; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread,
        v = power * (0.3 + Math.random());
      bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: Math.random() * 6,
        vr: (Math.random() - 0.5) * 12,
        f: Math.random() * 6,
        vf: 4 + Math.random() * 9,
        w: 12 + Math.random() * 16,
        h: 9 + Math.random() * 10,
        c: PAPER[i % 5],
        life: 4.5,
      });
    }
    cv.hidden = false;
    if (!frame) {
      before = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }
  function sweep() {
    bits = [];
  }

  let ac,
    out,
    noise,
    on = false;
  function set(v) {
    on = v;
    try {
      if (!v) {
        if (ac) ac.suspend();
        return;
      }
      if (!ac) {
        ac = new (root.AudioContext || root.webkitAudioContext)();
        out = ac.createDynamicsCompressor();
        out.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      ac.resume();
    } catch (e) {
      ac = null;
    }
  }
  const ready = () => on && ac && ac.state === 'running';
  function tone(freq, at, len, vol, type, to) {
    const o = ac.createOscillator(),
      v = ac.createGain(),
      t = ac.currentTime + at;
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(vol, t + 0.008);
    v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(v).connect(out);
    o.start(t);
    o.stop(t + len);
  }
  function hiss(at, len, vol, freq) {
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      v = ac.createGain(),
      t = ac.currentTime + at;
    s.buffer = noise;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.9;
    v.gain.setValueAtTime(vol, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(v).connect(out);
    s.start(t, Math.random() * 0.5, len);
  }
  const S = {
    tick: () => {
      hiss(0, 0.04, 0.4, 2400);
      tone(880, 0, 0.06, 0.12, 'square');
    },
    tap: () => tone(620 + Math.random() * 200, 0, 0.07, 0.07),
    lock: () => {
      hiss(0, 0.15, 0.8, 800);
      tone(196, 0, 0.4, 0.4);
    },
    slam: () => {
      hiss(0, 0.4, 1, 260);
      tone(74, 0, 0.5, 0.9, 'sine');
    },
    off: () => tone(330, 0, 0.16, 0.18, 'triangle', 150),
    good: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => tone(f, k * 0.07, 0.9, 0.2)),
    open: () => {
      hiss(0, 0.3, 0.5, 3000);
      [392, 523.25, 783.99].forEach((f, k) => tone(f, 0.05 + k * 0.09, 0.8, 0.22));
    },
    grand: () => {
      [0, 0.2, 0.4, 0.6, 1].forEach((t, k) =>
        [1, 1.25, 1.5].forEach((m) =>
          tone([392, 392, 392, 523.25, 783.99][k] * m, t, k === 4 ? 2.2 : 0.3, 0.13, 'sawtooth'),
        ),
      );
      hiss(0, 1.4, 0.5, 3200);
    },
  };
  const sound = { set };
  for (const k in S)
    sound[k] = () => {
      if (ready()) S[k]();
    };
  root.Fx = { attach, burst, sweep, sound, calm };
})(globalThis);
