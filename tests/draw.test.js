// Run with: node --test tests/draw.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/draw.js');

const label = (name) => D.readPeople([{ row: 1, cells: ['1', '', '', name, 'X'] }]).people[0].label;
const crowd = (...counts) =>
  counts.flatMap((c, d) => Array.from({ length: c }, () => ({ deptKey: 'd' + d, dept: 'd' + d })));

test('shows first name and one surname letter', () => {
  const cases = {
    'Mr. Somchai Jaidee': 'Somchai J.',
    'Ms.Nok Phrom': 'Nok P.',
    'Miss Anna Lee': 'Anna L.',
    'Asst. Prof. Dr. Mali Suk': 'Mali S.',
    'Mr. J. Smith': 'J. S.',
    'MR. SOMCHAI JAIDEE': 'Somchai J.',
    'Mr. Krit Na Ayudhya': 'Krit N.',
    'Mr. Somchai': 'Somchai',
    '  Mrs.  Ploy   Dee ': 'Ploy D.',
    'นาย. สมชาย ใจดี': 'สมชาย จ.',
    'น.ส.สมหญิง แสงทอง': 'สมหญิง ส.',
    'นางสาวมาลี เกิดผล': 'มาลี ก.',
    'คุณากร วงศ์ดี': 'คุณากร ว.',
    'คุณวุฒิ ศรีสุข': 'คุณวุฒิ ศ.',
    'คุณ มาลี ดี': 'มาลี ด.',
    'ว่าที่ ร.ต. สมชาย ใจดี': 'สมชาย จ.',
    'ว่าที่ร้อยตรี สมชาย ใจดี': 'สมชาย จ.',
    'ว่าที่ ร.ต.หญิง มาลี ใจดี': 'มาลี จ.',
    'Mr . Somchai Jaidee': 'Somchai J.',
    'Prof Anna Lee': 'Anna L.',
    'นาย. กฤต ณ อยุธยา': 'กฤต ณ.',
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(label(name), want, name);
});

test('tells apart people who would look the same', () => {
  const rows = [
    ['1', 'Mr. Som Jaidee', 'HR'],
    ['2', 'Mr. Som Jaiyen', 'HR'],
    ['3', 'Mr. Som Jaidee', 'hr '],
    ['4', 'Mr. Som Jan', 'IT'],
  ];
  const { people, notes } = D.readPeople(
    rows.map(([no, name, dept], i) => ({ row: i + 1, cells: [no, 'b', 'c', name, dept] })),
  );
  assert.equal(new Set(people.map((p) => p.label + p.deptKey)).size, 4);
  assert.equal(people[3].label, 'Som J.');
  assert.equal(people[2].dept, 'HR');
  assert.equal(notes.length, 1);
  const label = (...cells) =>
    D.readPeople(cells.map(([no, name, dept], i) => ({ row: i + 1, cells: [no, '', '', name, dept] }))).people.map(
      (p) => p.label,
    );
  assert.equal(new Set(label(['5', 'Mr. Kay Dee', 'IT'], ['5', 'Mr. Kay Dee', 'IT'])).size, 2);
  assert.equal(
    new Set(
      label(
        ['1', 'Mr. Som Jaidee', 'International Business Bangkok'],
        ['2', 'Mr. Som Jantra', 'International Business Phuket'],
      ),
    ).size,
    2,
  );
});

test('keeps row 1 as a person, and reports incomplete rows', () => {
  const { people, notes } = D.readPeople([
    { row: 1, cells: ['1', 'x', 'y', 'Mr. A Bee', 'HR'] },
    { row: 2, cells: ['2', 'x', 'y', '', 'HR'] },
    { row: 3, cells: [] },
    { row: 4, cells: ['3', '', '', 'Ms. C Dee'] },
  ]);
  assert.equal(people.length, 2);
  assert.equal(notes.length, 2);
  assert.equal(people[1].dept, 'No department');
});

const check = (counts, runs) => {
  const people = crowd(...counts),
    want = Math.max(0, 2 * Math.max(...counts) - people.length);
  assert.equal(D.fewestSame(people), want);
  for (let i = 0; i < runs; i++) {
    const sets = D.makeDraw(people);
    assert.deepEqual(
      sets.flat().sort((a, b) => a - b),
      people.map((_, k) => k),
      'everyone is in exactly one set',
    );
    assert.ok(
      sets.every((s) => s.length >= 3 && s.length <= 10),
      'set sizes',
    );
    assert.equal(D.countSame(sets, people), want, counts.join());
  }
};

test('sets hold 3 to 10 people, with at most one odd set', () => {
  for (let n = 3; n <= 300; n++) {
    const s = D.setSizes(n);
    assert.equal(
      s.reduce((a, b) => a + b),
      n,
    );
    assert.equal(s.length, Math.ceil(n / 10));
    assert.ok(Math.max(...s) <= 10 && Math.min(...s) >= 3, n + ': ' + s);
    assert.ok(s.filter((x) => x % 2).length <= 1);
  }
  assert.deepEqual(D.setSizes(100), Array(10).fill(10));
});

test('every draw has the fewest possible same-department gifts', () => {
  for (const c of [
    [20, 20, 20, 20, 20],
    [50, 50],
    [50, 30, 20],
    [60, 25, 15],
    [49, 48],
    [48, 47],
    [100],
    [1, 1, 1],
    [2, 1],
    [2, 2, 1],
    [33, 1, 40, 7, 2],
    [40, 39, 1],
    [6, 5],
    [5, 5, 1],
    [33, 33, 33],
    [48, 48, 1],
    [99, 1],
    [51, 49],
  ])
    check(c, 12);
});

test('the minimum holds for random parties of 3 to 110 people', () => {
  for (let i = 0; i < 400; i++) {
    let left = 3 + D.randomInt(108);
    const counts = [];
    while (left > 0) {
      const c = 1 + D.randomInt(left);
      counts.push(c);
      left -= c;
    }
    check(counts, 1);
  }
});

test('anyone can draw anyone: receivers are spread evenly', () => {
  const people = crowd(2, 2, 2, 2, 2, 2),
    hits = Array(12).fill(0),
    runs = 10000;
  for (let i = 0; i < runs; i++) {
    const s = D.makeDraw(people).find((x) => x.includes(0));
    hits[s[(s.indexOf(0) + 1) % s.length]]++;
  }
  assert.equal(hits[0] + hits[1], 0);
  hits.slice(2).forEach((h) => assert.ok(Math.abs(h - runs / 10) < (runs / 10) * 0.2, hits.join()));
});
