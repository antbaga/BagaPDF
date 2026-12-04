/* BagaPDF tool definitions. Each tool: id, name, cat, desc, accept, multi, mode, opts, action, run(ctx). */
'use strict';
var TOOLS = (function () {
  const { PDFDocument, rgb, degrees, PDFName, PDFDict, PDFArray, PDFRef, PDFNumber, PDFHexString, PDFString, L } = BP;
  const out1 = (doc, name) => doc.save({ useObjectStreams: true }).then(data => ({ outputs: [{ name, data }] }));
  const pdfName = (f, suffix) => BP.baseName(f.name) + (suffix ? '-' + suffix : '') + '.pdf';
  const SIZES = { A4: [595.28, 841.89], A3: [841.89, 1190.55], A5: [419.53, 595.28], Letter: [612, 792], Legal: [612, 1008], Tabloid: [792, 1224] };
  const POS9 = [['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right'], ['ml', 'Middle left'], ['c', 'Center'], ['mr', 'Middle right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right']];
  const FONT_OPTS = Object.keys(BP.FONTS).map(k => [k, k]);
  const pagesOpt = (label) => ({ id: 'pages', type: 'text', label: label || 'Pages', value: '', placeholder: 'All pages, or e.g. 1-3, 5, 8-', hint: 'Leave empty for all pages. "odd" and "even" also work.' });
  function pickPages(str, total) { const r = BP.parseRanges(str, total); return new Set(r.length ? r : [...Array(total).keys()]); }

  /* ---------- build a document from a list of page refs (pages mode) ---------- */
  async function buildFromPages(files, pages) {
    const out = await PDFDocument.create();
    const byFile = {};
    pages.forEach(p => { if (!p.blank) (byFile[p.f] = byFile[p.f] || []).push(p.i); });
    const copied = {};
    for (const f in byFile) {
      const src = await BP.load(files[f].bytes);
      const uniq = [...new Set(byFile[f])];
      const cps = await out.copyPages(src, uniq);
      copied[f] = {}; uniq.forEach((i, k) => copied[f][i] = cps[k]);
    }
    const used = new Set();
    for (const p of pages) {
      if (p.blank) { out.addPage(p.blank); continue; }
      let pg = copied[p.f][p.i];
      const key = p.f + ':' + p.i;
      if (used.has(key)) { const src = await BP.load(files[p.f].bytes); [pg] = await out.copyPages(src, [p.i]); }
      used.add(key);
      if (p.rot) pg.setRotation(degrees((((pg.getRotation().angle + p.rot) % 360) + 360) % 360));
      out.addPage(pg);
    }
    return out;
  }

  /* ---------- draw an embedded page honoring its /Rotate ---------- */
  function drawEmbedded(page, emb, rot, cx, cy, s) {
    const ew = emb.width * s, eh = emb.height * s;
    const o = { xScale: s, yScale: s };
    if (rot === 90) page.drawPage(emb, Object.assign(o, { x: cx, y: cy + ew, rotate: degrees(-90) }));
    else if (rot === 180) page.drawPage(emb, Object.assign(o, { x: cx + ew, y: cy + eh, rotate: degrees(180) }));
    else if (rot === 270) page.drawPage(emb, Object.assign(o, { x: cx + eh, y: cy, rotate: degrees(90) }));
    else page.drawPage(emb, Object.assign(o, { x: cx, y: cy }));
  }
  async function embedAll(out, src) {
    const pages = src.getPages();
    const boxes = pages.map(p => { const b = p.getCropBox(); return { left: b.x, bottom: b.y, right: b.x + b.width, top: b.y + b.height }; });
    const embs = await out.embedPages(pages, boxes);
    return pages.map((p, i) => { const rot = ((p.getRotation().angle % 360) + 360) % 360; const e = embs[i]; return { emb: e, rot, vw: rot % 180 ? e.height : e.width, vh: rot % 180 ? e.width : e.height }; });
  }

  /* ---------- text placement: centered, rotated, upright for the viewer ---------- */
  function placeText(page, text, font, size, cx, cy, angle, opt) {
    const tw = font.widthOfTextAtSize(text, size), ch = font.heightAtSize(size, { descender: false }) * 0.72;
    const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const vx = cx - (c * tw / 2 - s * ch / 2), vy = cy - (s * tw / 2 + c * ch / 2);
    const b = BP.pageBox(page);
    let x, y;
    switch (b.rot) { case 90: x = b.x + b.w - vy; y = b.y + vx; break; case 180: x = b.x + b.w - vx; y = b.y + b.h - vy; break; case 270: x = b.x + vy; y = b.y + b.h - vx; break; default: x = b.x + vx; y = b.y + vy; }
    page.drawText(text, Object.assign({}, opt, { x, y, size, font, rotate: degrees(b.rot + angle) }));
  }
  // anchor text at one of six spots (tl tc tr bl bc br) with margin
  function stampAt(page, text, font, size, pos, margin, opt) {
    const { w, h } = BP.visualSize(page);
    const tw = font.widthOfTextAtSize(text, size);
    const x = pos[1] === 'l' ? margin : pos[1] === 'r' ? w - margin - tw : (w - tw) / 2;
    const y = pos[0] === 't' ? h - margin - size * 0.75 : margin;
    BP.drawUpright(page, text, x, y, Object.assign({ size, font }, opt));
  }
  const fill = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ---------- annotation helpers ---------- */
  function annotsOf(doc, page) { const a = BP.lookup(doc, page.node.get(PDFName.of('Annots'))); return a instanceof PDFArray ? a : null; }
  function subtype(doc, ref) { const d = BP.lookup(doc, ref); const s = d && d.get && d.get(PDFName.of('Subtype')); return s ? s.asString().slice(1) : ''; }
  function flattenAnnotations(doc, { keepLinks = true } = {}) {
    let n = 0, skipped = 0;
    for (const page of doc.getPages()) {
      const arr = annotsOf(doc, page); if (!arr) continue;
      const keep = [];
      for (const ref of arr.asArray()) {
        const d = BP.lookup(doc, ref); if (!(d instanceof PDFDict)) continue;
        const st = subtype(doc, ref);
        if (st === 'Link' && keepLinks) { keep.push(ref); continue; }
        if (st === 'Popup' || st === 'Link') continue;
        const flags = (BP.lookup(doc, d.get(PDFName.of('F'))) || { asNumber: () => 0 }).asNumber();
        if (flags & 2) continue; // hidden
        const ap = BP.lookup(doc, d.get(PDFName.of('AP')));
        let nref = ap instanceof PDFDict ? ap.get(PDFName.of('N')) : null;
        let nObj = BP.lookup(doc, nref);
        if (nObj instanceof PDFDict && !nObj.dict) { const as = d.get(PDFName.of('AS')); nref = as ? nObj.get(as) : null; nObj = BP.lookup(doc, nref); }
        const rect = BP.lookup(doc, d.get(PDFName.of('Rect')));
        if (!nObj || !nObj.dict || !(rect instanceof PDFArray)) { keep.push(ref); skipped++; continue; }
        const r = rect.asArray().map(x => BP.lookup(doc, x).asNumber());
        const bb = BP.lookup(doc, nObj.dict.get(PDFName.of('BBox')));
        const b = bb instanceof PDFArray ? bb.asArray().map(x => BP.lookup(doc, x).asNumber()) : [0, 0, r[2] - r[0], r[3] - r[1]];
        const bw = (b[2] - b[0]) || 1, bh = (b[3] - b[1]) || 1;
        const rx = Math.min(r[0], r[2]), ry = Math.min(r[1], r[3]), rw = Math.abs(r[2] - r[0]), rh = Math.abs(r[3] - r[1]);
        const sx = rw / bw, sy = rh / bh;
        const ref2 = nref instanceof PDFRef ? nref : doc.context.register(nObj);
        const key = page.node.newXObject('BpFlat', ref2);
        page.pushOperators(L.pushGraphicsState(), L.concatTransformationMatrix(sx, 0, 0, sy, rx - b[0] * sx, ry - b[1] * sy), L.drawObject(key), L.popGraphicsState());
        n++;
      }
      if (keep.length) page.node.set(PDFName.of('Annots'), doc.context.obj(keep)); else page.node.delete(PDFName.of('Annots'));
    }
    return { n, skipped };
  }

  /* ---------- outlines (bookmarks) ---------- */
  async function readOutline(bytes) {
    const pd = await BP.pdfjsDoc(bytes);
    const rows = [];
    async function walk(items, level) {
      for (const it of items || []) {
        let page = 1;
        try {
          let dest = it.dest; if (typeof dest === 'string') dest = await pd.getDestination(dest);
          if (dest && dest[0]) page = (await pd.getPageIndex(dest[0])) + 1;
        } catch (e) { }
        rows.push({ title: it.title, page, level });
        await walk(it.items, level + 1);
      }
    }
    await walk(await pd.getOutline(), 0);
    const n = pd.numPages; pd.destroy();
    return { rows, pages: n };
  }
  function writeOutline(doc, rows) {
    const ctx = doc.context, pages = doc.getPages();
    const root = ctx.obj({ Type: 'Outlines' }); const rootRef = ctx.register(root);
    const nodes = rows.filter(r => r.title && r.title.trim()).map(r => ({ r, dict: null, ref: null, kids: [] }));
    const stack = [{ kids: [], ref: rootRef, dict: root, level: -1 }];
    for (const n of nodes) {
      const lvl = Math.max(0, Math.min(+n.r.level || 0, stack.length - 1));
      while (stack.length - 1 > lvl) stack.pop();
      const parent = stack[stack.length - 1];
      const pi = Math.max(0, Math.min(pages.length - 1, (+n.r.page || 1) - 1));
      n.dict = ctx.obj({ Title: PDFHexString.fromText(n.r.title.trim()), Parent: parent.ref, Dest: [pages[pi].ref, 'Fit'] });
      n.ref = ctx.register(n.dict);
      parent.kids.push(n);
      n.level = lvl; stack.push(n);
    }
    function link(parent) {
      const k = parent.kids; if (!k.length) return 0;
      let count = k.length;
      k.forEach((n, i) => { if (i > 0) n.dict.set(PDFName.of('Prev'), k[i - 1].ref); if (i < k.length - 1) n.dict.set(PDFName.of('Next'), k[i + 1].ref); count += link(n); });
      parent.dict.set(PDFName.of('First'), k[0].ref); parent.dict.set(PDFName.of('Last'), k[k.length - 1].ref);
      parent.dict.set(PDFName.of('Count'), PDFNumber.of(parent === stack[0] ? count : k.length));
      return count;
    }
    link(stack[0]);
    if (nodes.length) { doc.catalog.set(PDFName.of('Outlines'), rootRef); doc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines')); }
    else doc.catalog.delete(PDFName.of('Outlines'));
  }

  /* ---------- embedded files ---------- */
  function listEmbedded(doc) {
    const res = [];
    const names = BP.lookup(doc, doc.catalog.get(PDFName.of('Names')));
    function walk(node) {
      node = BP.lookup(doc, node); if (!(node instanceof PDFDict)) return;
      const arr = BP.lookup(doc, node.get(PDFName.of('Names')));
      if (arr instanceof PDFArray) for (let i = 0; i + 1 < arr.size(); i += 2) res.push(BP.lookup(doc, arr.get(i + 1)));
      const kids = BP.lookup(doc, node.get(PDFName.of('Kids')));
      if (kids instanceof PDFArray) kids.asArray().forEach(walk);
    }
    if (names instanceof PDFDict) walk(names.get(PDFName.of('EmbeddedFiles')));
    for (const page of doc.getPages()) { const a = annotsOf(doc, page); if (a) for (const r of a.asArray()) if (subtype(doc, r) === 'FileAttachment') res.push(BP.lookup(doc, BP.lookup(doc, r).get(PDFName.of('FS')))); }
    const files = [];
    for (const fs of res) {
      if (!(fs instanceof PDFDict)) continue;
      const nm = BP.lookup(doc, fs.get(PDFName.of('UF'))) || BP.lookup(doc, fs.get(PDFName.of('F')));
      const ef = BP.lookup(doc, fs.get(PDFName.of('EF'))); if (!(ef instanceof PDFDict)) continue;
      const st = BP.lookup(doc, ef.get(PDFName.of('F'))) || BP.lookup(doc, ef.get(PDFName.of('UF')));
      if (!st || !st.dict) continue;
      let data; try { data = BP.filterNames(st.dict).length ? L.decodePDFRawStream(st).decode() : st.contents; } catch (e) { continue; }
      files.push({ name: (nm && nm.decodeText ? nm.decodeText() : 'attachment').replace(/[\\/:*?"<>|]/g, '_') || 'attachment', data });
    }
    return files;
  }

  /* ---------- editor baking (Edit, Sign, Redact) ---------- */
  function dataUrlBytes(u) { const b = atob(u.slice(u.indexOf(',') + 1)); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  async function applyEdits(bytes, objects, progress) {
    const doc = await BP.load(bytes);
    const pd = await BP.pdfjsDoc(bytes);
    const vps = [];
    for (let i = 0; i < pd.numPages; i++) vps.push((await pd.getPage(i + 1)).getViewport({ scale: 1 }));
    pd.destroy();
    const fonts = {}, imgs = {};
    const redact = {};
    for (const o of objects) {
      const page = doc.getPage(o.page), vp = vps[o.page];
      const rot = ((page.getRotation().angle % 360) + 360) % 360;
      const P = (x, y) => vp.convertToPdfPoint(x, y);
      const [ax, ay] = P(o.x, o.y), [bx, by] = P(o.x + o.w, o.y + o.h);
      const R = { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) };
      const col = BP.hexToRgb(o.color || '#000000');
      const op = o.opacity == null ? 1 : o.opacity;
      if (o.type === 'redact') { (redact[o.page] = redact[o.page] || []).push(o); continue; }
      if (o.type === 'whiteout') page.drawRectangle(Object.assign({}, R, { color: BP.hexToRgb(o.color || '#ffffff') }));
      else if (o.type === 'rect') page.drawRectangle(Object.assign({}, R, { borderColor: col, borderWidth: o.stroke || 2, color: o.fill ? col : undefined, opacity: o.fill ? op : undefined, borderOpacity: op }));
      else if (o.type === 'ellipse') page.drawEllipse({ x: R.x + R.width / 2, y: R.y + R.height / 2, xScale: R.width / 2, yScale: R.height / 2, borderColor: col, borderWidth: o.stroke || 2, borderOpacity: op, color: o.fill ? col : undefined, opacity: o.fill ? op : undefined });
      else if (o.type === 'highlight') page.drawRectangle(Object.assign({}, R, { color: BP.hexToRgb(o.color || '#ffe600'), opacity: 0.4, blendMode: L.BlendMode.Multiply }));
      else if (o.type === 'line' || o.type === 'pen') {
        const pts = o.type === 'line' ? [[o.x1, o.y1], [o.x2, o.y2]] : o.points;
        if (pts.length < 2) continue;
        const d = pts.map((p, i) => { const [x, y] = P(p[0], p[1]); return (i ? 'L' : 'M') + x.toFixed(2) + ' ' + (-y).toFixed(2); }).join(' ');
        page.drawSvgPath(d, { x: 0, y: 0, borderColor: col, borderWidth: o.stroke || 2, borderOpacity: op, borderLineCap: L.LineCapStyle.Round });
        if (o.arrow) {
          const [x1, y1] = P(o.x1, o.y1), [x2, y2] = P(o.x2, o.y2); const a = Math.atan2(y2 - y1, x2 - x1), L2 = 6 + (o.stroke || 2) * 3;
          const h = [[x2 - L2 * Math.cos(a - .45), y2 - L2 * Math.sin(a - .45)], [x2, y2], [x2 - L2 * Math.cos(a + .45), y2 - L2 * Math.sin(a + .45)]];
          page.drawSvgPath(h.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(2) + ' ' + (-p[1]).toFixed(2)).join(' '), { x: 0, y: 0, borderColor: col, borderWidth: o.stroke || 2, borderOpacity: op, borderLineCap: L.LineCapStyle.Round });
        }
      }
      else if (o.type === 'text') {
        const fk = o.font || 'Helvetica';
        const font = fonts[fk] = fonts[fk] || await BP.font(doc, fk);
        const size = o.size || 14;
        String(o.text || '').split('\n').forEach((line, i) => {
          if (!line) return;
          const [x, y] = P(o.x, o.y + size * 0.86 + i * size * 1.2);
          page.drawText(BP.safeText(font, line), { x, y, size, font, color: col, opacity: op, rotate: degrees(rot) });
        });
      }
      else if (o.type === 'image' || o.type === 'signature') {
        let img = imgs[o.src];
        if (!img) { const b = dataUrlBytes(o.src); img = imgs[o.src] = /^data:image\/jpe?g/.test(o.src) ? await doc.embedJpg(b) : await doc.embedPng(b); }
        const [x, y] = P(o.x, o.y + o.h);
        page.drawImage(img, { x, y, width: o.w, height: o.h, rotate: degrees(rot), opacity: op });
      }
    }
    let bytes2 = await doc.save({ useObjectStreams: true });
    const rp = Object.keys(redact);
    if (rp.length) {
      if (progress) progress(0.5, 'Burning in redactions…');
      const src = await BP.pdfjsDoc(bytes2);
      const done = await BP.load(bytes2);
      const out = await PDFDocument.create();
      for (let i = 0; i < done.getPageCount(); i++) {
        if (!redact[i]) { const [p] = await out.copyPages(done, [i]); out.addPage(p); continue; }
        const scale = 150 / 72;
        const r = await BP.renderPage(src, i, scale);
        const ctx = r.canvas.getContext('2d'); ctx.fillStyle = '#000';
        for (const o of redact[i]) ctx.fillRect(o.x * scale - 1, o.y * scale - 1, o.w * scale + 2, o.h * scale + 2);
        const img = await out.embedJpg(await BP.canvasBytes(r.canvas, 'image/jpeg', 0.85));
        const w = r.canvas.width / scale, h = r.canvas.height / scale;
        out.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h });
      }
      src.destroy();
      out.setProducer('BagaPDF'); out.setCreator('BagaPDF');
      bytes2 = await out.save({ useObjectStreams: true });
    }
    return bytes2;
  }

  /* ---------- OCR ---------- */
  let tessWorker = null, tessLangs = '';
  async function ocrWorker(langs, progress) {
    if (tessWorker && tessLangs === langs) return tessWorker;
    if (tessWorker) { await tessWorker.terminate(); tessWorker = null; }
    progress && progress(0.02, 'Loading the OCR engine and language data (first time only)…');
    await BP.loadScript(BP.LIB.tess);
    const list = langs.split('+');
    try {
      // no langPath: tesseract.js then downloads each language from its own @tesseract.js-data package on jsDelivr
      tessWorker = await Promise.race([Tesseract.createWorker(list, 1, { workerPath: BP.LIB.tessWorker, corePath: BP.LIB.tessCore, gzip: true }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 90000))]);
    } catch (e) {
      tessWorker = null;
      throw new Error('OCR could not start here: this view blocks the download of the OCR engine and its language data. OCR works when BagaPDF is opened from its own website, where the browser is allowed to fetch them.');
    }
    tessLangs = langs;
    return tessWorker;
  }

  // class names are minified in the bundled pdf-lib, so test with instanceof
  function ftype(fl) { for (const k of ['PDFTextField', 'PDFCheckBox', 'PDFDropdown', 'PDFOptionList', 'PDFRadioGroup', 'PDFButton', 'PDFSignature']) if (L[k] && fl instanceof L[k]) return k; return 'PDFField'; }

  /* ---------- the tools ---------- */
  const T = [];
  const add = t => T.push(t);

  // ORGANIZE
  add({ id: 'merge', name: 'Merge PDF', cat: 'organize', desc: 'Combine several PDFs into one, in the order you choose.', accept: '.pdf', multi: true, min: 2, action: 'Merge PDF',
    opts: [{ id: 'bookmarks', type: 'checkbox', label: 'Add a bookmark for each file', value: true }],
    async run({ files, o, progress }) {
      const out = await PDFDocument.create(); const marks = [];
      for (let k = 0; k < files.length; k++) {
        const src = await BP.load(files[k].bytes);
        marks.push({ title: BP.baseName(files[k].name), page: out.getPageCount() + 1, level: 0 });
        (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p));
        progress((k + 1) / files.length);
      }
      if (o.bookmarks) writeOutline(out, marks);
      return out1(out, 'merged.pdf');
    } });

  add({ id: 'split', name: 'Split PDF', cat: 'organize', desc: 'Split by page ranges, every few pages, or into single pages.', accept: '.pdf', action: 'Split PDF',
    opts: [{ id: 'mode', type: 'seg', label: 'Split mode', value: 'ranges', options: [['ranges', 'By ranges'], ['every', 'Every N pages'], ['each', 'Every page']] },
      { id: 'ranges', type: 'text', label: 'Ranges', value: '1-2, 3-', hint: 'Each comma-separated range becomes one file.', show: o => o.mode === 'ranges' },
      { id: 'n', type: 'number', label: 'Pages per file', value: 2, min: 1, show: o => o.mode === 'every' },
      { id: 'one', type: 'checkbox', label: 'Put all ranges in one PDF', value: false, show: o => o.mode === 'ranges' }],
    async run({ files, o, progress }) {
      const f = files[0], src = await BP.load(f.bytes), n = src.getPageCount();
      let groups;
      if (o.mode === 'each') groups = [...Array(n).keys()].map(i => [i]);
      else if (o.mode === 'every') { const k = Math.max(1, +o.n || 1); groups = []; for (let i = 0; i < n; i += k) groups.push([...Array(Math.min(k, n - i)).keys()].map(j => i + j)); }
      else { groups = BP.rangeGroups(o.ranges, n); if (!groups.length) throw new Error('Enter at least one page range.'); if (o.one) groups = [groups.flat()]; }
      const outputs = [];
      for (let g = 0; g < groups.length; g++) {
        const d = await PDFDocument.create(); (await d.copyPages(src, groups[g])).forEach(p => d.addPage(p));
        const a = groups[g][0] + 1, b = groups[g][groups[g].length - 1] + 1;
        outputs.push({ name: pdfName(f, a === b ? 'page-' + a : 'pages-' + a + '-' + b), data: await d.save({ useObjectStreams: true }) });
        progress((g + 1) / groups.length);
      }
      return { outputs };
    } });

  add({ id: 'remove', name: 'Remove pages', cat: 'organize', desc: 'Click the pages you want to delete, then save.', accept: '.pdf', mode: 'pages', pageClick: 'del', action: 'Remove pages',
    opts: [{ id: 'extra', type: 'text', label: 'Or type pages to remove', value: '', placeholder: 'e.g. 2, 5-7' }],
    async run({ files, o, pages }) {
      const extra = new Set(BP.parseRanges(o.extra, pages.length));
      const keep = pages.filter((p, k) => !p.del && !extra.has(k));
      if (!keep.length) throw new Error('You removed every page. Keep at least one.');
      if (keep.length === pages.length) throw new Error('Select the pages to remove first.');
      return out1(await buildFromPages(files, keep), pdfName(files[0], 'edited'));
    } });

  add({ id: 'extract', name: 'Extract pages', cat: 'organize', desc: 'Pick pages and save them as a new PDF or as separate files.', accept: '.pdf', mode: 'pages', pageClick: 'sel', action: 'Extract pages',
    opts: [{ id: 'extra', type: 'text', label: 'Or type pages to extract', value: '', placeholder: 'e.g. 1, 4-6' }, { id: 'sep', type: 'checkbox', label: 'Save each page as its own PDF', value: false }],
    async run({ files, o, pages }) {
      const extra = new Set(BP.parseRanges(o.extra, pages.length));
      const sel = pages.filter((p, k) => p.sel || extra.has(k));
      if (!sel.length) throw new Error('Select at least one page.');
      if (!o.sep) return out1(await buildFromPages(files, sel), pdfName(files[0], 'extract'));
      const outputs = [];
      for (const p of sel) outputs.push({ name: pdfName(files[0], 'page-' + (p.i + 1)), data: await (await buildFromPages(files, [p])).save() });
      return { outputs };
    } });

  add({ id: 'organize', name: 'Organize PDF', cat: 'organize', desc: 'Reorder, rotate, duplicate, delete or add blank pages. Drop several PDFs to mix their pages.', accept: '.pdf', multi: true, mode: 'pages', pageClick: 'sel', pageTools: true, action: 'Save PDF',
    async run({ files, pages }) {
      const keep = pages.filter(p => !p.del);
      if (!keep.length) throw new Error('There are no pages left.');
      return out1(await buildFromPages(files, keep), pdfName(files[0], 'organized'));
    } });

  add({ id: 'rotate', name: 'Rotate PDF', cat: 'organize', desc: 'Rotate all pages or only the ones you click.', accept: '.pdf', multi: true, mode: 'pages', pageClick: 'rotate', rotateBar: true, action: 'Rotate PDF',
    async run({ files, pages }) {
      if (!pages.some(p => p.rot)) throw new Error('Rotate at least one page (click a page, or use Rotate all).');
      const outputs = [];
      for (let f = 0; f < files.length; f++) outputs.push({ name: pdfName(files[f], 'rotated'), data: await (await buildFromPages(files, pages.filter(p => p.f === f))).save({ useObjectStreams: true }) });
      return { outputs };
    } });

  add({ id: 'mix', name: 'Alternate & mix', cat: 'organize', desc: 'Interleave pages from two or more PDFs, for example odd and even scans of a double-sided document.', accept: '.pdf', multi: true, min: 2, action: 'Mix PDFs',
    opts: [{ id: 'step', type: 'number', label: 'Pages taken from each file at a time', value: 1, min: 1 }, { id: 'rev', type: 'checkbox', label: 'Reverse the order of the second file (back sides scanned last page first)', value: false }],
    async run({ files, o }) {
      const srcs = []; for (const f of files) srcs.push(await BP.load(f.bytes));
      const out = await PDFDocument.create(); const step = Math.max(1, +o.step || 1);
      const idx = srcs.map((s, k) => { const a = s.getPageIndices(); return k === 1 && o.rev ? a.reverse() : a; });
      const pos = srcs.map(() => 0);
      while (pos.some((p, k) => p < idx[k].length)) for (let k = 0; k < srcs.length; k++) {
        const take = idx[k].slice(pos[k], pos[k] + step); pos[k] += step; if (!take.length) continue;
        (await out.copyPages(srcs[k], take)).forEach(p => out.addPage(p));
      }
      return out1(out, 'mixed.pdf');
    } });

  add({ id: 'nup', name: 'Pages per sheet', cat: 'organize', desc: 'Print several pages on one sheet (2-up, 4-up, booklet-style handouts).', accept: '.pdf', action: 'Create PDF',
    opts: [{ id: 'n', type: 'select', label: 'Pages per sheet', value: '4', options: [['2', '2'], ['4', '4'], ['6', '6'], ['8', '8'], ['9', '9'], ['16', '16']] },
      { id: 'size', type: 'select', label: 'Sheet size', value: 'A4', options: Object.keys(SIZES).map(k => [k, k]) },
      { id: 'orient', type: 'seg', label: 'Orientation', value: 'auto', options: [['auto', 'Auto'], ['portrait', 'Portrait'], ['landscape', 'Landscape']] },
      { id: 'margin', type: 'number', label: 'Margin (mm)', value: 8, min: 0 }, { id: 'gap', type: 'number', label: 'Gap between pages (mm)', value: 4, min: 0 },
      { id: 'border', type: 'checkbox', label: 'Draw a thin border around each page', value: true }],
    async run({ files, o, progress }) {
      const src = await BP.load(files[0].bytes), out = await PDFDocument.create();
      const items = await embedAll(out, src);
      const n = +o.n; const grid = { 2: [2, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2], 9: [3, 3], 16: [4, 4] }[n];
      let [W, H] = SIZES[o.size];
      const land = items[0] && items[0].vw > items[0].vh;
      // 2,6,8 pages per sheet look best rotated relative to the source
      let wantLand = o.orient === 'landscape' || (o.orient === 'auto' && ((n === 2 || n === 6 || n === 8) ? !land : land));
      if (wantLand) [W, H] = [H, W];
      let [cols, rows] = grid; if (W < H) [cols, rows] = [rows, cols];
      const m = BP.mm(+o.margin || 0), g = BP.mm(+o.gap || 0);
      const cw = (W - 2 * m - (cols - 1) * g) / cols, chh = (H - 2 * m - (rows - 1) * g) / rows;
      for (let i = 0; i < items.length; i += n) {
        const sheet = out.addPage([W, H]);
        for (let k = 0; k < n && i + k < items.length; k++) {
          const it = items[i + k], c = k % cols, r = Math.floor(k / cols);
          const s = Math.min(cw / it.vw, chh / it.vh), w = it.vw * s, h = it.vh * s;
          const x = m + c * (cw + g) + (cw - w) / 2, y = H - m - r * (chh + g) - chh + (chh - h) / 2;
          drawEmbedded(sheet, it.emb, it.rot, x, y, s);
          if (o.border) sheet.drawRectangle({ x, y, width: w, height: h, borderColor: rgb(.6, .6, .6), borderWidth: .5 });
        }
        progress(Math.min(1, (i + n) / items.length));
      }
      return out1(out, pdfName(files[0], n + 'up'));
    } });

  add({ id: 'resize', name: 'Resize pages', cat: 'organize', desc: 'Change the page size to A4, Letter and more, scaling the content to fit.', accept: '.pdf', action: 'Resize PDF',
    opts: [{ id: 'size', type: 'select', label: 'New page size', value: 'A4', options: Object.keys(SIZES).map(k => [k, k]).concat([['custom', 'Custom…']]) },
      { id: 'cw', type: 'number', label: 'Width (mm)', value: 210, show: o => o.size === 'custom' }, { id: 'ch', type: 'number', label: 'Height (mm)', value: 297, show: o => o.size === 'custom' },
      { id: 'orient', type: 'seg', label: 'Orientation', value: 'auto', options: [['auto', 'Match each page'], ['portrait', 'Portrait'], ['landscape', 'Landscape']] },
      { id: 'fit', type: 'seg', label: 'Content', value: 'fit', options: [['fit', 'Fit'], ['fill', 'Fill (crop)'], ['stretch', 'Stretch']] },
      { id: 'margin', type: 'number', label: 'Margin (mm)', value: 0, min: 0 }],
    async run({ files, o }) {
      const src = await BP.load(files[0].bytes), out = await PDFDocument.create();
      const items = await embedAll(out, src);
      for (const it of items) {
        let [W, H] = o.size === 'custom' ? [BP.mm(+o.cw), BP.mm(+o.ch)] : SIZES[o.size];
        const land = o.orient === 'landscape' || (o.orient === 'auto' && it.vw > it.vh);
        if (land !== (W > H)) [W, H] = [H, W];
        const m = BP.mm(+o.margin || 0), aw = W - 2 * m, ah = H - 2 * m;
        const pg = out.addPage([W, H]);
        if (o.fit === 'stretch') {
          const sx = aw / it.vw, sy = ah / it.vh;
          // stretch: draw with independent scales (rotation-aware only for unrotated pages)
          if (it.rot === 0) pg.drawPage(it.emb, { x: m, y: m, xScale: sx, yScale: sy }); else drawEmbedded(pg, it.emb, it.rot, m + (aw - it.vw * Math.min(sx, sy)) / 2, m + (ah - it.vh * Math.min(sx, sy)) / 2, Math.min(sx, sy));
        } else {
          const s = o.fit === 'fill' ? Math.max(aw / it.vw, ah / it.vh) : Math.min(aw / it.vw, ah / it.vh);
          drawEmbedded(pg, it.emb, it.rot, m + (aw - it.vw * s) / 2, m + (ah - it.vh * s) / 2, s);
        }
      }
      return out1(out, pdfName(files[0], 'resized'));
    } });

  add({ id: 'crop', name: 'Crop PDF', cat: 'organize', desc: 'Trim page margins by hand or remove white borders automatically.', accept: '.pdf', action: 'Crop PDF', preview: 'crop',
    opts: [{ id: 'mode', type: 'seg', label: 'Mode', value: 'manual', options: [['manual', 'Margins'], ['auto', 'Auto trim white']] },
      { id: 'top', type: 'number', label: 'Top (mm)', value: 10, min: 0, show: o => o.mode === 'manual' }, { id: 'bottom', type: 'number', label: 'Bottom (mm)', value: 10, min: 0, show: o => o.mode === 'manual' },
      { id: 'left', type: 'number', label: 'Left (mm)', value: 10, min: 0, show: o => o.mode === 'manual' }, { id: 'right', type: 'number', label: 'Right (mm)', value: 10, min: 0, show: o => o.mode === 'manual' },
      { id: 'pad', type: 'number', label: 'Keep a margin of (mm)', value: 3, min: 0, show: o => o.mode === 'auto' }, pagesOpt()],
    async run({ files, o, progress }) {
      const doc = await BP.load(files[0].bytes), n = doc.getPageCount(), sel = pickPages(o.pages, n);
      let auto = null;
      if (o.mode === 'auto') {
        auto = {}; const pd = await BP.pdfjsDoc(files[0].bytes); const sc = 72 / 72;
        for (const i of sel) {
          const r = await BP.renderPage(pd, i, sc, { read: true }); const c = r.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
          for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const k = (y * c.width + x) * 4; if (d[k] < 240 || d[k + 1] < 240 || d[k + 2] < 240) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
          if (x1 >= 0) { const pad = BP.mm(+o.pad || 0); auto[i] = { top: Math.max(0, y0 / sc - pad), left: Math.max(0, x0 / sc - pad), right: Math.max(0, (c.width - x1 - 1) / sc - pad), bottom: Math.max(0, (c.height - y1 - 1) / sc - pad) }; }
          progress(0.9 * (Object.keys(auto).length / sel.size));
        }
        pd.destroy();
      }
      for (const i of sel) {
        const page = doc.getPage(i), b = BP.pageBox(page);
        const v = auto ? auto[i] : { top: BP.mm(+o.top || 0), bottom: BP.mm(+o.bottom || 0), left: BP.mm(+o.left || 0), right: BP.mm(+o.right || 0) };
        if (!v) continue;
        // map visual margins to unrotated page sides
        const map = { 0: ['top', 'right', 'bottom', 'left'], 90: ['left', 'top', 'right', 'bottom'], 180: ['bottom', 'left', 'top', 'right'], 270: ['right', 'bottom', 'left', 'top'] }[b.rot];
        // map[k] = which visual side lands on pdf side [top,right,bottom,left][k]
        const t = v[map[0]], r = v[map[1]], bo = v[map[2]], l = v[map[3]];
        const w = b.w - l - r, h = b.h - t - bo;
        if (w < 10 || h < 10) throw new Error('The margins are larger than page ' + (i + 1) + '.');
        page.setCropBox(b.x + l, b.y + bo, w, h);
      }
      return out1(doc, pdfName(files[0], 'cropped'));
    } });

  // OPTIMIZE
  add({ id: 'compress', name: 'Compress PDF', cat: 'optimize', desc: 'Make the file smaller. Pick how hard to squeeze.', accept: '.pdf', multi: true, action: 'Compress PDF',
    opts: [{ id: 'level', type: 'radio', label: 'Compression', value: 'rec', options: [['low', 'Light: lossless clean-up, same quality'], ['rec', 'Recommended: recompress images, text stays sharp'], ['extreme', 'Strong: turn pages into images (text no longer selectable)']] },
      { id: 'q', type: 'range', label: 'Image quality', value: 65, min: 30, max: 90, show: o => o.level !== 'low' }],
    async run({ files, o, progress }) {
      const outputs = []; const notes = [];
      for (let k = 0; k < files.length; k++) {
        const f = files[k]; let data;
        const prog = x => progress((k + x) / files.length);
        if (o.level === 'extreme') {
          const d = await BP.rasterize(f.bytes, { dpi: 96, quality: (+o.q || 60) / 100, onPage: (i, n) => prog(i / n) });
          data = await d.save({ useObjectStreams: true });
        } else {
          const doc = await BP.load(f.bytes);
          if (o.level === 'rec') {
            const imgs = [...BP.imageXObjects(doc)]; let i = 0;
            for (const { ref, stream } of imgs) {
              i++; prog(0.9 * i / imgs.length);
              if (!(ref instanceof PDFRef)) continue;
              const dct = stream.dict;
              if (dct.get(PDFName.of('ImageMask')) || dct.get(PDFName.of('Decode')) || dct.get(PDFName.of('Mask'))) continue;
              let cv; try { cv = await BP.xobjectToCanvas(doc, stream); } catch (e) { cv = null; }
              if (!cv) continue;
              let c = cv.canvas; const max = 1800, s = Math.min(1, max / Math.max(c.width, c.height));
              if (s < 1) { const c2 = document.createElement('canvas'); c2.width = Math.round(c.width * s); c2.height = Math.round(c.height * s); const x = c2.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, c2.width, c2.height); c = c2; }
              const jpg = await BP.canvasBytes(c, 'image/jpeg', (+o.q || 65) / 100);
              if (jpg.length >= stream.contents.length * 0.95) continue;
              const nd = { Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' };
              const ns = doc.context.stream(jpg, nd);
              const sm = dct.get(PDFName.of('SMask')); if (sm) ns.dict.set(PDFName.of('SMask'), sm);
              const intent = dct.get(PDFName.of('Intent')); if (intent) ns.dict.set(PDFName.of('Intent'), intent);
              doc.context.assign(ref, ns);
            }
          }
          doc.catalog.delete(PDFName.of('PieceInfo'));
          data = await doc.save({ useObjectStreams: true });
        }
        if (data.length >= f.bytes.length) { data = f.bytes; notes.push(f.name + ' was already well compressed; kept the original.'); }
        else notes.push(f.name + ': ' + BP.fmtSize(f.bytes.length) + ' → ' + BP.fmtSize(data.length) + ' (−' + Math.round(100 - data.length * 100 / f.bytes.length) + '%)');
        outputs.push({ name: pdfName(f, 'compressed'), data });
      }
      return { outputs, message: notes.join('\n') };
    } });

  add({ id: 'repair', name: 'Repair PDF', cat: 'optimize', desc: 'Rebuild a damaged PDF so it opens again.', accept: '.pdf', action: 'Repair PDF', noPreload: true,
    async run({ files, progress }) {
      const f = files[0];
      const tryLoad = async b => { const d = await PDFDocument.load(b, { ignoreEncryption: true, throwOnInvalidObject: false, updateMetadata: false }); if (!d.getPageCount()) throw new Error('no pages'); return d; };
      try {
        let d;
        try { d = await tryLoad(f.bytes); }
        catch (e1) {
          // cut a damaged tail (broken trailer or xref) after the last complete object, and let the parser recover the catalog
          let s = ''; for (let i = 0; i < f.bytes.length; i += 65536) s += String.fromCharCode.apply(null, f.bytes.subarray(i, i + 65536));
          const k = s.lastIndexOf('endobj'); if (k < 0) throw e1;
          d = await tryLoad(f.bytes.slice(0, k + 6));
        }
        const data = await d.save({ useObjectStreams: true });
        const check = await BP.pdfjsDoc(data); const n = check.numPages; check.destroy();
        return { outputs: [{ name: pdfName(f, 'repaired'), data }], message: 'Structure rebuilt. ' + n + ' page' + (n > 1 ? 's' : '') + ' recovered, text and quality kept.' };
      } catch (e) {
        const d = await BP.rasterize(f.bytes, { dpi: 150, quality: .85, onPage: (i, n) => progress(i / n) });
        return { outputs: [{ name: pdfName(f, 'repaired'), data: await d.save() }], message: 'The structure was too damaged to rebuild, so the pages were redrawn as images. Run OCR on the result to make the text searchable again.' };
      }
    } });

  add({ id: 'ocr', name: 'OCR PDF', cat: 'optimize', desc: 'Make scanned PDFs searchable and selectable. Runs on your device.', accept: '.pdf', action: 'Run OCR',
    opts: [{ id: 'lang', type: 'multi', label: 'Document language', value: ['eng'], options: [['eng', 'English'], ['fra', 'French'], ['deu', 'German'], ['spa', 'Spanish'], ['ita', 'Italian'], ['por', 'Portuguese']] },
      { id: 'dpi', type: 'seg', label: 'Accuracy', value: '200', options: [['150', 'Fast'], ['200', 'Balanced'], ['300', 'Best']] },
      { id: 'skip', type: 'checkbox', label: 'Skip pages that already have text', value: true }, { id: 'txt', type: 'checkbox', label: 'Also save the text as a .txt file', value: false }, pagesOpt()],
    async run({ files, o, progress }) {
      const f = files[0]; const langs = (o.lang && o.lang.length ? o.lang : ['eng']).join('+');
      const w = await ocrWorker(langs, progress);
      const doc = await BP.load(f.bytes), pd = await BP.pdfjsDoc(f.bytes), n = doc.getPageCount();
      const font = await doc.embedFont(BP.StandardFonts.Helvetica);
      const sel = [...pickPages(o.pages, n)].sort((a, b) => a - b); let done = 0, skipped = 0, words = 0; const text = [];
      for (const i of sel) {
        progress(0.05 + 0.93 * done / sel.length, 'Reading page ' + (i + 1) + ' of ' + n + '…');
        if (o.skip) { const t = await BP.pageText(pd, i); if (t.replace(/\s/g, '').length > 30) { skipped++; done++; text.push(t); continue; } }
        const sc = (+o.dpi || 200) / 72; const r = await BP.renderPage(pd, i, sc);
        const res = await w.recognize(r.canvas, {}, { text: true, blocks: true });
        const data = res.data; text.push(data.text || '');
        const page = doc.getPage(i), rot = ((page.getRotation().angle % 360) + 360) % 360;
        const key = page.node.newFontDictionary('BpOcr', font.ref);
        const ops = [L.pushGraphicsState(), L.beginText(), L.setTextRenderingMode(L.TextRenderingMode.Invisible)];
        const wordsList = [];
        (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(wd => wordsList.push(wd)))));
        for (const wd of wordsList) {
          const t = BP.safeText(font, wd.text.trim()); if (!t) continue;
          const { x0, y0, x1, y1 } = wd.bbox; const hpt = (y1 - y0) / sc, wpt = (x1 - x0) / sc;
          const size = Math.max(1, hpt * 0.9); const nat = font.widthOfTextAtSize(t, size) || 1;
          const [px, py] = r.viewport.convertToPdfPoint(x0, y1 - (y1 - y0) * 0.15);
          const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
          ops.push(L.setFontAndSize(key, size), L.PDFOperator.of(L.PDFOperatorNames.SetTextHorizontalScaling, [PDFNumber.of(Math.max(10, Math.min(500, 100 * wpt / nat)))]),
            L.setTextMatrix(c, s, -s, c, px, py), L.showText(font.encodeText(t + ' ')));
          words++;
        }
        ops.push(L.endText(), L.popGraphicsState());
        page.pushOperators(...ops);
        done++;
      }
      pd.destroy();
      const outputs = [{ name: pdfName(f, 'ocr'), data: await doc.save({ useObjectStreams: true }) }];
      if (o.txt) outputs.push({ name: BP.baseName(f.name) + '.txt', data: text.join('\n\n') });
      return { outputs, message: 'Recognized ' + words + ' words on ' + (done - skipped) + ' page' + (done - skipped === 1 ? '' : 's') + (skipped ? ' (' + skipped + ' already had text)' : '') + '.', preview: { text: text.join('\n\n').slice(0, 4000) } };
    } });

  add({ id: 'gray', name: 'Grayscale PDF', cat: 'optimize', desc: 'Convert colour pages to black and white for cheaper printing.', accept: '.pdf', action: 'Convert to grayscale',
    opts: [{ id: 'dpi', type: 'seg', label: 'Resolution', value: '150', options: [['100', 'Screen'], ['150', 'Print'], ['300', 'High']] }],
    note: 'Pages are redrawn as grayscale images, so text is no longer selectable. Run OCR afterwards if you need it.',
    async run({ files, o, progress }) {
      const d = await BP.rasterize(files[0].bytes, { dpi: +o.dpi, quality: .72, gray: true, onPage: (i, n) => progress(i / n) });
      return out1(d, pdfName(files[0], 'grayscale'));
    } });

  // CONVERT TO PDF
  add({ id: 'img2pdf', name: 'Images to PDF', cat: 'convert', desc: 'Turn JPG, PNG, WebP or GIF images, or phone photos of documents, into a PDF.', accept: 'image/*', multi: true, action: 'Convert to PDF',
    opts: [{ id: 'size', type: 'select', label: 'Page size', value: 'fit', options: [['fit', 'Same as image'], ['A4', 'A4'], ['Letter', 'US Letter']] },
      { id: 'orient', type: 'seg', label: 'Orientation', value: 'auto', options: [['auto', 'Auto'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], show: o => o.size !== 'fit' },
      { id: 'margin', type: 'seg', label: 'Margin', value: '0', options: [['0', 'None'], ['10', 'Small'], ['20', 'Big']] },
      { id: 'scan', type: 'select', label: 'Enhance', value: 'none', options: [['none', 'Keep as is'], ['doc', 'Scanned document (clean grayscale)'], ['bw', 'Black and white']] },
      { id: 'sep', type: 'checkbox', label: 'One PDF per image', value: false }],
    async run({ files, o, progress }) {
      const docs = []; let doc = await PDFDocument.create();
      for (let k = 0; k < files.length; k++) {
        const f = files[k]; let bytes = f.bytes, mime = f.mime;
        if (o.scan !== 'none') {
          const im = await BP.fileToImage(new Blob([bytes], { type: mime }));
          const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
          const d = x.getImageData(0, 0, c.width, c.height), a = d.data; const hist = new Array(256).fill(0);
          for (let i = 0; i < a.length; i += 4) { const y = (a[i] * .299 + a[i + 1] * .587 + a[i + 2] * .114) | 0; a[i] = y; hist[y]++; }
          let lo = 0, hi = 255, acc = 0; const tot = a.length / 4;
          for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > tot * .02) { lo = i; break; } }
          acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > tot * .25) { hi = i; break; } }
          const rng = Math.max(1, hi - lo);
          for (let i = 0; i < a.length; i += 4) { let v = (a[i] - lo) * 255 / rng; v = v < 0 ? 0 : v > 255 ? 255 : v; if (o.scan === 'bw') v = v > 160 ? 255 : 0; a[i] = a[i + 1] = a[i + 2] = v; }
          x.putImageData(d, 0, 0);
          bytes = await BP.canvasBytes(c, o.scan === 'bw' ? 'image/png' : 'image/jpeg', .85); mime = o.scan === 'bw' ? 'image/png' : 'image/jpeg';
        }
        const img = await BP.embedAnyImage(doc, bytes, mime);
        const m = BP.mm(+o.margin);
        let W, H;
        if (o.size === 'fit') { W = img.width * 0.75 + 2 * m; H = img.height * 0.75 + 2 * m; }
        else { [W, H] = SIZES[o.size]; const land = o.orient === 'landscape' || (o.orient === 'auto' && img.width > img.height); if (land) [W, H] = [H, W]; }
        const s = Math.min((W - 2 * m) / img.width, (H - 2 * m) / img.height);
        const pg = doc.addPage([W, H]); pg.drawImage(img, { x: (W - img.width * s) / 2, y: (H - img.height * s) / 2, width: img.width * s, height: img.height * s });
        if (o.sep) { docs.push({ name: BP.baseName(f.name) + '.pdf', data: await doc.save() }); doc = await PDFDocument.create(); }
        progress((k + 1) / files.length);
      }
      return { outputs: o.sep ? docs : [{ name: files.length === 1 ? BP.baseName(files[0].name) + '.pdf' : 'images.pdf', data: await doc.save() }] };
    } });

  add({ id: 'text2pdf', name: 'Text to PDF', cat: 'convert', desc: 'Turn plain text or Markdown notes into a clean PDF.', accept: '.txt,.md,.markdown,.csv,.log,text/plain', multi: true, allowEmpty: true, action: 'Create PDF',
    opts: [{ id: 'paste', type: 'textarea', label: 'Or paste text here', value: '', placeholder: '# Title\nSome text…' },
      { id: 'md', type: 'checkbox', label: 'Read # headings and - bullets (Markdown)', value: true },
      { id: 'font', type: 'select', label: 'Font', value: 'Helvetica', options: [['Helvetica', 'Helvetica'], ['Times', 'Times'], ['Courier', 'Courier (monospace)']] },
      { id: 'size', type: 'number', label: 'Font size', value: 11, min: 6, max: 36 }, { id: 'page', type: 'select', label: 'Page size', value: 'A4', options: [['A4', 'A4'], ['Letter', 'US Letter']] },
      { id: 'margin', type: 'number', label: 'Margin (mm)', value: 20, min: 5 }],
    async run({ files, o }) {
      const parts = files.map(f => ({ name: f.name, text: new TextDecoder().decode(f.bytes) }));
      if (o.paste && o.paste.trim()) parts.push({ name: 'text.txt', text: o.paste });
      if (!parts.length) throw new Error('Add a text file or paste some text.');
      const doc = await PDFDocument.create();
      const fam = o.font, reg = await BP.font(doc, fam), bold = await BP.font(doc, fam + ' Bold');
      const [W, H] = SIZES[o.page], m = BP.mm(+o.margin), maxW = W - 2 * m; const base = +o.size || 11;
      let page = null, y = 0;
      const newPage = () => { page = doc.addPage([W, H]); y = H - m; };
      const write = (line, font, size, indent) => {
        const words = BP.safeText(font, line).replace(/\t/g, '    ').split(/(\s+)/); let cur = '';
        const flush = () => { if (y - size < m) newPage(); page.drawText(cur, { x: m + indent, y: y - size, size, font, color: rgb(.06, .13, .23) }); y -= size * 1.35; cur = ''; };
        for (const wd of words) { const t = cur + wd; if (font.widthOfTextAtSize(t, size) > maxW - indent && cur.trim()) { flush(); cur = wd.trimStart(); } else cur = t; }
        flush();
      };
      for (const p of parts) {
        newPage();
        for (const raw of p.text.replace(/\r/g, '').split('\n')) {
          let m2;
          if (!raw.trim()) { y -= base * 0.8; continue; }
          if (o.md && (m2 = raw.match(/^(#{1,3})\s+(.*)/))) { const sz = base * [0, 1.9, 1.5, 1.25][m2[1].length]; y -= sz * 0.4; write(m2[2], bold, sz, 0); y -= sz * 0.15; }
          else if (o.md && (m2 = raw.match(/^\s*[-*+]\s+(.*)/))) { if (y - base < m) newPage(); page.drawText('•', { x: m + 4, y: y - base, size: base, font: reg }); write(m2[1].replace(/\*\*(.+?)\*\*/g, '$1'), reg, base, 16); }
          else write(o.md ? raw.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1') : raw, reg, base, 0);
        }
      }
      return out1(doc, parts.length === 1 ? BP.baseName(parts[0].name) + '.pdf' : 'text.pdf');
    } });

  add({ id: 'sheet2pdf', name: 'Excel & CSV to PDF', cat: 'convert', desc: 'Print spreadsheet tables (.xlsx, .xls, .ods, .csv) to a tidy PDF.', accept: '.xlsx,.xls,.ods,.csv', action: 'Convert to PDF',
    opts: [{ id: 'page', type: 'select', label: 'Page size', value: 'A4', options: [['A4', 'A4'], ['Letter', 'US Letter'], ['A3', 'A3']] },
      { id: 'orient', type: 'seg', label: 'Orientation', value: 'landscape', options: [['portrait', 'Portrait'], ['landscape', 'Landscape']] },
      { id: 'header', type: 'checkbox', label: 'First row is a header (bold, repeated on each page)', value: true }, { id: 'grid', type: 'checkbox', label: 'Draw grid lines', value: true }],
    note: 'Cell values and sheet order are kept. Colours, merged cells and charts are not.',
    async run({ files, o }) {
      await BP.loadScript(BP.LIB.xlsx);
      const wb = XLSX.read(files[0].bytes, { type: 'array' });
      const doc = await PDFDocument.create(); const reg = await BP.font(doc, 'Helvetica'), bold = await BP.font(doc, 'Helvetica Bold');
      let [W, H] = SIZES[o.page]; if (o.orient === 'landscape') [W, H] = [H, W];
      const m = 28, maxW = W - 2 * m;
      for (const sn of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: '' }).filter(r => r.some(c => String(c).trim()));
        if (!rows.length) continue;
        const nc = Math.max(...rows.map(r => r.length));
        let size = 9; const pad = 4;
        let widths = [...Array(nc).keys()].map(c => Math.min(200, Math.max(24, ...rows.slice(0, 500).map(r => reg.widthOfTextAtSize(BP.safeText(reg, String(r[c] ?? '')), size) + 2 * pad))));
        let tot = widths.reduce((a, b) => a + b, 0);
        if (tot > maxW) { const k = maxW / tot; size = Math.max(5, size * k); widths = widths.map(w => w * k); tot = maxW; }
        const rh = size * 1.6; let page, y;
        const clip = (t, w, f) => { t = BP.safeText(f, String(t ?? '')); if (f.widthOfTextAtSize(t, size) <= w - 2 * pad) return t; while (t.length > 1 && f.widthOfTextAtSize(t + '…', size) > w - 2 * pad) t = t.slice(0, -1); return t + '…'; };
        const drawRow = (r, f, shade) => {
          if (y - rh < m) { newP(); }
          let x = m;
          if (shade) page.drawRectangle({ x: m, y: y - rh, width: tot, height: rh, color: rgb(.93, .95, .97) });
          for (let c = 0; c < nc; c++) { const v = r[c]; const t = clip(v, widths[c], f); const num = /^-?[\d\s.,]+%?$/.test(String(v).trim()) && String(v).trim(); const tw = f.widthOfTextAtSize(t, size); page.drawText(t, { x: num ? x + widths[c] - pad - tw : x + pad, y: y - rh + size * 0.55, size, font: f, color: rgb(.06, .13, .23) }); if (o.grid) page.drawRectangle({ x, y: y - rh, width: widths[c], height: rh, borderColor: rgb(.75, .78, .82), borderWidth: .4 }); x += widths[c]; }
          y -= rh;
        };
        const newP = () => { page = doc.addPage([W, H]); y = H - m; page.drawText(BP.safeText(bold, sn), { x: m, y: y - 11, size: 11, font: bold }); y -= 20; if (o.header && rows.length > 1 && started) drawRow(rows[0], bold, true); };
        let started = false; newP(); started = true;
        rows.forEach((r, i) => drawRow(r, o.header && i === 0 ? bold : reg, o.header && i === 0));
      }
      if (!doc.getPageCount()) throw new Error('The spreadsheet looks empty.');
      return out1(doc, BP.baseName(files[0].name) + '.pdf');
    } });

  // CONVERT FROM PDF
  add({ id: 'pdf2img', name: 'PDF to JPG / PNG', cat: 'export', desc: 'Save every page, or chosen pages, as images.', accept: '.pdf', action: 'Convert to images',
    opts: [{ id: 'fmt', type: 'seg', label: 'Format', value: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']] },
      { id: 'dpi', type: 'seg', label: 'Resolution', value: '150', options: [['72', '72 dpi'], ['150', '150 dpi'], ['300', '300 dpi']] }, pagesOpt()],
    async run({ files, o, progress }) {
      const pd = await BP.pdfjsDoc(files[0].bytes), n = pd.numPages, sel = [...pickPages(o.pages, n)].sort((a, b) => a - b); const outputs = [];
      const type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[o.fmt];
      for (let k = 0; k < sel.length; k++) {
        const r = await BP.renderPage(pd, sel[k], +o.dpi / 72);
        outputs.push({ name: BP.baseName(files[0].name) + '-' + String(sel[k] + 1).padStart(String(n).length, '0') + '.' + o.fmt, data: await BP.canvasBytes(r.canvas, type, .9) });
        progress((k + 1) / sel.length);
      }
      pd.destroy();
      return { outputs, zipName: BP.baseName(files[0].name) + '-images.zip' };
    } });

  add({ id: 'extractimg', name: 'Extract images', cat: 'export', desc: 'Pull out the original photos and pictures embedded in a PDF.', accept: '.pdf', action: 'Extract images',
    opts: [{ id: 'min', type: 'number', label: 'Ignore images smaller than (pixels)', value: 40, min: 0 }],
    async run({ files, o, progress }) {
      const doc = await BP.load(files[0].bytes); const outputs = []; let skipped = 0, k = 0;
      const all = [...BP.imageXObjects(doc)];
      for (const { stream } of all) {
        k++; progress(k / all.length);
        const w = BP.num(doc, stream.dict, 'Width') || 0, h = BP.num(doc, stream.dict, 'Height') || 0;
        if (w < (+o.min || 0) || h < (+o.min || 0)) continue;
        let r = null; try { r = await BP.xobjectToCanvas(doc, stream); } catch (e) { }
        if (!r) { skipped++; continue; }
        const nm = BP.baseName(files[0].name) + '-image-' + String(outputs.length + 1).padStart(3, '0');
        outputs.push(r.jpeg ? { name: nm + '.jpg', data: r.jpeg } : { name: nm + '.png', data: await BP.canvasBytes(r.canvas, 'image/png') });
      }
      if (!outputs.length) throw new Error(skipped ? 'Found ' + skipped + ' images in formats this tool cannot decode (CMYK, JBIG2, JPEG 2000…). Use PDF to JPG instead.' : 'No embedded images found in this PDF.');
      return { outputs, zipName: BP.baseName(files[0].name) + '-images.zip', message: outputs.length + ' image' + (outputs.length > 1 ? 's' : '') + ' extracted' + (skipped ? ', ' + skipped + ' skipped (unsupported encoding)' : '') + '.' };
    } });

  add({ id: 'pdf2txt', name: 'PDF to text', cat: 'export', desc: 'Get all the text out of a PDF as a .txt file.', accept: '.pdf', action: 'Extract text',
    opts: [{ id: 'marks', type: 'checkbox', label: 'Mark where each page starts', value: true }],
    async run({ files, o, progress }) {
      const pd = await BP.pdfjsDoc(files[0].bytes); const parts = [];
      for (let i = 0; i < pd.numPages; i++) { parts.push((o.marks ? '--- Page ' + (i + 1) + ' ---\n' : '') + await BP.pageText(pd, i)); progress((i + 1) / pd.numPages); }
      pd.destroy(); const text = parts.join('\n\n');
      if (!text.replace(/---.*---|\s/g, '')) throw new Error('No text found. This looks like a scan: run OCR PDF first.');
      return { outputs: [{ name: BP.baseName(files[0].name) + '.txt', data: text }], preview: { text: text.slice(0, 5000) } };
    } });

  add({ id: 'pdf2word', name: 'PDF to Word', cat: 'export', desc: 'Turn a PDF into an editable .docx document.', accept: '.pdf', action: 'Convert to Word',
    opts: [{ id: 'mode', type: 'radio', label: 'Output', value: 'text', options: [['text', 'Editable text (headings, paragraphs, bold)'], ['image', 'Exact look (each page as a picture)']] }],
    note: 'Editable mode rebuilds the text flow. Tables, columns and images are not recreated. Scans need OCR first.',
    async run({ files, o, progress }) {
      await BP.loadScript(BP.LIB.docx);
      const D = window.docx; const pd = await BP.pdfjsDoc(files[0].bytes); const n = pd.numPages; const sections = [];
      const p1 = (await pd.getPage(1)).getViewport({ scale: 1 }); const tw = v => Math.round(v * 20);
      if (o.mode === 'image') {
        for (let i = 0; i < n; i++) {
          const r = await BP.renderPage(pd, i, 150 / 72); const vp1 = (await pd.getPage(i + 1)).getViewport({ scale: 1 });
          const png = await BP.canvasBytes(r.canvas, 'image/jpeg', .9);
          sections.push({ properties: { page: { size: { width: tw(vp1.width), height: tw(vp1.height) }, margin: { top: 0, right: 0, bottom: 0, left: 0 } } }, children: [new D.Paragraph({ children: [new D.ImageRun({ data: png, type: 'jpg', transformation: { width: Math.round(vp1.width * 96 / 72) - 2, height: Math.round(vp1.height * 96 / 72) - 2 } })] })] });
          progress((i + 1) / n);
        }
      } else {
        const children = []; let body = 0, cnt = 0;
        const pages = [];
        for (let i = 0; i < n; i++) { const pl = await BP.pageLines(pd, i); pages.push(pl); pl.lines.forEach(l => { body += l.size * l.text.length; cnt += l.text.length; }); progress(0.6 * (i + 1) / n); }
        body = cnt ? body / cnt : 11;
        pages.forEach((pl, pi) => {
          let para = null, prev = null; let first = true;
          const flush = () => { if (!para) return; const head = para.size > body * 1.25; children.push(new D.Paragraph({ pageBreakBefore: first && pi > 0, heading: head ? (para.size > body * 1.6 ? D.HeadingLevel.HEADING_1 : D.HeadingLevel.HEADING_2) : undefined, spacing: { after: 120 }, children: [new D.TextRun({ text: para.text, bold: para.bold || undefined, size: Math.round(Math.min(48, Math.max(16, para.size * 2))) })] })); first = false; para = null; };
          for (const l of pl.lines) {
            const gap = prev ? l.y - prev.y : 0;
            if (para && Math.abs(l.size - para.size) < 0.6 && gap < l.size * 1.7 && l.bold === para.bold) { para.text = para.text.endsWith('-') ? para.text.slice(0, -1) + l.text : para.text + ' ' + l.text; }
            else { flush(); para = { text: l.text, size: l.size, bold: l.bold }; }
            prev = l;
          }
          flush();
          if (first && pi > 0) children.push(new D.Paragraph({ pageBreakBefore: true, children: [] }));
        });
        if (!children.length) throw new Error('No text found. This looks like a scan: run OCR PDF first, or choose "Exact look".');
        sections.push({ properties: { page: { size: { width: tw(p1.width), height: tw(p1.height) } } }, children });
      }
      pd.destroy();
      const blob = await D.Packer.toBlob(new D.Document({ creator: 'BagaPDF', sections }));
      return { outputs: [{ name: BP.baseName(files[0].name) + '.docx', data: blob }] };
    } });

  add({ id: 'pdf2ppt', name: 'PDF to PowerPoint', cat: 'export', desc: 'Turn each page into a slide in a .pptx file.', accept: '.pdf', action: 'Convert to PowerPoint',
    opts: [{ id: 'notes', type: 'checkbox', label: 'Copy each page’s text into the speaker notes', value: true }],
    note: 'Slides show each page as a high-resolution picture, so the layout is exact but text on the slide is not editable.',
    async run({ files, o, progress }) {
      await BP.loadScript(BP.LIB.pptx);
      const pd = await BP.pdfjsDoc(files[0].bytes), n = pd.numPages; const pptx = new PptxGenJS();
      const v1 = (await pd.getPage(1)).getViewport({ scale: 1 }); const W = v1.width / 72, H = v1.height / 72;
      pptx.defineLayout({ name: 'BP', width: W, height: H }); pptx.layout = 'BP';
      for (let i = 0; i < n; i++) {
        const r = await BP.renderPage(pd, i, 2); const s = pptx.addSlide();
        s.addImage({ data: r.canvas.toDataURL('image/jpeg', .9), x: 0, y: 0, w: W, h: H, sizing: { type: 'contain', w: W, h: H } });
        if (o.notes) { const t = await BP.pageText(pd, i); if (t.trim()) s.addNotes(t); }
        progress((i + 1) / n);
      }
      pd.destroy();
      return { outputs: [{ name: BP.baseName(files[0].name) + '.pptx', data: await pptx.write({ outputType: 'uint8array' }) }] };
    } });

  add({ id: 'pdf2xls', name: 'PDF to Excel', cat: 'export', desc: 'Pull tables out of a PDF into a spreadsheet.', accept: '.pdf', action: 'Convert to Excel',
    opts: [{ id: 'sheets', type: 'seg', label: 'Sheets', value: 'page', options: [['page', 'One per page'], ['one', 'All in one']] }],
    note: 'Columns are detected from text positions. Works best on PDFs exported from software; scans need OCR first.',
    async run({ files, o, progress }) {
      await BP.loadScript(BP.LIB.xlsx);
      const pd = await BP.pdfjsDoc(files[0].bytes), n = pd.numPages; const wb = XLSX.utils.book_new(); const all = [];
      for (let i = 0; i < n; i++) {
        const { lines } = await BP.pageLines(pd, i);
        const starts = []; lines.forEach(l => l.items.forEach(it => starts.push(it.x))); starts.sort((a, b) => a - b);
        const cols = []; for (const x of starts) { if (!cols.length || x - cols[cols.length - 1].x > 14) cols.push({ x, n: 1 }); else cols[cols.length - 1].n++; }
        const keep = cols.filter(c => c.n >= Math.max(2, lines.length * 0.08)).map(c => c.x);
        const colsX = keep.length ? keep : [0];
        const rows = lines.map(l => { const r = []; l.items.forEach(it => { let c = 0; for (let k = 0; k < colsX.length; k++) if (it.x >= colsX[k] - 6) c = k; r[c] = (r[c] ? r[c] + ' ' : '') + it.str.trim(); }); return [...r].map(v => { v = v == null ? '' : v; const t = v.replace(/[\s ]/g, ''); return /^-?\d{1,3}([,\s]?\d{3})*(\.\d+)?$/.test(t) ? +t.replace(/,/g, '') : v; }); });
        if (o.sheets === 'one') { all.push(...rows, []); } else XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(no text on this page)']]), 'Page ' + (i + 1));
        progress((i + 1) / n);
      }
      pd.destroy();
      if (o.sheets === 'one') XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(all), 'PDF');
      return { outputs: [{ name: BP.baseName(files[0].name) + '.xlsx', data: new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' })) }] };
    } });

  // EDIT
  add({ id: 'edit', name: 'Edit PDF', cat: 'edit', desc: 'Change the existing text, move, resize or delete text, images and lines, and add new text, images and drawings.', accept: '.pdf', mode: 'editor', editorTools: ['content', 'select', 'text', 'image', 'rect', 'ellipse', 'line', 'arrow', 'pen', 'highlight', 'whiteout'], startTool: 'content', action: 'Save PDF',
    note: 'Edited text keeps the original font when every character you type exists in it. Otherwise that block switches to Helvetica, Times or Courier.',
    async run({ files, objects, content, progress }) {
      const has = !!(content && PE.hasChanges(content.changes));
      if (!objects.length && !has) throw new Error('Change something on the page first.');
      let src = files[0].bytes;
      if (has) { progress(0.2, 'Writing your changes'); src = (await PE.build(content.pe, content.changes)).bytes; }
      return { outputs: [{ name: pdfName(files[0], 'edited'), data: objects.length ? await applyEdits(src, objects, progress) : src }] };
    } });

  add({ id: 'sign', name: 'Sign PDF', cat: 'edit', desc: 'Draw, type or upload your signature and place it on the page. Add initials and the date.', accept: '.pdf', mode: 'editor', editorTools: ['select', 'signature', 'initials', 'date', 'text', 'image'], startTool: 'signature', action: 'Sign PDF',
    note: 'This adds a visual signature, which is what most everyday documents need. It is not a certificate-based digital signature.',
    async run({ files, objects, progress }) { if (!objects.length) throw new Error('Place your signature on the page first.'); return { outputs: [{ name: pdfName(files[0], 'signed'), data: await applyEdits(files[0].bytes, objects, progress) }] }; } });

  add({ id: 'redact', name: 'Redact PDF', cat: 'security', desc: 'Black out sensitive text and areas for good. Search for words to redact them everywhere.', accept: '.pdf', mode: 'editor', editorTools: ['select', 'redact'], startTool: 'redact', findRedact: true, action: 'Apply redactions',
    note: 'Redacted pages are flattened into images, so the hidden text is really gone, not just covered. Other pages are untouched.',
    async run({ files, objects, progress }) { if (!objects.some(x => x.type === 'redact')) throw new Error('Mark at least one area to redact.'); return { outputs: [{ name: pdfName(files[0], 'redacted'), data: await applyEdits(files[0].bytes, objects, progress) }] }; } });

  add({ id: 'watermark', name: 'Add watermark', cat: 'edit', desc: 'Stamp text or an image over your pages, once or tiled.', accept: '.pdf', multi: true, action: 'Add watermark', preview: 'live',
    opts: [{ id: 'kind', type: 'seg', label: 'Type', value: 'text', options: [['text', 'Text'], ['image', 'Image']] },
      { id: 'text', type: 'text', label: 'Text', value: 'CONFIDENTIAL', show: o => o.kind === 'text' },
      { id: 'img', type: 'file', label: 'Image', accept: 'image/*', show: o => o.kind === 'image' },
      { id: 'font', type: 'select', label: 'Font', value: 'Helvetica Bold', options: FONT_OPTS, show: o => o.kind === 'text' },
      { id: 'size', type: 'number', label: 'Font size', value: 60, min: 6, show: o => o.kind === 'text' },
      { id: 'scale', type: 'range', label: 'Image size (% of page width)', value: 40, min: 5, max: 100, show: o => o.kind === 'image' },
      { id: 'color', type: 'color', label: 'Colour', value: '#e5487a', show: o => o.kind === 'text' },
      { id: 'opacity', type: 'range', label: 'Opacity (%)', value: 25, min: 5, max: 100 },
      { id: 'angle', type: 'number', label: 'Rotation (degrees)', value: 45 },
      { id: 'pos', type: 'select', label: 'Position', value: 'c', options: [['tile', 'Tiled over the page']].concat(POS9) }, pagesOpt()],
    async run({ files, o }) {
      const outputs = [];
      for (const f of files) {
        const doc = await BP.load(f.bytes); const n = doc.getPageCount(); const sel = pickPages(o.pages, n);
        let font, img;
        if (o.kind === 'image') { if (!o.img) throw new Error('Choose an image.'); img = await BP.embedAnyImage(doc, o.img.bytes, o.img.mime); }
        else { if (!o.text) throw new Error('Type the watermark text.'); font = await BP.font(doc, o.font); }
        const text = font && BP.safeText(font, o.text); const op = (+o.opacity || 25) / 100, ang = +o.angle || 0;
        for (const i of sel) {
          const page = doc.getPage(i); const { w, h } = BP.visualSize(page);
          let iw = 0, ih = 0; if (img) { iw = w * (+o.scale || 40) / 100; ih = iw * img.height / img.width; }
          const spots = [];
          if (o.pos === 'tile') { const tw = font ? font.widthOfTextAtSize(text, +o.size) : iw; const sx = Math.max(tw * 0.9, 80) + 60, sy = Math.max((font ? +o.size : ih), 30) * 3.2; for (let y = sy / 2; y < h + sy; y += sy) for (let x = (Math.round(y / sy) % 2) * sx / 2; x < w + sx; x += sx) spots.push([x, y]); }
          else { const mg = 36, half = font ? font.widthOfTextAtSize(text, +o.size) / 2 : iw / 2, halfH = font ? +o.size / 2 : ih / 2; const xs = { l: mg + half, c: w / 2, r: w - mg - half }, ys = { t: h - mg - halfH, m: h / 2, b: mg + halfH }; const p = o.pos === 'c' ? 'mc' : o.pos; spots.push([xs[p[1]] ?? w / 2, ys[p[0]] ?? h / 2]); }
          for (const [cx, cy] of spots) {
            if (font) placeText(page, text, font, +o.size, cx, cy, ang, { color: BP.hexToRgb(o.color), opacity: op });
            else {
              const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
              const vx = cx - (c * iw / 2 - s * ih / 2), vy = cy - (s * iw / 2 + c * ih / 2);
              const b = BP.pageBox(page); let x, y;
              switch (b.rot) { case 90: x = b.x + b.w - vy; y = b.y + vx; break; case 180: x = b.x + b.w - vx; y = b.y + b.h - vy; break; case 270: x = b.x + vy; y = b.y + b.h - vx; break; default: x = b.x + vx; y = b.y + vy; }
              page.drawImage(img, { x, y, width: iw, height: ih, opacity: op, rotate: degrees(b.rot + ang) });
            }
          }
        }
        outputs.push({ name: pdfName(f, 'watermarked'), data: await doc.save({ useObjectStreams: true }) });
      }
      return { outputs };
    } });

  add({ id: 'numbers', name: 'Page numbers', cat: 'edit', desc: 'Number your pages, with the position, style and start number you want.', accept: '.pdf', multi: true, action: 'Add page numbers',
    opts: [{ id: 'pos', type: 'select', label: 'Position', value: 'bc', options: [['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right'], ['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right']] },
      { id: 'fmt', type: 'select', label: 'Format', value: '{n}', options: [['{n}', '1'], ['Page {n}', 'Page 1'], ['Page {n} of {total}', 'Page 1 of 9'], ['{n} / {total}', '1 / 9'], ['- {n} -', '- 1 -']] },
      { id: 'start', type: 'number', label: 'First number', value: 1 }, { id: 'pages', type: 'text', label: 'Pages to number', value: '', placeholder: 'All pages, or e.g. 2-' },
      { id: 'mirror', type: 'checkbox', label: 'Mirror left/right on even pages (book layout)', value: false },
      { id: 'font', type: 'select', label: 'Font', value: 'Helvetica', options: FONT_OPTS }, { id: 'size', type: 'number', label: 'Font size', value: 11, min: 5 },
      { id: 'color', type: 'color', label: 'Colour', value: '#10223a' }, { id: 'margin', type: 'number', label: 'Distance from edge (mm)', value: 10, min: 0 }],
    async run({ files, o }) {
      const outputs = [];
      for (const f of files) {
        const doc = await BP.load(f.bytes); const n = doc.getPageCount(); const font = await BP.font(doc, o.font);
        const sel = [...pickPages(o.pages, n)].sort((a, b) => a - b); const total = sel.length + (+o.start || 1) - 1;
        sel.forEach((i, k) => {
          let pos = o.pos; if (o.mirror && (i % 2 === 1)) pos = pos[0] + ({ l: 'r', r: 'l', c: 'c' }[pos[1]]);
          stampAt(doc.getPage(i), BP.safeText(font, fill(o.fmt, { n: k + (+o.start || 1), total })), font, +o.size || 11, pos, BP.mm(+o.margin), { color: BP.hexToRgb(o.color) });
        });
        outputs.push({ name: pdfName(f, 'numbered'), data: await doc.save({ useObjectStreams: true }) });
      }
      return { outputs };
    } });

  add({ id: 'headfoot', name: 'Header & footer', cat: 'edit', desc: 'Add text at the top and bottom of every page: titles, dates, file name, page numbers.', accept: '.pdf', multi: true, action: 'Add header & footer',
    opts: [{ id: 'hl', type: 'text', label: 'Header left', value: '{file}' }, { id: 'hc', type: 'text', label: 'Header center', value: '' }, { id: 'hr', type: 'text', label: 'Header right', value: '{date}' },
      { id: 'fl', type: 'text', label: 'Footer left', value: '' }, { id: 'fc', type: 'text', label: 'Footer center', value: '' }, { id: 'fr', type: 'text', label: 'Footer right', value: 'Page {n} of {total}' },
      { id: 'help', type: 'info', text: 'You can use {n} (page number), {total}, {date} and {file}.' },
      { id: 'font', type: 'select', label: 'Font', value: 'Helvetica', options: FONT_OPTS }, { id: 'size', type: 'number', label: 'Font size', value: 9, min: 5 },
      { id: 'color', type: 'color', label: 'Colour', value: '#5a6b80' }, { id: 'margin', type: 'number', label: 'Distance from edge (mm)', value: 8, min: 0 }, pagesOpt()],
    async run({ files, o }) {
      const outputs = [];
      for (const f of files) {
        const doc = await BP.load(f.bytes); const n = doc.getPageCount(); const font = await BP.font(doc, o.font); const sel = pickPages(o.pages, n);
        for (const i of sel) for (const k of ['hl', 'hc', 'hr', 'fl', 'fc', 'fr']) {
          if (!o[k]) continue;
          const t = BP.safeText(font, fill(o[k], { n: i + 1, total: n, date: today(), file: BP.baseName(f.name) }));
          stampAt(doc.getPage(i), t, font, +o.size || 9, (k[0] === 'h' ? 't' : 'b') + k[1], BP.mm(+o.margin), { color: BP.hexToRgb(o.color) });
        }
        outputs.push({ name: pdfName(f, 'header'), data: await doc.save({ useObjectStreams: true }) });
      }
      return { outputs };
    } });

  add({ id: 'bates', name: 'Bates numbering', cat: 'edit', desc: 'Stamp legal-style sequential IDs (ABC000001) across one or many PDFs.', accept: '.pdf', multi: true, action: 'Apply Bates numbers',
    opts: [{ id: 'prefix', type: 'text', label: 'Prefix', value: 'DOC' }, { id: 'suffix', type: 'text', label: 'Suffix', value: '' }, { id: 'start', type: 'number', label: 'Start number', value: 1, min: 0 },
      { id: 'digits', type: 'number', label: 'Digits', value: 6, min: 1, max: 12 },
      { id: 'pos', type: 'select', label: 'Position', value: 'br', options: [['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right'], ['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right']] },
      { id: 'size', type: 'number', label: 'Font size', value: 10, min: 5 }, { id: 'margin', type: 'number', label: 'Distance from edge (mm)', value: 8, min: 0 }],
    async run({ files, o }) {
      let c = +o.start || 0; const outputs = []; const first = c;
      for (const f of files) {
        const doc = await BP.load(f.bytes); const font = await BP.font(doc, 'Helvetica Bold');
        for (const page of doc.getPages()) { stampAt(page, BP.safeText(font, (o.prefix || '') + String(c).padStart(+o.digits || 6, '0') + (o.suffix || '')), font, +o.size || 10, o.pos, BP.mm(+o.margin), { color: rgb(0, 0, 0) }); c++; }
        outputs.push({ name: pdfName(f, 'bates'), data: await doc.save({ useObjectStreams: true }) });
      }
      const p = n => (o.prefix || '') + String(n).padStart(+o.digits || 6, '0') + (o.suffix || '');
      return { outputs, message: 'Numbered ' + p(first) + ' to ' + p(c - 1) + '.' };
    } });

  add({ id: 'forms', name: 'Fill PDF forms', cat: 'edit', desc: 'Fill in the form fields of a PDF and optionally lock them.', accept: '.pdf', action: 'Save filled PDF',
    async opts(files) {
      const doc = await BP.load(files[0].bytes); const fields = doc.getForm().getFields();
      if (!fields.length) return [{ id: 'none', type: 'info', text: 'This PDF has no fillable fields. Use Edit PDF to type on it instead.' }];
      const spec = fields.slice(0, 300).map((fl, k) => {
        const name = fl.getName(), t = ftype(fl), id = 'f' + k;
        try {
          if (t === 'PDFTextField') return { id, field: name, type: (fl.isMultiline && fl.isMultiline()) ? 'textarea' : 'text', label: name, value: fl.getText() || '' };
          if (t === 'PDFCheckBox') return { id, field: name, type: 'checkbox', label: name, value: fl.isChecked() };
          if (t === 'PDFDropdown' || t === 'PDFOptionList') return { id, field: name, type: 'select', label: name, value: (fl.getSelected() || [])[0] || '', options: [['', '—']].concat(fl.getOptions().map(x => [x, x])) };
          if (t === 'PDFRadioGroup') return { id, field: name, type: 'select', label: name, value: fl.getSelected() || '', options: [['', '—']].concat(fl.getOptions().map(x => [x, x])) };
        } catch (e) { }
        return { id, type: 'info', text: name + ' (' + t.replace('PDF', '') + ', not editable here)' };
      });
      return [{ id: 'cnt', type: 'info', text: fields.length + ' field' + (fields.length > 1 ? 's' : '') + ' found.' }].concat(spec, [{ id: 'flatten', type: 'checkbox', label: 'Lock the form (flatten fields into the page)', value: false }]);
    },
    async run({ files, o, spec }) {
      const doc = await BP.load(files[0].bytes); const form = doc.getForm(); const font = await BP.font(doc, 'Helvetica');
      for (const s of spec) {
        if (!s.field) continue; const fl = form.getField(s.field); const v = o[s.id]; const t = ftype(fl);
        try {
          if (t === 'PDFTextField') fl.setText(v ? BP.safeText(font, v) : '');
          else if (t === 'PDFCheckBox') v ? fl.check() : fl.uncheck();
          else if (t === 'PDFDropdown' || t === 'PDFOptionList') { if (v) fl.select(v); else fl.clear(); }
          else if (t === 'PDFRadioGroup') { if (v) fl.select(v); else fl.clear(); }
        } catch (e) { throw new Error('Could not set "' + s.field + '": ' + e.message); }
      }
      try { form.updateFieldAppearances(font); } catch (e) { }
      if (o.flatten) form.flatten();
      return out1(doc, pdfName(files[0], o.flatten ? 'filled-flat' : 'filled'));
    } });

  add({ id: 'flatten', name: 'Flatten PDF', cat: 'edit', desc: 'Merge form fields, comments and stamps into the page so they can no longer be changed.', accept: '.pdf', action: 'Flatten PDF',
    opts: [{ id: 'forms', type: 'checkbox', label: 'Flatten form fields', value: true }, { id: 'annots', type: 'checkbox', label: 'Flatten comments, stamps and drawings', value: true }, { id: 'links', type: 'checkbox', label: 'Keep links clickable', value: true }],
    async run({ files, o }) {
      const doc = await BP.load(files[0].bytes); let nf = 0, na = 0;
      if (o.forms) { const form = doc.getForm(); nf = form.getFields().length; if (nf) { try { form.updateFieldAppearances(); } catch (e) { } form.flatten(); } }
      let sk = 0;
      if (o.annots) { const r = flattenAnnotations(doc, { keepLinks: o.links }); na = r.n; sk = r.skipped; }
      return Object.assign(await out1(doc, pdfName(files[0], 'flat')), { message: 'Flattened ' + nf + ' form field' + (nf === 1 ? '' : 's') + ' and ' + na + ' annotation' + (na === 1 ? '' : 's') + '.' + (sk ? ' ' + sk + ' annotation' + (sk > 1 ? 's have' : ' has') + ' no stored appearance and was left as is: open and re-save the file in a PDF reader first, or use Grayscale or Compress (Strong) to burn everything in.' : '') });
    } });

  add({ id: 'annots', name: 'Remove annotations', cat: 'edit', desc: 'Strip comments, highlights, stamps and drawings, keeping the page content.', accept: '.pdf', action: 'Remove annotations',
    opts: [{ id: 'links', type: 'checkbox', label: 'Keep links', value: true }, { id: 'forms', type: 'checkbox', label: 'Keep form fields', value: true }],
    async run({ files, o }) {
      const doc = await BP.load(files[0].bytes); let n = 0;
      for (const page of doc.getPages()) {
        const a = annotsOf(doc, page); if (!a) continue;
        const keep = a.asArray().filter(r => { const s = subtype(doc, r); const k = (s === 'Link' && o.links) || (s === 'Widget' && o.forms); if (!k) n++; return k; });
        if (keep.length) page.node.set(PDFName.of('Annots'), doc.context.obj(keep)); else page.node.delete(PDFName.of('Annots'));
      }
      if (!o.forms) doc.catalog.delete(PDFName.of('AcroForm'));
      return Object.assign(await out1(doc, pdfName(files[0], 'clean')), { message: 'Removed ' + n + ' annotation' + (n === 1 ? '' : 's') + '.' });
    } });

  add({ id: 'bookmarks', name: 'Edit bookmarks', cat: 'edit', desc: 'Add, rename, nest or delete the bookmarks (outline) of a PDF.', accept: '.pdf', action: 'Save bookmarks',
    async opts(files) { const { rows, pages } = await readOutline(files[0].bytes); return [{ id: 'rows', type: 'outline', label: 'Bookmarks', value: rows.length ? rows : [{ title: 'Start', page: 1, level: 0 }], pages }]; },
    async run({ files, o }) { const doc = await BP.load(files[0].bytes); writeOutline(doc, o.rows || []); return out1(doc, pdfName(files[0], 'bookmarks')); } });

  add({ id: 'meta', name: 'Edit metadata', cat: 'edit', desc: 'Change the title, author, subject and keywords stored in the PDF.', accept: '.pdf', action: 'Save metadata',
    async opts(files) {
      const d = await BP.load(files[0].bytes); const g = k => { try { return d['get' + k]() || ''; } catch (e) { return ''; } };
      const dt = v => v ? v.toLocaleString() : 'unknown';
      return [{ id: 'title', type: 'text', label: 'Title', value: g('Title') }, { id: 'author', type: 'text', label: 'Author', value: g('Author') }, { id: 'subject', type: 'text', label: 'Subject', value: g('Subject') },
        { id: 'keywords', type: 'text', label: 'Keywords', value: g('Keywords'), hint: 'Separate with commas.' }, { id: 'creator', type: 'text', label: 'Created with', value: g('Creator') }, { id: 'producer', type: 'text', label: 'Producer', value: g('Producer') },
        { id: 'info', type: 'info', text: 'Created: ' + dt(g('CreationDate')) + ' · Modified: ' + dt(g('ModificationDate')) + ' · ' + d.getPageCount() + ' pages' }, { id: 'wipe', type: 'checkbox', label: 'Remove all metadata instead', value: false }];
    },
    async run({ files, o }) {
      const d = await BP.load(files[0].bytes);
      if (o.wipe) { const info = d.context.trailerInfo.Info; if (info) { const dict = BP.lookup(d, info); if (dict instanceof PDFDict) for (const k of dict.keys()) dict.delete(k); } d.catalog.delete(PDFName.of('Metadata')); }
      else { d.setTitle(o.title || ''); d.setAuthor(o.author || ''); d.setSubject(o.subject || ''); d.setKeywords((o.keywords || '').split(',').map(s => s.trim()).filter(Boolean)); d.setCreator(o.creator || ''); d.setProducer(o.producer || ''); d.setModificationDate(new Date()); }
      return out1(d, files[0].name);
    } });

  add({ id: 'attach', name: 'Attachments', cat: 'edit', desc: 'Attach files inside a PDF, or extract the files already attached.', accept: '.pdf', action: 'Continue',
    opts: [{ id: 'mode', type: 'seg', label: 'What to do', value: 'add', options: [['add', 'Attach files'], ['get', 'Extract attachments']] },
      { id: 'add', type: 'file', label: 'Files to attach', multi: true, accept: '*/*', show: o => o.mode === 'add' }],
    async run({ files, o }) {
      const doc = await BP.load(files[0].bytes);
      if (o.mode === 'get') { const got = listEmbedded(doc); if (!got.length) throw new Error('This PDF has no attachments.'); return { outputs: got, zipName: BP.baseName(files[0].name) + '-attachments.zip' }; }
      const list = o.add ? (Array.isArray(o.add) ? o.add : [o.add]) : []; if (!list.length) throw new Error('Choose at least one file to attach.');
      for (const a of list) await doc.attach(a.bytes, a.name, { mimeType: a.mime || 'application/octet-stream', creationDate: new Date(), modificationDate: new Date() });
      return out1(doc, pdfName(files[0], 'attachments'));
    } });

  add({ id: 'compare', name: 'Compare PDF', cat: 'edit', desc: 'See what changed between two versions: text differences and a visual overlay.', accept: '.pdf', multi: true, min: 2, max: 2, mode: 'compare', action: 'Compare' });

  // SECURITY
  add({ id: 'protect', name: 'Protect PDF', cat: 'security', desc: 'Add a password and choose what others may do (print, copy, edit).', accept: '.pdf', action: 'Protect PDF',
    opts: [{ id: 'pw', type: 'password', label: 'Password to open', value: '' }, { id: 'pw2', type: 'password', label: 'Repeat password', value: '' },
      { id: 'print', type: 'checkbox', label: 'Allow printing', value: true }, { id: 'copy', type: 'checkbox', label: 'Allow copying text and images', value: false },
      { id: 'modify', type: 'checkbox', label: 'Allow editing', value: false }, { id: 'annot', type: 'checkbox', label: 'Allow comments and form filling', value: true },
      { id: 'owner', type: 'password', label: 'Owner password (optional)', value: '', hint: 'Lets you change the restrictions later. Leave empty to generate a random one.' },
      { id: 'algo', type: 'select', label: 'Encryption', value: 'AES-256', options: [['AES-256', 'AES-256 (recommended)'], ['AES-128', 'AES-128 (older readers)']] }],
    async run({ files, o }) {
      if (!o.pw) throw new Error('Enter a password.'); if (o.pw !== o.pw2) throw new Error('The two passwords do not match.');
      const doc = await BP.load(files[0].bytes);
      const owner = o.owner || [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
      doc.encrypt({ userPassword: o.pw, ownerPassword: owner, algorithm: o.algo, permissions: { printing: o.print ? 'highResolution' : false, copying: !!o.copy, modifying: !!o.modify, annotating: !!o.annot, fillingForms: !!o.annot, contentAccessibility: true, documentAssembly: !!o.modify } });
      return out1(doc, pdfName(files[0], 'protected'));
    } });

  add({ id: 'unlock', name: 'Unlock PDF', cat: 'security', desc: 'Remove the password and restrictions from a PDF you have the password for.', accept: '.pdf', action: 'Unlock PDF',
    async run({ files }) {
      const f = files[0];
      if (!f.wasEncrypted) throw new Error('This PDF is not password protected and has no restrictions.');
      return { outputs: [{ name: pdfName(f, 'unlocked'), data: f.bytes }], message: 'Password and restrictions removed.' };
    } });

  add({ id: 'sanitize', name: 'Remove hidden data', cat: 'security', desc: 'Strip metadata, scripts, attachments, comments and other hidden information before sharing.', accept: '.pdf', action: 'Clean PDF',
    opts: [{ id: 'meta', type: 'checkbox', label: 'Metadata (author, software, dates)', value: true }, { id: 'js', type: 'checkbox', label: 'JavaScript and automatic actions', value: true },
      { id: 'files', type: 'checkbox', label: 'Attached files', value: true }, { id: 'annots', type: 'checkbox', label: 'Comments and markup', value: true },
      { id: 'forms', type: 'checkbox', label: 'Form fields', value: false }, { id: 'marks', type: 'checkbox', label: 'Bookmarks', value: false }],
    async run({ files, o }) {
      const doc = await BP.load(files[0].bytes); const done = []; const C = doc.catalog; const N = s => PDFName.of(s);
      if (o.meta) { const info = doc.context.trailerInfo.Info; if (info) { const d = BP.lookup(doc, info); if (d instanceof PDFDict) for (const k of d.keys()) d.delete(k); } C.delete(N('Metadata')); C.delete(N('PieceInfo')); doc.getPages().forEach(p => { p.node.delete(N('Metadata')); p.node.delete(N('PieceInfo')); }); done.push('metadata'); }
      const names = BP.lookup(doc, C.get(N('Names')));
      if (o.js) { C.delete(N('OpenAction')); C.delete(N('AA')); if (names instanceof PDFDict) names.delete(N('JavaScript')); doc.getPages().forEach(p => p.node.delete(N('AA'))); for (const p of doc.getPages()) { const a = annotsOf(doc, p); if (a) a.asArray().forEach(r => { const d = BP.lookup(doc, r); if (d instanceof PDFDict) { const act = BP.lookup(doc, d.get(N('A'))); if (act instanceof PDFDict && /JavaScript|Launch/.test(String(act.get(N('S'))))) d.delete(N('A')); d.delete(N('AA')); } }); } done.push('scripts'); }
      if (o.files && names instanceof PDFDict) { names.delete(N('EmbeddedFiles')); C.delete(N('AF')); done.push('attachments'); }
      if (o.annots || o.files) for (const p of doc.getPages()) { const a = annotsOf(doc, p); if (!a) continue; const keep = a.asArray().filter(r => { const s = subtype(doc, r); if (s === 'Link' || s === 'Widget') return true; if (s === 'FileAttachment') return !o.files; return !o.annots; }); if (keep.length) p.node.set(N('Annots'), doc.context.obj(keep)); else p.node.delete(N('Annots')); }
      if (o.annots) done.push('comments');
      if (o.forms) { try { doc.getForm().flatten(); } catch (e) { } C.delete(N('AcroForm')); done.push('form fields'); }
      if (o.marks) { C.delete(N('Outlines')); done.push('bookmarks'); }
      return Object.assign(await out1(doc, pdfName(files[0], 'clean')), { message: 'Removed: ' + done.join(', ') + '.' });
    } });

  return { list: T, byId: Object.fromEntries(T.map(t => [t.id, t])), applyEdits, readOutline, writeOutline, buildFromPages };
})();
