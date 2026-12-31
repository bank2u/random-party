/* The guests and the prizes as people write them: lines of text on the Set up page, and two sheets in Excel. No DOM.
   A guest is { staff, name, dept }. Only the name is needed. */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const flat = (x) =>
    String(x == null ? '' : x)
      .replace(/\u0e4d\u0e32/g, '\u0e33') // one Thai letter that some programs save as two
      .replace(/\s+/g, ' ')
      .trim();
  const lines = (x) => x.split(/\r?\n/).filter((l) => l.trim());
  const MAX = { guests: 150, rounds: 12, prizes: 10, name: 40 };

  /* ---- a guest on one line: 1024 | Somchai Jaidee | Finance. Columns pasted from Excel come with tabs ---- */
  const STAFF = /^(?=.*\d)[\w./-]+$/; // letters and digits with no space, and at least one digit
  function guest(line) {
    const c = line.split(/\t|\|/).map(flat);
    if (c.length === 1) return { staff: '', name: c[0], dept: '' };
    if (c.length > 2) return { staff: c[0], name: c[1], dept: c.slice(2).filter(Boolean).join(' ') };
    return STAFF.test(c[0]) ? { staff: c[0], name: c[1], dept: '' } : { staff: '', name: c[0], dept: c[1] };
  }
  const guests = (text) =>
    lines(text)
      .map(guest)
      .filter((p) => p.name);
  const line = ({ staff, name, dept }) => {
    const c = [staff, name, dept].map((x) => flat(x).replace(/\|/g, '/'));
    if (!c[0] && !c[2]) return c[1];
    const two = (c[0] ? c.slice(0, 2) : c.slice(1)).join(' | '),
      back = guest(two);
    return back.staff === c[0] && back.name === c[1] && back.dept === c[2] ? two : c.join(' | ');
  };
  const prizes = (text) => lines(text).map(flat);

  /* the same person twice, or two people nobody at the desk could tell apart */
  function repeats(list) {
    const seen = new Map(),
      out = new Set();
    for (const p of list) {
      const k = p.staff ? 's ' + p.staff.toLowerCase() : `n ${p.name} ${p.dept}`.toLowerCase();
      if (seen.has(k)) out.add(p.staff ? `${p.staff} ${p.name}` : p.name);
      seen.set(k, 1);
    }
    return [...out];
  }

  /* ---- Excel ---- */
  const HEADS = {
    staff:
      'รหัสพนักงาน,รหัส,เลขพนักงาน,เลขที่พนักงาน,เลขประจำตัวพนักงาน,รหัสประจำตัว,employeeid,employeeno,employeecode,employeenumber,staffnumber,staffid,staffno,empid,id',
    name: 'ชื่อนามสกุล,ชื่อสกุล,ชื่อและนามสกุล,ชื่อ,ชื่อพนักงาน,ชื่อแขก,name,fullname,employeename,guest,firstname',
    last: 'นามสกุล,สกุล,lastname,surname',
    dept: 'แผนก,ฝ่าย,ส่วนงาน,หน่วยงาน,สังกัด,department,dept,team',
    round: 'รอบ,รอบที่,round',
    prize: 'ของรางวัล,รางวัล,ชื่อของรางวัล,prize,prizes,gift',
    count: 'จำนวน,จำนวนชิ้น,quantity,qty,pieces,count',
  };
  const KNOWN = new Map(Object.entries(HEADS).flatMap(([k, list]) => list.split(',').map((w) => [w, k])));
  const SAMPLE = /^(ตัวอย่าง|example)/i;
  /* which column holds what. The heading may stand under a title, so the first ten rows are looked at */
  function heading(rows) {
    for (const [i, r] of rows.slice(0, 10).entries()) {
      const at = {};
      r.cells.forEach((x, c) => {
        const k = KNOWN.get(
          flat(x)
            .replace(/\(.*?\)/g, '')
            .toLowerCase()
            .replace(/[\s.\-_*:/]/g, ''),
        );
        if (k && !(k in at)) at[k] = c;
      });
      if ('name' in at || 'prize' in at) return { at, rows: rows.slice(i + 1) };
    }
    return null;
  }
  const whole = (x) => {
    const m = flat(x)
      .replace(/[๐-๙]/g, (c) => c.charCodeAt(0) - 0x0e50)
      .match(/^\D*(\d{1,4})(\.0+)?\D*$/);
    return m ? +m[1] : 0;
  };

  /* { guests, prizes: a list for each round, notes: [[word, ...]] }. A part that the file does not have is null. */
  function fromSheets(sheets) {
    const out = { guests: null, prizes: null, notes: [] },
      note = (...a) => out.notes.push(a);
    let samples = 0;
    for (const { name: sheet, rows } of sheets) {
      const h = heading(rows);
      if (!h) continue;
      const get = (r, k) => (k in h.at ? flat(r.cells[h.at[k]]) : ''),
        full = h.rows.filter((r) => Object.values(h.at).some((c) => flat(r.cells[c])));
      if ('prize' in h.at) {
        if (out.prizes || !full.length) continue;
        if (!('round' in h.at)) {
          note('fileNoRound', sheet);
          continue;
        }
        const byRound = new Map();
        let round = 0;
        for (const r of full) {
          const what = get(r, 'prize'),
            said = get(r, 'round'),
            n = get(r, 'count');
          if (SAMPLE.test(what)) {
            samples++;
            continue;
          }
          if (said) round = whole(said); // an empty cell, or merged cells: the round of the row above
          if (!what) {
            note('fileRowNoPrize', sheet, r.row);
            continue;
          }
          if (!round) {
            note('fileRowNoRound', sheet, r.row, what);
            continue;
          }
          if (n && !whole(n)) note('fileRowCount', sheet, r.row, n);
          if (!byRound.has(round)) byRound.set(round, []);
          for (let i = Math.min(99, whole(n) || 1); i > 0; i--) byRound.get(round).push(what);
        }
        const order = [...byRound.keys()].sort((a, b) => a - b);
        if (order.length) out.prizes = order.map((k) => byRound.get(k));
        const gaps = [];
        for (let k = 1; k < (order[order.length - 1] || 0) && gaps.length < 9; k++) if (!byRound.has(k)) gaps.push(k);
        if (gaps.length) note('fileGap', gaps.join(', '));
      } else {
        if (out.guests || !full.length) continue;
        const list = [];
        for (const r of full) {
          const name = flat(get(r, 'name') + ' ' + get(r, 'last'));
          if (SAMPLE.test(name)) samples++;
          else if (!name) note('fileRowNoName', sheet, r.row);
          else {
            if (name.length > MAX.name) note('fileRowLong', sheet, r.row, name);
            list.push({ staff: get(r, 'staff'), name, dept: get(r, 'dept') });
          }
        }
        if (list.length) out.guests = list;
      }
    }
    if (samples) note('fileSamples', samples);
    return out;
  }

  /* the file to fill in: what is on the page now, or a few examples */
  function toSheets(list, rounds) {
    const people = list.length
      ? list
      : [1, 2, 3].map((n) => ({
          staff: '000' + n,
          name: t('fileGuest', n),
          dept: t(n < 3 ? 'fileDeptA' : 'fileDeptB'),
        }));
    const gifts = [];
    rounds.forEach((r, i) => {
      for (const x of r) {
        const was = gifts[gifts.length - 1];
        if (was && was[0] === i + 1 && was[1] === x) was[2]++;
        else gifts.push([i + 1, x, 1]);
      }
    });
    if (!gifts.length)
      ['1 3', '1 2', '2 1'].forEach((x, i) => {
        const [r, n] = x.split(' ').map(Number);
        gifts.push([r, t('filePrize', i + 1), n]);
      });
    return [
      {
        name: t('guests'),
        widths: [24, 34, 26],
        text: [0, 1, 2],
        rows: [[t('fileStaff'), t('fileName'), t('fileDept')], ...people.map((p) => [p.staff, p.name, p.dept])],
      },
      {
        name: t('prizes'),
        widths: [10, 40, 26],
        text: [1],
        rows: [[t('roundH'), t('prizeH'), t('fileCount')], ...gifts],
      },
    ];
  }

  root.Lists = { MAX, guests, line, prizes, repeats, fromSheets, toSheets };
})(globalThis);
