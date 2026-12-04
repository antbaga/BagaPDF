/* BagaPDF core: PDF helpers shared by every tool. Runs fully in the browser. */
'use strict';
var BP = (function () {
  const L = window.PDFLib || {};
  const { PDFDocument, StandardFonts, rgb, degrees, PDFName, PDFDict, PDFArray, PDFRef, PDFNumber, PDFString, PDFHexString, PDFRawStream, PageSizes } = L;
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const LIB = {
    pdfWorker: CDN + 'pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js',
    xlsx: CDN + 'xlsx@0.18.5/dist/xlsx.full.min.js',
    docx: CDN + 'docx@8.5.0/build/index.umd.js',
    pptx: CDN + 'pptxgenjs@3.12.0/dist/pptxgen.min.js',
    tess: CDN + 'tesseract.js@5.1.1/dist/tesseract.min.js',
    tessWorker: CDN + 'tesseract.js@5.1.1/dist/worker.min.js',
    tessCore: CDN + 'tesseract.js-core@5.1.1',
    tessLang: CDN + '@tesseract.js-data/{lang}@1.0.0/4.0.0_best_int'
  };
  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.pdfWorker;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(n < 10485760 ? 2 : 1) + ' MB';
  const baseName = n => n.replace(/\.[^.]+$/, '');
  const mm = v => v * 72 / 25.4;
  const hexToRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

  const loaded = {};
  function loadScript(src) {
    if (!loaded[src]) loaded[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
    return loaded[src];
  }

  /* ---------- page ranges ---------- */
  // "1-3, 5, 8-" -> [0,1,2,4,7,...] (0-based, in given order, deduped)
  function parseRanges(str, total) {
    const out = [];
    const s = String(str || '').trim();
    if (!s) return out;
    for (let part of s.split(/[,;]+/)) {
      part = part.trim(); if (!part) continue;
      let m;
      if ((m = part.match(/^(\d*)\s*-\s*(\d*)$/))) {
        let a = m[1] ? +m[1] : 1, b = m[2] ? +m[2] : total;
        if (a > b) { for (let i = Math.min(a, total); i >= Math.max(b, 1); i--) out.push(i - 1); }
        else for (let i = Math.max(a, 1); i <= Math.min(b, total); i++) out.push(i - 1);
      } else if (/^\d+$/.test(part)) { const n = +part; if (n >= 1 && n <= total) out.push(n - 1); }
      else if (/^odd$/i.test(part)) { for (let i = 0; i < total; i += 2) out.push(i); }
      else if (/^even$/i.test(part)) { for (let i = 1; i < total; i += 2) out.push(i); }
      else throw new Error('Could not read the page range "' + part + '". Use something like 1-3, 5, 8-');
    }
    return out;
  }
  function rangeGroups(str, total) { // "1-3, 5" -> [[0,1,2],[4]]
    return String(str || '').split(/[,;]+/).map(p => p.trim()).filter(Boolean).map(p => parseRanges(p, total)).filter(g => g.length);
  }

  /* ---------- loading ---------- */
  async function load(bytes, password) {
    try {
      return await PDFDocument.load(bytes, { password: password || undefined, ignoreEncryption: false, updateMetadata: false, throwOnInvalidObject: false });
    } catch (e) {
      if (/encrypt|password/i.test(e.message)) { const err = new Error('This PDF is password protected. Enter its password first.'); err.code = 'PASSWORD'; throw err; }
      throw new Error('Could not read this PDF (' + e.message + '). Try the Repair tool.');
    }
  }
  async function save(doc, opts) { return await doc.save(Object.assign({ useObjectStreams: true }, opts || {})); }

  function pdfjsDoc(bytes, password) {
    return pdfjsLib.getDocument({ data: bytes.slice(0), password: password || undefined, isEvalSupported: false, disableFontFace: false, useSystemFonts: true }).promise;
  }
  async function isEncrypted(bytes) {
    try { const d = await pdfjsDoc(bytes); const n = d.numPages; d.destroy(); return { encrypted: false, pages: n }; }
    catch (e) { if (e && e.name === 'PasswordException') return { encrypted: true }; throw e; }
  }
  // Remove encryption with a known password. Returns plain bytes.
  async function decrypt(bytes, password) {
    let doc;
    try { doc = await PDFDocument.load(bytes, { password: password || '', updateMetadata: false, throwOnInvalidObject: false }); }
    catch (e) { throw new Error(/password|decrypt/i.test(e.message) ? 'Wrong password.' : 'Could not decrypt: ' + e.message); }
    return await doc.save({ useObjectStreams: true });
  }

  async function renderPage(pdoc, index, scale, opts) {
    opts = opts || {};
    const page = await pdoc.getPage(index + 1);
    const vp = page.getViewport({ scale, rotation: ((page.rotate + (opts.extraRotation || 0)) % 360 + 360) % 360 });
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
    const ctx = c.getContext('2d', { willReadFrequently: !!opts.read });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp, annotationMode: opts.annotations === false ? pdfjsLib.AnnotationMode.DISABLE : pdfjsLib.AnnotationMode.ENABLE }).promise;
    page.cleanup();
    return { canvas: c, viewport: vp, page };
  }
  const canvasBlob = (c, type, q) => new Promise(r => c.toBlob(r, type || 'image/jpeg', q == null ? 0.9 : q));
  async function canvasBytes(c, type, q) { return new Uint8Array(await (await canvasBlob(c, type, q)).arrayBuffer()); }
  async function thumb(pdoc, index, w) {
    const page = await pdoc.getPage(index + 1);
    const v = page.getViewport({ scale: 1 });
    const r = await renderPage(pdoc, index, (w || 160) / v.width);
    return r.canvas.toDataURL('image/jpeg', .75);
  }

  /* ---------- text safety for the standard fonts (WinAnsi) ---------- */
  function safeText(font, text) {
    let out = '';
    const map = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', ' ': ' ' };
    for (const ch of String(text)) {
      const c = map[ch] || ch;
      try { font.encodeText(c); out += c; } catch (e) { out += '?'; }
    }
    return out;
  }
  const SF = StandardFonts || {}; const FONTS = { 'Helvetica': SF.Helvetica, 'Helvetica Bold': SF.HelveticaBold, 'Times': SF.TimesRoman, 'Times Bold': SF.TimesRomanBold, 'Courier': SF.Courier, 'Courier Bold': SF.CourierBold };
  async function font(doc, name) { return doc.embedFont(FONTS[name] || SF.Helvetica); }

  // Position helper: anchor text of width w at a named spot on a page (respects page rotation visually)
  function pageBox(page) {
    const cb = page.getCropBox();
    return { x: cb.x, y: cb.y, w: cb.width, h: cb.height, rot: ((page.getRotation().angle % 360) + 360) % 360 };
  }
  // Draw text so it reads upright for the viewer, at a position given in "visual" coordinates
  // (vx, vy measured from visual bottom-left of the page).
  function drawUpright(page, text, vx, vy, opt) {
    const b = pageBox(page);
    const vw = (b.rot % 180) ? b.h : b.w, vh = (b.rot % 180) ? b.w : b.h;
    let x, y;
    switch (b.rot) {
      case 90: x = b.x + b.w - vy; y = b.y + vx; break;
      case 180: x = b.x + b.w - vx; y = b.y + b.h - vy; break;
      case 270: x = b.x + vy; y = b.y + b.h - vx; break;
      default: x = b.x + vx; y = b.y + vy;
    }
    page.drawText(text, Object.assign({}, opt, { x, y, rotate: degrees(b.rot) }));
    return { vw, vh };
  }
  function visualSize(page) { const b = pageBox(page); return (b.rot % 180) ? { w: b.h, h: b.w } : { w: b.w, h: b.h }; }
  function drawImageUpright(page, img, vx, vy, w, h, opt) {
    const b = pageBox(page);
    let x, y;
    switch (b.rot) {
      case 90: x = b.x + b.w - vy; y = b.y + vx; break;
      case 180: x = b.x + b.w - vx; y = b.y + b.h - vy; break;
      case 270: x = b.x + vy; y = b.y + b.h - vx; break;
      default: x = b.x + vx; y = b.y + vy;
    }
    page.drawImage(img, Object.assign({}, opt, { x, y, width: w, height: h, rotate: degrees(b.rot) }));
  }

  /* ---------- images ---------- */
  function fileToImage(blob) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(blob); const i = new Image(); i.onload = () => { res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('Could not read this image.')); }; i.src = u; });
  }
  async function embedAnyImage(doc, bytes, mime) {
    if (/jpe?g/.test(mime)) return doc.embedJpg(bytes);
    if (/png/.test(mime)) { try { return await doc.embedPng(bytes); } catch (e) { /* fall through */ } }
    const img = await fileToImage(new Blob([bytes], { type: mime }));
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return doc.embedPng(await canvasBytes(c, 'image/png'));
  }

  /* ---------- rasterize (used by compress extreme, grayscale, redact, repair fallback) ---------- */
  async function rasterize(bytes, { dpi = 150, quality = 0.8, gray = false, pages = null, password, onPage, paint } = {}) {
    const src = await pdfjsDoc(bytes, password);
    const out = await PDFDocument.create();
    const n = src.numPages;
    for (let i = 0; i < n; i++) {
      const p = await src.getPage(i + 1);
      const v1 = p.getViewport({ scale: 1 });
      const r = await renderPage(src, i, dpi / 72);
      if (paint) paint(r.canvas, i, r.viewport);
      if (gray) {
        const ctx = r.canvas.getContext('2d'); const d = ctx.getImageData(0, 0, r.canvas.width, r.canvas.height); const a = d.data;
        for (let k = 0; k < a.length; k += 4) { const y = a[k] * .299 + a[k + 1] * .587 + a[k + 2] * .114; a[k] = a[k + 1] = a[k + 2] = y; }
        ctx.putImageData(d, 0, 0);
      }
      const img = await out.embedJpg(await canvasBytes(r.canvas, 'image/jpeg', quality));
      const pg = out.addPage([v1.width, v1.height]);
      pg.drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
      if (onPage) onPage(i + 1, n);
    }
    src.destroy();
    return out;
  }

  /* ---------- low level: iterate image XObjects ---------- */
  function lookup(doc, o) { return o instanceof PDFRef ? doc.context.lookup(o) : o; }
  function* imageXObjects(doc) {
    const seen = new Set();
    function* walkRes(res) {
      res = lookup(doc, res); if (!(res instanceof PDFDict)) return;
      const xo = lookup(doc, res.get(PDFName.of('XObject'))); if (!(xo instanceof PDFDict)) return;
      for (const [name, ref] of xo.entries()) {
        const key = ref instanceof PDFRef ? ref.toString() : null;
        if (key && seen.has(key)) continue; if (key) seen.add(key);
        const s = lookup(doc, ref); if (!s || !s.dict) continue;
        const st = s.dict.get(PDFName.of('Subtype'));
        if (st === PDFName.of('Image')) yield { ref, stream: s, name };
        else if (st === PDFName.of('Form')) yield* walkRes(s.dict.get(PDFName.of('Resources')));
      }
    }
    for (const page of doc.getPages()) yield* walkRes(page.node.Resources());
  }
  function filterNames(dict) {
    const f = dict.get(PDFName.of('Filter'));
    if (!f) return [];
    if (f instanceof PDFName) return [f.asString()];
    if (f instanceof PDFArray) return f.asArray().map(x => x.asString ? x.asString() : String(x));
    return [];
  }
  function num(doc, d, k) { const v = lookup(doc, d.get(PDFName.of(k))); return v instanceof PDFNumber ? v.asNumber() : (v && v.asNumber ? v.asNumber() : undefined); }
  function colorSpaceName(doc, d) {
    const cs = lookup(doc, d.get(PDFName.of('ColorSpace')));
    if (cs instanceof PDFName) return cs.asString();
    if (cs instanceof PDFArray) { const a = lookup(doc, cs.get(0)); if (a instanceof PDFName && a.asString() === '/ICCBased') { const s = lookup(doc, cs.get(1)); const n = s && s.dict ? num(doc, s.dict, 'N') : 3; return n === 1 ? '/DeviceGray' : n === 4 ? '/DeviceCMYK' : '/DeviceRGB'; } return a && a.asString ? a.asString() : ''; }
    return '';
  }
  // Decode an image XObject to a canvas when possible (JPEG, or 8-bit Flate RGB/Gray)
  // decode all filters except a final image codec; returns { bytes, codec }
  function preDecode(doc, stream) {
    const filters = filterNames(stream.dict);
    const codecs = ['/DCTDecode', '/JPXDecode', '/JBIG2Decode', '/CCITTFaxDecode'];
    const last = filters[filters.length - 1];
    const codec = codecs.includes(last) ? last : null;
    const pre = codec ? filters.slice(0, -1) : filters;
    if (!pre.length) return { bytes: stream.contents, codec };
    const parms = stream.dict.get(PDFName.of('DecodeParms'));
    if (parms && !codec) { const p = lookup(doc, parms instanceof PDFArray ? parms.get(pre.length - 1) : parms); const pr = p instanceof PDFDict ? num(doc, p, 'Predictor') : 0; if (pr && pr > 1) return null; }
    const tmp = PDFRawStream.of(doc.context.obj({ Filter: pre.map(f => f.slice(1)) }), stream.contents);
    try { return { bytes: L.decodePDFRawStream(tmp).decode(), codec }; } catch (e) { return null; }
  }
  // Decode an image XObject to a canvas when possible (JPEG, or 8-bit RGB/Gray with standard filters)
  async function xobjectToCanvas(doc, stream) {
    const d = stream.dict;
    const w = num(doc, d, 'Width'), h = num(doc, d, 'Height');
    const bpc = num(doc, d, 'BitsPerComponent'), cs = colorSpaceName(doc, d);
    const dec = preDecode(doc, stream); if (!dec) return null;
    if (dec.codec === '/DCTDecode') {
      if (cs === '/DeviceCMYK') return null;
      const img = await fileToImage(new Blob([dec.bytes], { type: 'image/jpeg' }));
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
      return { canvas: c, jpeg: dec.bytes, w, h };
    }
    if (!dec.codec && bpc === 8 && (cs === '/DeviceRGB' || cs === '/DeviceGray')) {
      const raw = dec.bytes;
      const comps = cs === '/DeviceRGB' ? 3 : 1;
      if (raw.length < w * h * comps) return null;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); const id = ctx.createImageData(w, h); const a = id.data;
      for (let i = 0, j = 0; i < w * h; i++, j += comps) { a[i * 4] = raw[j]; a[i * 4 + 1] = raw[comps === 3 ? j + 1 : j]; a[i * 4 + 2] = raw[comps === 3 ? j + 2 : j]; a[i * 4 + 3] = 255; }
      ctx.putImageData(id, 0, 0);
      return { canvas: c, w, h };
    }
    return null;
  }

  /* ---------- text extraction ---------- */
  async function pageLines(pdoc, i) {
    const page = await pdoc.getPage(i + 1);
    const tc = await page.getTextContent();
    const vp = page.getViewport({ scale: 1 });
    const items = tc.items.filter(it => it.str !== undefined).map(it => {
      const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
      const size = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
      const st = tc.styles[it.fontName] || {};
      return { str: it.str, x, y, w: it.width, size, font: (st.fontFamily || '') + ' ' + it.fontName, eol: it.hasEOL };
    }).filter(it => it.str.trim() || it.eol);
    items.sort((a, b) => (Math.abs(a.y - b.y) < Math.min(a.size, b.size) * 0.5 ? a.x - b.x : a.y - b.y));
    const lines = [];
    for (const it of items) {
      if (!it.str.trim()) continue;
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.y - it.y) < Math.min(last.size, it.size) * 0.5) {
        const gap = it.x - (last.x1);
        last.items.push(it); last.text += (gap > it.size * 0.25 && !/\s$/.test(last.text) && !/^\s/.test(it.str) ? (gap > it.size * 2 ? '\t' : ' ') : '') + it.str; last.x1 = it.x + it.w; last.size = Math.max(last.size, it.size);
      } else lines.push({ y: it.y, x: it.x, x1: it.x + it.w, size: it.size, text: it.str, items: [it], bold: /bold|black|heavy/i.test(it.font) });
    }
    return { lines, width: vp.width, height: vp.height };
  }
  async function pageText(pdoc, i) { return (await pageLines(pdoc, i)).lines.map(l => l.text).join('\n'); }

  /* ---------- download ---------- */
  let dl = null, dlTried = false;
  async function downloadsApi() {
    if (dlTried) return dl;
    dlTried = true;
    try { if (window.claude && window.claude.use) dl = await window.claude.use('downloads'); } catch (e) { dl = null; }
    return dl;
  }
  const inClaude = () => !!(window.claude && window.claude.use);
  async function download(name, data) {
    const blob = data instanceof Blob ? data : new Blob([data]);
    if (inClaude()) {
      const api = await downloadsApi();
      if (api) {
        try { await api.save({ filename: name, data: blob }); return { ok: true }; }
        catch (e) { if (e && e.code === 'declined') return { ok: false, msg: 'Download cancelled.' }; return { ok: false, msg: (e && e.message) || 'Download not available here.' }; }
      }
    }
    const a = document.createElement('a'); const u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    return { ok: true };
  }
  async function zip(outputs, name) {
    const z = new JSZip();
    const used = {};
    for (const o of outputs) { let n = o.name; if (used[n]) { n = baseName(n) + '-' + (++used[n]) + n.slice(baseName(n).length); } else used[n] = 1; z.file(n, o.data); }
    return { name: name || 'bagapdf.zip', data: await z.generateAsync({ type: 'uint8array' }) };
  }

  return { LIB, L, PDFDocument, StandardFonts, rgb, degrees, PDFName, PDFDict, PDFArray, PDFRef, PDFNumber, PDFString, PDFHexString, PDFRawStream, PageSizes,
    esc, sleep, fmtSize, baseName, mm, hexToRgb, loadScript, parseRanges, rangeGroups, load, save, pdfjsDoc, isEncrypted, decrypt, renderPage, canvasBlob, canvasBytes, thumb,
    safeText, FONTS, font, pageBox, drawUpright, drawImageUpright, visualSize, fileToImage, embedAnyImage, rasterize, lookup, imageXObjects, filterNames, num, colorSpaceName, xobjectToCanvas,
    pageLines, pageText, download, zip, inClaude };
})();
