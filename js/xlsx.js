/* Reads the first sheet of an .xlsx and writes a simple one. No library, nothing leaves the browser. */
(function (root) {
  'use strict';
  const td = new TextDecoder(),
    te = new TextEncoder();

  async function unzip(buffer) {
    const b = new Uint8Array(buffer),
      v = new DataView(buffer);
    if (b.length < 22 || v.getUint32(0, true) !== 0x04034b50) {
      const old = b[0] === 0xd0 && b[1] === 0xcf;
      throw new Error(
        old
          ? 'This is an older .xls file or it has a password. Save it as a normal .xlsx and try again.'
          : 'This is not an .xlsx file. In Excel, use Save As and pick Excel Workbook (.xlsx).',
      );
    }
    let e = b.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('This file is damaged. Save it again in Excel and try once more.');
    const files = new Map();
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const nameLen = v.getUint16(p + 28, true);
      files.set(td.decode(b.subarray(p + 46, p + 46 + nameLen)).replace(/^\//, ''), {
        method: v.getUint16(p + 10, true),
        size: v.getUint32(p + 20, true),
        at: v.getUint32(p + 42, true),
      });
      p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async (name) => {
      const f = files.get(name);
      if (!f) return null;
      const start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true);
      const data = b.subarray(start, start + f.size);
      if (f.method === 0) return td.decode(data);
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
  }

  const parse = (xml) => new DOMParser().parseFromString(xml, 'application/xml');
  const all = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));
  const textOf = (node) =>
    all(node, 't')
      .filter((t) => t.parentNode.localName !== 'rPh')
      .map((t) => t.textContent)
      .join('');
  const column = (ref) => {
    let n = 0;
    for (const c of ref.match(/^[A-Z]+/)[0]) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  };

  async function firstSheetPath(read) {
    const book = await read('xl/workbook.xml'),
      rels = await read('xl/_rels/workbook.xml.rels');
    if (book && rels) {
      const sheets = all(parse(book), 'sheet');
      const sheet = sheets.find((s) => !/hidden/i.test(s.getAttribute('state') || '')) || sheets[0];
      const id = sheet && Array.from(sheet.attributes).find((a) => a.localName === 'id' && a.name !== 'id');
      const rel = id && all(parse(rels), 'Relationship').find((r) => r.getAttribute('Id') === id.value);
      if (rel) {
        const t = rel.getAttribute('Target');
        return t[0] === '/' ? t.slice(1) : 'xl/' + t;
      }
    }
    return 'xl/worksheets/sheet1.xml';
  }

  async function read(buffer) {
    const file = await unzip(buffer);
    const xml = await file(await firstSheetPath(file));
    if (!xml) throw new Error('No sheet was found in this file. Save it again in Excel and try once more.');
    const strings = await file('xl/sharedStrings.xml');
    const shared = strings ? all(parse(strings), 'si').map(textOf) : [];
    let last = 0;
    return all(parse(xml), 'row').map((r) => {
      const row = (last = Number(r.getAttribute('r')) || last + 1),
        cells = [];
      let next = 0;
      all(r, 'c').forEach((c) => {
        const ref = c.getAttribute('r'),
          at = ref ? column(ref) : next,
          type = c.getAttribute('t');
        next = at + 1;
        if (at > 4) return;
        const val = all(c, 'v')[0];
        cells[at] =
          type === 'inlineStr'
            ? textOf(c)
            : !val || type === 'e'
              ? ''
              : type === 's'
                ? shared[Number(val.textContent)] || ''
                : val.textContent;
      });
      return { row, cells };
    });
  }

  let table;
  function crc32(d) {
    if (!table)
      table = Uint32Array.from({ length: 256 }, (_, n) => {
        for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
        return n;
      });
    let c = 0xffffffff;
    for (const x of d) c = table[(c ^ x) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function zip(files) {
    const parts = [],
      central = [];
    let at = 0;
    const record = (size, fields) => {
      const v = new DataView(new ArrayBuffer(size));
      fields.forEach(([o, n, len]) => (len === 4 ? v.setUint32(o, n, true) : v.setUint16(o, n, true)));
      return new Uint8Array(v.buffer);
    };
    for (const [name, text] of files) {
      const n = te.encode(name),
        d = te.encode(text),
        crc = crc32(d);
      const local = record(30, [
        [0, 0x04034b50, 4],
        [4, 20],
        [6, 0x800],
        [12, 0x21],
        [14, crc, 4],
        [18, d.length, 4],
        [22, d.length, 4],
        [26, n.length],
      ]);
      central.push(
        record(46, [
          [0, 0x02014b50, 4],
          [4, 20],
          [6, 20],
          [8, 0x800],
          [14, 0x21],
          [16, crc, 4],
          [20, d.length, 4],
          [24, d.length, 4],
          [28, n.length],
          [42, at, 4],
        ]),
        n,
      );
      parts.push(local, n, d);
      at += 30 + n.length + d.length;
    }
    const size = central.reduce((s, c) => s + c.length, 0);
    return new Blob(
      [
        ...parts,
        ...central,
        record(22, [
          [0, 0x06054b50, 4],
          [8, files.length],
          [10, files.length],
          [12, size, 4],
          [16, at, 4],
        ]),
      ],
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    );
  }

  const esc = (s) =>
    String(s)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function write(rows, widths, sheetName) {
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
      ooxml = 'http://schemas.openxmlformats.org/';
    const cell = (v, r, c) => {
      const ref = String.fromCharCode(65 + c) + (r + 1);
      return typeof v === 'number'
        ? `<c r="${ref}"><v>${v}</v></c>`
        : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    };
    return zip([
      [
        '[Content_Types].xml',
        head +
          `<Types xmlns="${ooxml}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
      ],
      [
        '_rels/.rels',
        head +
          `<Relationships xmlns="${ooxml}package/2006/relationships"><Relationship Id="rId1" Type="${ooxml}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ],
      [
        'xl/workbook.xml',
        head +
          `<workbook xmlns="${ooxml}spreadsheetml/2006/main" xmlns:r="${ooxml}officeDocument/2006/relationships"><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ],
      [
        'xl/_rels/workbook.xml.rels',
        head +
          `<Relationships xmlns="${ooxml}package/2006/relationships"><Relationship Id="rId1" Type="${ooxml}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
      ],
      [
        'xl/worksheets/sheet1.xml',
        head +
          `<worksheet xmlns="${ooxml}spreadsheetml/2006/main"><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join('')}</row>`).join('')}</sheetData></worksheet>`,
      ],
    ]);
  }

  root.Xlsx = { read, write };
})(globalThis);
