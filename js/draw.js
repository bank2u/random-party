/* Names, checks and the draw itself. No DOM, so it also runs in Node for the tests. */
(function (root) {
  'use strict';

  const clean = (v) =>
    String(v == null ? '' : v)
      .normalize('NFC')
      .replace(/[\s\u00a0\u200b\ufeff]+/g, ' ')
      .trim();
  const words = (s) => s.split(' ').filter(Boolean);
  const THAI_LEAD = /^[เแโใไ]/; // vowels written before their consonant
  const THAI_DEPENDENT = /^[ะ-ฺๅ-๎]/; // cannot begin a word
  const HEADER_NO = /^(no\.?|number|#|ลำดับ|ลำดับที่|ที่)$/i;

  function stripTitle(full) {
    let s = full.replace(/^(\S+) \.\s*/, '$1. ').replace(/^ว่าที่\s*/, ''),
      stripped = false;
    const rank = s.match(/^(ร้อย|พัน|นาวา|เรือ)(ตรี|โท|เอก|จ่าเอก)(หญิง)?\s+(?=\S+\s+\S)/);
    if (rank) return s.slice(rank[0].length);
    for (;;) {
      const m = s.match(/^(?:[^\s.]+\.)+\s*/);
      if (!m) break;
      const rest = s.slice(m[0].length);
      if (words(rest).length < 2) {
        if (stripped || !rest || /^[A-Za-z]\.\s*$/.test(m[0])) break;
      } else if (stripped && /^[A-Za-z]\.\s*$/.test(m[0])) break; // a first initial, not a title
      s = rest;
      stripped = true;
    }
    if (stripped) return s.replace(/^หญิง\s+(?=\S+\s+\S)/, '');
    const en = s.match(/^(mr|mrs|ms|miss|mx|dr|prof|khun)\s+(?=\S+\s+\S)/i);
    if (en) return s.slice(en[0].length);
    const th = s.match(/^(นางสาว|นาย|นาง|คุณ(?=\s))\s*/);
    if (th) {
      const rest = s.slice(th[0].length);
      if (rest && !THAI_DEPENDENT.test(rest)) return rest;
    }
    return s;
  }

  const tidyCase = (w) =>
    /[A-Z]/i.test(w) && w.length > 1 && (w === w.toUpperCase() || w === w.toLowerCase())
      ? w.toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
      : w;

  function splitName(raw) {
    const parts = words(stripTitle(clean(raw)));
    return { first: tidyCase(parts[0] || ''), last: tidyCase(parts.slice(1).join(' ')) };
  }

  const graphemes = (s) =>
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? Array.from(new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s), (g) => g.segment)
      : Array.from(s);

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
      list.forEach((p) => {
        const k = fn(p);
        m.has(k) ? m.get(k).push(p) : m.set(k, [p]);
      });
      return [...m.values()];
    };
    people.forEach((p) => {
      p.label = displayName(p, 1);
    });
    const key = (p) => p.label.toLowerCase() + '|' + p.deptKey.slice(0, 14); // long names may be cut short on screen
    for (const group of groupBy(people, key)) {
      if (group.length < 2) continue;
      const max = Math.max(...group.map((p) => graphemes(p.last).length));
      for (let n = 2; n <= max; n++) {
        group.forEach((p) => {
          p.label = displayName(p, n);
        });
        if (new Set(group.map(key)).size === group.length) break;
      }
      for (const same of groupBy(group, key)) {
        const numbered = new Set(same.map((p) => p.no)).size === same.length && same.every((p) => p.no);
        if (same.length > 1)
          same.forEach((p) => {
            p.label += ' (' + (numbered ? p.no : 'row ' + p.row) + ')';
          });
      }
    }
    return people;
  }

  /* rows: [{ row, cells: [A, B, C, D, E] }]. A is the number, D the name, E the department. */
  function readPeople(rows) {
    const people = [],
      notes = [],
      names = new Map(),
      depts = new Map();
    rows.forEach(({ row, cells }, i) => {
      const [no, name, dept] = [0, 3, 4].map((c) => clean(cells[c]));
      if (!no && !name && !dept) return;
      if (i === 0 && HEADER_NO.test(no)) {
        notes.push('Row ' + row + ' looks like a heading, so it was left out.');
        return;
      }
      if (!name) {
        notes.push('Row ' + row + ' has no name in column D, so it was left out.');
        return;
      }
      const { first, last } = splitName(name);
      if (!last) notes.push('Row ' + row + ' has no last name: ' + name + '.');
      if (!dept) notes.push('Row ' + row + ' has no department: ' + name + '.');
      const deptKey = dept.toLowerCase();
      if (!depts.has(deptKey)) depts.set(deptKey, dept || 'No department');
      const nameKey = (first + ' ' + last).toLowerCase();
      if (names.has(nameKey))
        notes.push(
          'Row ' + row + ' repeats the name in row ' + names.get(nameKey) + ': ' + name + '. Both are in the draw.',
        );
      else names.set(nameKey, row);
      people.push({ row, no, name, first, last, dept: depts.get(deptKey), deptKey });
    });
    return { people: labelPeople(people), notes };
  }

  function departments(people) {
    const m = new Map();
    people.forEach((p) => {
      const d = m.get(p.deptKey) || { name: p.dept, count: 0 };
      d.count++;
      m.set(p.deptKey, d);
    });
    return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  /* A department of m among n people must give to itself at least 2m - n times. */
  function fewestSame(people) {
    const d = departments(people);
    return d.length ? Math.max(0, 2 * d[0].count - people.length) : 0;
  }

  function randomInt(n) {
    const limit = Math.floor(0x100000000 / n) * n,
      buf = new Uint32Array(1);
    do {
      root.crypto.getRandomValues(buf);
    } while (buf[0] >= limit);
    return buf[0] % n;
  }

  function shuffle(list, rnd) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* Sets of up to 10. At most one set has an odd size, which keeps the minimum as low as one big circle. */
  function setSizes(n) {
    const count = Math.ceil(n / 10),
      pairs = Math.floor(n / 2);
    const sizes = Array.from(
      { length: count },
      (_, i) => 2 * (Math.floor(pairs / count) + (i < pairs % count ? 1 : 0)),
    );
    if (n % 2) sizes[count - 1]++;
    return sizes;
  }

  /* sets: each one is its own circle. Person i gives to person i + 1, and the last gives to the first. */
  function countSame(sets, people) {
    let c = 0;
    for (const s of sets)
      for (let i = 0; i < s.length; i++) if (people[s[i]].deptKey === people[s[(i + 1) % s.length]].deptKey) c++;
    return c;
  }

  function makeDraw(people, rnd) {
    rnd = rnd || randomInt;
    const n = people.length,
      target = fewestSame(people);
    if (n < 3) throw new Error('A draw needs at least 3 people.');
    /* next[i] is the seat that seat i gives to; seats run through the sets one after another */
    const sizes = shuffle(setSizes(n), rnd),
      next = [];
    sizes.forEach((size) => {
      const at = next.length;
      for (let i = 0; i < size; i++) next.push(at + ((i + 1) % size));
    });
    const before = [];
    next.forEach((b, a) => {
      before[b] = a;
    });
    let best = null,
      fewest = Infinity;
    for (let attempt = 0; attempt < 30 && fewest > target; attempt++) {
      const o = shuffle(
          people.map((_, i) => i),
          rnd,
        ),
        key = (s) => people[o[s]].deptKey;
      const clash = (s) => (key(s) === key(next[s]) ? 1 : 0);
      const around = (a, b) => [...new Set([a, before[a], b, before[b]])].reduce((c, s) => c + clash(s), 0);
      let same = next.reduce((c, _, s) => c + clash(s), 0);
      for (let step = 0; step < 12000 && same > target; step++) {
        const clashes = next.map((_, s) => s).filter(clash);
        const a = clashes[rnd(clashes.length)],
          b = rnd(n),
          was = around(a, b);
        [o[a], o[b]] = [o[b], o[a]];
        const now = around(a, b);
        if (now <= was) same += now - was;
        else [o[a], o[b]] = [o[b], o[a]];
      }
      if (same < fewest) {
        fewest = same;
        best = o;
      }
    }
    let at = 0;
    return sizes.map((size) => best.slice(at, (at += size)));
  }

  const api = {
    clean,
    splitName,
    displayName,
    readPeople,
    departments,
    setSizes,
    fewestSame,
    countSame,
    makeDraw,
    randomInt,
    shuffle,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Draw = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
