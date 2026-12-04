/* BagaPDF SVG and icon tools: optimise SVG, SVG to PNG, favicon and app icon sets, colour palettes. */
'use strict';
var SVGT = (function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const LIB = { svgo: CDN + 'svgo@4.1.0/dist/svgo.browser.js' };
  const T = [];
  const add = t => T.push(Object.assign({ cat: 'svg', multi: true }, t));
  const base = n => BP.baseName(n);
  const dec = b => new TextDecoder().decode(b);
  const enc = s => new TextEncoder().encode(s);
  const isSvg = f => /svg/.test(f.mime || '') || /\.svg$/i.test(f.name);

  function svgSize(src) {
    const doc = new DOMParser().parseFromString(src, 'image/svg+xml');
    const el = doc.documentElement;
    if (!el || el.nodeName.toLowerCase() !== 'svg') throw new Error('This file is not a valid SVG.');
    const num = v => { const m = String(v || '').match(/^\s*([\d.]+)\s*(px)?\s*$/); return m ? +m[1] : 0; };
    const vb = (el.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    let w = num(el.getAttribute('width')), h = num(el.getAttribute('height'));
    if ((!w || !h) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) { if (w && !h) h = w * vb[3] / vb[2]; else if (h && !w) w = h * vb[2] / vb[3]; else { w = vb[2]; h = vb[3]; } }
    return { w: w || 300, h: h || 150, doc, el };
  }
  // Render an SVG to a canvas at the given pixel width
  async function svgCanvas(src, width, bg) {
    const { w, h, doc, el } = svgSize(src);
    const W = Math.max(1, Math.round(width || w)), H = Math.max(1, Math.round(W * h / w));
    el.setAttribute('width', W); el.setAttribute('height', H);
    if (!el.getAttribute('viewBox')) el.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    if (!el.getAttribute('xmlns')) el.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const blob = new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' });
    const img = await BP.fileToImage(blob);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H); }
    x.drawImage(img, 0, 0, W, H); return c;
  }
  async function anyCanvas(f, width) {
    if (isSvg(f)) return svgCanvas(dec(f.bytes), width);
    const im = await IMG.decode(f); const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    const c = document.createElement('canvas'); c.width = width || iw; c.height = Math.round((width || iw) * ih / iw);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c;
  }
  // square icon: source fitted into size x size with padding (fraction) and optional background
  function square(src, size, pad, bg, radius) {
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; if (radius) { x.beginPath(); x.roundRect(0, 0, size, size, size * radius); x.fill(); } else x.fillRect(0, 0, size, size); }
    const inner = size * (1 - 2 * (pad || 0)); const k = Math.min(inner / src.width, inner / src.height);
    const w = src.width * k, h = src.height * k;
    // downscale in steps for crisp small icons
    let s = src; while (s.width / 2 >= w * 1.2 && s.height / 2 >= h * 1.2) { const n = document.createElement('canvas'); n.width = Math.round(s.width / 2); n.height = Math.round(s.height / 2); const nx = n.getContext('2d'); nx.imageSmoothingQuality = 'high'; nx.drawImage(s, 0, 0, n.width, n.height); s = n; }
    x.imageSmoothingQuality = 'high'; x.drawImage(s, (size - w) / 2, (size - h) / 2, w, h); return c;
  }
  function ico(pngs) { // [{size, data}] -> .ico bytes with PNG entries
    const n = pngs.length, head = 6 + 16 * n; let total = head + pngs.reduce((a, p) => a + p.data.length, 0);
    const out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, n, true);
    let off = head;
    pngs.forEach((p, i) => { const e = 6 + 16 * i; out[e] = p.size >= 256 ? 0 : p.size; out[e + 1] = p.size >= 256 ? 0 : p.size; out[e + 2] = 0; out[e + 3] = 0; dv.setUint16(e + 4, 1, true); dv.setUint16(e + 6, 32, true); dv.setUint32(e + 8, p.data.length, true); dv.setUint32(e + 12, off, true); out.set(p.data, off); off += p.data.length; });
    return out;
  }
  const png = c => BP.canvasBytes(c, 'image/png');

  add({ id: 'svgopt', name: 'Optimize SVG', desc: 'Make SVG files smaller and cleaner without changing how they look.', accept: '.svg,image/svg+xml', action: 'Optimize',
    opts: [{ id: 'prec', type: 'range', label: 'Number precision (decimals)', value: 3, min: 0, max: 6 }, { id: 'multi', type: 'checkbox', label: 'Several passes (smallest result)', value: true },
      { id: 'resp', type: 'checkbox', label: 'Make it responsive (remove fixed width and height)', value: false }, { id: 'ids', type: 'checkbox', label: 'Keep IDs and class names (for CSS or scripts)', value: false }],
    async run({ files, o, progress }) {
      let svgo; try { svgo = await import(LIB.svgo); } catch (e) { throw new Error('Could not load the SVG optimizer. Check your connection and try again.'); }
      const outs = []; let before = 0, after = 0;
      for (let i = 0; i < files.length; i++) {
        const f = files[i]; progress(i / files.length, 'Optimizing ' + f.name);
        const src = dec(f.bytes);
        const plugins = [{ name: 'preset-default', params: { floatPrecision: +o.prec, overrides: Object.assign({}, o.ids ? { cleanupIds: false } : {}) } }];
        if (o.ids) plugins[0].params.overrides.removeUnknownsAndDefaults = { keepDataAttrs: true };
        if (o.resp) plugins.push('removeDimensions');
        let r; try { r = svgo.optimize(src, { multipass: !!o.multi, floatPrecision: +o.prec, plugins }); } catch (e) { throw new Error(f.name + ': ' + (e.message || e)); }
        before += f.bytes.length; const data = enc(r.data); after += data.length;
        outs.push({ name: base(f.name) + '.min.svg', data });
      }
      return { outputs: outs, message: BP.fmtSize(before) + ' → ' + BP.fmtSize(after) + ' (' + Math.max(0, Math.round((1 - after / before) * 100)) + '% smaller).' };
    } });

  add({ id: 'svg2png', name: 'SVG to PNG', desc: 'Turn SVG files into PNG, JPG or WebP images at any size.', accept: '.svg,image/svg+xml', action: 'Convert',
    opts: [{ id: 'fmt', type: 'seg', label: 'Format', value: 'png', options: [['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP']] },
      { id: 'size', type: 'seg', label: 'Size', value: 'w', options: [['w', 'Width in pixels'], ['k', 'Scale']] },
      { id: 'w', type: 'number', label: 'Width (px)', value: 1024, min: 1, max: 16000, show: o => o.size === 'w' }, { id: 'k', type: 'select', label: 'Scale', value: '2', options: [['1', '1×'], ['2', '2×'], ['3', '3×'], ['4', '4×'], ['8', '8×']], show: o => o.size === 'k' },
      { id: 'bg', type: 'checkbox', label: 'Fill the background', value: false }, { id: 'bgc', type: 'color', label: 'Background colour', value: '#ffffff', show: o => o.bg || o.fmt === 'jpg' }],
    async run({ files, o, progress }) {
      const outs = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i]; progress(i / files.length, 'Rendering ' + f.name);
        const src = dec(f.bytes); const { w } = svgSize(src);
        const W = o.size === 'w' ? Math.max(1, Math.min(16000, +o.w || 1024)) : w * +o.k;
        if (W * W > 2.5e8) throw new Error('That size is too large to render.');
        const c = await svgCanvas(src, W, o.bg || o.fmt === 'jpg' ? o.bgc : null);
        const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[o.fmt];
        outs.push({ name: base(f.name) + '.' + o.fmt, data: await BP.canvasBytes(c, mime, 0.92) });
      }
      return { outputs: outs };
    } });

  add({ id: 'favicon', name: 'Favicon & app icons', desc: 'Make every website and app icon from one logo: favicon.ico, Apple, Android and the manifest.', accept: 'image/*,.svg', multi: false, action: 'Create icons',
    opts: [{ id: 'name', type: 'text', label: 'Site or app name', value: 'My site' }, { id: 'bg', type: 'color', label: 'Background colour for app icons', value: '#ffffff' },
      { id: 'pad', type: 'range', label: 'Margin around the logo on app icons (%)', value: 10, min: 0, max: 30 }, { id: 'round', type: 'checkbox', label: 'Rounded corners on the favicon background', value: false },
      { id: 'fbg', type: 'checkbox', label: 'Put the background colour behind the favicon too', value: false }, { id: 'theme', type: 'color', label: 'Theme colour (browser bar)', value: '#ffffff' }],
    async run({ files, o, progress }) {
      const f = files[0]; progress(0.1, 'Reading the logo');
      const src = await anyCanvas(f, isSvg(f) ? 1024 : 0);
      if (Math.max(src.width, src.height) < 256) this._small = true;
      const fbg = o.fbg ? o.bg : null, rad = o.round ? 0.18 : 0, pad = o.pad / 100;
      const files_ = [];
      const fav = {};
      for (const s of [16, 32, 48]) fav[s] = await png(square(src, s, o.fbg ? 0.06 : 0, fbg, rad));
      files_.push({ name: 'favicon.ico', data: ico([16, 32, 48].map(s => ({ size: s, data: fav[s] }))) });
      files_.push({ name: 'favicon-16x16.png', data: fav[16] }, { name: 'favicon-32x32.png', data: fav[32] });
      progress(0.5, 'Making app icons');
      files_.push({ name: 'apple-touch-icon.png', data: await png(square(src, 180, pad, o.bg)) });
      files_.push({ name: 'android-chrome-192x192.png', data: await png(square(src, 192, pad, o.bg)) });
      files_.push({ name: 'android-chrome-512x512.png', data: await png(square(src, 512, pad, o.bg)) });
      files_.push({ name: 'maskable-512x512.png', data: await png(square(src, 512, Math.max(pad, 0.1) + 0.1, o.bg)) });
      if (isSvg(f)) files_.push({ name: 'favicon.svg', data: f.bytes });
      const name = (o.name || 'My site').trim();
      const manifest = { name, short_name: name.length > 12 ? name.slice(0, 12) : name, icons: [{ src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }, { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' }, { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }], theme_color: o.theme, background_color: o.bg, display: 'standalone' };
      files_.push({ name: 'site.webmanifest', data: enc(JSON.stringify(manifest, null, 2) + '\n') });
      const head = (isSvg(f) ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n' : '') + '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n<meta name="theme-color" content="' + o.theme + '">\n';
      files_.push({ name: 'add-to-head.html', data: enc(head) });
      const z = await BP.zip(files_, base(f.name) + '-icons.zip');
      return { outputs: [z], preview: { text: 'Put the files at the root of your site, then paste this into the <head> of your pages:\n\n' + head }, message: files_.length + ' files.' + (Math.max(src.width, src.height) < 256 ? ' Your logo is small (under 256 px), so the larger icons may look soft. An SVG or a 512 px PNG gives the best result.' : '') };
    } });

  // k-means colour clustering on a downsampled image
  function palette(c, k) {
    const s = Math.min(1, 160 / Math.max(c.width, c.height)); const w = Math.max(1, Math.round(c.width * s)), h = Math.max(1, Math.round(c.height * s));
    const t = document.createElement('canvas'); t.width = w; t.height = h; const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(c, 0, 0, w, h);
    const d = tx.getImageData(0, 0, w, h).data; const px = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) px.push([d[i], d[i + 1], d[i + 2]]);
    if (!px.length) throw new Error('The image is fully transparent.');
    const dist = (a, b) => (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11;
    // k-means++ seeding (deterministic: farthest point)
    const cent = [px[Math.floor(px.length / 2)].slice()];
    while (cent.length < k) { let best = null, bd = -1; for (let i = 0; i < px.length; i += 3) { const m = Math.min(...cent.map(c0 => dist(px[i], c0))); if (m > bd) { bd = m; best = px[i]; } } if (!best || bd < 1) break; cent.push(best.slice()); }
    let assign = new Int32Array(px.length);
    for (let it = 0; it < 12; it++) {
      const sum = cent.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < px.length; i++) { let bi = 0, bd = Infinity; for (let j = 0; j < cent.length; j++) { const dd = dist(px[i], cent[j]); if (dd < bd) { bd = dd; bi = j; } } assign[i] = bi; const S = sum[bi]; S[0] += px[i][0]; S[1] += px[i][1]; S[2] += px[i][2]; S[3]++; }
      cent.forEach((c0, j) => { const S = sum[j]; if (S[3]) { c0[0] = S[0] / S[3]; c0[1] = S[1] / S[3]; c0[2] = S[2] / S[3]; } c0.n = S[3]; });
    }
    const hex = c0 => '#' + c0.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    return cent.filter(c0 => c0.n).sort((a, b) => b.n - a.n).map(c0 => ({ hex: hex(c0), rgb: c0.slice(0, 3).map(Math.round), share: c0.n / px.length }));
  }
  add({ id: 'palette', name: 'Colour palette', desc: 'Pull the main colours out of a photo or logo, with hex codes ready for CSS.', accept: 'image/*,.svg', multi: false, action: 'Get colours', live: 'image',
    opts: [{ id: 'k', type: 'range', label: 'Number of colours', value: 6, min: 2, max: 12 }],
    async render(im, o) {
      const c = im instanceof HTMLCanvasElement ? im : IMG.draw(im); const pal = palette(c, +o.k);
      const W = 900, sw = W / pal.length, H = 260; const out = document.createElement('canvas'); out.width = W; out.height = H; const x = out.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
      pal.forEach((p, i) => { x.fillStyle = p.hex; x.fillRect(i * sw, 0, sw + 1, 190); x.fillStyle = '#10223a'; x.font = '600 20px Inter, Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.fillText(p.hex.toUpperCase(), i * sw + sw / 2, 222); x.fillStyle = '#5b6b80'; x.font = '15px Inter, Helvetica, Arial, sans-serif'; x.fillText(Math.round(p.share * 100) + '%', i * sw + sw / 2, 246); });
      out.pal = pal; return out;
    },
    async run({ files, o }) {
      const f = files[0]; const src = await anyCanvas(f, isSvg(f) ? 800 : 0); const c = await this.render(src, o); const pal = c.pal;
      const txt = pal.map(p => p.hex.toUpperCase() + '  rgb(' + p.rgb.join(', ') + ')  ' + Math.round(p.share * 100) + '%').join('\n');
      const css = ':root {\n' + pal.map((p, i) => '  --color-' + (i + 1) + ': ' + p.hex + ';').join('\n') + '\n}\n';
      return { outputs: [{ name: base(f.name) + '-palette.png', data: await png(c) }, { name: base(f.name) + '-palette.css', data: enc(css) }, { name: base(f.name) + '-palette.json', data: enc(JSON.stringify(pal.map(p => ({ hex: p.hex, rgb: p.rgb, share: +p.share.toFixed(3) })), null, 2)) }],
        preview: { text: txt + '\n\n' + css } };
    } });

  for (const t of T) { TOOLS.list.push(t); TOOLS.byId[t.id] = t; }
  return { svgCanvas, list: T };
})();
