// Run with: node --test tests/draw.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/draw.js');

const label = (name) => D.readPeople([{ row: 1, cells: ['1', name, 'X'] }]).people[0].label;
const crowd = (...counts) => counts.flatMap((c, d) => Array.from({ length: c }, () => ({ deptKey: 'd' + d, dept: 'd' + d })));

test('shows first name and one surname letter', () => {
  const cases = {
    'Mr. Somchai Jaidee': 'Somchai J.', 'Ms.Nok Phrom': 'Nok P.', 'Miss Anna Lee': 'Anna L.',
    'Asst. Prof. Dr. Mali Suk': 'Mali S.', 'Mr. J. Smith': 'J. S.', 'MR. SOMCHAI JAIDEE': 'Somchai J.',
    'Mr. Krit Na Ayudhya': 'Krit N.', 'Mr. Somchai': 'Somchai', '  Mrs.  Ploy   Dee ': 'Ploy D.',
    'นาย. สมชาย ใจดี': 'สมชาย จ.', 'น.ส.สมหญิง แสงทอง': 'สมหญิง ส.', 'นางสาวมาลี เกิดผล': 'มาลี ก.',
    'คุณากร วงศ์ดี': 'คุณากร ว.', 'นาย. กฤต ณ อยุธยา': 'กฤต ณ.',
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(label(name), want, name);
});

test('tells apart people who would look the same', () => {
  const rows = [['1', 'Mr. Som Jaidee', 'HR'], ['2', 'Mr. Som Jaiyen', 'HR'], ['3', 'Mr. Som Jaidee', 'hr '], ['4', 'Mr. Som Jan', 'IT']];
  const { people, notes } = D.readPeople(rows.map((cells, i) => ({ row: i + 1, cells })));
  assert.equal(new Set(people.map((p) => p.label + p.deptKey)).size, 4);
  assert.equal(people[3].label, 'Som J.');
  assert.equal(people[2].dept, 'HR');
  assert.equal(notes.length, 1);
});

test('keeps row 1 as a person, and reports incomplete rows', () => {
  const { people, notes } = D.readPeople([
    { row: 1, cells: ['1', 'Mr. A Bee', 'HR'] }, { row: 2, cells: ['2', '', 'HR'] }, { row: 3, cells: [] }, { row: 4, cells: ['3', 'Ms. C Dee'] },
  ]);
  assert.equal(people.length, 2);
  assert.equal(notes.length, 2);
  assert.equal(people[1].dept, 'No department');
});

test('every draw is one circle with the fewest possible same-department gifts', () => {
  const cases = [[[20, 20, 20, 20, 20], 0], [[50, 50], 0], [[50, 30, 20], 0], [[60, 25, 15], 20], [[49, 48], 1], [[100], 100],
    [[1, 1, 1], 0], [[2, 1], 1], [[2, 2, 1], 0], [[33, 1, 40, 7, 2], 0], [[40, 39, 1], 0]];
  for (const [counts, want] of cases) {
    const people = crowd(...counts);
    assert.equal(D.fewestSame(people), want, counts.join());
    for (let i = 0; i < 40; i++) {
      for (const o of [D.makeDraw(people), D.dealtOrder(people, D.randomInt)]) {
        assert.equal(new Set(o).size, people.length);
        assert.equal(D.countSame(o, people), want, counts.join());
      }
    }
  }
});

test('the minimum is right: checked against every circle of up to 7 people', () => {
  const perms = (a) => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
  for (const counts of [[3, 1, 1, 1], [4, 2, 1], [3, 3, 1], [3, 3], [5, 2], [2, 2, 2], [3, 2]]) {
    const people = crowd(...counts), n = people.length;
    const best = Math.min(...perms([...Array(n - 1).keys()].map((i) => i + 1)).map((p) => D.countSame([0, ...p], people)));
    assert.equal(D.fewestSame(people), best, counts.join());
  }
});

test('anyone can draw anyone: receivers are spread evenly', () => {
  const people = crowd(2, 2, 2, 2), hits = Array(8).fill(0), runs = 6000;
  for (let i = 0; i < runs; i++) { const o = D.makeDraw(people); hits[o[(o.indexOf(0) + 1) % 8]]++; }
  assert.equal(hits[0] + hits[1], 0);
  hits.slice(2).forEach((h) => assert.ok(Math.abs(h - runs / 6) < runs / 6 * 0.2, hits.join()));
});

test('about 20 rounds for a full party', () => {
  assert.deepEqual([12, 40, 80, 100, 200].map(D.suggestRound), [1, 2, 4, 5, 5]);
});
