/* Names, checks and the draw itself. No DOM, so it also runs in Node for the tests. */
(function (root) {
  'use strict';

  const clean = (v) => String(v == null ? '' : v).normalize('NFC').replace(/[\s\u00a0\u200b\ufeff]+/g, ' ').trim();
  const words = (s) => s.split(' ').filter(Boolean);
  const THAI_LEAD = /^[เแโใไ]/;            // vowels written before their consonant
  const THAI_DEPENDENT = /^[ะ-ฺๅ-๎]/;      // cannot begin a word
  const HEADER_NO = /^(no\.?|number|#|ลำดับ|ลำดับที่|ที่)$/i;

  function stripTitle(full) {
    let s = full, stripped = false;
    for (;;) {
      const m = s.match(/^(?:[^\s.]+\.)+\s*/);
      if (!m) break;
      const rest = s.slice(m[0].length);
      if (words(rest).length < 2) {
        if (stripped || !rest || /^[A-Za-z]\.\s*$/.test(m[0])) break;
      } else if (stripped && /^[A-Za-z]\.\s*$/.test(m[0])) break;   // a first initial, not a title
      s = rest;
      stripped = true;
    }
    if (stripped) return s;
    const en = s.match(/^(mr|mrs|ms|miss|dr|khun)\s+(?=\S+\s+\S)/i);
    if (en) return s.slice(en[0].length);
    const th = s.match(/^(นางสาว|นาย|นาง|คุณ)\s*/);
    if (th) {
      const rest = s.slice(th[0].length);
      if (rest && !THAI_DEPENDENT.test(rest)) return rest;
    }
    return s;
  }

  const tidyCase = (w) => (/[A-Z]/i.test(w) && w.length > 1 && (w === w.toUpperCase() || w === w.toLowerCase()))
    ? w.toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : w;

  function splitName(raw) {
    const parts = words(stripTitle(clean(raw)));
    return { first: tidyCase(parts[0] || ''), last: tidyCase(parts.slice(1).join(' ')) };
  }

  const graphemes = (s) => typeof Intl !== 'undefined' && Intl.Segmenter
    ? Array.from(new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s), (g) => g.segment) : Array.from(s);

  function displayName(p, letters) {
    if (!p.last) return p.first;
    if (!letters || letters === 1) {
      const s = p.last.replace(THAI_LEAD, '') || p.last;
      return p.first + ' ' + Array.from(s)[0].toUpperCase() + '.';
    }
    const g = graphemes(p.last);
    return p.first + ' ' + (letters >= g.length ? p.last : g.slice(0, letters).join('').trim() + '.');
  }

  /* One surname letter, more only when two people in a department would look the same. */
  function labelPeople(people) {
    const groupBy = (list, fn) => {
      const m = new Map();
      list.forEach((p) => { const k = fn(p); m.has(k) ? m.get(k).push(p) : m.set(k, [p]); });
      return [...m.values()];
    };
    people.forEach((p) => { p.label = displayName(p, 1); });
    const key = (p) => p.label.toLowerCase() + '|' + p.deptKey;
    for (const group of groupBy(people, key)) {
      if (group.length < 2) continue;
      const max = Math.max(...group.map((p) => graphemes(p.last).length));
      for (let n = 2; n <= max; n++) {
        group.forEach((p) => { p.label = displayName(p, n); });
        if (new Set(group.map(key)).size === group.length) break;
      }
      for (const same of groupBy(group, key)) {
        if (same.length > 1) same.forEach((p) => { p.label += ' (' + (p.no || 'row ' + p.row) + ')'; });
      }
    }
    return people;
  }

  /* rows: [{ row, cells: [A, B, C] }] */
  function readPeople(rows) {
    const people = [], notes = [], names = new Map(), depts = new Map();
    rows.forEach(({ row, cells }, i) => {
      const [no, name, dept] = [0, 1, 2].map((c) => clean(cells[c]));
      if (!no && !name && !dept) return;
      if (i === 0 && HEADER_NO.test(no)) { notes.push('Row ' + row + ' looks like a heading, so it was left out.'); return; }
      if (!name) { notes.push('Row ' + row + ' has no name in column B, so it was left out.'); return; }
      const { first, last } = splitName(name);
      if (!last) notes.push('Row ' + row + ' has no last name: ' + name + '.');
      if (!dept) notes.push('Row ' + row + ' has no department: ' + name + '.');
      const deptKey = dept.toLowerCase();
      if (!depts.has(deptKey)) depts.set(deptKey, dept || 'No department');
      const nameKey = (first + ' ' + last).toLowerCase();
      if (names.has(nameKey)) notes.push('Row ' + row + ' repeats the name in row ' + names.get(nameKey) + ': ' + name + '. Both are in the draw.');
      else names.set(nameKey, row);
      people.push({ row, no, name, first, last, dept: depts.get(deptKey), deptKey });
    });
    return { people: labelPeople(people), notes };
  }

  function departments(people) {
    const m = new Map();
    people.forEach((p) => { const d = m.get(p.deptKey) || { name: p.dept, count: 0 }; d.count++; m.set(p.deptKey, d); });
    return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  /* In one circle, a department of m among n people must give to itself at least 2m - n times. */
  function fewestSame(people) {
    const d = departments(people);
    return d.length ? Math.max(0, 2 * d[0].count - people.length) : 0;
  }

  function randomInt(n) {
    const limit = Math.floor(0x100000000 / n) * n, buf = new Uint32Array(1);
    do { root.crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % n;
  }

  function shuffle(list, rnd) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function countSame(order, people) {
    let c = 0;
    for (let i = 0; i < order.length; i++) {
      if (people[order[i]].deptKey === people[order[(i + 1) % order.length]].deptKey) c++;
    }
    return c;
  }

  /* Always reaches the minimum: largest department first into every other seat, then the seats between. */
  function dealtOrder(people, rnd) {
    const n = people.length, groups = new Map();
    shuffle(people.map((_, i) => i), rnd).forEach((i) => {
      const k = people[i].deptKey; groups.has(k) ? groups.get(k).push(i) : groups.set(k, [i]);
    });
    const queue = [...groups.values()].sort((a, b) => b.length - a.length).flat();
    const order = new Array(n);
    let q = 0;
    for (let s = 0; s < n; s += 2) order[s] = queue[q++];
    for (let s = 1; s < n; s += 2) order[s] = queue[q++];
    return order;
  }

  /* A circle: order[i] gives to order[i + 1], and the last gives to the first. */
  function makeDraw(people, rnd) {
    rnd = rnd || randomInt;
    const n = people.length, target = fewestSame(people), key = (i) => people[i].deptKey;
    if (n < 3) throw new Error('A draw needs at least 3 people.');
    for (let attempt = 0; attempt < 8; attempt++) {
      const o = shuffle(people.map((_, i) => i), rnd);
      let same = countSame(o, people);
      for (let step = 0; step < 6000 && same > target; step++) {
        const clashes = [];
        for (let i = 0; i < n; i++) if (key(o[i]) === key(o[(i + 1) % n])) clashes.push(i);
        const a = clashes[rnd(clashes.length)], b = rnd(n);
        [o[a], o[b]] = [o[b], o[a]];
        const next = countSame(o, people);
        if (next <= same) same = next; else [o[a], o[b]] = [o[b], o[a]];
      }
      if (same === target) return o;
    }
    return dealtOrder(people, rnd);
  }

  /* About 20 rounds whatever the crowd, and never more rows than a projector shows large. */
  const suggestRound = (n) => Math.min(5, Math.max(1, Math.ceil(n / 20)));

  const api = { clean, splitName, displayName, readPeople, departments, fewestSame, countSame, makeDraw, dealtOrder, suggestRound, randomInt, shuffle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Draw = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
