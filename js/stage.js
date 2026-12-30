/* The split flaps, the frame of lamps, the confetti and the sound. */
(function (root) {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v) => Math.min(1, Math.max(0, v));

  /* ---- a split flap. Whole names turn, never single letters, so Thai vowels stay with their consonants. ---- */
  const pen = document.createElement('canvas').getContext('2d'),
    widths = new Map();
  function measure(text, weight) {
    const k = weight + text;
    if (!widths.has(k)) {
      pen.font = `${weight} 100px "Chakra Petch", "Noto Sans Thai", Tahoma, sans-serif`;
      widths.set(k, pen.measureText(text).width / 100);
    }
    return widths.get(k);
  }
  const fit = (text, weight, size, width) => Math.min(size, (width / measure(text, weight)) * 0.98);

  class Flap {
    constructor(el) {
      this.el = el;
      el.classList.add('flap');
      this.sheets = ['top', 'low', 'top', 'low'].map((c) => {
        const s = document.createElement('div');
        s.className = 'sheet ' + c;
        s.append(document.createElement('b'), document.createElement('i'));
        el.append(s);
        return { el: s, base: 'sheet ' + c, card: null };
      });
      this.card = null;
    }
    paint(sheet, card) {
      if (sheet.card === card) return;
      sheet.card = card;
      const [b, i] = sheet.el.children;
      b.textContent = card ? card.text : '';
      i.textContent = (card && card.note) || '';
      i.hidden = !(card && card.note);
      b.style.fontSize = card && card.size ? card.size + 'px' : '';
      i.style.fontSize = card && card.noteSize ? card.noteSize + 'px' : '';
      sheet.el.className = sheet.base + (card && card.tone ? ' ' + card.tone : '');
    }
    /* t: 0 shows prev, 1 shows next */
    turn(prev, next, t) {
      const [top, low, foldTop, foldLow] = this.sheets,
        moving = t > 0 && t < 1;
      this.paint(top, t > 0 ? next : prev);
      this.paint(low, t < 1 ? prev : next);
      foldTop.el.style.visibility = moving && t < 0.5 ? 'visible' : 'hidden';
      foldLow.el.style.visibility = moving && t >= 0.5 ? 'visible' : 'hidden';
      if (moving && t < 0.5) {
        this.paint(foldTop, prev);
        foldTop.el.style.transform = `rotateX(${-t * 180}deg)`;
        foldTop.el.style.setProperty('--shade', t * 0.9);
      }
      if (moving && t >= 0.5) {
        this.paint(foldLow, next);
        foldLow.el.style.transform = `rotateX(${(1 - t) * 180}deg)`;
        foldLow.el.style.setProperty('--shade', (1 - t) * 0.9);
      }
      this.el.classList.toggle('moving', moving);
      this.card = t < 1 ? prev : next;
    }
    show(card) {
      this.turn(card, card, 1);
    }
    async flipTo(card, ms) {
      const prev = this.card,
        id = (this.id = (this.id || 0) + 1);
      if (calm.matches) return this.show(card);
      const t0 = performance.now();
      await new Promise((done) => {
        const step = (now) => {
          if (id !== this.id) return done();
          const t = clamp((now - t0) / ms);
          this.turn(prev, card, t * t * (3 - 2 * t));
          t < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      });
    }
  }

  /* A line of single flaps, for numbers and for the closing words. */
  class Line {
    constructor(el) {
      this.el = el;
      this.text = '';
      this.flaps = [];
    }
    set(text, ms, gap) {
      if (text === this.text) return;
      this.text = text;
      this.el.setAttribute('aria-label', text);
      if (this.flaps.length !== text.length) {
        this.el.replaceChildren();
        this.flaps = Array.from(text, () => {
          const d = document.createElement('div');
          this.el.append(d);
          const f = new Flap(d);
          f.show({ text: '' });
          return f;
        });
      }
      Array.from(text).forEach((c, i) => {
        const f = this.flaps[i];
        f.el.classList.toggle('gap', c === ' ' && text.trim() !== '');
        if (f.goal === c) return; // the goal, not the face: an older turn may still be waiting
        f.goal = c;
        const card = { text: c };
        clearTimeout(f.later);
        if (!ms) {
          f.id = (f.id || 0) + 1;
          f.show(card);
        } else f.later = setTimeout(() => f.flipTo(card, ms), i * (gap || 0));
      });
    }
  }

  /* ---- lamps: one for every guest, lit once their gift is settled ---- */
  const canvas = document.getElementById('lights'),
    g = canvas.getContext('2d');
  const PAPER = ['#ffc53d', '#ffffff', '#ff6b4a', '#a98be0'];
  const lamps = { total: 0, lit: 0, from: 0, to: 0, chase: false, party: false };
  let W = 0,
    H = 0,
    spots = [],
    bits = [],
    frame = 0,
    before = 0,
    rain = false,
    due = 0;

  function resize() {
    const r = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    canvas.width = W * r;
    canvas.height = H * r;
    g.setTransform(r, 0, 0, r, 0, 0);
    layout();
  }
  function layout() {
    const m = Math.max(12, Math.min(W / 1920, H / 1080) * 26),
      w = W - 2 * m,
      h = H - 2 * m,
      whole = 2 * (w + h);
    spots = Array.from({ length: lamps.total }, (_, i) => {
      let d = ((i + 0.5) / lamps.total) * whole;
      if (d < w) return [m + d, m];
      d -= w;
      if (d < h) return [W - m, m + d];
      d -= h;
      if (d < w) return [W - m - d, H - m];
      return [m, H - m - (d - w)];
    });
    wake();
  }
  function draw(now) {
    frame = 0;
    const dt = Math.min((now - before) / 1000 || 0, 0.05),
      s = Math.max(5, Math.min(W / 1920, H / 1080) * 9.5);
    before = now;
    g.clearRect(0, 0, W, H);
    const set = lamps.to - lamps.from;
    spots.forEach(([x, y], i) => {
      let on = i < lamps.lit ? 1 : 0;
      if (lamps.party && !calm.matches) on = (i + Math.floor(now / 260)) % 3 ? 1 : 0.25;
      else if (!on && lamps.chase && i >= lamps.from && i < lamps.to) {
        const p = (now / 110 - (i - lamps.from)) % set;
        on = Math.max(0.12, 1 - ((p + set) % set) * 0.28);
      }
      g.beginPath();
      g.arc(x, y, s, 0, 7);
      g.fillStyle = '#4a3578';
      g.fill();
      if (on) {
        g.globalAlpha = on * 0.22;
        g.fillStyle = '#ffc53d';
        g.beginPath();
        g.arc(x, y, s * 1.9, 0, 7);
        g.fill();
        g.globalAlpha = on;
        g.fillStyle = '#ffd36b';
        g.beginPath();
        g.arc(x, y, s, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      }
    });
    const u = Math.max(Math.min(W / 1920, H / 1080), 0.5);
    if (rain && !calm.matches && (due -= dt) <= 0) {
      due = 0.07;
      bits.push({
        x: Math.random() * W,
        y: -20,
        vx: (Math.random() - 0.5) * 90,
        vy: 80,
        pull: 170 + Math.random() * 90,
        r: Math.random() * 6,
        vr: (Math.random() - 0.5) * 3,
        f: Math.random() * 6,
        vf: 2 + Math.random() * 4,
        w: (12 + Math.random() * 12) * u,
        h: (8 + Math.random() * 8) * u,
        c: PAPER[Math.floor(Math.random() * 4)],
        life: 16,
      });
    }
    bits = bits.filter((b) => b.y < H + 40 && (b.life -= dt) > 0);
    for (const b of bits) {
      b.vy += (b.pull || 900) * dt;
      b.vx *= 1 - 1.4 * dt;
      b.vy *= 1 - 1.4 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      b.f += b.vf * dt;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.r);
      g.scale(1, Math.cos(b.f));
      g.fillStyle = b.c;
      g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      g.restore();
    }
    if (bits.length || (!calm.matches && (rain || lamps.party || lamps.chase))) wake();
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function setLamps(v) {
    const n = lamps.total;
    Object.assign(lamps, v);
    if (lamps.total !== n) layout();
    else wake();
  }
  function burst(x, y, count, power, spread) {
    if (calm.matches) return;
    const u = Math.max(Math.min(W / 1920, H / 1080), 0.5);
    for (let i = 0; i < count && bits.length < 900; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread,
        v = power * u * (0.35 + Math.random() * 0.9);
      bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: Math.random() * 6,
        vr: (Math.random() - 0.5) * 12,
        f: Math.random() * 6,
        vf: 4 + Math.random() * 10,
        w: (10 + Math.random() * 13) * u,
        h: (7 + Math.random() * 9) * u,
        c: PAPER[i % 4],
        life: 4.5,
      });
    }
    before = performance.now();
    wake();
  }
  function paperRain(v) {
    rain = v;
    wake();
  }
  function sweep() {
    bits = [];
    rain = false;
    wake();
  }

  /* ---- sound is made here, so there are no audio files ---- */
  let ac,
    out,
    noise,
    on = true;
  function wakeSound() {
    if (!on) return;
    try {
      if (!ac) {
        ac = new (root.AudioContext || root.webkitAudioContext)();
        out = ac.createDynamicsCompressor();
        out.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) {
      ac = null;
    }
  }
  const ready = () => on && ac && ac.state === 'running';
  function tone(freq, at, len, vol, type) {
    const o = ac.createOscillator(),
      v = ac.createGain(),
      t = ac.currentTime + at;
    o.type = type || 'triangle';
    o.frequency.value = freq;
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
  const bell = (at, vol) =>
    [523.25, 1046.5, 1318.5, 2093].forEach((f, k) => tone(f, at, 2.2 / (k + 1), vol / (k + 1), 'sine'));
  const sound = {
    wake: wakeSound,
    set(v) {
      on = v;
      if (!v && ac) ac.suspend();
    },
    clack(vol) {
      if (ready()) hiss(0, 0.035, vol, 1800 + Math.random() * 1400);
    },
    call() {
      if (ready()) {
        hiss(0, 0.05, 0.4, 1500);
        tone(220, 0, 0.08, 0.12, 'square');
      }
    },
    lock(i) {
      if (ready()) {
        const b = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i % 10] / 12);
        hiss(0, 0.12, 0.7, 900);
        tone(b, 0, 0.5, 0.28);
        tone(b * 1.5, 0.04, 0.5, 0.16);
      }
    },
    heart() {
      if (ready()) {
        tone(62, 0, 0.22, 0.9, 'sine');
        tone(55, 0.2, 0.24, 0.6, 'sine');
      }
    },
    slam() {
      if (ready()) {
        hiss(0, 0.5, 1, 700);
        tone(98, 0, 0.6, 0.6, 'sine');
        [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => tone(f, 0.05 + k * 0.05, 1, 0.2));
      }
    },
    bell() {
      if (ready()) bell(0, 0.45);
    },
    fanfare() {
      if (ready()) {
        bell(1, 0.4);
        [0, 0.2, 0.4, 0.6, 1].forEach((t, k) =>
          [1, 1.25, 1.5].forEach((m) =>
            tone([392, 392, 392, 523.25, 783.99][k] * m, t, k === 4 ? 2.4 : 0.3, 0.14, 'sawtooth'),
          ),
        );
        hiss(0, 1.4, 0.7, 3200);
      }
    },
  };

  addEventListener('resize', resize);
  resize();
  root.Stage = { Flap, Line, fit, measure, setLamps, burst, paperRain, sweep, calm, sound };
})(globalThis);
