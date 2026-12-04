/* BagaPDF data tools: convert, merge, clean and split CSV, JSON and spreadsheet files. */
'use strict';
var DATA = (function () {
  const ACCEPT = '.csv,.tsv,.txt,.json,.xlsx,.xls,.xlsm,.ods';
  const T = [];
  const add = t => T.push(Object.assign({ cat: 'data', accept: ACCEPT, multi: true }, t));
  const base = n => BP.baseName(n);
  const X = async () => { await BP.loadScript(BP.LIB.xlsx); return window.XLSX; };

  /* ---------- reading ---------- */
  function text(bytes) {
    let s = new TextDecoder('utf-8').decode(bytes);
    if (s.includes('�')) s = new TextDecoder('windows-1252').decode(bytes);
    return s.replace(/^﻿/, '');
  }
  function sniffDelim(s) {
    const lines = s.split(/\r?\n/).filter(l => l.trim()).slice(0, 20);
    let best = ',', bs = -1;
    for (const d of [',', ';', '\t', '|']) {
      const counts = lines.map(l => splitCSVLine(l, d).length);
      const min = Math.min(...counts), same = counts.filter(c => c === counts[0]).length;
      const score = min > 1 ? same * 10 + min : 0;
      if (score > bs) { bs = score; best = d; }
    }
    return best;
  }
  function splitCSVLine(l, d) { return parseCSV(l, d)[0] || []; }
  function parseCSV(s, d) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
      if (c === '"' && cur === '') { q = true; continue; }
      if (c === d) { row.push(cur); cur = ''; continue; }
      if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; continue; }
      cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function flat(obj, pre, out) {
    for (const [k, v] of Object.entries(obj)) {
      const key = pre ? pre + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) flat(v, key, out);
      else out[key] = Array.isArray(v) ? (v.every(x => x == null || typeof x !== 'object') ? v.join(', ') : JSON.stringify(v)) : v;
    }
    return out;
  }
  function fromJSON(j) {
    if (!Array.isArray(j)) { const arr = j && typeof j === 'object' ? Object.values(j).find(Array.isArray) : null; j = arr || [j]; }
    if (j.every(Array.isArray)) return j.map(r => r.map(v => (v && typeof v === 'object' ? JSON.stringify(v) : v)));
    const objs = j.map(r => (r && typeof r === 'object' ? flat(r, '', {}) : { value: r }));
    const head = []; for (const o of objs) for (const k of Object.keys(o)) if (!head.includes(k)) head.push(k);
    return [head].concat(objs.map(o => head.map(k => (o[k] == null ? '' : o[k]))));
  }
  // -> [{ name, rows: [[...], ...] }]
  async function read(f) {
    const n = f.name.toLowerCase();
    if (/\.json$/.test(n)) {
      let j; try { j = JSON.parse(text(f.bytes)); } catch (e) { throw new Error(f.name + ' is not valid JSON (' + e.message + ').'); }
      return [{ name: base(f.name), rows: fromJSON(j) }];
    }
    if (/\.(csv|tsv|txt)$/.test(n)) {
      const s = text(f.bytes); const d = /\.tsv$/.test(n) ? '\t' : sniffDelim(s);
      return [{ name: base(f.name), rows: parseCSV(s, d), delim: d }];
    }
    const XLSX = await X();
    const wb = XLSX.read(f.bytes, { type: 'array', cellDates: true });
    return wb.SheetNames.map(sn => ({ name: wb.SheetNames.length > 1 ? sn : base(f.name), sheet: sn, rows: XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' }) }));
  }

  /* ---------- writing ---------- */
  const cell = v => (v instanceof Date ? (v.getUTCHours() || v.getUTCMinutes() ? v.toISOString().replace('T', ' ').slice(0, 19) : v.toISOString().slice(0, 10)) : v == null ? '' : String(v));
  function toCSV(rows, d) {
    const need = new RegExp('["\\r\\n' + (d === '\t' ? '\\t' : d.replace(/[|]/g, '\\|')) + ']');
    return rows.map(r => r.map(v => { const s = typeof v === 'number' && d === ';' ? String(v).replace('.', ',') : cell(v); return need.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(d)).join('\r\n') + '\r\n';
  }
  function toObjects(rows) {
    const head = (rows[0] || []).map((h, i) => cell(h).trim() || 'column' + (i + 1));
    const seen = {}; const keys = head.map(h => (seen[h] = (seen[h] || 0) + 1) > 1 ? h + '_' + seen[h] : h);
    return rows.slice(1).map(r => Object.fromEntries(keys.map((k, i) => [k, r[i] instanceof Date ? cell(r[i]) : r[i] === undefined ? '' : r[i]])));
  }
  const escH = s => cell(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FMT = { csv: 'CSV (comma)', csvsemi: 'CSV (semicolon, for French Excel)', tsv: 'TSV (tab)', json: 'JSON', xlsx: 'Excel (.xlsx)', ods: 'OpenDocument (.ods)', html: 'HTML table', md: 'Markdown table' };
  const EXT = { csv: 'csv', csvsemi: 'csv', tsv: 'tsv', json: 'json', xlsx: 'xlsx', ods: 'ods', html: 'html', md: 'md' };
  async function write(tables, fmt, o) {
    // tables: [{name, rows}] -> one output per table, except xlsx/ods which keep every table as a sheet
    o = o || {};
    if (fmt === 'xlsx' || fmt === 'ods') {
      const XLSX = await X(); const wb = XLSX.utils.book_new(); const used = {};
      for (const t of tables) { let sn = String(t.name || 'Sheet').replace(/[\\/?*[\]:]/g, ' ').slice(0, 28) || 'Sheet'; while (used[sn.toLowerCase()]) sn = sn.slice(0, 26) + ' ' + (++used._n || (used._n = 2)); used[sn.toLowerCase()] = 1; XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t.rows, { cellDates: true }), sn); }
      const data = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: fmt, compression: true }));
      return [{ name: (o.name || (tables.length === 1 ? tables[0].name : 'tables')) + '.' + fmt, data }];
    }
    return tables.map(t => {
      let s;
      if (fmt === 'csv') s = toCSV(t.rows, ',');
      else if (fmt === 'csvsemi') s = '﻿' + toCSV(t.rows, ';');
      else if (fmt === 'tsv') s = toCSV(t.rows, '\t');
      else if (fmt === 'json') s = JSON.stringify(o.header === false ? t.rows.map(r => r.map(v => (v instanceof Date ? cell(v) : v))) : toObjects(t.rows), null, 2) + '\n';
      else if (fmt === 'html') s = '<!DOCTYPE html>\n<meta charset="utf-8">\n<title>' + escH(t.name) + '</title>\n<style>body{font-family:system-ui,sans-serif;margin:24px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left}th{background:#f2f4f7}</style>\n<table>\n' +
        t.rows.map((r, i) => '<tr>' + r.map(v => (i === 0 && o.header !== false ? '<th>' : '<td>') + escH(v) + (i === 0 && o.header !== false ? '</th>' : '</td>')).join('') + '</tr>').join('\n') + '\n</table>\n';
      else if (fmt === 'md') {
        const w = Math.max(1, ...t.rows.map(r => r.length)); const md = v => cell(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
        const rows = t.rows.map(r => Array.from({ length: w }, (_, i) => md(r[i])));
        s = rows.length ? '| ' + rows[0].join(' | ') + ' |\n|' + rows[0].map(() => ' --- ').join('|') + '|\n' + rows.slice(1).map(r => '| ' + r.join(' | ') + ' |').join('\n') + '\n' : '';
      }
      return { name: (o.name || t.name) + '.' + EXT[fmt], data: new TextEncoder().encode(s) };
    });
  }
  const preview = outs => { const o = outs[0]; if (!o || /\.(xlsx|ods)$/.test(o.name)) return null; const s = new TextDecoder().decode(o.data.subarray(0, 4000)); return { text: s + (o.data.length > 4000 ? '\n…' : '') }; };
  async function readAll(files, progress) { const out = []; for (let i = 0; i < files.length; i++) { progress && progress(i / files.length, 'Reading ' + files[i].name); out.push(...(await read(files[i])).map(t => Object.assign(t, { file: files[i].name }))); } return out; }
  const fmtOpt = (def, label) => ({ id: 'to', type: 'select', label: label || 'Convert to', value: def, options: Object.entries(FMT) });

  /* ---------- tools ---------- */
  add({ id: 'dataconv', name: 'Convert data files', desc: 'Convert between CSV, JSON, Excel, OpenDocument, HTML and Markdown tables.', action: 'Convert',
    opts: [fmtOpt('xlsx'), { id: 'header', type: 'checkbox', label: 'The first row holds the column names', value: true }],
    async run({ files, o, progress }) {
      const tables = await readAll(files, progress);
      const outs = [];
      if (o.to === 'xlsx' || o.to === 'ods') { for (const f of files) outs.push(...await write(tables.filter(t => t.file === f.name), o.to, { name: base(f.name) })); }
      else outs.push(...await write(tables.map(t => Object.assign({}, t, { name: t.sheet && t.name !== base(t.file) ? base(t.file) + ' - ' + t.name : t.name })), o.to, { header: o.header }));
      return { outputs: outs, preview: preview(outs), message: tables.length + ' table' + (tables.length > 1 ? 's' : '') + ', ' + tables.reduce((a, t) => a + Math.max(0, t.rows.length - (o.header ? 1 : 0)), 0) + ' rows.' };
    } });

  add({ id: 'datamerge', name: 'Merge tables', desc: 'Combine several CSV, JSON or Excel files into one table, matching columns by name.', min: 2, action: 'Merge',
    opts: [{ id: 'mode', type: 'seg', label: 'How', value: 'match', options: [['match', 'Match columns by name'], ['stack', 'Stack rows as they are'], ['sheets', 'One sheet per file']] },
      { id: 'src', type: 'checkbox', label: 'Add a column with the source file name', value: true, show: o => o.mode !== 'sheets' }, fmtOpt('xlsx', 'Save as')],
    async run({ files, o, progress }) {
      const tables = (await readAll(files, progress)).filter(t => t.rows.length);
      if (o.mode === 'sheets') { const outs = await write(tables.map(t => Object.assign({}, t, { name: tables.filter(x => x.file === t.file).length > 1 ? base(t.file) + ' ' + t.name : base(t.file) })), o.to === 'xlsx' || o.to === 'ods' ? o.to : 'xlsx', { name: 'merged' }); return { outputs: outs, message: tables.length + ' sheets in one workbook.' + (o.to !== 'xlsx' && o.to !== 'ods' ? ' One sheet per file needs Excel or OpenDocument, so it was saved as .xlsx.' : '') }; }
      let rows;
      if (o.mode === 'stack') { rows = [(o.src ? ['source'] : []).concat(tables[0].rows[0])]; for (const t of tables) t.rows.slice(t === tables[0] ? 1 : 0).forEach(r => rows.push((o.src ? [t.file] : []).concat(r))); }
      else {
        const head = []; const norm = h => cell(h).trim().toLowerCase();
        for (const t of tables) for (const h of t.rows[0]) if (cell(h).trim() && !head.some(x => norm(x) === norm(h))) head.push(cell(h).trim());
        rows = [(o.src ? ['source'] : []).concat(head)];
        for (const t of tables) { const idx = head.map(h => t.rows[0].findIndex(x => norm(x) === norm(h))); for (const r of t.rows.slice(1)) rows.push((o.src ? [t.file] : []).concat(idx.map(i => (i < 0 ? '' : r[i] === undefined ? '' : r[i])))); }
      }
      const outs = await write([{ name: 'merged', rows }], o.to, {});
      return { outputs: outs, preview: preview(outs), message: (rows.length - 1) + ' rows from ' + tables.length + ' tables.' };
    } });

  const numFix = v => { if (typeof v !== 'string') return v; const s = v.trim().replace(/[   ]/g, ''); if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return +s.replace(/\./g, '').replace(',', '.'); if (/^-?\d+(,\d+)$/.test(s)) return +s.replace(',', '.'); if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return +s.replace(/,/g, ''); if (/^-?\d+(\.\d+)?$/.test(s) && !/^-?0\d/.test(s)) return +s; return v; };
  add({ id: 'dataclean', name: 'Clean up a table', desc: 'Trim spaces, remove empty rows and columns, remove duplicates, fix numbers and sort.', action: 'Clean up',
    opts: [{ id: 'trim', type: 'checkbox', label: 'Trim spaces and collapse double spaces', value: true }, { id: 'erow', type: 'checkbox', label: 'Remove empty rows', value: true },
      { id: 'ecol', type: 'checkbox', label: 'Remove empty columns', value: true }, { id: 'dup', type: 'checkbox', label: 'Remove duplicate rows', value: true },
      { id: 'num', type: 'checkbox', label: 'Turn numbers stored as text into numbers (1 234,56 → 1234.56)', value: false },
      { id: 'sort', type: 'text', label: 'Sort by column (name or letter, optional)', value: '', placeholder: 'e.g. Name or B' }, { id: 'desc', type: 'checkbox', label: 'Sort from Z to A / largest first', value: false },
      { id: 'to', type: 'select', label: 'Save as', value: 'same', options: [['same', 'Same format as the original']].concat(Object.entries(FMT)) }],
    async run({ files, o, progress }) {
      const outs = []; const notes = [];
      for (const f of files) {
        const tables = await read(f);
        for (const t of tables) {
          let rows = t.rows.map(r => r.slice()); const before = rows.length;
          if (o.trim) rows = rows.map(r => r.map(v => (typeof v === 'string' ? v.replace(/[\t ]+/g, ' ').trim() : v)));
          if (o.num) rows = rows.map((r, i) => (i === 0 ? r : r.map(numFix)));
          const empty = v => v === '' || v == null;
          if (o.erow) rows = rows.filter(r => r.some(v => !empty(v)));
          const w = Math.max(0, ...rows.map(r => r.length));
          if (o.ecol) { const keep = Array.from({ length: w }, (_, c) => rows.slice(1).some(r => !empty(r[c])) || (rows.length === 1 && !empty(rows[0][c]))); rows = rows.map(r => r.filter((_, c) => keep[c])); }
          let dups = 0;
          if (o.dup) { const seen = new Set(); rows = rows.filter((r, i) => { if (i === 0) return true; const k = JSON.stringify(r.map(cell)); if (seen.has(k)) { dups++; return false; } seen.add(k); return true; }); }
          if (o.sort && rows.length > 2) {
            const q = o.sort.trim(); let c = rows[0].findIndex(h => cell(h).trim().toLowerCase() === q.toLowerCase());
            if (c < 0 && /^[a-z]{1,2}$/i.test(q)) c = q.toUpperCase().split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
            if (c < 0) throw new Error('No column called "' + q + '" in ' + f.name + '.');
            const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
            const body = rows.slice(1).sort((a, b) => { const x = a[c], y = b[c]; const r = typeof x === 'number' && typeof y === 'number' ? x - y : coll.compare(cell(x), cell(y)); return o.desc ? -r : r; });
            rows = [rows[0]].concat(body);
          }
          notes.push((tables.length > 1 ? f.name + ' / ' + t.name : f.name) + ': ' + before + ' → ' + rows.length + ' rows' + (dups ? ' (' + dups + ' duplicate' + (dups > 1 ? 's' : '') + ' removed)' : ''));
          t.rows = rows;
        }
        const ext = f.name.toLowerCase().split('.').pop();
        const fmt = o.to !== 'same' ? o.to : ext === 'json' ? 'json' : ext === 'tsv' ? 'tsv' : /^(csv|txt)$/.test(ext) ? (tables[0].delim === ';' ? 'csvsemi' : 'csv') : ext === 'ods' ? 'ods' : 'xlsx';
        outs.push(...await write(fmt === 'xlsx' || fmt === 'ods' ? tables : tables.map(t => Object.assign({}, t, { name: tables.length > 1 ? base(f.name) + ' - ' + t.name : t.name })), fmt, { name: fmt === 'xlsx' || fmt === 'ods' ? base(f.name) + '-clean' : undefined }));
        if (!(fmt === 'xlsx' || fmt === 'ods')) outs.slice(-tables.length).forEach(x => { x.name = x.name.replace(/(\.[a-z]+)$/, '-clean$1'); });
      }
      return { outputs: outs, preview: preview(outs), message: notes.join('\n') };
    } });

  add({ id: 'datasplit', name: 'Split a table', desc: 'Cut a big table into several files, every N rows or one file per value of a column.', multi: false, action: 'Split',
    opts: [{ id: 'by', type: 'seg', label: 'Split', value: 'rows', options: [['rows', 'Every N rows'], ['col', 'By the values of a column']] },
      { id: 'n', type: 'number', label: 'Rows per file', value: 1000, min: 1, show: o => o.by === 'rows' }, { id: 'col', type: 'text', label: 'Column (name or letter)', value: '', show: o => o.by === 'col' },
      { id: 'to', type: 'select', label: 'Save as', value: 'same', options: [['same', 'Same format as the original']].concat(Object.entries(FMT)) }],
    async run({ files, o }) {
      const f = files[0], t = (await read(f))[0]; const head = t.rows[0] || [], body = t.rows.slice(1);
      const ext = f.name.toLowerCase().split('.').pop();
      const fmt = o.to !== 'same' ? o.to : ext === 'json' ? 'json' : ext === 'tsv' ? 'tsv' : /^(csv|txt)$/.test(ext) ? (t.delim === ';' ? 'csvsemi' : 'csv') : ext === 'ods' ? 'ods' : 'xlsx';
      const parts = [];
      if (o.by === 'rows') { const n = Math.max(1, Math.floor(+o.n || 1000)); for (let i = 0; i < body.length; i += n) parts.push({ name: base(f.name) + '-' + (i / n + 1), rows: [head].concat(body.slice(i, i + n)) }); }
      else {
        const q = String(o.col || '').trim(); if (!q) throw new Error('Type the column to split by.');
        let c = head.findIndex(h => cell(h).trim().toLowerCase() === q.toLowerCase());
        if (c < 0 && /^[a-z]{1,2}$/i.test(q)) c = q.toUpperCase().split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        if (c < 0) throw new Error('No column called "' + q + '".');
        const groups = new Map(); for (const r of body) { const k = cell(r[c]).trim() || '(empty)'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
        if (groups.size > 500) throw new Error('That column has ' + groups.size + ' different values. Pick a column with fewer values (500 at most).');
        for (const [k, rs] of groups) parts.push({ name: base(f.name) + '-' + k.replace(/[\\/:*?"<>|]/g, '_').slice(0, 60), rows: [head].concat(rs) });
      }
      if (!parts.length) throw new Error('The table has no rows to split.');
      const outs = []; for (const p of parts) outs.push(...await write([p], fmt, { name: p.name }));
      return { outputs: outs, message: body.length + ' rows split into ' + parts.length + ' files.' };
    } });

  for (const t of T) { TOOLS.list.push(t); TOOLS.byId[t.id] = t; }
  return { read, write, parseCSV, list: T };
})();
