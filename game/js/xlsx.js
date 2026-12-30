/* Reads every sheet of an .xlsx and writes a new one. No library, and nothing leaves the browser.
   Xlsx.read(buffer)  gives [{ name, rows: [{ row, cells: ['text'] }] }]. It fails with the word to show: fileOld, fileNot, fileBroken
   Xlsx.write(sheets) takes [{ name, widths, text: [columns that hold text such as 0012], rows }]. The first row is the heading */
(function (root) {
  'use strict';
  const td = new TextDecoder(),
    te = new TextEncoder();

  async function unzip(buffer) {
    const b = new Uint8Array(buffer),
      v = new DataView(buffer);
    if (b.length < 22 || v.getUint32(0, true) !== 0x04034b50)
      throw new Error(b[0] === 0xd0 && b[1] === 0xcf ? 'fileOld' : 'fileNot');
    let e = b.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('fileBroken');
    const files = new Map();
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const n = v.getUint16(p + 28, true);
      files.set(td.decode(b.subarray(p + 46, p + 46 + n)).replace(/^\//, ''), {
        method: v.getUint16(p + 10, true),
        size: v.getUint32(p + 20, true),
        at: v.getUint32(p + 42, true),
      });
      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async (name) => {
      const f = files.get(name);
      if (!f) return null;
      const start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true),
        data = b.subarray(start, start + f.size);
      if (f.method === 0) return td.decode(data);
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
  }

  const parse = (xml) => new DOMParser().parseFromString(xml || '<none/>', 'application/xml'),
    all = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag)),
    textOf = (node) =>
      all(node, 't')
        .filter((x) => x.parentNode.localName !== 'rPh')
        .map((x) => x.textContent)
        .join('');
  const column = (ref) => {
    let n = 0;
    for (const c of ref.match(/^[A-Z]+/)[0]) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  };
  /* a number shown as 00123 is kept in the file as 123 and a pattern of zeros: how long is the pattern of each style? */
  function zeros(xml) {
    const doc = parse(xml),
      codes = Object.fromEntries(
        all(doc, 'numFmt').map((f) => [f.getAttribute('numFmtId'), f.getAttribute('formatCode')]),
      ),
      list = all(doc, 'cellXfs')[0];
    return (list ? all(list, 'xf') : []).map((x) => {
      const code = codes[x.getAttribute('numFmtId')] || '';
      return /^0{2,}$/.test(code) ? code.length : 0;
    });
  }

  async function read(buffer) {
    try {
      return await open(buffer);
    } catch (e) {
      throw /^file[A-Z]/.test(e.message) ? e : new Error('fileBroken');
    }
  }
  async function open(buffer) {
    const file = await unzip(buffer),
      book = await file('xl/workbook.xml');
    if (!book) throw new Error('fileNot');
    const links = Object.fromEntries(
        all(parse(await file('xl/_rels/workbook.xml.rels')), 'Relationship').map((r) => [
          r.getAttribute('Id'),
          r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'),
        ]),
      ),
      shared = all(parse(await file('xl/sharedStrings.xml')), 'si').map(textOf),
      pad = zeros(await file('xl/styles.xml')),
      out = [];
    for (const s of all(parse(book), 'sheet')) {
      if (/hidden/i.test(s.getAttribute('state') || '')) continue;
      const id = Array.from(s.attributes).find((a) => a.localName === 'id' && a.name !== 'id'),
        xml = id && (await file(links[id.value]));
      if (xml) out.push({ name: s.getAttribute('name'), rows: rows(xml, shared, pad) });
    }
    return out;
  }
  function rows(xml, shared, pad) {
    let last = 0;
    return all(parse(xml), 'row').map((r) => {
      const row = (last = Number(r.getAttribute('r')) || last + 1),
        cells = [];
      let next = 0;
      for (const c of all(r, 'c')) {
        const ref = c.getAttribute('r'),
          at = ref ? column(ref) : next,
          type = c.getAttribute('t'),
          v = all(c, 'v')[0];
        next = at + 1;
        if (at > 40) continue;
        let x = '';
        if (type === 'inlineStr') x = textOf(c);
        else if (v && type === 's') x = shared[Number(v.textContent)] || '';
        else if (v && type !== 'e') x = v.textContent;
        if (v && (!type || type === 'n')) {
          if (/e/i.test(x)) x = String(Number(x)); // 1.2E+10
          x = x.padStart(pad[Number(c.getAttribute('s'))] || 0, '0');
        }
        cells[at] = x;
      }
      return { row, cells: Array.from(cells, (x) => x || '') };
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
      for (const [o, n, long] of fields) long ? v.setUint32(o, n, true) : v.setUint16(o, n, true);
      return new Uint8Array(v.buffer);
    };
    for (const [name, text] of files) {
      const n = te.encode(name),
        d = te.encode(text),
        crc = crc32(d);
      const both = (o) => [
        [o, 20],
        [o + 2, 0x800],
        [o + 8, 0x21],
        [o + 10, crc, 1],
        [o + 14, d.length, 1],
        [o + 18, d.length, 1],
        [o + 22, n.length],
      ];
      central.push(record(46, [[0, 0x02014b50, 1], [4, 20], ...both(6), [42, at, 1]]), n);
      parts.push(record(30, [[0, 0x04034b50, 1], ...both(4)]), n, d);
      at += 30 + n.length + d.length;
    }
    const size = central.reduce((s, c) => s + c.length, 0),
      end = [
        [0, 0x06054b50, 1],
        [8, files.length],
        [10, files.length],
        [12, size, 1],
        [16, at, 1],
      ];
    return new Blob([...parts, ...central, record(22, end)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  const esc = (s) =>
    String(s)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function write(sheets) {
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
      web = 'http://schemas.openxmlformats.org/',
      main = web + 'spreadsheetml/2006/main',
      doc = web + 'officeDocument/2006/relationships',
      kind = 'application/vnd.openxmlformats-officedocument.spreadsheetml.',
      each = (f) => sheets.map((s, i) => f(s, i + 1)).join('');
    const cell = (s) => (v, r, c) => {
      const ref = String.fromCharCode(65 + c) + (r + 1),
        style = r === 0 ? 2 : (s.text || []).includes(c) ? 1 : 0;
      return typeof v === 'number'
        ? `<c r="${ref}" s="${style}"><v>${v}</v></c>`
        : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    };
    const sheet = (s) =>
      `${head}<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1" style="${(s.text || []).includes(i) ? 1 : 0}"/>`).join('')}</cols><sheetData>${s.rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(s)(v, i, c)).join('')}</row>`).join('')}</sheetData></worksheet>`;
    return zip([
      [
        '[Content_Types].xml',
        `${head}<Types xmlns="${web}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${kind}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${kind}styles+xml"/>${each((s, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${kind}worksheet+xml"/>`)}</Types>`,
      ],
      [
        '_rels/.rels',
        `${head}<Relationships xmlns="${web}package/2006/relationships"><Relationship Id="rId1" Type="${doc}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ],
      [
        'xl/workbook.xml',
        `${head}<workbook xmlns="${main}" xmlns:r="${doc}"><sheets>${each((s, n) => `<sheet name="${esc(s.name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`,
      ],
      [
        'xl/_rels/workbook.xml.rels',
        `${head}<Relationships xmlns="${web}package/2006/relationships">${each((s, n) => `<Relationship Id="rId${n}" Type="${doc}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${sheets.length + 1}" Type="${doc}/styles" Target="styles.xml"/></Relationships>`,
      ],
      [
        'xl/styles.xml', // 0: as it comes, 1: text, 2: a heading
        `${head}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFD23F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      ],
      ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)]),
    ]);
  }
  /* hands the file to the person */
  function save(sheets, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(write(sheets));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  root.Xlsx = { read, write, save };
})(globalThis);
