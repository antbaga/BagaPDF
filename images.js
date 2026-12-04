/* BagaPDF image tools: compress, resize, crop, convert, rotate, watermark, photo editor, meme, enlarge, blur faces, remove background. */
'use strict';
var IMG = (function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const LIB = {
    heic: CDN + 'heic2any@0.0.4/dist/heic2any.min.js',
    gif: CDN + 'gifenc@1.0.3/dist/gifenc.esm.js',
    mp: CDN + '@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
    mpWasm: CDN + '@mediapipe/tasks-vision@0.10.14/wasm',
    face: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
    seg: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite'
  };
  const IMG_ACCEPT = 'image/*,.heic,.heif';
  const FMT = { jpg: ['image/jpeg', 'jpg'], png: ['image/png', 'png'], webp: ['image/webp', 'webp'] };
  const base = n => BP.baseName(n);

  /* ---------- decode / encode ---------- */
  async function decode(f) {
    let blob = new Blob([f.bytes], { type: f.mime || '' });
    if (/heic|heif/i.test(f.mime) || /\.(heic|heif)$/i.test(f.name)) {
      await BP.loadScript(LIB.heic);
      const out = await window.heic2any({ blob: new Blob([f.bytes], { type: 'image/heic' }), toType: 'image/png' });
      blob = Array.isArray(out) ? out[0] : out;
    }
    if (window.createImageBitmap) { try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) { } }
    return BP.fileToImage(blob);
  }
  const W = im => im.naturalWidth || im.width, H = im => im.naturalHeight || im.height;
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function draw(im, w, h, bg) {
    const c = canvas(w || W(im), h || H(im)); const x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
    x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c;
  }
  // multi-step downscale for sharper results
  function scaleTo(src, w, h) {
    let c = src instanceof HTMLCanvasElement ? src : draw(src);
    while (c.width / 2 >= w && c.height / 2 >= h) { const n = canvas(c.width / 2, c.height / 2); const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); c = n; }
    const n = canvas(w, h); const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); return n;
  }
  function flatten(c, bg) { const n = canvas(c.width, c.height); const x = n.getContext('2d'); x.fillStyle = bg || '#ffffff'; x.fillRect(0, 0, n.width, n.height); x.drawImage(c, 0, 0); return n; }
  async function encode(c, fmt, q, bg) {
    if (fmt === 'gif') return gifFrames([c], 0);
    const [mime] = FMT[fmt];
    const src = fmt === 'jpg' ? flatten(c, bg) : c;
    return BP.canvasBytes(src, mime, q == null ? 0.9 : q);
  }
  async function gifFrames(canvases, delay) {
    const G = await import(LIB.gif);
    const w = canvases[0].width, h = canvases[0].height; const enc = G.GIFEncoder();
    for (const c of canvases) {
      const f = c.width === w && c.height === h ? c : fit(c, w, h, '#ffffff');
      const data = f.getContext('2d').getImageData(0, 0, w, h).data;
      const pal = G.quantize(data, 256, { format: 'rgba4444', oneBitAlpha: true });
      const idx = G.applyPalette(data, pal, 'rgba4444');
      const t = pal.findIndex(p => p[3] === 0);
      enc.writeFrame(idx, w, h, { palette: pal, delay: delay || 0, transparent: t >= 0, transparentIndex: t >= 0 ? t : 0 });
    }
    enc.finish(); return enc.bytes();
  }
  function fit(c, w, h, bg) { const n = canvas(w, h); const x = n.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); } const s = Math.min(w / c.width, h / c.height); x.drawImage(c, (w - c.width * s) / 2, (h - c.height * s) / 2, c.width * s, c.height * s); return n; }
  const outFmt = (f, want) => want && want !== 'same' ? want : (/png/.test(f.mime) || /\.png$/i.test(f.name) ? 'png' : /webp/.test(f.mime) ? 'webp' : 'jpg');

  /* ---------- pixel filters (work everywhere, Safari included) ---------- */
  function adjust(c, o) {
    const x = c.getContext('2d'); const id = x.getImageData(0, 0, c.width, c.height); const a = id.data;
    const br = (+o.bright || 0) * 2.55, ct = (+o.contrast || 0), sat = 1 + (+o.sat || 0) / 100, warm = (+o.warm || 0) * 0.6;
    const cf = (259 * (ct + 255)) / (255 * (259 - ct));
    const hue = (+o.hue || 0) * Math.PI / 180, ch = Math.cos(hue), sh = Math.sin(hue);
    const hm = hue ? [.213 + ch * .787 - sh * .213, .715 - ch * .715 - sh * .715, .072 - ch * .072 + sh * .928, .213 - ch * .213 + sh * .143, .715 + ch * .285 + sh * .140, .072 - ch * .072 - sh * .283, .213 - ch * .213 - sh * .787, .715 - ch * .715 + sh * .715, .072 + ch * .928 + sh * .072] : null;
    const fx = o.filter || 'none';
    for (let i = 0; i < a.length; i += 4) {
      let r = a[i], g = a[i + 1], b = a[i + 2];
      if (hm) { const r2 = r * hm[0] + g * hm[1] + b * hm[2], g2 = r * hm[3] + g * hm[4] + b * hm[5], b2 = r * hm[6] + g * hm[7] + b * hm[8]; r = r2; g = g2; b = b2; }
      r += br; g += br; b += br;
      r = cf * (r - 128) + 128; g = cf * (g - 128) + 128; b = cf * (b - 128) + 128;
      const l = r * .299 + g * .587 + b * .114;
      r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
      r += warm; b -= warm;
      if (fx === 'gray') { const y = r * .299 + g * .587 + b * .114; r = g = b = y; }
      else if (fx === 'sepia') { const r2 = r * .393 + g * .769 + b * .189, g2 = r * .349 + g * .686 + b * .168, b2 = r * .272 + g * .534 + b * .131; r = r2; g = g2; b = b2; }
      else if (fx === 'invert') { r = 255 - r; g = 255 - g; b = 255 - b; }
      else if (fx === 'vintage') { const y = r * .299 + g * .587 + b * .114; r = y * .5 + r * .5 + 25; g = y * .5 + g * .5 + 10; b = y * .5 + b * .5 - 15; }
      else if (fx === 'cool') { r -= 12; b += 18; }
      else if (fx === 'bw') { const y = r * .299 + g * .587 + b * .114; r = g = b = y > 128 ? 255 : 0; }
      a[i] = r < 0 ? 0 : r > 255 ? 255 : r; a[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; a[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    x.putImageData(id, 0, 0);
    if (+o.blur > 0) blurCanvas(c, +o.blur * c.width / 1000);
    if (+o.sharpen > 0) sharpen(c, +o.sharpen / 100);
    if (+o.vignette > 0) { const g = x.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.35, c.width / 2, c.height / 2, Math.hypot(c.width, c.height) / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (+o.vignette / 100) + ')'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
    return c;
  }
  // box blur x3 ~ gaussian, separable
  function blurCanvas(c, r, rect) {
    r = Math.max(1, Math.round(r)); const x = c.getContext('2d');
    const R = rect || { x: 0, y: 0, w: c.width, h: c.height };
    const id = x.getImageData(R.x, R.y, R.w, R.h); const a = id.data, w = R.w, h = R.h; const t = new Uint8ClampedArray(a.length);
    const pass = (src, dst, horiz) => {
      const n = horiz ? w : h, m = horiz ? h : w;
      for (let j = 0; j < m; j++) for (let ch = 0; ch < 4; ch++) {
        let s = 0; const at = k => { k = k < 0 ? 0 : k >= n ? n - 1 : k; return ((horiz ? j * w + k : k * w + j) * 4) + ch; };
        for (let k = -r; k <= r; k++) s += src[at(k)];
        for (let k = 0; k < n; k++) { dst[at(k)] = s / (2 * r + 1); s += src[at(k + r + 1)] - src[at(k - r)]; }
      }
    };
    for (let i = 0; i < 3; i++) { pass(a, t, true); pass(t, a, false); }
    x.putImageData(id, R.x, R.y);
  }
  function sharpen(c, amt) {
    const x = c.getContext('2d'); const orig = x.getImageData(0, 0, c.width, c.height);
    const b = canvas(c.width, c.height); b.getContext('2d').drawImage(c, 0, 0); blurCanvas(b, 1.5);
    const bl = b.getContext('2d').getImageData(0, 0, c.width, c.height).data; const a = orig.data;
    for (let i = 0; i < a.length; i += 4) for (let k = 0; k < 3; k++) { const v = a[i + k] + (a[i + k] - bl[i + k]) * amt * 1.5; a[i + k] = v < 0 ? 0 : v > 255 ? 255 : v; }
    x.putImageData(orig, 0, 0);
  }
  function pixelate(c, rect, size) {
    const x = c.getContext('2d'); size = Math.max(4, Math.round(size));
    const sw = Math.max(1, Math.round(rect.w / size)), shh = Math.max(1, Math.round(rect.h / size));
    const t = canvas(sw, shh); t.getContext('2d').drawImage(c, rect.x, rect.y, rect.w, rect.h, 0, 0, sw, shh);
    x.save(); x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, sw, shh, rect.x, rect.y, rect.w, rect.h); x.restore();
  }

  /* ---------- text on images ---------- */
  function wrapLines(x, text, maxW) {
    const out = [];
    for (const para of String(text).split('\n')) {
      let cur = '';
      for (const w of para.split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
      out.push(cur);
    }
    return out;
  }
  function memeText(c, text, top, o) {
    if (!text || !text.trim()) return;
    const x = c.getContext('2d'); let size = c.width * (+o.size || 10) / 100;
    x.font = '400 ' + size + 'px Anton, Impact, "Arial Black", sans-serif';
    let lines = wrapLines(x, o.caps ? text.toUpperCase() : text, c.width * 0.92);
    while (lines.length > 3 && size > 10) { size *= 0.9; x.font = '400 ' + size + 'px Anton, Impact, "Arial Black", sans-serif'; lines = wrapLines(x, o.caps ? text.toUpperCase() : text, c.width * 0.92); }
    x.textAlign = 'center'; x.textBaseline = top ? 'top' : 'bottom'; x.lineJoin = 'round';
    x.lineWidth = Math.max(2, size / 7); x.strokeStyle = o.stroke || '#000000'; x.fillStyle = o.color || '#ffffff';
    const lh = size * 1.08, pad = c.height * 0.03;
    lines.forEach((l, i) => { const y = top ? pad + i * lh : c.height - pad - (lines.length - 1 - i) * lh; x.strokeText(l, c.width / 2, y); x.fillText(l, c.width / 2, y); });
  }
  function placeLabel(c, o) {
    if (!o.text) return;
    const x = c.getContext('2d'); const size = Math.max(10, c.width * (+o.tsize || 5) / 100);
    x.font = '700 ' + size + 'px Inter, Helvetica, Arial, sans-serif'; x.fillStyle = o.tcolor || '#ffffff'; x.textBaseline = 'alphabetic';
    const lines = wrapLines(x, o.text, c.width * 0.9); const lh = size * 1.2; const pad = c.width * 0.04;
    const pos = o.tpos || 'bc'; x.textAlign = pos[1] === 'l' ? 'left' : pos[1] === 'r' ? 'right' : 'center';
    const tx = pos[1] === 'l' ? pad : pos[1] === 'r' ? c.width - pad : c.width / 2;
    const total = lines.length * lh; let y0 = pos[0] === 't' ? pad + size : pos[0] === 'm' ? (c.height - total) / 2 + size : c.height - pad - total + size;
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = size / 5; x.shadowOffsetY = size / 14;
    lines.forEach((l, i) => x.fillText(l, tx, y0 + i * lh));
    x.shadowColor = 'transparent';
  }
  function frame(c, o) {
    const bw = Math.round((+o.border || 0) * Math.min(c.width, c.height) / 100); const rad = (+o.round || 0) * Math.min(c.width, c.height) / 200;
    if (!bw && !rad) return c;
    const n = canvas(c.width + 2 * bw, c.height + 2 * bw); const x = n.getContext('2d');
    const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
    if (bw) { x.fillStyle = o.bcolor || '#ffffff'; rr(0, 0, n.width, n.height, rad ? rad + bw : 0); x.fill(); }
    x.save(); rr(bw, bw, c.width, c.height, rad); x.clip(); x.drawImage(c, bw, bw); x.restore();
    return n;
  }

  /* ---------- MediaPipe (face detection, person segmentation) ---------- */
  let mpFiles = null, faceDet = null, segm = null;
  async function mediapipe(progress) {
    if (mpFiles) return mpFiles;
    progress && progress(0.05, 'Loading the on-device AI model (first time only)…');
    try {
      const V = await import(LIB.mp);
      mpFiles = { V, fs: await V.FilesetResolver.forVisionTasks(LIB.mpWasm) };
    } catch (e) { throw new Error('The on-device AI engine could not start in this view. It works when BagaPDF is opened from its own website.'); }
    return mpFiles;
  }
  async function faces(c, progress, conf) {
    const { V, fs } = await mediapipe(progress);
    if (!faceDet) { try { faceDet = await V.FaceDetector.createFromOptions(fs, { baseOptions: { modelAssetPath: LIB.face, delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: conf || 0.35 }); } catch (e) { throw new Error('Could not load the face detection model: ' + e.message); } }
    const boxes = [];
    const run = (src, ox, oy, s) => { const r = faceDet.detect(src); for (const d of r.detections || []) { const b = d.boundingBox; boxes.push({ x: ox + b.originX / s, y: oy + b.originY / s, w: b.width / s, h: b.height / s, score: d.categories && d.categories[0] ? d.categories[0].score : 1 }); } };
    run(c, 0, 0, 1);
    // small faces in large photos: also scan overlapping tiles
    if (Math.max(c.width, c.height) > 700) {
      const n = Math.max(c.width, c.height) > 2000 ? 3 : 2;
      const tw = c.width / n * 1.3, th = c.height / n * 1.3;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x0 = Math.max(0, Math.min(c.width - tw, i * c.width / n - tw * 0.115)), y0 = Math.max(0, Math.min(c.height - th, j * c.height / n - th * 0.115));
        const s = Math.min(1, 900 / Math.max(tw, th)) * 1.0; const t = canvas(tw * s, th * s); t.getContext('2d').drawImage(c, x0, y0, tw, th, 0, 0, t.width, t.height);
        run(t, x0, y0, s);
      }
    }
    // merge overlapping boxes
    boxes.sort((a, b) => b.score - a.score); const keep = [];
    const iou = (a, b) => { const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)); const i = ix * iy; return i / Math.min(a.w * a.h, b.w * b.h); };
    for (const b of boxes) if (!keep.some(k => iou(k, b) > 0.4)) keep.push(b);
    return keep;
  }
  async function personMask(c, progress) {
    const { V, fs } = await mediapipe(progress);
    if (!segm) { try { segm = await V.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: LIB.seg, delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false }); } catch (e) { throw new Error('Could not load the segmentation model: ' + e.message); } }
    const r = segm.segment(c); const m = r.confidenceMasks[0]; const arr = m.getAsFloat32Array().slice(); const mw = m.width, mh = m.height; r.close();
    return { arr, w: mw, h: mh };
  }

  /* ---------- tool helpers ---------- */
  async function eachImage(files, progress, fn) {
    const outputs = [];
    for (let k = 0; k < files.length; k++) { const im = await decode(files[k]); const r = await fn(im, files[k], k); if (r) outputs.push(...(Array.isArray(r) ? r : [r])); progress((k + 1) / files.length); }
    return outputs;
  }
  const sizeNote = (files, outputs) => { const a = files.reduce((s, f) => s + f.bytes.length, 0), b = outputs.reduce((s, o) => s + o.data.length, 0); return BP.fmtSize(a) + ' → ' + BP.fmtSize(b) + (b < a ? ' (−' + Math.round(100 - b * 100 / a) + '%)' : ''); };
  const POS9 = [['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right'], ['ml', 'Middle left'], ['mc', 'Center'], ['mr', 'Middle right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right']];

  const T = [];
  const add = t => T.push(Object.assign({ cat: 'image', accept: IMG_ACCEPT, multi: true }, t));

  add({ id: 'imgcompress', name: 'Compress image', desc: 'Shrink JPG, PNG and WebP files while keeping them looking good.', action: 'Compress images',
    opts: [{ id: 'q', type: 'range', label: 'Quality', value: 72, min: 20, max: 95 }, { id: 'fmt', type: 'select', label: 'Save as', value: 'same', options: [['same', 'Same format (PNG becomes WebP)'], ['jpg', 'JPG'], ['webp', 'WebP']] },
      { id: 'max', type: 'select', label: 'Limit size', value: '0', options: [['0', 'Keep dimensions'], ['3840', 'Max 3840 px'], ['2560', 'Max 2560 px'], ['1920', 'Max 1920 px'], ['1280', 'Max 1280 px']] }],
    async run({ files, o, progress }) {
      const outputs = await eachImage(files, progress, async (im, f) => {
        let c = draw(im); const mx = +o.max; if (mx && Math.max(c.width, c.height) > mx) { const s = mx / Math.max(c.width, c.height); c = scaleTo(c, c.width * s, c.height * s); }
        let fmt = o.fmt === 'same' ? outFmt(f) : o.fmt; if (fmt === 'png') fmt = 'webp';
        let data = await encode(c, fmt, o.q / 100);
        if (data.length >= f.bytes.length && fmt === outFmt(f)) { data = f.bytes; }
        return { name: base(f.name) + '.' + FMT[fmt][1], data };
      });
      return { outputs, message: sizeNote(files, outputs) };
    } });

  add({ id: 'imgresize', name: 'Resize image', desc: 'Change the size in pixels or by percentage, one image or many at once.', action: 'Resize images',
    opts: [{ id: 'mode', type: 'seg', label: 'Resize by', value: 'px', options: [['px', 'Pixels'], ['pct', 'Percentage']] },
      { id: 'w', type: 'number', label: 'Width (px)', value: 1200, min: 1, show: o => o.mode === 'px' }, { id: 'h', type: 'number', label: 'Height (px)', value: '', min: 1, placeholder: 'auto', show: o => o.mode === 'px', hint: 'Leave one side empty to keep the proportions.' },
      { id: 'fitm', type: 'select', label: 'If both sides are set', value: 'fit', options: [['fit', 'Fit inside (keep proportions)'], ['fill', 'Fill and crop'], ['stretch', 'Stretch']], show: o => o.mode === 'px' },
      { id: 'pct', type: 'range', label: 'Percentage', value: 50, min: 5, max: 400, show: o => o.mode === 'pct' },
      { id: 'noup', type: 'checkbox', label: 'Do not enlarge smaller images', value: true }, { id: 'fmt', type: 'select', label: 'Save as', value: 'same', options: [['same', 'Same format'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']] }],
    async run({ files, o, progress }) {
      return { outputs: await eachImage(files, progress, async (im, f) => {
        const w0 = W(im), h0 = H(im); let w, h, crop = null;
        if (o.mode === 'pct') { w = w0 * o.pct / 100; h = h0 * o.pct / 100; }
        else {
          const tw = +o.w || 0, th = +o.h || 0; if (!tw && !th) throw new Error('Enter a width or a height.');
          if (tw && !th) { w = tw; h = h0 * tw / w0; } else if (th && !tw) { h = th; w = w0 * th / h0; }
          else if (o.fitm === 'stretch') { w = tw; h = th; }
          else if (o.fitm === 'fill') { w = tw; h = th; const s = Math.max(tw / w0, th / h0); crop = { w: tw / s, h: th / s }; }
          else { const s = Math.min(tw / w0, th / h0); w = w0 * s; h = h0 * s; }
        }
        if (o.noup && (w > w0 || h > h0) && !crop) { w = w0; h = h0; }
        let src = draw(im);
        if (crop) { const c2 = canvas(crop.w, crop.h); c2.getContext('2d').drawImage(src, (w0 - crop.w) / 2, (h0 - crop.h) / 2, crop.w, crop.h, 0, 0, crop.w, crop.h); src = c2; }
        const c = w < src.width ? scaleTo(src, w, h) : draw(src, w, h);
        const fmt = outFmt(f, o.fmt);
        return { name: base(f.name) + '-' + c.width + 'x' + c.height + '.' + FMT[fmt][1], data: await encode(c, fmt, 0.9) };
      }) };
    } });

  add({ id: 'imgcrop', name: 'Crop image', desc: 'Cut an image to the part you want, freely or to a set ratio.', multi: false, action: 'Crop image', live: 'crop',
    opts: [{ id: 'ratio', type: 'select', label: 'Aspect ratio', value: 'free', options: [['free', 'Free'], ['1', 'Square 1:1'], ['1.3333', '4:3'], ['1.5', '3:2'], ['1.7778', '16:9'], ['0.75', '3:4 (portrait)'], ['0.5625', '9:16 (story)'], ['0.8', '4:5 (Instagram)']] },
      { id: 'cropinfo', type: 'info', text: 'Drag the box to move it and the orange dot to resize it.' }, { id: 'fmt', type: 'select', label: 'Save as', value: 'same', options: [['same', 'Same format'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']] }],
    async run({ files, o }) {
      const f = files[0], im = await decode(f); const r = o.crop || { x: 0, y: 0, w: 1, h: 1 };
      const sx = Math.round(r.x * W(im)), sy = Math.round(r.y * H(im)), sw = Math.round(r.w * W(im)), sh = Math.round(r.h * H(im));
      const c = canvas(sw, sh); c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
      const fmt = outFmt(f, o.fmt);
      return { outputs: [{ name: base(f.name) + '-cropped.' + FMT[fmt][1], data: await encode(c, fmt, 0.92) }], message: sw + ' × ' + sh + ' px' };
    } });

  add({ id: 'tojpg', name: 'Convert to JPG', desc: 'Turn PNG, WebP, GIF, BMP, SVG and iPhone HEIC photos into JPG.', action: 'Convert to JPG',
    opts: [{ id: 'q', type: 'range', label: 'Quality', value: 90, min: 40, max: 100 }, { id: 'bg', type: 'color', label: 'Background for transparent areas', value: '#ffffff' }],
    async run({ files, o, progress }) { return { outputs: await eachImage(files, progress, async (im, f) => ({ name: base(f.name) + '.jpg', data: await encode(draw(im), 'jpg', o.q / 100, o.bg) })) }; } });

  add({ id: 'imgconvert', name: 'Convert image', desc: 'Convert JPG and other images to PNG, WebP or GIF, or combine several into an animated GIF.', action: 'Convert images',
    opts: [{ id: 'to', type: 'seg', label: 'Convert to', value: 'png', options: [['png', 'PNG'], ['webp', 'WebP'], ['gif', 'GIF'], ['anim', 'Animated GIF']] },
      { id: 'delay', type: 'number', label: 'Time per frame (ms)', value: 500, min: 20, show: o => o.to === 'anim' }, { id: 'loopw', type: 'number', label: 'Animation width (px)', value: 600, min: 16, show: o => o.to === 'anim' },
      { id: 'q', type: 'range', label: 'Quality (WebP)', value: 90, min: 40, max: 100, show: o => o.to === 'webp' }],
    async run({ files, o, progress }) {
      if (o.to === 'anim') {
        const frames = []; let w = +o.loopw || 600, h = 0;
        for (let k = 0; k < files.length; k++) { const im = await decode(files[k]); if (!h) h = Math.round(w * H(im) / W(im)); frames.push(fit(draw(im), w, h, '#ffffff')); progress(0.6 * (k + 1) / files.length, 'Building frames…'); }
        progress(0.7, 'Encoding the GIF…');
        return { outputs: [{ name: 'animation.gif', data: await gifFrames(frames, +o.delay || 500) }], message: frames.length + ' frames, ' + w + ' × ' + h + ' px' };
      }
      return { outputs: await eachImage(files, progress, async (im, f) => ({ name: base(f.name) + '.' + (o.to === 'gif' ? 'gif' : FMT[o.to][1]), data: await encode(draw(im), o.to, o.q / 100) })) };
    } });

  add({ id: 'imgrotate', name: 'Rotate & flip image', desc: 'Turn images by 90° steps or mirror them, in bulk.', action: 'Rotate images',
    opts: [{ id: 'deg', type: 'seg', label: 'Rotate', value: '90', options: [['0', 'None'], ['90', '90° right'], ['180', '180°'], ['270', '90° left']] }, { id: 'fh', type: 'checkbox', label: 'Flip horizontally (mirror)', value: false }, { id: 'fv', type: 'checkbox', label: 'Flip vertically', value: false }],
    async run({ files, o, progress }) {
      return { outputs: await eachImage(files, progress, async (im, f) => {
        const d = +o.deg, sw = d % 180 ? H(im) : W(im), sh = d % 180 ? W(im) : H(im); const c = canvas(sw, sh); const x = c.getContext('2d');
        x.translate(sw / 2, sh / 2); x.rotate(d * Math.PI / 180); x.scale(o.fh ? -1 : 1, o.fv ? -1 : 1); x.drawImage(im, -W(im) / 2, -H(im) / 2);
        const fmt = outFmt(f); return { name: base(f.name) + '-rotated.' + FMT[fmt][1], data: await encode(c, fmt, 0.92) };
      }) };
    } });

  add({ id: 'imgwatermark', name: 'Watermark image', desc: 'Stamp text or your logo on photos, once or tiled, in bulk.', action: 'Add watermark', live: 'image',
    opts: [{ id: 'kind', type: 'seg', label: 'Type', value: 'text', options: [['text', 'Text'], ['image', 'Logo image']] },
      { id: 'text', type: 'text', label: 'Text', value: '© BagaCorps', show: o => o.kind === 'text' }, { id: 'logo', type: 'file', label: 'Logo', accept: 'image/*', show: o => o.kind === 'image' },
      { id: 'size', type: 'range', label: 'Size (% of width)', value: 25, min: 3, max: 90 }, { id: 'color', type: 'color', label: 'Colour', value: '#ffffff', show: o => o.kind === 'text' },
      { id: 'opacity', type: 'range', label: 'Opacity (%)', value: 60, min: 5, max: 100 }, { id: 'angle', type: 'number', label: 'Rotation (degrees)', value: 0 },
      { id: 'pos', type: 'select', label: 'Position', value: 'br', options: [['tile', 'Tiled']].concat(POS9) }],
    async render(im, o) {
      const c = draw(im); const x = c.getContext('2d'); let mark;
      if (o.kind === 'image') { if (!o.logo) return c; mark = await decode(o.logo); }
      const mw = c.width * o.size / 100; let mh;
      if (mark) mh = mw * H(mark) / W(mark); else { x.font = '700 10px Inter, Helvetica, Arial, sans-serif'; const k = mw / Math.max(1, x.measureText(o.text || ' ').width); mh = 10 * k; x.font = '700 ' + mh + 'px Inter, Helvetica, Arial, sans-serif'; }
      x.globalAlpha = o.opacity / 100;
      const stamp = (cx, cy) => { x.save(); x.translate(cx, cy); x.rotate((+o.angle || 0) * Math.PI / 180); if (mark) x.drawImage(mark, -mw / 2, -mh / 2, mw, mh); else { x.fillStyle = o.color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = mh / 8; x.fillText(o.text || '', 0, 0); } x.restore(); };
      if (o.pos === 'tile') { const sx = mw * 1.6, sy = mh * 3; for (let y = sy / 2, r = 0; y < c.height + sy; y += sy, r++) for (let xx = (r % 2) * sx / 2; xx < c.width + sx; xx += sx) stamp(xx, y); }
      else { const pad = c.width * 0.03; const X = { l: pad + mw / 2, c: c.width / 2, r: c.width - pad - mw / 2 }[o.pos[1]], Y = { t: pad + mh / 2, m: c.height / 2, b: c.height - pad - mh / 2 }[o.pos[0]]; stamp(X, Y); }
      x.globalAlpha = 1; return c;
    },
    async run({ files, o, progress }) {
      if (o.kind === 'text' && !o.text) throw new Error('Type the watermark text.'); if (o.kind === 'image' && !o.logo) throw new Error('Choose a logo image.');
      const t = this; return { outputs: await eachImage(files, progress, async (im, f) => { const fmt = outFmt(f); return { name: base(f.name) + '-watermarked.' + FMT[fmt][1], data: await encode(await t.render(im, o), fmt, 0.92) }; }) };
    } });

  add({ id: 'photoedit', name: 'Photo editor', desc: 'Adjust light and colour, apply filters, add a caption, a border or rounded corners.', action: 'Save photo', live: 'image',
    opts: [{ id: 'filter', type: 'select', label: 'Filter', value: 'none', options: [['none', 'None'], ['gray', 'Black & white'], ['sepia', 'Sepia'], ['vintage', 'Vintage'], ['cool', 'Cool'], ['bw', 'High contrast B&W'], ['invert', 'Invert']] },
      { id: 'bright', type: 'range', label: 'Brightness', value: 0, min: -60, max: 60 }, { id: 'contrast', type: 'range', label: 'Contrast', value: 0, min: -80, max: 80 },
      { id: 'sat', type: 'range', label: 'Saturation', value: 0, min: -100, max: 100 }, { id: 'warm', type: 'range', label: 'Warmth', value: 0, min: -50, max: 50 },
      { id: 'hue', type: 'range', label: 'Hue shift', value: 0, min: -180, max: 180 }, { id: 'sharpen', type: 'range', label: 'Sharpen', value: 0, min: 0, max: 100 },
      { id: 'blur', type: 'range', label: 'Blur', value: 0, min: 0, max: 30 }, { id: 'vignette', type: 'range', label: 'Vignette', value: 0, min: 0, max: 90 },
      { id: 'text', type: 'text', label: 'Caption', value: '' }, { id: 'tpos', type: 'select', label: 'Caption position', value: 'bc', options: POS9 }, { id: 'tsize', type: 'range', label: 'Caption size', value: 6, min: 2, max: 20 }, { id: 'tcolor', type: 'color', label: 'Caption colour', value: '#ffffff' },
      { id: 'border', type: 'range', label: 'Border (%)', value: 0, min: 0, max: 15 }, { id: 'bcolor', type: 'color', label: 'Border colour', value: '#ffffff' }, { id: 'round', type: 'range', label: 'Rounded corners', value: 0, min: 0, max: 50 },
      { id: 'fmt', type: 'select', label: 'Save as', value: 'same', options: [['same', 'Same format'], ['jpg', 'JPG'], ['png', 'PNG (keeps rounded corners transparent)'], ['webp', 'WebP']] }],
    async render(im, o, preview) { let c = draw(im); adjust(c, o); placeLabel(c, o); c = frame(c, o); return c; },
    async run({ files, o, progress }) { const t = this; return { outputs: await eachImage(files, progress, async (im, f) => { let fmt = outFmt(f, o.fmt); if (+o.round > 0 && o.fmt === 'same') fmt = 'png'; return { name: base(f.name) + '-edited.' + FMT[fmt][1], data: await encode(await t.render(im, o), fmt, 0.92) }; }) }; } });

  add({ id: 'meme', name: 'Meme generator', desc: 'Add bold top and bottom captions to any picture.', multi: false, action: 'Create meme', live: 'image',
    opts: [{ id: 'top', type: 'text', label: 'Top text', value: 'When the PDF finally merges' }, { id: 'bottom', type: 'text', label: 'Bottom text', value: 'and nothing was uploaded' },
      { id: 'size', type: 'range', label: 'Text size', value: 10, min: 4, max: 20 }, { id: 'caps', type: 'checkbox', label: 'All capitals', value: true },
      { id: 'color', type: 'color', label: 'Text colour', value: '#ffffff' }, { id: 'stroke', type: 'color', label: 'Outline colour', value: '#000000' }],
    async render(im, o) { await document.fonts.load('40px Anton').catch(() => { }); const c = draw(im); memeText(c, o.top, true, o); memeText(c, o.bottom, false, o); return c; },
    async run({ files, o }) { return { outputs: [{ name: base(files[0].name) + '-meme.jpg', data: await encode(await this.render(await decode(files[0]), o), 'jpg', 0.92) }] }; } });

  add({ id: 'upscale', name: 'Enlarge image', desc: 'Make small images 2× or 4× bigger with smooth, sharpened scaling.', action: 'Enlarge images',
    note: 'This is high-quality scaling with sharpening, not AI upscaling: it does not invent new detail.',
    opts: [{ id: 'k', type: 'seg', label: 'Enlarge by', value: '2', options: [['2', '2×'], ['3', '3×'], ['4', '4×']] }, { id: 'sh', type: 'range', label: 'Sharpening', value: 40, min: 0, max: 100 }],
    async run({ files, o, progress }) {
      return { outputs: await eachImage(files, progress, async (im, f) => {
        const k = +o.k; if (W(im) * k * H(im) * k > 64e6) throw new Error(f.name + ' would be too large (over 64 megapixels).');
        let c = draw(im); let cur = 1; while (cur < k) { const step = Math.min(2, k / cur); c = draw(c, c.width * step, c.height * step); cur *= step; }
        if (+o.sh) sharpen(c, o.sh / 100);
        const fmt = outFmt(f); return { name: base(f.name) + '-' + k + 'x.' + FMT[fmt][1], data: await encode(c, fmt, 0.92) };
      }) };
    } });

  add({ id: 'blurface', name: 'Blur faces', desc: 'Find faces automatically and blur or pixelate them to protect privacy.', action: 'Blur faces', live: 'image', ai: true,
    note: 'Faces are found by an AI model that runs on your device. Check the result: small, turned or hidden faces can be missed.',
    opts: [{ id: 'style', type: 'seg', label: 'Effect', value: 'blur', options: [['blur', 'Blur'], ['pixel', 'Pixelate'], ['box', 'Black box']] }, { id: 'strength', type: 'range', label: 'Strength', value: 60, min: 10, max: 100 }, { id: 'pad', type: 'range', label: 'Extra margin around faces (%)', value: 25, min: 0, max: 80 }],
    async render(im, o, preview, progress) {
      const c = draw(im); const fs = await faces(c, progress); const x = c.getContext('2d');
      for (const b of fs) {
        const p = o.pad / 100; const r = { x: Math.max(0, Math.round(b.x - b.w * p / 2)), y: Math.max(0, Math.round(b.y - b.h * p * 0.8)), w: 0, h: 0 };
        r.w = Math.min(c.width - r.x, Math.round(b.w * (1 + p))); r.h = Math.min(c.height - r.y, Math.round(b.h * (1 + p * 1.3)));
        if (r.w < 2 || r.h < 2) continue;
        if (o.style === 'box') { x.fillStyle = '#000'; x.fillRect(r.x, r.y, r.w, r.h); }
        else if (o.style === 'pixel') pixelate(c, r, Math.max(r.w, r.h) * (0.04 + o.strength / 900));
        else { x.save(); x.beginPath(); x.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, 7); x.clip(); const t = canvas(r.w, r.h); t.getContext('2d').drawImage(c, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); blurCanvas(t, Math.max(r.w, r.h) * o.strength / 900); x.drawImage(t, r.x, r.y); x.restore(); }
      }
      c.faceCount = fs.length; return c;
    },
    async run({ files, o, progress }) {
      let n = 0; const t = this;
      const outputs = await eachImage(files, progress, async (im, f) => { const c = await t.render(im, o, false, progress); n += c.faceCount; const fmt = outFmt(f); return { name: base(f.name) + '-blurred.' + FMT[fmt][1], data: await encode(c, fmt, 0.92) }; });
      return { outputs, message: n ? n + ' face' + (n > 1 ? 's' : '') + ' hidden.' : 'No faces were found. The images are unchanged.' };
    } });

  add({ id: 'removebg', name: 'Remove background', desc: 'Cut out people from the background in one click, for transparent PNGs or a new backdrop.', action: 'Remove background', live: 'image', ai: true,
    note: 'Made for photos of people (portraits, selfies, half-body shots), using an AI model that runs on your device. Objects and products are not cut out reliably.',
    opts: [{ id: 'bgmode', type: 'seg', label: 'New background', value: 'none', options: [['none', 'Transparent'], ['color', 'Colour'], ['blur', 'Blurred']] }, { id: 'bg', type: 'color', label: 'Colour', value: '#ffffff', show: o => o.bgmode === 'color' },
      { id: 'soft', type: 'range', label: 'Edge softness', value: 40, min: 0, max: 100 }],
    async render(im, o, preview, progress) {
      const c = draw(im); const m = await personMask(c, progress);
      const msk = canvas(m.w, m.h); const mx = msk.getContext('2d'); const id = mx.createImageData(m.w, m.h);
      const s = o.soft / 100, lo = 0.5 - 0.45 * s - 0.05, hi = 0.5 + 0.45 * s + 0.05;
      for (let i = 0; i < m.arr.length; i++) { let v = (m.arr[i] - lo) / (hi - lo); v = v < 0 ? 0 : v > 1 ? 1 : v; id.data[i * 4 + 3] = v * 255; }
      mx.putImageData(id, 0, 0);
      const cut = canvas(c.width, c.height); const cx = cut.getContext('2d'); cx.drawImage(c, 0, 0); cx.globalCompositeOperation = 'destination-in'; cx.imageSmoothingQuality = 'high'; cx.drawImage(msk, 0, 0, c.width, c.height);
      if (o.bgmode === 'none') return cut;
      const out = canvas(c.width, c.height); const ox = out.getContext('2d');
      if (o.bgmode === 'color') { ox.fillStyle = o.bg; ox.fillRect(0, 0, c.width, c.height); } else { const b = draw(c); blurCanvas(b, Math.max(c.width, c.height) / 60); ox.drawImage(b, 0, 0); }
      ox.drawImage(cut, 0, 0); return out;
    },
    async run({ files, o, progress }) { const t = this; return { outputs: await eachImage(files, progress, async (im, f) => { const c = await t.render(im, o, false, progress); const fmt = o.bgmode === 'none' ? 'png' : 'jpg'; return { name: base(f.name) + '-nobg.' + fmt, data: await encode(c, fmt, 0.92) }; }) }; } });

  // register in the shared tool list
  for (const t of T) { TOOLS.list.push(t); TOOLS.byId[t.id] = t; }
  return { decode, draw, scaleTo, LIB, list: T };
})();
