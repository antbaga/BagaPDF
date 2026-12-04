/* BagaPDF ebook and document tools: EPUB, Markdown and HTML to PDF, PDF to Markdown.
   HTML is laid out by a small typesetter on top of pdf-lib, with embedded DejaVu fonts. */
'use strict';
var EBOOK = (function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const LIB = {
    fontkit: CDN + '@cantoo/fontkit@2.0.12/dist/fontkit.umd.min.js',
    marked: CDN + 'marked@18.4.0/lib/marked.umd.js',
    font: n => CDN + 'dejavu-fonts-ttf@2.37.3/ttf/' + n + '.ttf'
  };
  const T = [];
  const add = t => T.push(Object.assign({ cat: 'ebook', multi: false }, t));
  const base = n => BP.baseName(n);
  const dec = b => { let s = new TextDecoder('utf-8').decode(b); if (s.includes('�')) s = new TextDecoder('windows-1252').decode(b); return s.replace(/^﻿/, ''); };
  const enc = s => new TextEncoder().encode(s);

  /* ---------- fonts ---------- */
  const fontCache = {};
  function fontBytes(name) {
    if (!fontCache[name]) fontCache[name] = fetch(LIB.font(name)).then(r => { if (!r.ok) throw new Error('Could not load the ' + name + ' font.'); return r.arrayBuffer(); }).then(b => new Uint8Array(b)).catch(e => { delete fontCache[name]; throw e; });
    return fontCache[name];
  }
  const SETS = {
    serif: { r: 'DejaVuSerif', b: 'DejaVuSerif-Bold', i: 'DejaVuSerif-Italic', bi: 'DejaVuSerif-BoldItalic' },
    sans: { r: 'DejaVuSans', b: 'DejaVuSans-Bold', i: 'DejaVuSans-Oblique', bi: 'DejaVuSans-BoldOblique' }
  };
  async function loadFonts(doc, family) {
    await BP.loadScript(LIB.fontkit); doc.registerFontkit(window.fontkit);
    const S = SETS[family] || SETS.serif;
    const names = { r: S.r, b: S.b, i: S.i, bi: S.bi, h: 'DejaVuSans-Bold', m: 'DejaVuSansMono', mb: 'DejaVuSansMono-Bold' };
    const out = {};
    await Promise.all(Object.entries(names).map(async ([k, n]) => { out[k] = await doc.embedFont(await fontBytes(n), { subset: true }); }));
    return out;
  }

  /* ---------- HTML -> blocks ---------- */
  const BLOCK = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'figure', 'figcaption', 'blockquote', 'pre', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'address', 'center', 'body', 'html']);
  const SKIP = new Set(['script', 'style', 'head', 'title', 'meta', 'link', 'noscript', 'template', 'iframe', 'object', 'video', 'audio', 'canvas', 'button', 'input', 'select', 'textarea', 'form', 'nav']);
  function htmlBlocks(root) {
    const blocks = [];
    let cur = null;
    const ctxStack = [{ list: [], quote: 0 }];
    const ctx = () => ctxStack[ctxStack.length - 1];
    const flush = () => { if (cur && cur.runs.some(r => r.img || r.t.trim() || r.br)) blocks.push(cur); cur = null; };
    const start = (kind, extra) => { flush(); cur = Object.assign({ kind, runs: [], quote: ctx().quote, indent: ctx().list.length }, extra || {}); };
    const ensure = () => { if (!cur) start('p'); };
    function inline(node, st) {
      if (node.nodeType === 3) { ensure(); const t = st.pre ? node.nodeValue : node.nodeValue.replace(/[\s­]+/g, m => (m.includes('­') && !/\s/.test(m) ? '' : ' ')); if (t) cur.runs.push(Object.assign({ t }, st)); return; }
      if (node.nodeType !== 1) return;
      const tag = node.localName ? node.localName.toLowerCase() : '';
      if (SKIP.has(tag)) return;
      if (tag === 'br') { ensure(); cur.runs.push({ t: '', br: true }); return; }
      if (tag === 'img' || tag === 'image') {
        const src = node.getAttribute('src') || node.getAttribute('href') || node.getAttribute('xlink:href') || node.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
        if (src) { const own = !cur || !cur.runs.length; if (own) start('img'); cur.runs.push({ t: '', img: src, alt: node.getAttribute('alt') || '' }); if (own) flush(); }
        return;
      }
      if (tag === 'svg') { node.querySelectorAll('image').forEach(n => inline(n, st)); return; }
      if (BLOCK.has(tag)) { block(node, st); return; }
      const s = Object.assign({}, st);
      if (/^(b|strong|th)$/.test(tag)) s.b = true;
      if (/^(i|em|cite|var|dfn)$/.test(tag)) s.i = true;
      if (/^(code|kbd|samp|tt)$/.test(tag)) s.m = true;
      if (tag === 'a' && node.getAttribute('href') && !/^#/.test(node.getAttribute('href'))) { s.a = node.getAttribute('href'); }
      if (tag === 'sup' || tag === 'sub') s.small = true;
      const style = (node.getAttribute('style') || '').toLowerCase();
      if (/font-weight:\s*(bold|[6-9]00)/.test(style)) s.b = true;
      if (/font-style:\s*italic/.test(style)) s.i = true;
      for (const c of node.childNodes) inline(c, s);
    }
    function children(node, st) { for (const c of node.childNodes) inline(c, st); }
    function block(node, st) {
      const tag = node.localName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) { start('h', { level: +tag[1], id: node.getAttribute('id') }); children(node, Object.assign({}, st, { b: true })); flush(); return; }
      if (tag === 'hr') { flush(); blocks.push({ kind: 'hr', runs: [] }); return; }
      if (tag === 'pre') { start('pre'); children(node, Object.assign({}, st, { m: true, pre: true })); flush(); return; }
      if (tag === 'ul' || tag === 'ol') { flush(); ctxStack.push({ list: ctx().list.concat([{ ol: tag === 'ol', n: +(node.getAttribute('start') || 1) }]), quote: ctx().quote }); for (const c of node.childNodes) { if (c.nodeType === 1 && c.localName.toLowerCase() === 'li') block(c, st); else if (c.nodeType === 1) inline(c, st); } flush(); ctxStack.pop(); return; }
      if (tag === 'li') { const L = ctx().list[ctx().list.length - 1] || { ol: false, n: 1 }; start('li', { bullet: L.ol ? (L.n++) + '.' : ['•', '◦', '▪'][(ctx().list.length - 1) % 3] }); children(node, st); flush(); return; }
      if (tag === 'blockquote') { flush(); ctxStack.push({ list: ctx().list, quote: ctx().quote + 1 }); children(node, st); flush(); ctxStack.pop(); return; }
      if (tag === 'table') { flush(); const rows = []; node.querySelectorAll('tr').forEach(tr => { const cells = [...tr.children].filter(c => /^(td|th)$/i.test(c.localName)).map(c => ({ t: c.textContent.replace(/\s+/g, ' ').trim(), h: /^th$/i.test(c.localName) || !!c.closest('thead') })); if (cells.length) rows.push(cells); }); if (rows.length) blocks.push({ kind: 'table', rows, runs: [], quote: ctx().quote, indent: ctx().list.length }); return; }
      if (tag === 'figcaption') { start('cap'); children(node, Object.assign({}, st, { i: true })); flush(); return; }
      if (tag === 'dt') { start('p'); children(node, Object.assign({}, st, { b: true })); flush(); return; }
      if (tag === 'dd') { start('p', { indent: ctx().list.length + 1 }); children(node, st); flush(); return; }
      flush(); children(node, st); flush();
    }
    block(root, {});
    flush();
    return blocks;
  }

  /* ---------- typesetter ---------- */
  const PAGE = { a4: [595.28, 841.89], letter: [612, 792], a5: [419.53, 595.28] };
  async function typeset(doc, F, blocks, opt) {
    const [PW, PH] = PAGE[opt.size] || PAGE.a4;
    const M = opt.size === 'a5' ? 44 : 64, BOT = M + (opt.numbers ? 14 : 0);
    const W = PW - 2 * M, base = opt.fontSize || 11, LH = 1.45;
    let page = null, y = 0;
    const outline = [];
    const newPage = () => { page = doc.addPage([PW, PH]); y = PH - M; };
    const ensure = h => { if (!page) newPage(); if (y - h < BOT) newPage(); };
    const fontOf = r => (r.m ? (r.b ? F.mb : F.m) : r.b && r.i ? F.bi : r.b ? F.b : r.i ? F.i : F.r);
    const C = { text: BP.rgb(0.07, 0.09, 0.13), mute: BP.rgb(0.38, 0.42, 0.48), link: BP.rgb(0.1, 0.35, 0.75), rule: BP.rgb(0.8, 0.82, 0.86), code: BP.rgb(0.95, 0.96, 0.97) };
    const safe = (f, s) => s; // DejaVu covers most scripts; missing glyphs are drawn as empty boxes
    // split runs into words with style, then lay out lines
    function lines(runs, width, size, opt2) {
      const words = []; // {t, f, size, run, space}
      for (const r of runs) {
        if (r.br) { words.push({ br: true }); continue; }
        const f = r.h ? F.h : fontOf(r); const sz = r.small ? size * 0.75 : r.m && !opt2.pre ? size * 0.92 : size;
        if (opt2.pre) { r.t.split('\n').forEach((ln, i) => { if (i) words.push({ br: true }); if (ln) words.push({ t: ln.replace(/\t/g, '    '), f, size: sz, run: r, space: false, pre: true }); }); continue; }
        const parts = r.t.split(/( )/);
        for (const p of parts) { if (p === ' ') { if (words.length && !words[words.length - 1].br) words[words.length - 1].space = true; continue; } if (p) words.push({ t: p, f, size: sz, run: r, space: false }); }
      }
      const out = []; let line = [], lw = 0;
      const wOf = w => w.f.widthOfTextAtSize(safe(w.f, w.t), w.size);
      const spOf = w => w.f.widthOfTextAtSize(' ', w.size);
      for (const w of words) {
        if (w.br) { out.push({ words: line, w: lw, br: true }); line = []; lw = 0; continue; }
        let ww = wOf(w);
        if (ww > width) { // break very long words / pre lines
          let piece = ''; for (const ch of w.t) { const t2 = piece + ch; if (w.f.widthOfTextAtSize(t2, w.size) + lw > width && (piece || line.length)) { if (piece) line.push(Object.assign({}, w, { t: piece, space: false, ww: w.f.widthOfTextAtSize(piece, w.size) })); out.push({ words: line, w: lw }); line = []; lw = 0; piece = ch; } else piece = t2; }
          w.t = piece; ww = wOf(w);
        }
        const prev = line[line.length - 1]; const gap = prev && prev.space ? spOf(prev) : 0;
        if (line.length && lw + gap + ww > width) { out.push({ words: line, w: lw }); line = []; lw = 0; }
        const g2 = line.length && line[line.length - 1].space ? spOf(line[line.length - 1]) : 0;
        w.ww = ww; line.push(w); lw += g2 + ww;
      }
      if (line.length) out.push({ words: line, w: lw, last: true });
      if (out.length) out[out.length - 1].last = true;
      return out;
    }
    function drawLines(ls, x0, width, size, lead, align) {
      for (const ln of ls) {
        const h = size * lead; ensure(h); y -= h;
        const n = ln.words.length; let extra = 0;
        const spaces = ln.words.slice(0, -1).filter(w => w.space).length;
        if (align === 'justify' && !ln.last && !ln.br && spaces) extra = (width - ln.w) / spaces;
        let x = x0 + (align === 'center' ? (width - ln.w) / 2 : 0);
        ln.words.forEach((w, i) => {
          const col = w.run && w.run.a ? C.link : w.run && w.run.mute ? C.mute : C.text;
          if (w.t) page.drawText(safe(w.f, w.t), { x, y: y + size * (lead - 1) / 2 + size * 0.22, size: w.size, font: w.f, color: col });
          if (w.run && w.run.a && w.t) page.drawLine({ start: { x, y: y + size * (lead - 1) / 2 + size * 0.1 }, end: { x: x + w.ww, y: y + size * (lead - 1) / 2 + size * 0.1 }, thickness: 0.4, color: C.link });
          x += w.ww + (w.space && i < n - 1 ? w.f.widthOfTextAtSize(' ', w.size) + extra : 0);
        });
      }
    }
    let lastKind = null;
    for (let bi = 0; bi < blocks.length; bi++) {
      const b = blocks[bi];
      if (b.kind === 'pagebreak') { if (page && y < PH - M - 1) newPage(); lastKind = null; continue; }
      if (b.kind === 'outline') { if (!page) newPage(); outline.push({ title: b.title, level: b.level || 0, page: doc.getPageCount() }); continue; }
      const qx = (b.quote || 0) * 18, ix = (b.indent || 0) * 18 + qx;
      const x0 = M + ix, width = W - ix;
      if (b.kind === 'h') {
        const size = base * ([0, 2, 1.6, 1.3, 1.15, 1.05, 1][b.level] || 1);
        const ls = lines(b.runs.map(r => Object.assign({}, r, { h: true })), width, size, {});
        const before = lastKind ? size * (b.level <= 2 ? 1.1 : 0.8) : 0;
        ensure(before + ls.length * size * 1.25 + base * LH * 3); // keep with next lines
        y -= before;
        const title = b.runs.map(r => r.t).join('').replace(/\s+/g, ' ').trim();
        if (title && b.level <= (opt.outlineDepth == null ? 3 : opt.outlineDepth) && !(opt.skipH1 && b.level === 1)) outline.push({ title, level: Math.max(0, b.level - (opt.topLevel || 1)), page: doc.getPageCount() });
        drawLines(ls, x0, width, size, 1.25, 'left');
        y -= size * 0.35; lastKind = 'h'; continue;
      }
      if (b.kind === 'hr') { ensure(base * 1.6); y -= base * 0.8; page.drawLine({ start: { x: M + W * 0.3, y }, end: { x: M + W * 0.7, y }, thickness: 0.6, color: C.rule }); y -= base * 0.8; lastKind = 'hr'; continue; }
      if (b.kind === 'img') {
        const r = b.runs[0]; const im = await opt.image(r.img);
        if (!im) { if (r.alt) { const ls = lines([{ t: '[' + r.alt + ']', i: true, mute: true }], width, base, {}); drawLines(ls, x0, width, base, LH, 'center'); } continue; }
        const maxH = (PH - M - BOT) * 0.85; let w = Math.min(width, im.width * 0.75), h = w * im.height / im.width;
        if (h > maxH) { h = maxH; w = h * im.width / im.height; }
        if (lastKind) y -= base * 0.5;
        ensure(h); y -= h; page.drawImage(im, { x: x0 + (width - w) / 2, y, width: w, height: h }); y -= base * 0.6; lastKind = 'img'; continue;
      }
      if (b.kind === 'table') {
        const ncol = Math.max(...b.rows.map(r => r.length)); const cw = width / ncol, pad = 4, size = base * 0.88;
        if (lastKind) y -= base * 0.5;
        for (const row of b.rows) {
          const cells = Array.from({ length: ncol }, (_, i) => row[i] || { t: '' }).map(c => lines([{ t: c.t, b: c.h }], cw - 2 * pad, size, {}));
          const rh = Math.max(1, ...cells.map(l => l.length)) * size * 1.3 + 2 * pad;
          ensure(rh); const top = y;
          cells.forEach((ls, i) => { const x = x0 + i * cw; page.drawRectangle({ x, y: top - rh, width: cw, height: rh, borderColor: C.rule, borderWidth: 0.6, color: row[i] && row[i].h ? C.code : undefined }); y = top - pad; drawLines(ls, x + pad, cw - 2 * pad, size, 1.3, 'left'); });
          y = top - rh;
        }
        y -= base * 0.6; lastKind = 'table'; continue;
      }
      if (b.kind === 'pre') {
        const size = base * 0.82; const ls = lines(b.runs, width - 12, size, { pre: true });
        if (lastKind) y -= base * 0.4;
        // draw background per page chunk
        let i = 0;
        while (i < ls.length) {
          ensure(size * 1.35 + 8); const avail = Math.floor((y - BOT - 8) / (size * 1.35)); const chunk = ls.slice(i, i + Math.max(1, avail));
          const h = chunk.length * size * 1.35 + 8; page.drawRectangle({ x: x0, y: y - h, width, height: h, color: C.code });
          y -= 4; drawLines(chunk, x0 + 6, width - 12, size, 1.35, 'left'); y -= 4; i += chunk.length;
        }
        y -= base * 0.6; lastKind = 'pre'; continue;
      }
      // paragraphs, list items, captions
      const isCap = b.kind === 'cap';
      const size = isCap ? base * 0.88 : base;
      const runs = isCap ? b.runs.map(r => Object.assign({}, r, { mute: true })) : b.runs;
      const lx = b.kind === 'li' ? x0 + 14 : x0, lwid = b.kind === 'li' ? width - 14 : width;
      const ls = lines(runs, lwid, size, {});
      if (!ls.length) continue;
      const gapBefore = lastKind && lastKind !== 'li' || b.kind !== 'li' ? size * (opt.paraGap == null ? 0.55 : opt.paraGap) : size * 0.15;
      y -= lastKind ? gapBefore : 0;
      ensure(size * LH * Math.min(2, ls.length));
      const topY = y;
      if (b.kind === 'li') page.drawText(b.bullet, { x: x0, y: y - size * LH + size * (LH - 1) / 2 + size * 0.22, size, font: /\d/.test(b.bullet) ? F.r : F.r, color: C.text });
      const qTop = y, qPage = page;
      drawLines(ls, lx, lwid, size, LH, isCap ? 'center' : opt.justify ? 'justify' : 'left');
      if (b.quote && qPage === page) page.drawLine({ start: { x: M + qx - 10, y: qTop }, end: { x: M + qx - 10, y }, thickness: 2, color: C.rule });
      lastKind = b.kind;
    }
    if (!page) newPage();
    if (opt.numbers) { const n = doc.getPageCount(); doc.getPages().forEach((p, i) => { if (i < opt.firstNumbered) return; const t = String(i + 1); p.drawText(t, { x: PW / 2 - F.r.widthOfTextAtSize(t, 9) / 2, y: M / 2, size: 9, font: F.r, color: C.mute }); }); }
    return outline;
  }

  // image loader for the typesetter: bytes -> embedded image (JPG/PNG direct, others through a canvas)
  async function embedImg(doc, bytes, mime) {
    try {
      if (/jpe?g/.test(mime) || (bytes[0] === 0xff && bytes[1] === 0xd8)) return await doc.embedJpg(bytes);
      if (/png/.test(mime) || (bytes[0] === 0x89 && bytes[1] === 0x50)) return await doc.embedPng(bytes);
    } catch (e) { /* convert below */ }
    try {
      const img = await BP.fileToImage(new Blob([bytes], { type: mime || 'image/png' }));
      const c = document.createElement('canvas'); const s = Math.min(1, 2000 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)); c.width = Math.max(1, Math.round((img.naturalWidth || 300) * s)); c.height = Math.max(1, Math.round((img.naturalHeight || 150) * s));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await doc.embedPng(await BP.canvasBytes(c, 'image/png'));
    } catch (e) { return null; }
  }
  const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp' };
  const mimeOf = p => MIME[(p.split('?')[0].split('.').pop() || '').toLowerCase()] || '';
  function resolve(from, href) {
    if (/^[a-z]+:/i.test(href)) return href;
    const parts = from.split('/').slice(0, -1); for (const seg of decodeURIComponent(href.split('#')[0]).split('/')) { if (seg === '..') parts.pop(); else if (seg && seg !== '.') parts.push(seg); } return parts.join('/');
  }
  function dataUrl(src) { const m = src.match(/^data:([^;,]+)?(;base64)?,(.*)$/s); if (!m) return null; const raw = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); const b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i) & 255; return { bytes: b, mime: m[1] || '' }; }
  const typeOpts = [{ id: 'size', type: 'seg', label: 'Page size', value: 'a4', options: [['a4', 'A4'], ['letter', 'Letter'], ['a5', 'A5 (book)']] },
    { id: 'font', type: 'seg', label: 'Font', value: 'serif', options: [['serif', 'Serif'], ['sans', 'Sans-serif']] },
    { id: 'fs', type: 'range', label: 'Text size', value: 11, min: 8, max: 16 }, { id: 'justify', type: 'checkbox', label: 'Justify text', value: false },
    { id: 'numbers', type: 'checkbox', label: 'Page numbers', value: true }];
  async function finish(doc, outline, title, author) {
    if (outline.length) TOOLS.writeOutline(doc, outline);
    if (title) doc.setTitle(title); if (author) doc.setAuthor(author);
    doc.setCreator('BagaPDF'); doc.setProducer('BagaPDF');
    return BP.save(doc);
  }

  /* ---------- EPUB ---------- */
  add({ id: 'epub2pdf', name: 'EPUB to PDF', desc: 'Turn an ebook into a PDF with its chapters, images, links and a clickable table of contents.', accept: '.epub,application/epub+zip', action: 'Convert to PDF',
    note: 'The text is laid out again for the page, so the ebook’s own styling (fonts, colours, spacing) is not kept. Ebooks with DRM cannot be opened.',
    opts: typeOpts.concat([{ id: 'chap', type: 'checkbox', label: 'Start each chapter on a new page', value: true }]),
    async run({ files, o, progress }) {
      const f = files[0]; let z;
      try { z = await JSZip.loadAsync(f.bytes); } catch (e) { throw new Error('This file is not a valid EPUB.'); }
      const read = async p => { const e = z.file(p) || z.file(decodeURIComponent(p)); return e ? e.async('uint8array') : null; };
      if (z.file('META-INF/encryption.xml')) { const ex = dec(await read('META-INF/encryption.xml')); if (/EncryptedData/.test(ex) && !/fonts?\//i.test(ex.replace(/<CipherReference URI="[^"]*\.(otf|ttf|woff2?)"/gi, ''))) throw new Error('This ebook is protected by DRM, so it cannot be converted.'); }
      const cont = await read('META-INF/container.xml'); if (!cont) throw new Error('This file is not a valid EPUB (no container.xml).');
      const opfPath = (dec(cont).match(/full-path="([^"]+)"/) || [])[1]; if (!opfPath) throw new Error('This EPUB has no package file.');
      const P = new DOMParser();
      const opf = P.parseFromString(dec(await read(opfPath)), 'application/xml');
      const meta = n => { const el = opf.getElementsByTagNameNS('*', n)[0]; return el ? el.textContent.trim() : ''; };
      const manifest = {}; [...opf.getElementsByTagNameNS('*', 'item')].forEach(it => { manifest[it.getAttribute('id')] = { href: resolve(opfPath, it.getAttribute('href')), type: it.getAttribute('media-type'), props: it.getAttribute('properties') || '' }; });
      const spine = [...opf.getElementsByTagNameNS('*', 'itemref')].filter(r => r.getAttribute('linear') !== 'no').map(r => manifest[r.getAttribute('idref')]).filter(Boolean);
      // chapter titles from the navigation
      const titles = {};
      const nav = Object.values(manifest).find(m => /\bnav\b/.test(m.props));
      if (nav) { const nd = P.parseFromString(dec(await read(nav.href)), 'application/xhtml+xml'); nd.querySelectorAll('nav a[href], a[href]').forEach(a => { const h = resolve(nav.href, a.getAttribute('href')); if (!titles[h]) titles[h] = a.textContent.replace(/\s+/g, ' ').trim(); }); }
      else { const ncx = Object.values(manifest).find(m => /ncx/.test(m.type || '')); if (ncx) { const nd = P.parseFromString(dec(await read(ncx.href)), 'application/xml'); [...nd.getElementsByTagNameNS('*', 'navPoint')].forEach(np => { const c = np.getElementsByTagNameNS('*', 'content')[0], l = np.getElementsByTagNameNS('*', 'text')[0]; if (c && l) { const h = resolve(ncx.href, c.getAttribute('src')); if (!titles[h]) titles[h] = l.textContent.trim(); } }); } }
      const doc = await BP.PDFDocument.create();
      progress(0.05, 'Loading fonts');
      const F = await loadFonts(doc, o.font);
      const blocks = []; const imgCache = {};
      for (let i = 0; i < spine.length; i++) {
        const it = spine[i]; if (!/html|xml/.test(it.type || 'html')) continue;
        progress(0.1 + 0.6 * i / spine.length, 'Reading chapter ' + (i + 1) + ' of ' + spine.length);
        const raw = await read(it.href); if (!raw) continue;
        let d = P.parseFromString(dec(raw), 'application/xhtml+xml'); if (d.getElementsByTagName('parsererror').length) d = P.parseFromString(dec(raw), 'text/html');
        const body = d.body || d.getElementsByTagNameNS('*', 'body')[0] || d.documentElement;
        const bl = htmlBlocks(body);
        bl.forEach(b => b.runs.forEach(r => { if (r.img) r.img = '@' + resolve(it.href, r.img); }));
        if (!bl.length) continue;
        if (o.chap && blocks.length) blocks.push({ kind: 'pagebreak' });
        const t = titles[it.href];
        if (t) blocks.push({ kind: 'outline', title: t, level: 0 });
        blocks.push(...bl);
      }
      if (!blocks.length) throw new Error('No readable text was found in this EPUB.');
      progress(0.75, 'Laying out pages');
      const outline = await typeset(doc, F, blocks, { size: o.size, fontSize: +o.fs, justify: o.justify, numbers: o.numbers, firstNumbered: 1, outlineDepth: 2, skipH1: Object.keys(titles).length > 0, topLevel: 1,
        image: async src => { const p = src.slice(1); if (!(p in imgCache)) { const b = await read(p); imgCache[p] = b ? await embedImg(doc, b, mimeOf(p)) : null; } return imgCache[p]; } });
      progress(0.95, 'Saving');
      const title = meta('title'), author = meta('creator');
      return { outputs: [{ name: base(f.name) + '.pdf', data: await finish(doc, outline, title, author) }], message: (title ? '“' + title + '”' + (author ? ' by ' + author : '') + ': ' : '') + doc.getPageCount() + ' pages, ' + outline.length + ' bookmarks.' };
    } });

  async function htmlToPdf(html, name, o, progress, images) {
    const doc = await BP.PDFDocument.create();
    progress(0.1, 'Loading fonts');
    const F = await loadFonts(doc, o.font);
    const d = new DOMParser().parseFromString(html, 'text/html');
    const title = (d.querySelector('title') || {}).textContent || '';
    const blocks = htmlBlocks(d.body || d.documentElement);
    if (!blocks.length) throw new Error('No text was found in this file.');
    progress(0.5, 'Laying out pages');
    const imgCache = {}; let missing = 0;
    const outline = await typeset(doc, F, blocks, { size: o.size, fontSize: +o.fs, justify: o.justify, numbers: o.numbers, firstNumbered: 0, outlineDepth: 3, topLevel: 1,
      image: async src => {
        if (src in imgCache) return imgCache[src];
        let r = null; const du = dataUrl(src);
        if (du) r = await embedImg(doc, du.bytes, du.mime);
        else if (images && images[src.split('/').pop()]) { const f = images[src.split('/').pop()]; r = await embedImg(doc, f.bytes, f.mime || mimeOf(f.name)); }
        else if (/^https?:/i.test(src)) { try { const res = await fetch(src); if (res.ok) r = await embedImg(doc, new Uint8Array(await res.arrayBuffer()), res.headers.get('content-type') || mimeOf(src)); } catch (e) { } }
        if (!r) missing++;
        return (imgCache[src] = r);
      } });
    const data = await finish(doc, outline, title.trim());
    return { name: name + '.pdf', data, pages: doc.getPageCount(), missing };
  }

  add({ id: 'md2pdf', name: 'Markdown to PDF', desc: 'Turn Markdown into a clean PDF with headings, lists, tables, code blocks, links and bookmarks.', accept: '.md,.markdown,.txt,image/*', multi: true, allowEmpty: true, action: 'Convert to PDF',
    opts: [{ id: 'text', type: 'textarea', label: 'Or paste Markdown here', value: '', placeholder: '# Title\n\nSome **bold** text…' }].concat(typeOpts),
    note: 'Add the images your Markdown uses along with the .md file. Images from the web are included when the website allows it.',
    async run({ files, o, progress }) {
      await BP.loadScript(LIB.marked);
      const mdFiles = files.filter(f => /\.(md|markdown|txt)$/i.test(f.name)); const imgs = {}; files.filter(f => !mdFiles.includes(f)).forEach(f => { imgs[f.name] = f; });
      const srcs = mdFiles.map(f => ({ name: base(f.name), text: dec(f.bytes) }));
      if (o.text && o.text.trim()) srcs.push({ name: 'document', text: o.text });
      if (!srcs.length) throw new Error('Add a Markdown file or paste some Markdown.');
      const outs = []; let missing = 0;
      for (const s of srcs) { const html = window.marked.parse(s.text, { gfm: true }); const r = await htmlToPdf(html, s.name, o, progress, imgs); missing += r.missing; outs.push(r); }
      return { outputs: outs.map(r => ({ name: r.name, data: r.data })), message: outs.map(r => r.name + ': ' + r.pages + ' page' + (r.pages > 1 ? 's' : '')).join('\n') + (missing ? '\n' + missing + ' image' + (missing > 1 ? 's' : '') + ' could not be loaded. Add them as files next to the Markdown.' : '') };
    } });

  add({ id: 'html2pdf', name: 'HTML to PDF', desc: 'Turn a saved web page or HTML file into a readable PDF: headings, text, lists, tables and images.', accept: '.html,.htm,.xhtml,image/*', multi: true, action: 'Convert to PDF',
    note: 'The content is laid out again for print. The page design (CSS layout, columns, colours) is not reproduced. To convert a live website, save it from your browser first (File → Save page as).',
    opts: typeOpts,
    async run({ files, o, progress }) {
      const pages = files.filter(f => /\.(x?html?)$/i.test(f.name)); if (!pages.length) throw new Error('Add an .html file.');
      const imgs = {}; files.filter(f => !pages.includes(f)).forEach(f => { imgs[f.name] = f; });
      const outs = []; let missing = 0;
      for (const f of pages) { const r = await htmlToPdf(dec(f.bytes), base(f.name), o, progress, imgs); missing += r.missing; outs.push(r); }
      return { outputs: outs.map(r => ({ name: r.name, data: r.data })), message: outs.map(r => r.name + ': ' + r.pages + ' page' + (r.pages > 1 ? 's' : '')).join('\n') + (missing ? '\n' + missing + ' image' + (missing > 1 ? 's' : '') + ' could not be loaded. Add them as files along with the page.' : '') };
    } });

  /* ---------- PDF to Markdown ---------- */
  add({ id: 'pdf2md', name: 'PDF to Markdown', desc: 'Get the text of a PDF as Markdown, with headings, paragraphs, lists, bold and italics.', accept: '.pdf', action: 'Convert to Markdown',
    note: 'Headings are guessed from the text size. Tables come out as plain text, and scanned pages need the OCR tool first.',
    opts: [{ id: 'hf', type: 'checkbox', label: 'Remove repeated headers, footers and page numbers', value: true }],
    async run({ files, o, progress }) {
      const outs = [];
      for (const f of files) {
        const pd = await BP.pdfjsDoc(f.bytes); const lines = [];
        for (let p = 1; p <= pd.numPages; p++) {
          progress((p - 1) / pd.numPages, 'Reading page ' + p);
          const page = await pd.getPage(p); const vp = page.getViewport({ scale: 1 });
          const tc = await page.getTextContent(); await page.getOperatorList();
          const fname = id => { try { const o = page.commonObjs.get(id); return (o && o.name) || ''; } catch (e) { return ''; } };
          let cur = null;
          for (const it of tc.items) {
            if (!('str' in it)) continue;
            const size = Math.round(Math.hypot(it.transform[2], it.transform[3]) * 10) / 10; const x = it.transform[4], y = it.transform[5];
            const fn = fname(it.fontName); const st = { b: /bold|black|heavy|semibold|demi/i.test(fn), i: /italic|oblique/i.test(fn) };
            if (!cur || Math.abs(y - cur.y) > size * 0.5) { if (cur) lines.push(cur); cur = { page: p, y, x, size: 0, spans: [], h: vp.height, endX: x }; }
            if (it.str) {
              const gap = x - cur.endX; const sp = cur.spans.length && gap > size * 0.2 && !/\s$/.test(cur.spans[cur.spans.length - 1].t) && !/^\s/.test(it.str) ? ' ' : '';
              const last = cur.spans[cur.spans.length - 1];
              if (last && last.b === st.b && last.i === st.i) last.t += sp + it.str; else { if (sp && last) last.t += sp; cur.spans.push({ t: it.str, b: st.b, i: st.i }); }
              cur.size = Math.max(cur.size, it.str.trim() ? size : 0); cur.endX = x + it.width;
            }
            if (it.hasEOL) { lines.push(cur); cur = null; }
          }
          if (cur) lines.push(cur);
          page.cleanup();
        }
        let L = lines.map(l => Object.assign(l, { text: l.spans.map(s => s.t).join('').replace(/\s+/g, ' ').trim() })).filter(l => l.text);
        if (!L.length) throw new Error(f.name + ' has no text layer. Run the OCR tool on it first.');
        const bySize0 = {}; L.forEach(l => { bySize0[l.size] = (bySize0[l.size] || 0) + l.text.length; });
        const body0 = +Object.entries(bySize0).sort((a, b) => b[1] - a[1])[0][0];
        // repeated headers and footers (small text near the top or bottom of most pages)
        if (o.hf && pd.numPages > 2) {
          const key = l => l.text.replace(/\d+/g, '#') + '|' + Math.round(l.y / 5);
          const cnt = {}; L.forEach(l => { if (l.y > l.h * 0.88 || l.y < l.h * 0.12) cnt[key(l)] = (cnt[key(l)] || 0) + 1; });
          L = L.filter(l => !((l.y > l.h * 0.88 || l.y < l.h * 0.12) && l.size <= body0 * 1.05 && (cnt[key(l)] >= Math.max(2, pd.numPages * 0.5) || /^(page\s*)?\d+(\s*(\/|of|sur)\s*\d+)?$/i.test(l.text))));
        }
        // body size = most common size by characters
        const bySize = {}; L.forEach(l => { bySize[l.size] = (bySize[l.size] || 0) + l.text.length; });
        const body = +Object.entries(bySize).sort((a, b) => b[1] - a[1])[0][0];
        const hs = [...new Set(L.filter(l => l.size >= body * 1.15 && l.text.length < 140).map(l => l.size))].sort((a, b) => b - a).slice(0, 4);
        const fmtSpans = l => l.spans.map(s => { const t = s.t; if (!t.trim()) return t; const core = t.trim(), pre = t.match(/^\s*/)[0], post = t.match(/\s*$/)[0]; const m = s.b && s.i ? '***' : s.b ? '**' : s.i ? '*' : ''; return pre + m + core.replace(/([*_`])/g, '\\$1') + m + post; }).join('').replace(/\s+/g, ' ').trim();
        const out = []; let para = null, prev = null;
        const endPara = () => { if (para) { out.push(para.text); para = null; } };
        for (const l of L) {
          const lvl = hs.indexOf(l.size);
          const allBold = l.spans.every(s => s.b || !s.t.trim());
          if (lvl >= 0) { endPara(); out.push('#'.repeat(lvl + 1) + ' ' + l.text); prev = l; continue; }
          const bullet = l.text.match(/^([•◦▪●○■–\-*·])\s*(.*)$/) || l.text.match(/^(\d+[.)])\s+(.*)$/);
          if (bullet) { endPara(); const md = /\d/.test(bullet[1]) ? bullet[1].replace(')', '.') : '-'; para = { text: md + ' ' + fmtSpans(l).replace(/^\\?[•◦▪●○■–\-*·]\s*|^\d+[.)]\s+/, ''), list: true, line: l }; prev = l; continue; }
          const sameBlock = para && prev && prev.page === l.page && (prev.y - l.y) < prev.size * 1.9 && Math.abs(l.size - prev.size) < 0.6;
          const contListItem = para && para.list && sameBlock && l.x > para.line.x + 2;
          if (sameBlock && (!para.list || contListItem)) {
            const t = fmtSpans(l);
            if (/[A-Za-zÀ-ÿ]-$/.test(para.text) && /^[a-zà-ÿ]/.test(l.text)) para.text = para.text.slice(0, -1) + t; else para.text += ' ' + t;
          } else if (allBold && l.text.length < 90 && !/[.:;,]$/.test(l.text) && (!prev || prev.y - l.y > l.size * 1.6 || prev.page !== l.page)) { endPara(); out.push('#'.repeat(Math.min(6, hs.length + 1)) + ' ' + l.text); }
          else { endPara(); para = { text: fmtSpans(l), line: l }; }
          prev = l;
        }
        endPara();
        // keep list items together, blank line between blocks
        let md = ''; out.forEach((b, i) => { const isLi = /^(-|\d+\.) /.test(b), prevLi = i && /^(-|\d+\.) /.test(out[i - 1]); md += (i ? (isLi && prevLi ? '\n' : '\n\n') : '') + b; });
        md = md.replace(/\*\*\s*\*\*/g, '').replace(/\n{3,}/g, '\n\n') + '\n';
        outs.push({ name: base(f.name) + '.md', data: enc(md) });
        pd.destroy();
      }
      const first = new TextDecoder().decode(outs[0].data);
      return { outputs: outs, preview: { text: first.slice(0, 5000) + (first.length > 5000 ? '\n…' : '') } };
    } });

  // cover, title, author and chapter titles, for the preview
  async function epubInfo(bytes) {
    const z = await JSZip.loadAsync(bytes);
    const read = async p => { const e = z.file(p) || z.file(decodeURIComponent(p)); return e ? e.async('uint8array') : null; };
    const cont = await read('META-INF/container.xml'); if (!cont) throw new Error('not a valid EPUB');
    const opfPath = (dec(cont).match(/full-path="([^"]+)"/) || [])[1]; if (!opfPath) throw new Error('no package file');
    const P = new DOMParser(); const opf = P.parseFromString(dec(await read(opfPath)), 'application/xml');
    const meta = n => { const el = opf.getElementsByTagNameNS('*', n)[0]; return el ? el.textContent.trim() : ''; };
    const items = [...opf.getElementsByTagNameNS('*', 'item')].map(it => ({ id: it.getAttribute('id'), href: resolve(opfPath, it.getAttribute('href')), type: it.getAttribute('media-type') || '', props: it.getAttribute('properties') || '' }));
    const coverId = [...opf.getElementsByTagNameNS('*', 'meta')].find(m => m.getAttribute('name') === 'cover');
    const cov = items.find(i => /cover-image/.test(i.props)) || (coverId && items.find(i => i.id === coverId.getAttribute('content') && /^image\//.test(i.type))) || items.find(i => /^image\//.test(i.type) && /cover/i.test(i.href + i.id));
    let cover = null; if (cov) { const b = await read(cov.href); if (b) cover = URL.createObjectURL(new Blob([b], { type: cov.type })); }
    const chapters = []; const nav = items.find(i => /\bnav\b/.test(i.props));
    if (nav) { const nd = P.parseFromString(dec(await read(nav.href)), 'application/xhtml+xml'); const n = nd.querySelector('nav') || nd; n.querySelectorAll('a[href]').forEach(a => { const t = a.textContent.replace(/\s+/g, ' ').trim(); if (t) chapters.push(t); }); }
    else { const ncx = items.find(i => /ncx/.test(i.type)); if (ncx) { const nd = P.parseFromString(dec(await read(ncx.href)), 'application/xml'); [...nd.getElementsByTagNameNS('*', 'text')].forEach((l, i) => { if (l.parentNode.parentNode.localName === 'navPoint') chapters.push(l.textContent.trim()); }); } }
    return { title: meta('title'), author: meta('creator'), cover, chapters };
  }

  for (const t of T) { TOOLS.list.push(t); TOOLS.byId[t.id] = t; }
  return { htmlBlocks, typeset, loadFonts, epubInfo, LIB, list: T };
})();
