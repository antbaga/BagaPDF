/* BagaPDF interface: home grid, tool bench, page grid, editor, compare, results. */
'use strict';
{
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = BP.esc;
  const app = $('#app'), dlgRoot = $('#dlg');

  const CATS = [['organize', 'Organize'], ['optimize', 'Optimize'], ['convert', 'Convert to PDF'], ['export', 'Convert from PDF'], ['edit', 'Edit & sign'], ['security', 'Security'], ['image', 'Images'], ['media', 'Video & audio'], ['ebook', 'Ebooks & documents'], ['svg', 'SVG & icons'], ['data', 'Data']];
  const ICON = {
    merge: 'M8 3v6l4 4 4-4V3M12 13v8', split: 'M12 3v6M12 9l-6 6v6M12 9l6 6v6', remove: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', extract: 'M6 3h9l4 4v6M6 3v18h6M15 17h7M19 14l3 3-3 3',
    organize: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', rotate: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7', mix: 'M4 7h4l8 10h4M4 17h4l2.5-3M14 10l2-3h4M17 4l3 3-3 3M17 14l3 3-3 3',
    nup: 'M4 3h16v18H4zM12 3v18M4 12h16', resize: 'M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7', crop: 'M6 2v16h16M2 6h16v16',
    compress: 'M4 4l6 6M10 5v5H5M20 20l-6-6M14 19v-5h5M20 4l-6 6M14 5v5h5M4 20l6-6M5 14h5v5', repair: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
    ocr: 'M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 9h10M7 12h10M7 15h6', gray: 'M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18',
    img2pdf: 'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 8.5h.01', text2pdf: 'M5 5h14M12 5v14M8 19h8', sheet2pdf: 'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16',
    pdf2img: 'M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6M15 9h.01', extractimg: 'M5 3h14v12H5zM5 12l4-4 3 3 2-2 5 5M12 15v6M9 18l3 3 3-3', pdf2txt: 'M6 3h9l4 4v14H6zM9 10h6M9 14h6M9 18h4',
    pdf2word: 'M6 3h9l4 4v14H6zM8.5 11l1.5 6 2-5 2 5 1.5-6', pdf2ppt: 'M3 4h18v12H3zM12 16v4M8 20h8M8 8h4a2 2 0 0 1 0 4H8z', pdf2xls: 'M6 3h9l4 4v14H6zM9 10l6 8M15 10l-6 8',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', sign: 'M3 17c3-1 4-9 6-9s-1 8 1 8 2-4 4-4 1 3 3 3 2-1 4-2M3 21h18', redact: 'M3 6h18M3 12h10M3 18h18M15 10h6v4h-6z',
    watermark: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z', numbers: 'M9 4L7 20M17 4l-2 16M4 9h16M3 15h16', headfoot: 'M4 3h16v18H4zM4 7h16M4 17h16',
    bates: 'M4 6h16v12H4zM7 9v6M10 9v6M12 9v6M15 9v6M17 9v6', forms: 'M4 4h16v16H4zM7 8h4M7 12h10M7 16h10M14 8h3', flatten: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    annots: 'M4 4h16v12H8l-4 4zM9 8l6 4M15 8l-6 4', bookmarks: 'M6 3h12v18l-6-4-6 4z', meta: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7h.01',
    attach: 'M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7', compare: 'M4 4h7v16H4zM13 4h7v16h-7zM7 9h1M16 9h1M7 13h1M16 13h1',
    imgcompress: 'M4 4h16v16H4zM9 9l6 6M15 9v6H9', imgresize: 'M3 3h7M3 3v7M21 21h-7M21 21v-7M3 3l7 7M21 21l-7-7', imgcrop: 'M6 2v16h16M2 6h16v16',
    tojpg: 'M4 4h16v16H4zM8 15l3-3 2 2 3-3M7 8h.01', imgconvert: 'M4 7h13l-3-3M20 17H7l3 3', imgrotate: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5', imgwatermark: 'M4 4h16v16H4zM8 16l8-8M12 16h4v-4',
    photoedit: 'M4 4h16v16H4zM4 15l4-4 5 5 3-3 4 4M12 4v4M9 6h6', meme: 'M4 4h16v16H4zM7 8h10M7 16h10', upscale: 'M4 14v6h6M14 4h6v6M20 4l-7 7M4 20l7-7',
    blurface: 'M12 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM4 21c1-4 4-6 8-6s7 2 8 6M8 9h8M8 11h8', removebg: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM5 21c.8-4 3.5-6 7-6s6.2 2 7 6M2 2l20 20',
    svgopt: 'M8 4L3 12l5 8M16 4l5 8-5 8M10 15l2-6 2 6M10.7 13h2.6', svg2png: 'M4 4h7v7H4zM13 13h7v7h-7zM14 6h3a2 2 0 0 1 2 2v3M17 9l2 2 2-2M10 18H7a2 2 0 0 1-2-2v-3M3 15l2-2 2 2', favicon: 'M4 4h7v7H4zM15 4h5v5h-5zM15 13h5v7h-5zM4 15h7v5H4z', palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8zM7.5 11h.01M10 7h.01M15 7h.01',
    epub2pdf: 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h6M8 11h6', md2pdf: 'M3 6h18v12H3zM6 15V9l3 3 3-3v6M17 9v6M15 13l2 2 2-2', html2pdf: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16', pdf2md: 'M6 3h9l4 4v14H6zM14 3v5h5M9 17v-5l2 2 2-2v5',
    vcompress: 'M3 6h13v12H3zM16 10l5-3v10l-5-3M7 10l2 2 2-2M9 8v4', mtrim: 'M6 6a3 3 0 1 0 0 .01M6 18a3 3 0 1 0 0 .01M8.5 7.5L20 18M8.5 16.5L20 6', vconvert: 'M3 6h13v12H3zM16 10l5-3v10l-5-3M6 12h7M10 9l3 3-3 3',
    aconvert: 'M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', xaudio: 'M3 5h11v9H3zM14 8l4-2v7l-4-2M17 21a2 2 0 1 1 0-.01M19 21V15l3-1', vid2gif: 'M3 5h18v14H3zM10 10H8a2 2 0 0 0 0 4h2v-2M13 10v4M16 14v-4h3M16 12h2', mmerge: 'M3 5h7v6H3zM14 5h7v6h-7zM8 15h8v5H8zM6.5 11v2h11v-2M12 13v2',
    dataconv: 'M4 4h10v6H4zM10 14h10v6H10zM14 7h3a2 2 0 0 1 2 2v2M10 17H7a2 2 0 0 1-2-2v-2M17 9l2 2 2-2M3 15l2-2 2 2', datamerge: 'M3 4h8v5H3zM13 4h8v5h-8zM7 9v3h10V9M12 12v4M8 16h8v5H8z',
    dataclean: 'M3 4h18v4H3zM3 12h10M3 16h7M3 20h5M15 13l6 6M21 13l-6 6', datasplit: 'M3 3h18v6H3zM3 15h8v6H3zM13 15h8v6h-8zM7 9v6M17 9v6',
    protect: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2', unlock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 7.5-2M12 15v2', sanitize: 'M14 3l7 7-9 9H7l-4-4zM10 7l7 7M3 21h10'
  };
  const icon = (id, s) => '<svg width="' + (s || 24) + '" height="' + (s || 24) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (ICON[id] || ICON.edit) + '"/></svg>';
  const catColor = c => 'var(--c-' + c + ')';
  const S = { tool: null, files: [], o: {}, spec: [], pages: [], thumbs: {}, view: 'home', busy: false, err: '', result: null, filter: 'all', q: '', pre: null };
  let seq = 0;

  /* ---------------- home ---------------- */
  function renderHome() {
    S.view = 'home';
    document.title = 'BagaPDF';
    const q = S.q.trim().toLowerCase();
    const match = t => (S.filter === 'all' || t.cat === S.filter) && (!q || (t.name + ' ' + t.desc).toLowerCase().includes(q));
    const cats = CATS.filter(([c]) => TOOLS.list.some(t => t.cat === c && match(t)));
    app.innerHTML = '<header class="top band"><div class="wrap">' +
      '<div class="topbar"><a class="brand" href="#">' + logo() + '<b>BagaPDF</b></a><span class="topr"><span class="privacy">Your files are processed on your own device. Nothing is uploaded.</span>' + (canInstall() ? '<button class="btn sm inst" id="inst">Install app</button>' : '') + '</span></div>' +
      '<div class="hero"><div><h1>Every file tool you need, in one place</h1><p>Edit, convert, sign and protect PDFs. Retouch images, cut videos, convert audio, ebooks, SVG and spreadsheets. ' + TOOLS.list.length + ' tools, free, right in your browser.</p></div>' +
      '<label class="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><span class="sr">Search tools</span><input id="q" type="search" placeholder="Search a tool, e.g. compress" value="' + esc(S.q) + '" autocomplete="off"></label></div>' +
      '<div class="chips" role="group" aria-label="Filter by category">' + [['all', 'All tools']].concat(CATS).map(([c, n]) => '<button class="chip" data-f="' + c + '" aria-pressed="' + (S.filter === c) + '">' + n + '</button>').join('') + '</div>' +
      '</div></header><main class="band"><div class="wrap">' +
      (S.pre && S.pre.length ? '<div class="openbar"><b>' + esc(S.pre.map(f => f.name).join(', ')) + '</b><span>is ready. Pick a tool below.</span><span style="flex:1"></span><button class="btn sm" id="dropopen">Cancel</button></div>' : '') +
      (cats.length ? cats.map(([c, n]) => '<section class="cat"><h2><i style="background:' + catColor(c) + '"></i>' + n + '</h2><div class="grid">' +
        TOOLS.list.filter(t => t.cat === c && match(t)).map(t => '<a class="tool" href="#' + t.id + '" style="--k:' + catColor(t.cat) + '"><span class="ic">' + icon(t.id) + '</span><b>' + esc(t.name) + '</b><span>' + esc(t.desc) + '</span></a>').join('') +
        '</div></section>').join('') : '<p class="msg">No tool matches “' + esc(S.q) + '”.</p>') +
      '</div></main><footer class="band"><div class="wrap">BagaPDF · Everything runs on your device, with open-source tools such as pdf-lib, PDF.js, Tesseract and ffmpeg. Large files depend on your device’s memory.</div></footer>';
    const qi = $('#q');
    qi.addEventListener('input', () => { S.q = qi.value; const pos = qi.selectionStart; renderHome(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); });
    $$('.chip').forEach(b => b.onclick = () => { S.filter = b.dataset.f; renderHome(); });
    const ib = $('#inst'); if (ib) ib.onclick = install;
    const dob = $('#dropopen'); if (dob) dob.onclick = () => { S.pre = null; renderHome(); };
    if (S.pre && S.pre.length) $$('.tool').forEach(a => { const t = TOOLS.byId[a.getAttribute('href').slice(1)]; if (t && t.accept !== '.pdf') a.style.display = 'none'; });
  }

  /* ---------------- install as an app (PWA) ---------------- */
  let deferredPrompt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function canInstall() { return !standalone() && !BP.inClaude() && !!(deferredPrompt || isIOS()); }
  async function install() {
    if (deferredPrompt) { deferredPrompt.prompt(); try { await deferredPrompt.userChoice; } catch (e) { } deferredPrompt = null; if (S.view === 'home') renderHome(); return; }
    dlgRoot.innerHTML = '<div class="dlg" role="dialog" aria-modal="true" aria-label="Install BagaPDF"><div><h3 style="font-size:22px">Install BagaPDF</h3><ol style="margin:0;padding-left:20px;line-height:1.8"><li>Tap the <b>Share</b> button in Safari (the square with an arrow).</li><li>Choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>.</li></ol><p style="margin:0;color:var(--mute);font-size:14px">BagaPDF then opens full screen from your home screen, and works offline after the first visit.</p><div style="display:flex;justify-content:flex-end"><button class="btn" id="dclose">Got it</button></div></div></div>';
    $('#dclose', dlgRoot).onclick = () => { dlgRoot.innerHTML = ''; };
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; if (S.view === 'home') renderHome(); });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; if (S.view === 'home') renderHome(); });
  if ('serviceWorker' in navigator && !BP.inClaude() && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  // PDFs opened with "Open with BagaPDF" on desktop
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async params => {
      if (!params.files || !params.files.length) return;
      S.pre = [];
      for (const h of params.files) { const f = await h.getFile(); S.pre.push({ id: ++seq, name: f.name, mime: f.type || 'application/pdf', bytes: new Uint8Array(await f.arrayBuffer()), status: 'loading' }); }
      S.tool = null; if (location.hash) location.hash = ''; else renderHome();
    });
  }
  function logo() { return '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect x="4" y="2" width="22" height="28" rx="3" fill="currentColor" opacity=".25"/><rect x="8" y="5" width="22" height="27" rx="3" fill="currentColor"/><path d="M13 13h12M13 18h12M13 23h7" stroke="var(--sky)" stroke-width="2.4" stroke-linecap="round"/></svg>'; }

  /* ---------------- tool page ---------------- */
  function openTool(id) {
    const t = TOOLS.byId[id]; if (!t) { renderHome(); return; }
    if (S.tool !== t) {
      S.tool = t; S.files = S.pre || []; S.pre = null; S.o = {}; S.spec = []; S.pages = []; S.result = null; S.err = ''; S.specFor = null; E = null; C = null;
      initOpts(Array.isArray(t.opts) ? t.opts : []);
      if (S.files.length) prepare();
    }
    S.view = 'tool'; document.title = t.name + ' · BagaPDF';
    renderTool();
    window.scrollTo(0, 0);
  }
  function initOpts(spec) { S.spec = spec; spec.forEach(f => { if (!(f.id in S.o)) S.o[f.id] = Array.isArray(f.value) ? f.value.slice() : f.value; }); }

  function renderTool() {
    const t = S.tool;
    app.innerHTML = '<header class="top band" style="padding-bottom:28px"><div class="wrap"><div class="tbar"><button class="back" id="back">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 18l-6-6 6-6"/></svg>All tools</button><span class="sp" style="flex:1"></span><a class="brand" href="#">' + logo() + '<b>BagaPDF</b></a></div>' +
      '<div class="thead"><span class="ic" style="background:' + catColor(t.cat) + '">' + icon(t.id, 30) + '</span><div><h1>' + esc(t.name) + '</h1><p>' + esc(t.desc) + '</p></div></div></div></header>' +
      '<main class="band" style="--k:' + catColor(t.cat) + '"><div class="wrap" id="bench"></div></main>';
    $('#back').onclick = () => { location.hash = ''; };
    renderBench();
  }

  function renderBench() {
    const b = $('#bench'); if (!b) return;
    const t = S.tool;
    if (S.result) { b.innerHTML = ''; b.appendChild(resultView()); return; }
    if (!S.files.length && !t.allowEmpty) { b.innerHTML = ''; b.appendChild(dropzone()); return; }
    const wideMode = t.mode === 'editor' || t.mode === 'compare';
    b.innerHTML = '<div class="bench" ' + (wideMode ? 'style="grid-template-columns:minmax(0,1fr)"' : '') + '><div id="work"></div>' + (wideMode ? '' : '<aside class="side" id="side"></aside>') + '</div>';
    const w = $('#work');
    if (t.mode === 'pages') renderPages(w);
    else if (t.mode === 'editor') renderEditor(w);
    else if (t.mode === 'compare') renderCompare(w);
    else renderFileList(w);
    if (!wideMode) renderSide();
    refreshPreview();
  }

  function dropzone(compact) {
    const t = S.tool; const d = document.createElement('div');
    d.className = 'drop';
    const what = /image/.test(t.accept) ? 'images' : /xlsx/.test(t.accept) ? 'a spreadsheet' : /txt/.test(t.accept) ? 'text files' : (t.multi ? 'PDF files' : 'a PDF file');
    d.innerHTML = compact ? '<button class="btn" id="pick">+ Add files</button>' : '<h2>Drop ' + what + ' here</h2><button class="btn main" id="pick">Select ' + (t.multi ? 'files' : 'file') + '</button><small>or drag and drop. Files stay on your device.</small>';
    if (compact) { d.className = ''; }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = t.accept; inp.multiple = !!t.multi || t.mode === 'pages'; inp.hidden = true; d.appendChild(inp);
    d.querySelector('#pick').onclick = () => inp.click();
    inp.onchange = () => { addFiles([...inp.files]); inp.value = ''; };
    if (!compact) {
      d.addEventListener('dragover', e => { e.preventDefault(); d.classList.add('over'); });
      d.addEventListener('dragleave', () => d.classList.remove('over'));
      d.addEventListener('drop', e => { e.preventDefault(); d.classList.remove('over'); addFiles([...e.dataTransfer.files]); });
    }
    return d;
  }
  // allow dropping anywhere on a tool page
  document.addEventListener('dragover', e => { if (S.view === 'tool' && !S.result) e.preventDefault(); });
  document.addEventListener('drop', e => { if (S.view === 'tool' && !S.result && !e.defaultPrevented && e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); addFiles([...e.dataTransfer.files]); } });

  function accepts(t, f) {
    const a = t.accept;
    if (a === '.pdf') return /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
    return a.split(',').map(x => x.trim()).filter(Boolean).some(x => x === 'image/*' ? (/^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|svg|avif)$/i.test(f.name)) : x.endsWith('/*') ? (f.type || '').startsWith(x.slice(0, -1)) : x.startsWith('.') ? f.name.toLowerCase().endsWith(x) : f.type === x);
  }

  async function addFiles(list) {
    const t = S.tool; if (!t) return;
    const ok = list.filter(f => accepts(t, f));
    if (!ok.length) { S.err = 'That file type does not work with this tool.'; renderBench(); return; }
    if (!t.multi && t.mode !== 'pages') { S.files = []; ok.splice(1); }
    if (t.max && S.files.length + ok.length > t.max) ok.splice(t.max - S.files.length);
    S.err = '';
    for (const f of ok) S.files.push({ id: ++seq, name: f.name, mime: f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : ''), size: f.size, bytes: new Uint8Array(await f.arrayBuffer()), status: 'loading' });
    await prepare();
  }

  async function prepare() {
    const t = S.tool; renderBench();
    for (const f of S.files) {
      if (f.status && f.status !== 'loading') continue;
      const isPdf = /pdf/.test(f.mime) || /\.pdf$/i.test(f.name);
      f.kind = isPdf ? 'pdf' : /^image\//.test(f.mime) ? 'image' : 'other';
      if (!isPdf || t.noPreload) { f.status = 'ready'; if (f.kind === 'image') f.thumb = URL.createObjectURL(new Blob([f.bytes], { type: f.mime })); else { const k = fkind(f); if (k === 'video') videoThumb(f); else if (k !== 'other') f.thumb = kindIcon(k); } continue; }
      try {
        const st = await BP.isEncrypted(f.bytes);
        if (st.encrypted) { f.status = 'locked'; continue; }
        try { await BP.PDFDocument.load(f.bytes, { updateMetadata: false, throwOnInvalidObject: false }); }
        catch (e) { if (/encrypt/i.test(e.message)) { f.bytes = await BP.decrypt(f.bytes, ''); f.wasEncrypted = true; } else throw e; }
        await finishPdf(f);
      } catch (e) { f.status = 'error'; f.err = 'Could not open this PDF. Try Repair PDF.'; }
    }
    await afterFilesChanged();
  }
  function kindIcon(k) {
    const P = { audio: 'M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', table: 'M3 4h18v16H3zM3 10h18M3 15h18M9 4v16M15 4v16', md: 'M3 6h18v12H3zM6 15V9l3 3 3-3v6M17 9v6M15 13l2 2 2-2', html: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16', epub: 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h6M8 11h6', text: 'M6 3h9l4 4v14H6zM9 9h6M9 13h6M9 17h4' };
    if (!P[k]) return '';
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -8 36 40"><path d="' + P[k] + '" fill="none" stroke="#5b6b80" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
  }
  async function finishPdf(f) {
    const pd = await BP.pdfjsDoc(f.bytes); f.pages = pd.numPages; f.thumb = await BP.thumb(pd, 0, 120); pd.destroy(); f.status = 'ready';
  }
  async function afterFilesChanged() {
    const t = S.tool;
    const ready = S.files.filter(f => f.status === 'ready');
    if (typeof t.opts === 'function' && ready.length && !S.specFor) {
      try { const sp = await t.opts(ready); S.specFor = ready[0].id; S.o = {}; initOpts(sp); } catch (e) { S.err = e.message; }
    }
    if (t.mode === 'pages') syncPages();
    if (t.mode === 'editor' && ready.length && !E) { await initEditor(ready[0]); if (t.startTool === 'signature' && !E.sig) setTimeout(() => sigDialog('signature'), 50); }
    renderBench();
    if (t.mode === 'pages') loadThumbs();
  }

  /* ---------------- file list ---------------- */
  function renderFileList(w) {
    const t = S.tool;
    w.innerHTML = '<div class="flist" id="fl"></div><div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap" id="addmore"></div>' + (S.err ? '<p class="msg err">' + esc(S.err) + '</p>' : '');
    const fl = $('#fl', w);
    S.files.forEach((f, k) => {
      const r = document.createElement('div'); r.className = 'frow'; r.draggable = !!t.multi && S.files.length > 1;
      r.innerHTML = (f.thumb ? '<img alt="" src="' + f.thumb + '">' : '<span class="ph"></span>') +
        '<div><b>' + esc(f.name) + '</b><small>' + BP.fmtSize(f.bytes.length) + (f.pages ? ' · ' + f.pages + ' page' + (f.pages > 1 ? 's' : '') : '') + (f.status === 'loading' ? ' · reading…' : '') + (f.wasEncrypted ? ' · unlocked' : '') + '</small>' +
        (f.status === 'locked' ? '<div class="pw"><input class="inp" type="password" placeholder="Password for this PDF" aria-label="Password"><button class="btn sm">Unlock</button></div>' : '') +
        (f.status === 'error' ? '<div class="msg err" style="margin-top:6px">' + esc(f.err) + '</div>' : '') + (f.pwErr ? '<div class="msg err" style="margin-top:6px">' + esc(f.pwErr) + '</div>' : '') + '</div>' +
        '<div class="acts">' + (t.multi && S.files.length > 1 ? '<button class="btn icon sm" data-a="up" aria-label="Move up"' + (k ? '' : ' disabled') + '>↑</button><button class="btn icon sm" data-a="down" aria-label="Move down"' + (k < S.files.length - 1 ? '' : ' disabled') + '>↓</button>' : '') + '<button class="btn icon sm" data-a="x" aria-label="Remove file">✕</button></div>';
      r.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'x') { S.files.splice(k, 1); if (S.specFor === f.id) { S.specFor = null; S.o = {}; initOpts(Array.isArray(t.opts) ? t.opts : []); } afterFilesChanged(); return; }
        const j = a === 'up' ? k - 1 : k + 1; [S.files[k], S.files[j]] = [S.files[j], S.files[k]]; renderBench();
      });
      const pw = r.querySelector('.pw');
      if (pw) { const go = async () => { try { f.bytes = await BP.decrypt(f.bytes, pw.querySelector('input').value); f.wasEncrypted = true; f.pwErr = ''; await finishPdf(f); } catch (e) { f.pwErr = e.message; } afterFilesChanged(); }; pw.querySelector('button').onclick = go; pw.querySelector('input').onkeydown = e => { if (e.key === 'Enter') go(); }; }
      if (f.status === 'ready' && S.files.length > 1) { r.style.cursor = 'pointer'; if (pvFile() === f) r.classList.add('pvsel'); r.addEventListener('click', e => { if (e.target.closest('button,input')) return; S.pvFile = f.id; $$('.frow').forEach(x => x.classList.remove('pvsel')); r.classList.add('pvsel'); refreshPreview(); }); }
      r.addEventListener('dragstart', e => { e.dataTransfer.setData('text/x-bp', String(k)); r.classList.add('drag'); });
      r.addEventListener('dragend', () => r.classList.remove('drag'));
      r.addEventListener('dragover', e => e.preventDefault());
      r.addEventListener('drop', e => { const from = e.dataTransfer.getData('text/x-bp'); if (from === '') return; e.preventDefault(); e.stopPropagation(); const [m] = S.files.splice(+from, 1); S.files.splice(k, 0, m); renderBench(); });
      fl.appendChild(r);
    });
    if ((t.multi && (!t.max || S.files.length < t.max)) || !S.files.length) $('#addmore', w).appendChild(dropzone(true));
  }

  /* ---------------- options panel ---------------- */
  function renderSide() {
    const side = $('#side'); if (!side) return;
    const t = S.tool, o = S.o;
    const vis = S.spec.filter(f => !f.show || f.show(o));
    side.innerHTML = (vis.length ? '<h3>Options</h3>' : '') + vis.map(field).join('') + (t.note ? '<p class="msg" style="margin:0">' + esc(t.note) + '</p>' : '') +
      
      '<div id="prog" class="hidden"><div class="prog"><i></i></div><small id="progmsg" style="color:var(--mute)"></small></div>' +
      '<button class="btn main" id="run"' + (canRun() ? '' : ' disabled') + '>' + esc(t.action) + ' ' + arrow() + '</button>' + (hint() ? '<small style="color:var(--mute)">' + esc(hint()) + '</small>' : '');
    bindFields(side);
    $('#run').onclick = run;
  }
  const arrow = () => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  function canRun() {
    const t = S.tool; const ready = S.files.filter(f => f.status === 'ready').length;
    if (S.busy) return false;
    if (t.allowEmpty) return true;
    if (S.files.some(f => f.status === 'loading' || f.status === 'locked')) return false;
    return ready >= (t.min || 1);
  }
  function hint() {
    const t = S.tool;
    if (S.files.some(f => f.status === 'locked')) return 'Unlock the protected PDF first.';
    if (t.min && S.files.length < t.min) return 'Add at least ' + t.min + ' files.';
    return '';
  }
  function field(f) {
    const v = S.o[f.id], id = 'o-' + f.id;
    const hint = f.hint ? '<small>' + esc(f.hint) + '</small>' : '';
    switch (f.type) {
      case 'info': return '<p class="msg" style="margin:0">' + esc(f.text) + '</p>';
      case 'checkbox': return '<label class="check"><input type="checkbox" id="' + id + '" data-o="' + f.id + '"' + (v ? ' checked' : '') + '>' + esc(f.label) + '</label>';
      case 'seg': return '<div class="field"><span class="lab">' + esc(f.label) + '</span><div class="seg" role="group">' + f.options.map(([k, n]) => '<button type="button" data-seg="' + f.id + '" data-v="' + esc(k) + '" aria-pressed="' + (String(v) === k) + '">' + esc(n) + '</button>').join('') + '</div>' + hint + '</div>';
      case 'radio': return '<div class="field"><span class="lab">' + esc(f.label) + '</span>' + f.options.map(([k, n]) => '<label class="check"><input type="radio" name="' + id + '" data-radio="' + f.id + '" value="' + esc(k) + '"' + (v === k ? ' checked' : '') + '>' + esc(n) + '</label>').join('') + '</div>';
      case 'multi': return '<div class="field"><span class="lab">' + esc(f.label) + '</span>' + f.options.map(([k, n]) => '<label class="check"><input type="checkbox" data-multi="' + f.id + '" value="' + esc(k) + '"' + (v.includes(k) ? ' checked' : '') + '>' + esc(n) + '</label>').join('') + '</div>';
      case 'select': return '<div class="field"><label for="' + id + '">' + esc(f.label) + '</label><select class="inp" id="' + id + '" data-o="' + f.id + '">' + f.options.map(([k, n]) => '<option value="' + esc(k) + '"' + (String(v) === String(k) ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' + hint + '</div>';
      case 'textarea': return '<div class="field"><label for="' + id + '">' + esc(f.label) + '</label><textarea class="inp" id="' + id + '" data-o="' + f.id + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(v || '') + '</textarea>' + hint + '</div>';
      case 'range': return '<div class="field"><label for="' + id + '">' + esc(f.label) + ': <span id="' + id + '-v">' + v + '</span></label><input type="range" id="' + id + '" data-o="' + f.id + '" min="' + f.min + '" max="' + f.max + '" value="' + v + '"></div>';
      case 'color': return '<div class="field"><label for="' + id + '">' + esc(f.label) + '</label><input type="color" id="' + id + '" data-o="' + f.id + '" value="' + esc(v) + '"></div>';
      case 'file': {
        const list = v ? (Array.isArray(v) ? v : [v]) : [];
        return '<div class="field"><span class="lab">' + esc(f.label) + '</span><label class="btn sm" style="justify-self:start">Choose file' + (f.multi ? 's' : '') + '<input type="file" hidden data-file="' + f.id + '" accept="' + esc(f.accept || '*/*') + '"' + (f.multi ? ' multiple' : '') + '></label>' + (list.length ? '<small>' + list.map(x => esc(x.name)).join(', ') + '</small>' : '') + '</div>';
      }
      case 'outline': return outlineField(f);
      default: return '<div class="field"><label for="' + id + '">' + esc(f.label) + '</label><input class="inp" id="' + id + '" data-o="' + f.id + '" type="' + (f.type === 'number' ? 'number' : f.type === 'password' ? 'password' : 'text') + '"' + (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') + ' value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(f.placeholder || '') + '"' + (f.type === 'password' ? ' autocomplete="new-password"' : '') + '>' + hint + '</div>';
    }
  }
  function outlineField(f) {
    const rows = S.o[f.id] || [];
    return '<div class="field"><span class="lab">' + esc(f.label) + '</span><small>Level 0 is top level, 1 is nested under the row above, and so on. Pages go from 1 to ' + f.pages + '.</small><div class="scroll"><table class="tbl"><thead><tr><th>Title</th><th style="width:64px">Page</th><th style="width:56px">Level</th><th style="width:40px"></th></tr></thead><tbody>' +
      rows.map((r, i) => '<tr><td><input data-ol="' + i + '" data-k="title" value="' + esc(r.title) + '" aria-label="Title"></td><td><input data-ol="' + i + '" data-k="page" type="number" min="1" max="' + f.pages + '" value="' + r.page + '" aria-label="Page"></td><td><input data-ol="' + i + '" data-k="level" type="number" min="0" max="5" value="' + r.level + '" aria-label="Level"></td><td><button class="btn icon sm" data-oldel="' + i + '" aria-label="Delete">✕</button></td></tr>').join('') +
      '</tbody></table></div><button class="btn sm" id="oladd" style="justify-self:start">+ Add bookmark</button></div>';
  }
  function bindFields(root) {
    const spec = id => S.spec.find(f => f.id === id);
    const rerenderIfDeps = () => { if (S.spec.some(f => f.show)) renderSide(); refreshPreview(); };
    $$('[data-o]', root).forEach(el => {
      const f = spec(el.dataset.o);
      const ev = (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'color') ? 'change' : 'input';
      el.addEventListener(ev, () => {
        S.o[f.id] = el.type === 'checkbox' ? el.checked : el.value;
        if (f.type === 'range') { const s = $('#o-' + f.id + '-v'); if (s) s.textContent = el.value; }
        if (ev === 'change') rerenderIfDeps(); else refreshPreview();
      });
    });
    $$('[data-seg]', root).forEach(b => b.onclick = () => { S.o[b.dataset.seg] = b.dataset.v; renderSide(); refreshPreview(); });
    $$('[data-radio]', root).forEach(el => el.onchange = () => { S.o[el.dataset.radio] = el.value; rerenderIfDeps(); });
    $$('[data-multi]', root).forEach(el => el.onchange = () => { const k = el.dataset.multi; S.o[k] = $$('[data-multi="' + k + '"]', root).filter(x => x.checked).map(x => x.value); });
    $$('[data-file]', root).forEach(el => el.onchange = async () => {
      const f = spec(el.dataset.file); const arr = [];
      for (const x of el.files) arr.push({ name: x.name, mime: x.type, bytes: new Uint8Array(await x.arrayBuffer()) });
      S.o[f.id] = f.multi ? (S.o[f.id] || []).concat(arr) : arr[0]; renderSide(); refreshPreview();
    });
    $$('[data-ol]', root).forEach(el => el.oninput = () => { const r = S.o.rows[+el.dataset.ol]; r[el.dataset.k] = el.dataset.k === 'title' ? el.value : +el.value; });
    $$('[data-oldel]', root).forEach(b => b.onclick = () => { S.o.rows.splice(+b.dataset.oldel, 1); renderSide(); });
    const add = $('#oladd', root); if (add) add.onclick = () => { S.o.rows.push({ title: '', page: 1, level: 0 }); renderSide(); const ins = $$('[data-k="title"]', root); ins[ins.length - 1].focus(); };
  }

  /* live previews */
  let pvTimer = null, pvSeq = 0;
  function refreshPreview() {
    const t = S.tool; if (!t || S.result || S.view !== 'tool') return;
    if (t.preview === 'crop') return previewCrop();
    if (t.live === 'image') { clearTimeout(pvTimer); pvTimer = setTimeout(previewImage, t.ai ? 400 : 120); return; }
    if (t.live === 'crop') return previewImgCrop();
    if (t.mode === 'pages' || t.mode === 'editor' || t.mode === 'compare') return;
    clearTimeout(pvTimer); pvTimer = setTimeout(genericPreview, LIVE[t.id] ? (LIVE[t.id].delay || 350) : 30);
  }

  /* ---- generic previews: the input file, and a live preview of the result ---- */
  // live result previews: run the tool on a small part of the input (first pages / first files)
  const LIVE = {
    watermark: { pdfPages: 1 }, numbers: { pdfPages: 2 }, headfoot: { pdfPages: 2 }, bates: { pdfPages: 2 }, gray: { pdfPages: 1 }, resize: { pdfPages: 1 }, nup: { pdfPages: 4, files: 1 },
    flatten: { pdfPages: 1 }, annots: { pdfPages: 1 }, mix: { pdfPages: 2 }, pdf2img: { pdfPages: 1, files: 1 }, pdf2txt: { pdfPages: 2, files: 1 }, pdf2md: { pdfPages: 3, files: 1 },
    text2pdf: { files: 3, delay: 500 }, img2pdf: { files: 3 }, sheet2pdf: { files: 1 },
    imgcompress: { files: 1 }, imgresize: { files: 1 }, tojpg: { files: 1 }, imgconvert: { files: 4 }, imgrotate: { files: 1 }, upscale: { files: 1, delay: 600 },
    dataconv: { files: 1 }, datamerge: {}, dataclean: { files: 1 }, datasplit: {},
    svgopt: { files: 1 }, svg2png: { files: 1 }, favicon: {},
    md2pdf: { delay: 600 }, html2pdf: { delay: 600 }, epub2pdf: { manual: true }
  };
  const pvFile = () => S.files.find(x => x.id === S.pvFile && x.status === 'ready') || S.files.find(x => x.status === 'ready');
  const fkind = f => f.kind === 'pdf' ? 'pdf' : /^video\//.test(f.mime) || /\.(mp4|mov|m4v|mkv|webm|avi|wmv|flv|3gp|mpg|mpeg|ts|mts|ogv)$/i.test(f.name) ? 'video' : /^audio\//.test(f.mime) || /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|wma|aif|aiff|amr)$/i.test(f.name) ? 'audio'
    : /\.(csv|tsv|json|xlsx|xls|xlsm|ods)$/i.test(f.name) ? 'table' : /\.(md|markdown)$/i.test(f.name) ? 'md' : /\.(x?html?)$/i.test(f.name) ? 'html' : /\.epub$/i.test(f.name) ? 'epub' : /\.(txt|log)$/i.test(f.name) ? 'text' : f.kind === 'image' || /\.svg$/i.test(f.name) ? 'image' : 'other';
  const fileURL = f => f.url || (f.url = URL.createObjectURL(new Blob([f.bytes], { type: f.mime || '' })));
  function pvSection(title, cls) { const d = document.createElement('section'); d.className = 'pv ' + (cls || ''); d.innerHTML = '<h4>' + esc(title) + '</h4><div class="pvb"></div>'; return d; }
  function tableHTML(rows, max) {
    const R = rows.slice(0, max || 20), w = Math.min(30, Math.max(1, ...R.map(r => r.length)));
    const cell = v => esc(v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? '' : String(v)).slice(0, 80);
    return '<div class="pvt"><table>' + R.map((r, i) => '<tr>' + Array.from({ length: w }, (_, c) => (i ? '<td>' : '<th>') + cell(r[c]) + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</table></div>' + (rows.length > R.length ? '<small>First ' + R.length + ' of ' + rows.length + ' rows</small>' : '<small>' + rows.length + ' row' + (rows.length === 1 ? '' : 's') + '</small>');
  }
  const sandbox = html => { const fr = document.createElement('iframe'); fr.className = 'pvdoc'; fr.setAttribute('sandbox', ''); fr.setAttribute('referrerpolicy', 'no-referrer'); fr.srcdoc = '<!doctype html><meta charset="utf-8"><base target="_blank"><style>body{font:15px/1.5 system-ui,sans-serif;margin:16px;color:#10223a}img{max-width:100%}pre{background:#f2f4f7;padding:8px;overflow:auto}table{border-collapse:collapse}td,th{border:1px solid #ccd;padding:3px 6px}</style>' + html; return fr; };
  async function pdfStrip(bytes, n, width, labelFrom) {
    const box = document.createElement('div'); box.className = 'pvpages';
    const pd = await BP.pdfjsDoc(bytes); const N = pd.numPages;
    for (let i = 0; i < Math.min(n, N); i++) { const fig = document.createElement('figure'); fig.innerHTML = '<img alt="Page ' + (i + 1) + '" src="' + await BP.thumb(pd, i, width || 220) + '"><figcaption>Page ' + (i + 1) + '</figcaption>'; box.appendChild(fig); }
    pd.destroy();
    if (N > n) { const m = document.createElement('small'); m.textContent = '+ ' + (N - n) + ' more page' + (N - n > 1 ? 's' : ''); box.appendChild(m); }
    return box;
  }
  async function inputPreview(f, el) {
    const k = fkind(f); const b = el.querySelector('.pvb');
    if (k === 'pdf') { if (!f.strip) f.strip = await pdfStrip(f.bytes, 6, 200); b.appendChild(f.strip.cloneNode(true)); return; }
    if (k === 'image') { b.innerHTML = '<img class="pvimg checker" alt="' + esc(f.name) + '" src="' + fileURL(f) + '">'; return; }
    if (k === 'video') { b.innerHTML = '<video class="pvmedia" controls playsinline preload="metadata" src="' + fileURL(f) + '"></video>'; return; }
    if (k === 'audio') { b.innerHTML = '<audio class="pvmedia" controls preload="metadata" src="' + fileURL(f) + '"></audio>'; return; }
    if (k === 'table') { const t = await DATA.read(f); b.innerHTML = (t.length > 1 ? '<small>' + t.length + ' sheets: ' + t.map(x => esc(x.name)).join(', ') + '. Showing the first.</small>' : '') + tableHTML(t[0].rows, 15); return; }
    if (k === 'md') { await BP.loadScript(EBOOK.LIB.marked); b.appendChild(sandbox(window.marked.parse(new TextDecoder().decode(f.bytes)))); return; }
    if (k === 'html') { b.appendChild(sandbox(new TextDecoder().decode(f.bytes).replace(/<script[\s\S]*?<\/script>/gi, ''))); return; }
    if (k === 'text') { const tx = new TextDecoder().decode(f.bytes.subarray(0, 6000)); b.innerHTML = '<pre class="pvtext">' + esc(tx) + (f.bytes.length > 6000 ? '\n…' : '') + '</pre>'; return; }
    if (k === 'epub') { const info = await EBOOK.epubInfo(f.bytes); b.innerHTML = '<div class="pvepub">' + (info.cover ? '<img alt="Cover" src="' + info.cover + '">' : '') + '<div><b>' + esc(info.title || f.name) + '</b>' + (info.author ? '<small>' + esc(info.author) + '</small>' : '') + '<small>' + info.chapters.length + ' chapters</small><ol>' + info.chapters.slice(0, 12).map(c => '<li>' + esc(c) + '</li>').join('') + (info.chapters.length > 12 ? '<li>…</li>' : '') + '</ol></div></div>'; return; }
    el.remove();
  }
  async function firstPages(f, n) {
    if (f.kind !== 'pdf') return f;
    if (!f.pvPdf || f.pvPdf.n !== n) {
      const src = await BP.PDFDocument.load(f.bytes, { updateMetadata: false, throwOnInvalidObject: false });
      const N = src.getPageCount(); let bytes = f.bytes;
      if (N > n) { const d = await BP.PDFDocument.create(); (await d.copyPages(src, Array.from({ length: n }, (_, i) => i))).forEach(p => d.addPage(p)); bytes = await d.save(); }
      f.pvPdf = { n, bytes, total: N };
    }
    return Object.assign({}, f, { bytes: f.pvPdf.bytes, pages: Math.min(n, f.pvPdf.total) });
  }
  async function renderOutputs(res, cfg) {
    const box = document.createElement('div');
    const outs = res.outputs || []; const o0 = outs[0];
    if (res.message) { const m = document.createElement('p'); m.className = 'pvmsg'; m.textContent = res.message; box.appendChild(m); }
    if (!o0) return box;
    const data = o0.data instanceof Blob ? new Uint8Array(await o0.data.arrayBuffer()) : typeof o0.data === 'string' ? new TextEncoder().encode(o0.data) : o0.data;
    const x = o0.name.split('.').pop().toLowerCase();
    const add = h => { const d = document.createElement('div'); d.innerHTML = h; box.appendChild(d); return d; };
    if (x === 'pdf') box.appendChild(await pdfStrip(data, 3, 440));
    else if (/^(png|jpe?g|webp|gif|svg)$/.test(x)) { const u = URL.createObjectURL(new Blob([data], { type: x === 'svg' ? 'image/svg+xml' : 'image/' + x.replace('jpg', 'jpeg') })); add('<img class="pvimg checker" alt="Result" src="' + u + '">'); }
    else if (/^(xlsx|ods)$/.test(x)) { const t = await DATA.read({ name: o0.name, bytes: data }); add(tableHTML(t[0].rows, 15)); }
    else if (/^(csv|tsv)$/.test(x)) { const t = await DATA.read({ name: o0.name, bytes: data }); add(tableHTML(t[0].rows, 15) + '<details><summary>Show the file text</summary><pre class="pvtext">' + esc(new TextDecoder().decode(data.subarray(0, 4000))) + '</pre></details>'); }
    else if (/^(txt|md|json|html|css|xml|svg)$/.test(x)) add('<pre class="pvtext">' + esc(new TextDecoder().decode(data.subarray(0, 5000))) + (data.length > 5000 ? '\n…' : '') + '</pre>');
    else if (x === 'zip') { const z = await JSZip.loadAsync(data); const names = Object.keys(z.files).filter(n => !z.files[n].dir); const imgs = names.filter(n => /\.(png|ico|svg)$/i.test(n) && !/\.ico$/i.test(n)).slice(0, 8); const d = add('<div class="pvzip"></div><small>' + names.length + ' files: ' + names.map(esc).join(', ') + '</small>').querySelector('.pvzip'); for (const n of imgs) { const b = await z.file(n).async('uint8array'); d.insertAdjacentHTML('beforeend', '<figure><img class="checker" alt="' + esc(n) + '" src="' + URL.createObjectURL(new Blob([b], { type: /svg/.test(n) ? 'image/svg+xml' : 'image/png' })) + '"><figcaption>' + esc(n) + '</figcaption></figure>'); } }
    const size = data.length;
    add('<small>' + esc(o0.name) + ' · ' + BP.fmtSize(size) + (outs.length > 1 ? ' · and ' + (outs.length - 1) + ' more file' + (outs.length > 2 ? 's' : '') : '') + '</small>');
    return box;
  }
  async function livePreview(t, cfg) {
    let files = S.files.filter(f => f.status === 'ready');
    if (cfg.files) files = files.slice(0, cfg.files);
    if (cfg.pdfPages) files = await Promise.all(files.map(f => firstPages(f, cfg.pdfPages)));
    const res = await t.run({ files, o: S.o, spec: S.spec, pages: S.pages, objects: [], content: null, progress: () => { }, preview: true });
    return renderOutputs(res, cfg);
  }
  async function genericPreview() {
    const t = S.tool, w = $('#work'); if (!t || !w || S.result) return;
    const my = ++pvSeq;
    const f = pvFile(); const cfg = LIVE[t.id];
    let box = $('#pvbox');
    if (!box) { box = document.createElement('div'); box.id = 'pvbox'; w.appendChild(box); }
    const key = f ? f.id + ':' + f.bytes.length : 'none';
    if (box.dataset.key !== key) {
      box.dataset.key = key; box.innerHTML = '';
      if (f) { const sec = pvSection(S.files.length > 1 ? 'Preview: ' + f.name : 'Your file', 'pvin'); box.appendChild(sec); try { await inputPreview(f, sec); } catch (e) { sec.querySelector('.pvb').innerHTML = '<small>No preview for this file (' + esc(e.message) + ').</small>'; } if (my !== pvSeq) return; }
      if (f && t.range) setupRange(box, f);
    }
    if (t.range) updateRange();
    if (!cfg) return;
    if (!S.files.some(x => x.status === 'ready') && !t.allowEmpty) return;
    let out = box.querySelector('.pvout');
    if (!out) { out = pvSection(cfg.pdfPages ? 'Preview of the result (first page' + (cfg.pdfPages > 1 ? 's' : '') + ')' : 'Preview of the result', 'pvout'); box.appendChild(out); }
    const b = out.querySelector('.pvb');
    if (cfg.manual && !out.dataset.go) { b.innerHTML = '<button class="btn sm" id="pvgo">Show a preview</button> <small>Lays out the whole book, which can take a few seconds.</small>'; $('#pvgo', b).onclick = () => { out.dataset.go = 1; genericPreview(); }; return; }
    out.classList.add('busy');
    try {
      const node = await livePreview(t, cfg);
      if (my !== pvSeq || !box.isConnected) return;
      b.replaceChildren(node);
    } catch (e) { if (my === pvSeq) b.innerHTML = '<small class="pverr">' + esc(e.message || String(e)) + '</small>'; }
    out.classList.remove('busy');
  }

  /* ---- media range (trim, video to GIF): timeline with handles over the player ---- */
  const fmtT = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1).replace(/\.0$/, ''); };
  const parseT = v => { v = String(v == null ? '' : v).trim().replace(',', '.'); if (!v) return null; const p = v.split(':').map(Number); return p.some(isNaN) ? null : p.reduce((a, x) => a * 60 + x, 0); };
  function setupRange(box, f) {
    const media = box.querySelector('.pvmedia'); if (!media) return;
    const sec = media.closest('.pv');
    sec.querySelector('.pvb').insertAdjacentHTML('beforeend', '<div class="tl" id="tl"><canvas id="tlwave"></canvas><div class="sel" id="tlsel"></div><span class="hd" id="tls" title="Start"></span><span class="hd" id="tle" title="End"></span><span class="ph" id="tlph"></span></div>' +
      '<div class="tlb"><button class="btn sm" data-r="s">Set start here</button><button class="btn sm" data-r="e">Set end here</button><button class="btn sm" data-r="p">▶ Play the selection</button><small id="tlinfo"></small></div>');
    const tl = $('#tl'), R = S.tool.range;
    const dur = () => media.duration && isFinite(media.duration) ? media.duration : 0;
    const setO = (k, v) => { S.o[k] = R.dur && k === R.dur ? String(Math.round(v * 10) / 10) : fmtT(v); const inp = $('[data-o="' + k + '"]'); if (inp) inp.value = S.o[k]; updateRange(); };
    const getS = () => parseT(S.o[R.start]) || 0, getE = () => R.dur ? getS() + (+S.o[R.dur] || 0) : (parseT(S.o[R.end]) == null ? dur() : parseT(S.o[R.end]));
    const setE = v => R.dur ? setO(R.dur, Math.max(0.5, v - getS())) : setO(R.end, v);
    media.addEventListener('loadedmetadata', () => { updateRange(); if (fkind(f) === 'video' && !f.thumb) videoThumb(f, media); });
    media.addEventListener('timeupdate', () => { updateRange(); if (media.dataset.stopAt && media.currentTime >= +media.dataset.stopAt) { media.pause(); delete media.dataset.stopAt; } });
    let drag = null;
    tl.onpointerdown = e => { const r = tl.getBoundingClientRect(); const t0 = (e.clientX - r.left) / r.width * dur(); drag = e.target.id === 'tls' ? 's' : e.target.id === 'tle' ? 'e' : (Math.abs(t0 - getS()) < Math.abs(t0 - getE()) ? 's' : 'e'); tl.setPointerCapture(e.pointerId); move(e); };
    const move = e => { if (!drag || !dur()) return; const r = tl.getBoundingClientRect(); const v = Math.max(0, Math.min(dur(), (e.clientX - r.left) / r.width * dur())); if (drag === 's') setO(R.start, Math.min(v, getE() - 0.1)); else setE(Math.max(v, getS() + 0.1)); media.currentTime = v; };
    tl.onpointermove = move; tl.onpointerup = tl.onpointercancel = () => { drag = null; };
    sec.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = b.dataset.r; if (r === 's') setO(R.start, Math.min(media.currentTime, Math.max(0, getE() - 0.1))); else if (r === 'e') setE(Math.max(media.currentTime, getS() + 0.1)); else { media.currentTime = getS(); media.dataset.stopAt = getE(); media.play(); } });
    if (f.bytes.length < 80e6) waveform(f).then(pk => { const c = $('#tlwave'); if (!c || !pk) return; c.width = pk.length; c.height = 60; const x = c.getContext('2d'); x.fillStyle = 'rgba(16,34,58,.35)'; pk.forEach((v, i) => { const h = Math.max(1, v * 56); x.fillRect(i, 30 - h / 2, 1, h); }); }).catch(() => { });
    setupRange.cur = { media, getS, getE, dur };
  }
  function updateRange() {
    const c = setupRange.cur; if (!c || !c.media.isConnected) return; const d = c.dur(); if (!d) return;
    const s = Math.max(0, Math.min(d, c.getS())), e = Math.max(s, Math.min(d, c.getE()));
    const P = v => (v / d * 100) + '%';
    $('#tlsel').style.left = P(s); $('#tlsel').style.width = ((e - s) / d * 100) + '%'; $('#tls').style.left = P(s); $('#tle').style.left = P(e); $('#tlph').style.left = P(c.media.currentTime);
    $('#tlinfo').textContent = 'Keeping ' + fmtT(s) + ' → ' + fmtT(e) + ' (' + (e - s).toFixed(1) + ' s of ' + fmtT(d) + ')';
  }
  async function waveform(f) {
    if (!f.peaks) {
      const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!AC) return null;
      const ctx = new AC(1, 44100, 44100); const buf = await ctx.decodeAudioData(f.bytes.slice().buffer);
      const ch = buf.getChannelData(0), N = 600, step = Math.max(1, Math.floor(ch.length / N)), pk = []; let mx = 0;
      for (let i = 0; i < N; i++) { let m = 0; for (let j = i * step, e = Math.min(ch.length, j + step); j < e; j += 4) { const v = Math.abs(ch[j]); if (v > m) m = v; } pk.push(m); if (m > mx) mx = m; }
      f.peaks = pk.map(v => v / (mx || 1));
    }
    return f.peaks;
  }
  function videoThumb(f, media) {
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = fileURL(f);
    v.addEventListener('loadeddata', () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); }, { once: true });
    v.addEventListener('seeked', () => { const c = document.createElement('canvas'); const k = 160 / Math.max(v.videoWidth, v.videoHeight, 1); c.width = Math.max(1, v.videoWidth * k); c.height = Math.max(1, v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); f.thumb = c.toDataURL('image/jpeg', .8); const i = S.files.indexOf(f); const row = $$('.frow')[i]; if (row) { const ph = row.querySelector('.ph,img'); if (ph) ph.outerHTML = '<img alt="" src="' + f.thumb + '">'; } }, { once: true });
  }
  async function previewSource() {
    const f = S.files.find(x => x.status === 'ready'); if (!f) return null;
    if (!f.pv) { const im = await IMG.decode(f); const s = Math.min(1, 900 / Math.max(im.width || im.naturalWidth, im.height || im.naturalHeight)); f.pv = s < 1 ? IMG.scaleTo(IMG.draw(im), (im.width || im.naturalWidth) * s, (im.height || im.naturalHeight) * s) : IMG.draw(im); f.full = { w: im.width || im.naturalWidth, h: im.height || im.naturalHeight }; }
    return f;
  }
  function previewBox() {
    const w = $('#work'); if (!w) return null;
    let box = $('#imgprev'); if (!box) { box = document.createElement('div'); box.id = 'imgprev'; box.style.cssText = 'margin-top:16px;display:grid;gap:8px;justify-items:center'; w.appendChild(box); }
    return box;
  }
  async function previewImage() {
    const box = previewBox(); if (!box) return; const my = ++pvSeq;
    const f = await previewSource(); if (!f) return;
    if (!box.querySelector('canvas')) box.innerHTML = '<small style="color:var(--mute)" id="pvmsg">Preview</small>';
    const msg = $('#pvmsg'); if (msg) msg.textContent = S.tool.ai ? 'Analysing the preview…' : 'Preview';
    try {
      const c = await S.tool.render(f.pv, S.o, true, (x, m) => { if (msg && m) msg.textContent = m; });
      if (my !== pvSeq || !$('#imgprev')) return;
      c.style.cssText = 'max-width:100%;max-height:560px;width:auto;height:auto;box-shadow:0 1px 8px rgba(0,0,0,.2);background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px';
      box.innerHTML = ''; box.appendChild(c);
      const cap = document.createElement('small'); cap.style.color = 'var(--mute)'; cap.id = 'pvmsg';
      cap.textContent = 'Preview of ' + f.name + (c.faceCount != null ? ' · ' + c.faceCount + ' face' + (c.faceCount === 1 ? '' : 's') + ' found' : '') + (S.files.length > 1 ? ' · the same settings apply to all ' + S.files.length + ' images' : '');
      box.appendChild(cap);
    } catch (e) { if (my === pvSeq) box.innerHTML = '<p class="msg err">' + esc(e.message) + '</p>'; }
  }
  async function previewImgCrop() {
    const box = previewBox(); if (!box) return;
    const f = await previewSource(); if (!f) return;
    const ratio = S.o.ratio === 'free' ? 0 : +S.o.ratio; const fr = f.full.w / f.full.h;
    if (!S.o.crop || S.o.cropRatio !== S.o.ratio) {
      let w = 0.8, h = 0.8;
      if (ratio) { if (ratio > fr) { w = 0.9; h = w * fr / ratio; } else { h = 0.9; w = h * ratio / fr; } }
      S.o.crop = { x: (1 - w) / 2, y: (1 - h) / 2, w, h }; S.o.cropRatio = S.o.ratio;
    }
    box.innerHTML = '<div id="cropwrap" style="position:relative;display:inline-block;max-width:100%;touch-action:none;user-select:none"><img alt="Image to crop" style="display:block;max-width:100%;max-height:560px" src="' + f.pv.toDataURL('image/jpeg', .85) + '"><div id="cropbox" style="position:absolute;outline:2px solid var(--acc);box-shadow:0 0 0 9999px rgba(16,34,58,.55);cursor:move"><span id="croph" style="position:absolute;right:-9px;bottom:-9px;width:18px;height:18px;border-radius:50%;background:var(--acc);border:2px solid #fff;cursor:nwse-resize"></span></div></div><small id="cropsz" style="color:var(--mute)"></small>';
    box.style.overflow = 'hidden';
    const wrap = $('#cropwrap'), cb = $('#cropbox');
    const show = () => { const r = S.o.crop; cb.style.left = r.x * 100 + '%'; cb.style.top = r.y * 100 + '%'; cb.style.width = r.w * 100 + '%'; cb.style.height = r.h * 100 + '%'; $('#cropsz').textContent = Math.round(r.w * f.full.w) + ' × ' + Math.round(r.h * f.full.h) + ' px'; };
    show();
    let drag = null;
    wrap.onpointerdown = e => { const rc = wrap.getBoundingClientRect(); drag = { mode: e.target.id === 'croph' ? 'size' : e.target.id === 'cropbox' ? 'move' : null, x: e.clientX, y: e.clientY, W: rc.width, H: rc.height, o: Object.assign({}, S.o.crop) }; if (!drag.mode) { drag = null; return; } wrap.setPointerCapture(e.pointerId); e.preventDefault(); };
    wrap.onpointermove = e => {
      if (!drag) return; const dx = (e.clientX - drag.x) / drag.W, dy = (e.clientY - drag.y) / drag.H, r = S.o.crop, o = drag.o;
      if (drag.mode === 'move') { r.x = Math.max(0, Math.min(1 - o.w, o.x + dx)); r.y = Math.max(0, Math.min(1 - o.h, o.y + dy)); }
      else { let w = Math.max(0.03, Math.min(1 - o.x, o.w + dx)), h = Math.max(0.03, Math.min(1 - o.y, o.h + dy)); if (ratio) { h = w * fr / ratio; if (o.y + h > 1) { h = 1 - o.y; w = h * ratio / fr; } } r.w = w; r.h = h; }
      show();
    };
    wrap.onpointerup = wrap.onpointercancel = () => { drag = null; };
  }

  /* crop preview on the first page thumbnail */
  async function previewCrop() {
    const w = $('#work'); if (!w || !S.files[0] || S.files[0].status !== 'ready') return;
    let box = $('#cropprev'); if (!box) { box = document.createElement('div'); box.id = 'cropprev'; box.style.cssText = 'margin-top:16px;display:grid;justify-items:center;gap:6px'; w.appendChild(box); }
    const f = S.files[0];
    if (!f.big) { const pd = await BP.pdfjsDoc(f.bytes); const p = await pd.getPage(1); const v = p.getViewport({ scale: 1 }); f.big = { src: await BP.thumb(pd, 0, 360), w: v.width, h: v.height }; pd.destroy(); }
    const o = S.o, sc = 360 / f.big.w;
    const m = k => o.mode === 'manual' ? BP.mm(+o[k] || 0) * sc : 0;
    box.innerHTML = '<div style="position:relative;width:360px;max-width:100%"><img src="' + f.big.src + '" style="width:100%;display:block;box-shadow:0 1px 6px rgba(0,0,0,.2)" alt="Page 1 preview"><div style="position:absolute;left:' + m('left') + 'px;top:' + m('top') + 'px;right:' + m('right') + 'px;bottom:' + m('bottom') + 'px;outline:2px dashed var(--acc);box-shadow:0 0 0 999px rgba(16,34,58,.35)"></div></div><small style="color:var(--mute)">' + (o.mode === 'manual' ? 'Page 1 preview. The dark area is removed.' : 'White borders will be detected on each page.') + '</small>';
    box.style.overflow = 'hidden';
  }

  /* ---------------- pages mode ---------------- */
  function syncPages() {
    const ready = S.files.map((f, k) => ({ f, k })).filter(x => x.f.status === 'ready');
    const have = new Set(S.pages.map(p => p.f));
    for (const { f, k } of ready) if (!have.has(k)) for (let i = 0; i < f.pages; i++) S.pages.push({ f: k, i, rot: 0, uid: ++seq });
  }
  async function loadThumbs() {
    const todo = S.pages.filter(p => !p.blank && !S.thumbs[S.files[p.f].id + ':' + p.i]);
    const byF = {}; todo.forEach(p => (byF[p.f] = byF[p.f] || []).push(p));
    for (const f in byF) {
      const file = S.files[f]; const pd = await BP.pdfjsDoc(file.bytes);
      for (const p of byF[f]) {
        const key = file.id + ':' + p.i; if (S.thumbs[key]) continue;
        S.thumbs[key] = await BP.thumb(pd, p.i, 200);
        $$('[data-key="' + key + '"]').forEach(img => img.src = S.thumbs[key]);
        if (S.view !== 'tool') break;
      }
      pd.destroy();
    }
  }
  function renderPages(w) {
    const t = S.tool;
    const bar = [];
    if (t.pageClick === 'del') bar.push('<span>Click the pages to remove.</span>', '<span class="sp"></span>', '<button class="btn sm" data-pb="clear">Clear</button>');
    if (t.pageClick === 'sel' && !t.pageTools) bar.push('<span>Click the pages to keep.</span>', '<span class="sp"></span>', '<button class="btn sm" data-pb="all">Select all</button>', '<button class="btn sm" data-pb="odd">Odd</button>', '<button class="btn sm" data-pb="even">Even</button>', '<button class="btn sm" data-pb="clear">Clear</button>');
    if (t.rotateBar) bar.push('<span>Click a page to turn it 90°.</span>', '<span class="sp"></span>', '<button class="btn sm" data-pb="rl">↺ Rotate all left</button>', '<button class="btn sm" data-pb="rr">↻ Rotate all right</button>', '<button class="btn sm" data-pb="reset">Reset</button>');
    if (t.pageTools) bar.push('<span>Drag to reorder. Select pages to act on several at once.</span>', '<span class="sp"></span>', '<button class="btn sm" data-pb="blank">+ Blank page</button>', '<button class="btn sm" data-pb="rev">Reverse</button>', '<button class="btn sm" data-pb="rsel">↻ Selected</button>', '<button class="btn sm" data-pb="dsel">Delete selected</button>');
    const live = S.pages.filter(p => !p.del).length;
    w.innerHTML = '<div class="pagebar">' + bar.join('') + '</div><div class="pages" id="pages"></div><div style="margin-top:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap" id="pfoot"><small style="color:var(--mute)">' + S.pages.length + ' pages' + (t.pageClick === 'del' ? ' · ' + (S.pages.length - live) + ' to remove' : '') + (t.pageClick === 'sel' && !t.pageTools ? ' · ' + S.pages.filter(p => p.sel).length + ' selected' : '') + '</small></div>' + (S.err ? '<p class="msg err">' + esc(S.err) + '</p>' : '');
    if (t.multi) $('#pfoot').prepend(dropzone(true));
    const grid = $('#pages');
    S.files.forEach(f => { if (f.status === 'locked' || f.status === 'error') { const m = document.createElement('div'); renderFileList(m); grid.before(m); } });
    S.pages.forEach((p, k) => {
      const d = document.createElement('div');
      d.className = 'pg' + (p.sel ? ' sel' : '') + (p.del ? ' del' : '') + (p.blank ? ' blank' : '');
      d.tabIndex = 0; d.draggable = !!t.pageTools;
      const key = p.blank ? '' : S.files[p.f].id + ':' + p.i;
      d.innerHTML = '<div class="im">' + (p.blank ? '<span style="color:#888;font-size:13px">Blank</span>' : '<img data-key="' + key + '" alt="Page ' + (p.i + 1) + '" src="' + (S.thumbs[key] || 'data:image/gif;base64,R0lGODlhAQABAAAAACw=') + '" style="transform:rotate(' + (p.rot || 0) + 'deg)">') + '</div>' +
        '<span class="n">' + (k + 1) + (S.files.length > 1 && !p.blank ? ' · ' + esc(BP.baseName(S.files[p.f].name)).slice(0, 14) : '') + '</span>' +
        (t.pageTools ? '<div class="tools"><button data-pt="left" aria-label="Move left">‹</button><button data-pt="right" aria-label="Move right">›</button><button data-pt="rot" aria-label="Rotate">↻</button><button data-pt="dup" aria-label="Duplicate">⧉</button><button data-pt="del" aria-label="Delete">✕</button></div>' : '');
      d.onclick = e => {
        if (e.target.closest('[data-pt]')) return;
        if (t.pageClick === 'del') p.del = !p.del;
        else if (t.pageClick === 'rotate') p.rot = ((p.rot || 0) + 90) % 360;
        else p.sel = !p.sel;
        renderPages(w);
      };
      d.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); d.click(); } };
      $$('[data-pt]', d).forEach(b => b.onclick = () => {
        const a = b.dataset.pt;
        if (a === 'rot') p.rot = ((p.rot || 0) + 90) % 360;
        if (a === 'del') S.pages.splice(k, 1);
        if (a === 'dup') S.pages.splice(k + 1, 0, Object.assign({}, p, { uid: ++seq, sel: false }));
        if (a === 'left' && k > 0) [S.pages[k - 1], S.pages[k]] = [S.pages[k], S.pages[k - 1]];
        if (a === 'right' && k < S.pages.length - 1) [S.pages[k + 1], S.pages[k]] = [S.pages[k], S.pages[k + 1]];
        renderPages(w);
      });
      d.addEventListener('dragstart', e => { e.dataTransfer.setData('text/x-bpp', String(k)); d.classList.add('drag'); });
      d.addEventListener('dragend', () => d.classList.remove('drag'));
      d.addEventListener('dragover', e => e.preventDefault());
      d.addEventListener('drop', e => { const from = e.dataTransfer.getData('text/x-bpp'); if (from === '') return; e.preventDefault(); e.stopPropagation(); const [m] = S.pages.splice(+from, 1); S.pages.splice(k, 0, m); renderPages(w); });
      grid.appendChild(d);
    });
    $$('[data-pb]', w).forEach(b => b.onclick = () => {
      const a = b.dataset.pb;
      if (a === 'clear') S.pages.forEach(p => { p.sel = false; p.del = false; });
      if (a === 'all') S.pages.forEach(p => p.sel = true);
      if (a === 'odd') S.pages.forEach((p, i) => p.sel = i % 2 === 0);
      if (a === 'even') S.pages.forEach((p, i) => p.sel = i % 2 === 1);
      if (a === 'rl' || a === 'rr') S.pages.forEach(p => p.rot = (((p.rot || 0) + (a === 'rr' ? 90 : 270)) % 360));
      if (a === 'reset') S.pages.forEach(p => p.rot = 0);
      if (a === 'rev') S.pages.reverse();
      if (a === 'rsel') S.pages.forEach(p => { if (p.sel) p.rot = ((p.rot || 0) + 90) % 360; });
      if (a === 'dsel') S.pages = S.pages.filter(p => !p.sel);
      if (a === 'blank') { const ref = S.pages.find(p => !p.blank); let size = [595.28, 841.89]; S.pages.push({ blank: size, uid: ++seq, rot: 0 }); }
      renderPages(w);
    });
    renderSide();
  }

  /* ---------------- run ---------------- */
  async function run() {
    const t = S.tool; if (!canRun()) return;
    S.busy = true; S.err = '';
    const btn = $('#run'); if (btn) { btn.disabled = true; btn.innerHTML = 'Working…'; }
    const pr = $('#prog'); if (pr) pr.classList.remove('hidden');
    const progress = (x, msg) => { const i = $('#prog i'); if (i) i.style.width = Math.round(Math.max(0, Math.min(1, x)) * 100) + '%'; if (msg != null) { const m = $('#progmsg'); if (m) m.textContent = msg; } };
    try {
      await BP.sleep(30);
      const ctx = { files: S.files.filter(f => f.status === 'ready'), o: S.o, spec: S.spec, pages: S.pages, objects: E ? E.objects : [], content: E && E.pe ? { pe: E.pe, changes: E.content } : null, progress };
      const res = await t.run(ctx);
      progress(1);
      S.result = res;
    } catch (e) { console.error(e); S.err = e.message || String(e); }
    S.busy = false;
    renderBench();
    if (S.result) window.scrollTo({ top: 0 });
  }

  /* ---------------- result ---------------- */
  function resultView() {
    const r = S.result, t = S.tool;
    const outs = r.outputs.map(o => ({ name: o.name, data: o.data, size: o.data instanceof Blob ? o.data.size : (typeof o.data === 'string' ? new Blob([o.data]).size : o.data.length) }));
    const d = document.createElement('div'); d.className = 'result';
    const many = outs.length > 1;
    d.innerHTML = '<h2>' + (many ? outs.length + ' files are ready' : 'Your file is ready') + '</h2>' +
      (r.message ? '<p style="margin:0;white-space:pre-line;max-width:40em">' + esc(r.message) + '</p>' : '') +
      '<div class="next"><button class="btn main" id="dlall">' + (many ? 'Download all (.zip)' : 'Download ' + esc(outs[0].name.split('.').pop().toUpperCase())) + '</button></div><p id="dlmsg" style="margin:0;color:var(--mute);font-size:14px"></p>' +
      '<div class="outs">' + outs.map((o, i) => '<div><span>' + esc(o.name) + '</span><span style="display:flex;gap:8px;align-items:center"><small>' + BP.fmtSize(o.size) + '</small>' + (many ? '<button class="btn sm" data-dl="' + i + '">Download</button>' : '') + '</span></div>').join('') + '</div>' +
      (/\.(mp4|webm|mov)$/i.test(outs[0].name) ? '<video controls playsinline id="resmedia" style="max-width:min(100%,640px);max-height:360px;background:#000;border-radius:8px"></video>' : /\.(mp3|m4a|ogg|opus|wav|flac)$/i.test(outs[0].name) ? '<audio controls id="resmedia" style="width:min(100%,480px)"></audio>' : '') +
      (/\.(png|jpe?g|webp|gif)$/i.test(outs[0].name) ? '<img alt="Result preview" id="resimg" style="max-width:min(100%,560px);max-height:360px;box-shadow:0 1px 8px rgba(0,0,0,.2);background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px">' : '') +
      (r.preview && r.preview.text ? '<div class="preview"><b>Preview</b><pre>' + esc(r.preview.text) + '</pre><button class="btn sm" id="copy">Copy text</button></div>' : '') +
      '<div class="next"><button class="btn" id="again">Start over</button>' + (outs.some(o => /\.pdf$/i.test(o.name)) ? '<label class="field" style="grid-auto-flow:column;align-items:center;gap:8px"><span class="lab">Continue with</span><select class="inp" id="chain" style="width:auto"><option value="">Choose a tool…</option>' + TOOLS.list.filter(x => x.accept === '.pdf' && x.id !== t.id).map(x => '<option value="' + x.id + '">' + esc(x.name) + '</option>').join('') + '</select></label>' : '') + '<button class="btn" id="home">All tools</button></div>';
    const say = m => { $('#dlmsg', d).textContent = m || ''; };
    const rm = $('#resmedia', d); if (rm) { const o0 = outs[0], x = o0.name.split('.').pop().toLowerCase(); rm.src = URL.createObjectURL(o0.data instanceof Blob ? o0.data : new Blob([o0.data], { type: ({ mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac' })[x] })); }
    const ri = $('#resimg', d); if (ri) { const o0 = outs[0]; ri.src = URL.createObjectURL(o0.data instanceof Blob ? o0.data : new Blob([o0.data], { type: /png/.test(o0.name) ? 'image/png' : /gif/.test(o0.name) ? 'image/gif' : /webp/.test(o0.name) ? 'image/webp' : 'image/jpeg' })); }
    const save = async (name, data) => { const res = await BP.download(name, data); say(res.ok ? 'Saved ' + name + '.' : res.msg); };
    $('#dlall', d).onclick = async () => { if (!many) return save(outs[0].name, outs[0].data); say('Zipping…'); const z = await BP.zip(outs, r.zipName || (BP.baseName(S.files[0] ? S.files[0].name : 'bagapdf') + '-' + t.id + '.zip')); save(z.name, z.data); };
    $$('[data-dl]', d).forEach(b => b.onclick = () => save(outs[+b.dataset.dl].name, outs[+b.dataset.dl].data));
    $('#again', d).onclick = () => { const id = t.id; S.tool = null; openTool(id); };
    $('#home', d).onclick = () => { location.hash = ''; };
    const ch = $('#chain', d); if (ch) ch.onchange = async () => {
      if (!ch.value) return;
      S.pre = []; for (const o of outs.filter(o => /\.pdf$/i.test(o.name))) S.pre.push({ id: ++seq, name: o.name, mime: 'application/pdf', bytes: o.data instanceof Blob ? new Uint8Array(await o.data.arrayBuffer()) : o.data, status: 'loading' });
      S.tool = null; location.hash = ch.value;
    };
    const cp = $('#copy', d); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(r.preview.text); cp.textContent = 'Copied'; } catch (e) { cp.textContent = 'Copy not allowed here'; } };
    return d;
  }

  /* ================= editor (Edit / Sign / Redact) ================= */
  let E = null;
  const TOOL_LABEL = { content: 'Edit content', select: 'Select', text: 'Text', image: 'Image', rect: 'Rectangle', ellipse: 'Ellipse', line: 'Line', arrow: 'Arrow', pen: 'Draw', highlight: 'Highlight', whiteout: 'White-out', signature: 'Signature', initials: 'Initials', date: 'Date', redact: 'Redact area' };
  const CSSFONT = { 'Helvetica': 'Helvetica,Arial,sans-serif', 'Times': '"Times New Roman",Times,serif', 'Courier': '"Courier New",Courier,monospace' };
  async function initEditor(f) {
    const pd = await BP.pdfjsDoc(f.bytes);
    const vps = []; for (let i = 0; i < pd.numPages; i++) vps.push((await pd.getPage(i + 1)).getViewport({ scale: 1 }));
    let saved = {}; try { saved = JSON.parse(localStorage.getItem('bagapdf-sig') || '{}'); } catch (e) { }
    E = { pd, vps, page: 0, objects: [], content: {}, items: {}, pe: null, csel: null, hover: null, cwarn: '', tool: S.tool.startTool || 'select', sel: null, undo: [], props: { color: S.tool.id === 'sign' ? '#1a3a8a' : '#10223a', size: 14, font: 'Helvetica', stroke: 2, opacity: 1, fill: false }, sig: saved.sig || null, initials: saved.initials || null, thumbs: [] };
    if (S.tool.editorTools.includes('content')) { try { E.pe = await PE.open(f.bytes); } catch (e) { E.peErr = e.message; if (E.tool === 'content') E.tool = 'select'; } }
  }
  const snap = () => { E.undo.push(JSON.stringify({ o: E.objects, c: E.content })); if (E.undo.length > 80) E.undo.shift(); };
  function renderEditor(w) {
    if (!E) { w.innerHTML = S.files.some(f => f.status === 'locked') ? '' : '<p class="msg">Opening…</p>'; if (S.files.some(f => f.status === 'locked' || f.status === 'error')) renderFileList(w); return; }
    const t = S.tool;
    const tools = t.editorTools;
    const sel = E.objects.find(o => o.id === E.sel);
    const kind = sel ? sel.type : E.tool;
    const showText = ['text', 'date'].includes(kind);
    const showStroke = ['rect', 'ellipse', 'line', 'arrow', 'pen'].includes(kind);
    const showColor = !['image', 'signature', 'initials', 'redact', 'select', 'content'].includes(kind) || (sel && ['text'].includes(sel.type));
    w.innerHTML = '<div class="ed"><div class="edbar" role="toolbar" aria-label="Editing tools">' +
      tools.filter(k => k !== 'content' || E.pe).map(k => '<button class="tb" data-tool="' + k + '" aria-pressed="' + (E.tool === k) + '">' + esc(TOOL_LABEL[k]) + '</button>').join('') +
      '<span class="sep"></span>' + (E.tool === 'content' ? '<span id="cbar" style="display:contents"></span>' : '') +
      (showColor ? '<label class="tb" title="Colour">Colour <input type="color" id="pc" value="' + (sel && sel.color || E.props.color) + '" style="width:34px;height:28px;padding:0;border:0;background:none"></label>' : '') +
      (showText ? '<select class="inp" id="pf" style="width:auto;min-height:36px;font-size:14px">' + Object.keys(BP.FONTS).map(k => '<option' + ((sel ? sel.font : E.props.font) === k ? ' selected' : '') + '>' + k + '</option>').join('') + '</select><input class="inp" id="ps" type="number" min="4" max="200" value="' + (sel && sel.size || E.props.size) + '" style="width:70px;min-height:36px;font-size:14px" aria-label="Font size">' : '') +
      (showStroke ? '<label class="tb">Width <input id="pw" type="range" min="1" max="12" value="' + (sel && sel.stroke || E.props.stroke) + '" style="width:80px"></label>' : '') +
      (['rect', 'ellipse'].includes(kind) ? '<label class="tb"><input type="checkbox" id="pfill"' + ((sel ? sel.fill : E.props.fill) ? ' checked' : '') + '> Fill</label>' : '') +
      '<span class="sep"></span><button class="tb" id="undo"' + (E.undo.length ? '' : ' disabled') + '>Undo</button><button class="tb" id="delo"' + (sel || (E.tool === 'content' && E.csel) ? '' : ' disabled') + '>Delete</button>' +
      ((t.id === 'sign') ? '<button class="tb" id="newsig">New signature</button>' : '') +
      '</div>' +
      (t.findRedact ? '<div class="edbar" style="position:static"><select class="inp" id="fk" style="width:auto;min-height:36px;font-size:14px"><option value="text">Find text</option><option value="email">Email addresses</option><option value="phone">Phone numbers</option><option value="digits">Long numbers (IDs, accounts)</option></select><input class="inp" id="fq" placeholder="Word or phrase" style="flex:1;min-width:140px;min-height:36px;font-size:15px"><button class="btn sm" id="fgo">Mark all matches</button><button class="btn sm" id="fpage">Redact whole page</button><small id="fmsg" style="color:var(--mute)"></small></div>' : '') +
      '<div class="pnav"><button class="btn sm" id="pprev" aria-label="Previous page">‹ Prev</button><span>Page ' + (E.page + 1) + ' of ' + E.vps.length + '</span><button class="btn sm" id="pnext" aria-label="Next page">Next ›</button></div>' +
      '<div id="stagewrap" style="overflow:auto;padding:8px 2px"><div class="stage" id="stage"><canvas id="pcan"></canvas><div class="layer" id="layer"></div></div></div>' +
      (E.vps.length > 1 ? '<div class="thumbs" id="ethumbs"></div>' : '') +
      '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between">' + (t.note ? '<small style="color:var(--mute);max-width:44em">' + esc(t.note) + '</small>' : '<span></span>') +
      '<div style="display:grid;gap:6px;min-width:260px"><div id="prog" class="hidden"><div class="prog"><i></i></div><small id="progmsg" style="color:var(--mute)"></small></div><button class="btn main" id="run">' + esc(t.action) + ' ' + arrow() + '</button></div></div>' +
      (S.err ? '<p class="msg err">' + esc(S.err) + '</p>' : '') + '<p style="margin:0;color:var(--mute);font-size:14px" id="ehint">' + editorHint() + '</p></div>';
    $('#run').onclick = run;
    $$('[data-tool]', w).forEach(b => b.onclick = () => { E.tool = b.dataset.tool; E.sel = null; E.csel = null; if ((E.tool === 'signature' && !E.sig) || (E.tool === 'initials' && !E.initials)) sigDialog(E.tool); if (E.tool === 'image') pickImage(); renderEditor(w); });
    const pc = $('#pc'); if (pc) pc.oninput = () => { E.props.color = pc.value; if (sel) { snap(); sel.color = pc.value; drawObjects(); } };
    const pf = $('#pf'); if (pf) pf.onchange = () => { E.props.font = pf.value; if (sel) { snap(); sel.font = pf.value; fitText(sel); drawObjects(); } };
    const ps = $('#ps'); if (ps) ps.oninput = () => { const v = Math.max(4, +ps.value || 14); E.props.size = v; if (sel) { sel.size = v; fitText(sel); drawObjects(); } };
    const pw = $('#pw'); if (pw) pw.oninput = () => { E.props.stroke = +pw.value; if (sel) { sel.stroke = +pw.value; drawObjects(); } };
    const pfl = $('#pfill'); if (pfl) pfl.onchange = () => { E.props.fill = pfl.checked; if (sel) { snap(); sel.fill = pfl.checked; drawObjects(); } };
    $('#undo').onclick = () => { if (!E.undo.length) return; const u = JSON.parse(E.undo.pop()), before = JSON.stringify(E.content); E.objects = u.o; E.content = u.c || {}; E.sel = null; E.csel = null; renderEditor(w); if (JSON.stringify(E.content) !== before) refreshContent(); };
    $('#delo').onclick = () => delSel();
    const ns = $('#newsig'); if (ns) ns.onclick = () => sigDialog('signature');
    $('#pprev').onclick = () => { if (E.page > 0) { E.page--; E.sel = null; E.csel = null; renderEditor(w); } };
    $('#pnext').onclick = () => { if (E.page < E.vps.length - 1) { E.page++; E.sel = null; E.csel = null; renderEditor(w); } };
    updateCBar();
    if (t.findRedact) { $('#fgo').onclick = findRedact; $('#fq').onkeydown = e => { if (e.key === 'Enter') findRedact(); }; $('#fpage').onclick = () => { snap(); const v = E.vps[E.page]; E.objects.push({ id: ++seq, page: E.page, type: 'redact', x: 0, y: 0, w: v.width, h: v.height }); drawObjects(); }; }
    drawPage();
    drawThumbs();
  }
  function editorHint() {
    const k = E.tool;
    if (k === 'content') return E.cbusy ? 'Updating the page…' : E.cwarn ? esc(E.cwarn) : 'Click any text, image or line on the page to select it. Drag to move it, drag the dot to resize. Double-click text to change it.';
    return ({ select: 'Click an item to select it, drag to move, drag the orange dot to resize. Delete removes it.', text: 'Click on the page where the text should go, then type.', rect: 'Drag on the page to draw.', ellipse: 'Drag on the page to draw.', line: 'Drag to draw a line.', arrow: 'Drag to draw an arrow.', pen: 'Draw freely with the mouse or your finger.', highlight: 'Drag over the text to highlight it.', whiteout: 'Drag over content to hide it under a white box.', signature: 'Click where your signature should go.', initials: 'Click where your initials should go.', date: 'Click to stamp today’s date.', image: 'Choose an image, then drag it into place.', redact: 'Drag over anything that must disappear.' })[k] || '';
  }
  async function drawThumbs() {
    const box = $('#ethumbs'); if (!box) return;
    box.innerHTML = E.vps.map((v, i) => '<button data-p="' + i + '" aria-current="' + (i === E.page) + '" aria-label="Page ' + (i + 1) + '"><img alt="" src="' + (E.thumbs[i] || 'data:image/gif;base64,R0lGODlhAQABAAAAACw=') + '"></button>').join('');
    $$('[data-p]', box).forEach(b => b.onclick = () => { E.page = +b.dataset.p; E.sel = null; E.csel = null; renderEditor($('#work')); });
    for (let i = 0; i < E.vps.length && i < 400; i++) { if (!E.thumbs[i]) { E.thumbs[i] = await BP.thumb(E.pd, i, 70); const im = box.querySelector('[data-p="' + i + '"] img'); if (im) im.src = E.thumbs[i]; else return; } }
  }
  async function drawPage() {
    const stage = $('#stage'), wrap = $('#stagewrap'); if (!stage) return;
    const v = E.vps[E.page];
    const avail = Math.min(wrap.clientWidth - 6, 960);
    E.scale = Math.max(0.3, avail / v.width);
    stage.style.width = v.width * E.scale + 'px'; stage.style.height = v.height * E.scale + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pageNo = E.page;
    drawObjects(); bindStage();
    if (E.pe && !E.items[pageNo]) PE.items(E.pe, pageNo).then(it => { E.items[pageNo] = it; if (pageNo === E.page) drawObjects(); }).catch(e => { E.items[pageNo] = []; E.cwarn = 'Could not read this page’s content: ' + e.message; const h = $('#ehint'); if (h) h.innerHTML = editorHint(); });
    const r = await BP.renderPage(E.pd, pageNo, E.scale * dpr, { annotations: true });
    if (pageNo !== E.page) return;
    const c = $('#pcan'); if (!c) return;
    c.width = r.canvas.width; c.height = r.canvas.height; c.getContext('2d').drawImage(r.canvas, 0, 0);
  }
  function objHTML(o) {
    const s = E.scale;
    if (o.type === 'text') return '<div class="tx" contenteditable="' + (o.id === E.sel) + '" spellcheck="false" style="font:' + (/Bold/.test(o.font) ? '700 ' : '400 ') + (o.size * s) + 'px ' + CSSFONT[o.font.split(' ')[0]] + ';color:' + o.color + '">' + esc(o.text) + '</div>';
    if (o.type === 'image' || o.type === 'signature') return '<img alt="" src="' + o.src + '">';
    const W = o.w * s, H = o.h * s, sw = (o.stroke || 2) * s, col = o.color;
    if (o.type === 'rect') return '<svg viewBox="0 0 ' + W + ' ' + H + '"><rect x="' + sw / 2 + '" y="' + sw / 2 + '" width="' + Math.max(0, W - sw) + '" height="' + Math.max(0, H - sw) + '" fill="' + (o.fill ? col : 'none') + '" stroke="' + col + '" stroke-width="' + sw + '"/></svg>';
    if (o.type === 'ellipse') return '<svg viewBox="0 0 ' + W + ' ' + H + '"><ellipse cx="' + W / 2 + '" cy="' + H / 2 + '" rx="' + Math.max(0, W / 2 - sw / 2) + '" ry="' + Math.max(0, H / 2 - sw / 2) + '" fill="' + (o.fill ? col : 'none') + '" stroke="' + col + '" stroke-width="' + sw + '"/></svg>';
    if (o.type === 'whiteout') return '<div style="width:100%;height:100%;background:' + (o.color || '#fff') + ';outline:1px dashed #bbb"></div>';
    if (o.type === 'highlight') return '<div style="width:100%;height:100%;background:' + (o.color || '#ffe600') + ';opacity:.4;mix-blend-mode:multiply"></div>';
    if (o.type === 'redact') return '<div style="width:100%;height:100%;background:#000;opacity:.85"></div>';
    if (o.type === 'line' || o.type === 'pen') {
      const pts = o.type === 'line' ? [[o.x1, o.y1], [o.x2, o.y2]] : o.points;
      const d = pts.map((p, i) => (i ? 'L' : 'M') + ((p[0] - o.x) * s).toFixed(1) + ' ' + ((p[1] - o.y) * s).toFixed(1)).join(' ');
      let head = '';
      if (o.arrow) { const a = Math.atan2(o.y2 - o.y1, o.x2 - o.x1), L = (6 + (o.stroke || 2) * 3) * s, x = (o.x2 - o.x) * s, y = (o.y2 - o.y) * s; head = '<path d="M' + (x - L * Math.cos(a - .45)) + ' ' + (y - L * Math.sin(a - .45)) + ' L' + x + ' ' + y + ' L' + (x - L * Math.cos(a + .45)) + ' ' + (y - L * Math.sin(a + .45)) + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
      return '<svg><path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"/>' + head + '</svg>';
    }
    return '';
  }
  function bboxLine(o) {
    const pts = o.type === 'line' ? [[o.x1, o.y1], [o.x2, o.y2]] : o.points;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const pad = (o.stroke || 2);
    o.x = Math.min(...xs) - pad; o.y = Math.min(...ys) - pad; o.w = Math.max(...xs) - o.x + pad; o.h = Math.max(...ys) - o.y + pad;
  }
  function drawObjects() {
    const layer = $('#layer'); if (!layer) return;
    const s = E.scale;
    layer.innerHTML = '';
    if (E.tool === 'content' && E.items[E.page]) {
      for (const it of E.items[E.page]) {
        const ch = cch(it.id, true); if (ch && ch.del) continue;
        const b = itemBox(it), d = document.createElement('div');
        d.className = 'citem ' + it.kind + (it.id === E.csel ? ' sel' : '') + (it.id === E.hover ? ' hov' : '');
        d.dataset.cid = it.id;
        d.style.cssText = 'left:' + b.x * s + 'px;top:' + b.y * s + 'px;width:' + b.w * s + 'px;height:' + b.h * s + 'px';
        if (it.id === E.csel) d.innerHTML = it.kind === 'text' ? (it.editable ? '<span class="ch w" title="Drag to change the width"></span>' : '') : '<span class="ch"></span>';
        layer.appendChild(d);
      }
    }
    for (const o of E.objects.filter(o => o.page === E.page)) {
      const d = document.createElement('div'); d.className = 'obj' + (o.id === E.sel ? ' sel' : ''); d.dataset.id = o.id;
      d.style.cssText = 'left:' + o.x * s + 'px;top:' + o.y * s + 'px;width:' + o.w * s + 'px;height:' + o.h * s + 'px;opacity:' + (o.type === 'highlight' || o.type === 'redact' ? 1 : (o.opacity == null ? 1 : o.opacity));
      d.innerHTML = objHTML(o) + (o.id === E.sel && o.type !== 'text' && o.type !== 'line' ? '<span class="h"></span>' : '') + (o.id === E.sel && o.type === 'text' ? '<span class="h"></span>' : '');
      layer.appendChild(d);
      const tx = d.querySelector('.tx');
      if (tx) {
        tx.addEventListener('input', () => { o.text = tx.innerText.replace(/\n$/, ''); fitText(o, tx); d.style.width = o.w * s + 'px'; d.style.height = o.h * s + 'px'; });
        tx.addEventListener('focus', () => snap(), { once: true });
      }
    }
  }
  function fitText(o, el) {
    const lines = String(o.text || ' ').split('\n');
    const c = fitText.c || (fitText.c = document.createElement('canvas').getContext('2d'));
    c.font = (/Bold/.test(o.font) ? '700 ' : '400 ') + o.size + 'px ' + CSSFONT[o.font.split(' ')[0]];
    o.w = Math.max(20, ...lines.map(l => c.measureText(l || ' ').width)) + 4; o.h = lines.length * o.size * 1.2 + 2;
  }
  function delSel() {
    if (E.tool === 'content' && E.csel && !E.sel) { snap(); cch(E.csel).del = true; E.csel = null; commitContent(); return; }
    if (!E.sel) return; snap(); E.objects = E.objects.filter(o => o.id !== E.sel); E.sel = null; renderEditor($('#work')); }
  document.addEventListener('keydown', e => {
    if (!E || S.view !== 'tool' || !$('#stage')) return;
    const editing = document.activeElement && (document.activeElement.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
    if ((e.key === 'Delete' || e.key === 'Backspace') && !editing && E.sel) { e.preventDefault(); delSel(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !editing) { e.preventDefault(); $('#undo').click(); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !editing && !E.sel && E.csel && E.tool === 'content') { e.preventDefault(); delSel(); }
    if (e.key === 'Escape' && !editing) { E.sel = null; E.csel = null; renderEditor($('#work')); }
  });
  function bindStage() {
    const layer = $('#layer'); if (!layer || layer.dataset.bound) return; layer.dataset.bound = 1;
    let act = null;
    const pt = e => { const r = layer.getBoundingClientRect(); return [(e.clientX - r.left) / E.scale, (e.clientY - r.top) / E.scale]; };
    layer.addEventListener('dblclick', e => { if (E.tool !== 'content' || e.target.closest('.obj,.ced')) return; const [x, y] = pt(e); const it = hitItem(x, y); if (it && it.kind === 'text') openTextEditor(it); });
    layer.addEventListener('pointerdown', e => {
      if (e.target.closest('.ced')) return;
      const [x, y] = pt(e);
      const objEl = e.target.closest('.obj');
      if (objEl) {
        const o = E.objects.find(q => q.id === +objEl.dataset.id);
        if (e.target.classList.contains('tx') && o.id === E.sel) return; // typing
        e.preventDefault();
        const wasSel = E.sel === o.id;
        E.sel = o.id;
        if (!wasSel) { renderEditor($('#work')); }
        snap();
        act = { mode: e.target.classList.contains('h') ? 'resize' : 'move', o, x0: x, y0: y, orig: JSON.parse(JSON.stringify(o)), moved: false };
        layer.setPointerCapture(e.pointerId);
        return;
      }
      const tool = E.tool, P = E.props;
      if (tool === 'content') {
        const cur = curItem();
        const handle = e.target.classList.contains('ch') && cur;
        const it = handle ? cur : hitItem(x, y);
        if (!it) { if (E.csel) { E.csel = null; drawObjects(); updateCBar(); } return; }
        e.preventDefault();
        const wasSel = E.csel === it.id; E.csel = it.id; E.hover = null;
        if (!wasSel) { drawObjects(); updateCBar(); }
        act = { content: true, mode: handle ? (it.kind === 'text' ? 'width' : 'resize') : 'move', it, x0: x, y0: y, box: itemBox(it), wasSel, moved: false };
        layer.setPointerCapture(e.pointerId);
        return;
      }
      if (tool === 'select') { if (E.sel) { E.sel = null; renderEditor($('#work')); } return; }
      e.preventDefault();
      if (tool === 'text' || tool === 'date') {
        snap(); const o = { id: ++seq, page: E.page, type: 'text', x, y: y - P.size * 0.6, text: tool === 'date' ? new Date().toLocaleDateString() : '', size: P.size, font: P.font, color: P.color };
        fitText(o); E.objects.push(o); E.sel = o.id; if (tool === 'date') E.tool = 'select'; renderEditor($('#work'));
        const tx = $('.obj.sel .tx'); if (tx) { tx.focus(); if (tool === 'date') { const r = document.createRange(); r.selectNodeContents(tx); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } }
        return;
      }
      if (tool === 'signature' || tool === 'initials') {
        const src = tool === 'signature' ? E.sig : E.initials;
        if (!src) { sigDialog(tool); return; }
        placeImage(src.url, src.w, src.h, x, y, 'signature', tool === 'signature' ? 170 : 70);
        return;
      }
      if (tool === 'image') { if (E.pendingImg) { placeImage(E.pendingImg.url, E.pendingImg.w, E.pendingImg.h, x, y, 'image', 200); E.pendingImg = null; E.tool = 'select'; renderEditor($('#work')); } else pickImage(); return; }
      snap();
      let o;
      if (tool === 'pen') o = { id: ++seq, page: E.page, type: 'pen', points: [[x, y]], color: P.color, stroke: P.stroke };
      else if (tool === 'line' || tool === 'arrow') o = { id: ++seq, page: E.page, type: 'line', arrow: tool === 'arrow', x1: x, y1: y, x2: x, y2: y, color: P.color, stroke: P.stroke };
      else o = { id: ++seq, page: E.page, type: tool, x, y, w: 1, h: 1, color: tool === 'whiteout' ? '#ffffff' : tool === 'highlight' ? '#ffe600' : P.color, stroke: P.stroke, fill: P.fill };
      if (o.points || o.x1 != null) bboxLine(o);
      E.objects.push(o); E.sel = null;
      act = { mode: 'draw', o, x0: x, y0: y };
      layer.setPointerCapture(e.pointerId);
      drawObjects();
    });
    layer.addEventListener('pointermove', e => {
      if (!act && E.tool === 'content' && E.items[E.page] && e.pointerType === 'mouse') {
        const [x, y] = pt(e); const it = hitItem(x, y); const id = it ? it.id : null;
        if (id !== E.hover) { E.hover = id; $$('.citem', layer).forEach(d => d.classList.toggle('hov', d.dataset.cid === id)); layer.style.cursor = it ? (it.kind === 'text' && it.id === E.csel && it.editable ? 'text' : 'move') : ''; }
        return;
      }
      if (act && act.content) { contentDrag(act, pt(e), e); return; }
      if (!act) return;
      const [x, y] = pt(e); const o = act.o, dx = x - act.x0, dy = y - act.y0;
      if (act.mode === 'draw') {
        if (o.type === 'pen') { o.points.push([x, y]); bboxLine(o); }
        else if (o.type === 'line') { o.x2 = x; o.y2 = y; if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) o.y2 = o.y1; else o.x2 = o.x1; } bboxLine(o); }
        else { o.x = Math.min(x, act.x0); o.y = Math.min(y, act.y0); o.w = Math.abs(dx); o.h = Math.abs(dy); }
      } else if (act.mode === 'move') {
        act.moved = true; const g = act.orig;
        o.x = g.x + dx; o.y = g.y + dy;
        if (o.points) o.points = g.points.map(p => [p[0] + dx, p[1] + dy]);
        if (o.x1 != null) { o.x1 = g.x1 + dx; o.y1 = g.y1 + dy; o.x2 = g.x2 + dx; o.y2 = g.y2 + dy; }
      } else if (act.mode === 'resize') {
        act.moved = true; const g = act.orig;
        if (o.type === 'text') { const k = Math.max(0.2, (g.h + dy) / g.h); o.size = Math.max(4, Math.round(g.size * k * 2) / 2); fitText(o); }
        else if (o.type === 'image' || o.type === 'signature') { const k = Math.max(0.05, (g.w + dx) / g.w); o.w = g.w * k; o.h = g.h * k; }
        else if (o.points) { const kx = Math.max(.05, (g.w + dx) / g.w), ky = Math.max(.05, (g.h + dy) / g.h); o.points = g.points.map(p => [g.x + (p[0] - g.x) * kx, g.y + (p[1] - g.y) * ky]); bboxLine(o); }
        else { o.w = Math.max(4, g.w + dx); o.h = Math.max(4, g.h + dy); }
      }
      drawObjects();
    });
    const end = () => {
      if (act && act.content) { const a = act; act = null; contentDrop(a); return; }
      if (!act) return;
      const o = act.o;
      if (act.mode === 'draw') {
        if (!o.points && o.x1 == null && (o.w < 4 || o.h < 4)) { const defs = { highlight: [140, 16], whiteout: [120, 24], redact: [120, 18] }; const d = defs[o.type] || [120, 70]; o.w = d[0]; o.h = d[1]; }
        if (o.type === 'pen' && o.points.length < 2) E.objects = E.objects.filter(q => q !== o);
        if (o.type === 'line' && Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 3) { o.x2 = o.x1 + 100; bboxLine(o); }
        E.sel = o.id;
        renderEditor($('#work'));
      } else if (!act.moved) { E.undo.pop(); if (o.type === 'text') { const tx = $('.obj.sel .tx'); if (tx) tx.focus(); } }
      act = null;
    };
    layer.addEventListener('pointerup', end); layer.addEventListener('pointercancel', end);
  }
  /* ---- editing existing content (text, images, lines) ---- */
  function cch(id, peek) { const pc = E.content[E.page] || (peek ? null : (E.content[E.page] = {})); if (!pc) return null; return pc[id] || (peek ? null : (pc[id] = {})); }
  const curItem = () => (E.csel && E.items[E.page] ? E.items[E.page].find(i => i.id === E.csel) : null);
  function itemBox(it) {
    const ch = cch(it.id, true), vp = E.vps[E.page];
    const edited = ch && it.kind === 'text' && (ch.text != null || ch.size || ch.width);
    const q = (edited && it.editQuad ? it.editQuad : it.quad).map(p => PE.apply(ch && ch.T || PE.I, p[0], p[1]));
    const pts = q.map(p => vp.convertToViewportPoint(p[0], p[1]));
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  function hitItem(x, y) {
    const list = E.items[E.page]; if (!list) return null;
    const rank = it => it.kind === 'text' ? 0 : it.kind === 'image' && !it.form ? 1 : it.kind === 'shape' ? 2 : 3;
    let best = null, bs = null;
    for (const it of list) {
      const ch = cch(it.id, true); if (ch && ch.del) continue;
      const b = itemBox(it), pad = 3 / E.scale;
      if (x < b.x - pad || x > b.x + b.w + pad || y < b.y - pad || y > b.y + b.h + pad) continue;
      const sc = [rank(it), b.w * b.h];
      if (!best || sc[0] < bs[0] || (sc[0] === bs[0] && sc[1] < bs[1])) { best = it; bs = sc; }
    }
    return best;
  }
  function contentDrag(a, p, e) {
    const dx = p[0] - a.x0, dy = p[1] - a.y0, s = E.scale;
    if (!a.moved && Math.hypot(dx, dy) * s < 3) return;
    const d = $('.citem.sel'); if (!d) return;
    if (!a.moved) {
      a.moved = true;
      const c = $('#pcan'), k = c.width / (E.vps[E.page].width * s), b = a.box;
      const sn = document.createElement('canvas'); sn.width = Math.max(1, Math.round(b.w * s * k)); sn.height = Math.max(1, Math.round(b.h * s * k));
      sn.getContext('2d').drawImage(c, b.x * s * k, b.y * s * k, sn.width, sn.height, 0, 0, sn.width, sn.height);
      sn.style.cssText = 'width:100%;height:100%;display:block;opacity:.9';
      d.appendChild(sn);
      const cover = document.createElement('div'); cover.className = 'cghost'; cover.style.cssText = 'left:' + b.x * s + 'px;top:' + b.y * s + 'px;width:' + b.w * s + 'px;height:' + b.h * s + 'px';
      d.parentNode.insertBefore(cover, d);
    }
    const b = a.box;
    if (a.mode === 'move') { d.style.left = (b.x + dx) * s + 'px'; d.style.top = (b.y + dy) * s + 'px'; }
    else if (a.mode === 'width') { a.w = Math.max(12, b.w + dx); d.style.width = a.w * s + 'px'; }
    else if (a.it.kind === 'image') { a.k = Math.max(0.05, (b.w + dx) / b.w); d.style.width = b.w * a.k * s + 'px'; d.style.height = b.h * a.k * s + 'px'; }
    else { a.kx = Math.max(0.05, (b.w + dx) / Math.max(b.w, 1)); a.ky = Math.max(0.05, (b.h + dy) / Math.max(b.h, 1)); if (e && e.shiftKey) a.ky = a.kx; d.style.width = b.w * a.kx * s + 'px'; d.style.height = b.h * a.ky * s + 'px'; }
    a.dx = dx; a.dy = dy;
  }
  function contentDrop(a) {
    const it = a.it, vp = E.vps[E.page];
    if (!a.moved) { if (a.wasSel && it.kind === 'text') openTextEditor(it); return; }
    snap();
    const ch = cch(it.id), T = ch.T || PE.I;
    if (a.mode === 'move') {
      const p0 = vp.convertToPdfPoint(a.x0, a.y0), p1 = vp.convertToPdfPoint(a.x0 + a.dx, a.y0 + a.dy);
      ch.T = PE.mul(T, PE.tr(p1[0] - p0[0], p1[1] - p0[1]));
    } else if (a.mode === 'width') {
      ch.width = a.w;
    } else {
      const A = vp.convertToPdfPoint(a.box.x, a.box.y);
      let kx = a.k || a.kx, ky = a.k || a.ky;
      if (vp.rotation % 180) [kx, ky] = [ky, kx];
      ch.T = PE.mul(PE.mul(PE.mul(T, PE.tr(-A[0], -A[1])), [kx, 0, 0, ky, 0, 0]), PE.tr(A[0], A[1]));
    }
    commitContent();
  }
  function openTextEditor(it) {
    if (!it.editable) { E.cwarn = it.why || 'This text can be moved or deleted, but not retyped.'; const h = $('#ehint'); if (h) h.innerHTML = editorHint(); return; }
    const layer = $('#layer'); if (!layer || $('.ced', layer)) return;
    const ch = cch(it.id, true) || {}, s = E.scale, b = itemBox(it);
    const size = (ch.size || it.size), lead = it.lines > 1 ? it.lead * size / it.size : size * 1.2;
    const ta = document.createElement('textarea'); ta.className = 'ced'; ta.spellcheck = false; ta.rows = 1;
    const wrapW = ch.width || (it.lines > 1 ? it.width * 1.02 : 0);
    ta.value = ch.text != null ? ch.text : it.text;
    ta.style.cssText = 'left:' + (b.x * s - 3) + 'px;top:' + (b.y * s - 3) + 'px;min-width:' + (b.w * s + 6) + 'px;font:' + (it.italic ? 'italic ' : '') + (it.bold ? '700 ' : '400 ') + size * s + 'px/' + lead * s + 'px ' + it.css + ';color:' + (ch.color || it.color);
    if (wrapW) { ta.style.whiteSpace = 'pre-wrap'; ta.style.width = (wrapW * s + 10) + 'px'; ta.style.minWidth = '0'; }
    const fit = () => { ta.style.height = 'auto'; if (!wrapW) { ta.style.width = 'auto'; ta.style.width = Math.max(b.w * s + 6, ta.scrollWidth + 4) + 'px'; } ta.style.height = ta.scrollHeight + 'px'; };
    let done = false;
    const close = commit => {
      if (done) return; done = true;
      const v = ta.value.replace(/\r/g, ''); ta.remove();
      if (commit && v !== (ch.text != null ? ch.text : it.text)) { snap(); cch(it.id).text = v; commitContent(); }
    };
    ta.addEventListener('input', fit);
    ta.addEventListener('blur', () => close(true));
    ta.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(false); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ta.blur(); } });
    layer.appendChild(ta); fit(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    const h = $('#ehint'); if (h) h.textContent = 'Type your change. Click outside the box or press Ctrl+Enter to apply it, Esc to cancel.';
  }
  function updateCBar() {
    const bar = $('#cbar'), del = $('#delo'); if (del) del.disabled = !(E.sel || (E.tool === 'content' && E.csel));
    const un = $('#undo'); if (un) un.disabled = !E.undo.length;
    if (!bar) return;
    const it = curItem();
    if (!it) { bar.innerHTML = ''; return; }
    const ch = cch(it.id, true) || {};
    if (it.kind !== 'text') { bar.innerHTML = '<small style="color:var(--mute);align-self:center">' + (it.kind === 'image' ? (it.form ? 'Graphic' : 'Image') : 'Line or shape') + ' selected</small>'; return; }
    if (!it.editable) { bar.innerHTML = '<small style="color:var(--mute);align-self:center;max-width:26em">' + esc(it.why || '') + '</small>'; return; }
    bar.innerHTML = '<button class="tb" id="cedit">Edit text</button><input class="inp" id="csz" type="number" min="3" max="200" step="0.5" value="' + (ch.size || it.size) + '" style="width:76px;min-height:36px;font-size:14px" aria-label="Font size" title="Font size"><label class="tb" title="Text colour">Colour <input type="color" id="ccol" value="' + (ch.color || it.color) + '" style="width:34px;height:28px;padding:0;border:0;background:none"></label><small style="color:var(--mute);align-self:center" title="Font in the file">' + esc(it.fontName) + '</small>';
    $('#cedit').onclick = () => openTextEditor(it);
    $('#csz').onchange = e => { const v = Math.max(3, Math.min(200, +e.target.value || it.size)); snap(); const c = cch(it.id); if (Math.abs(v - it.size) < 0.01) delete c.size; else c.size = v; commitContent(); };
    $('#ccol').onchange = e => { snap(); const c = cch(it.id); if (e.target.value === it.color) delete c.color; else c.color = e.target.value; commitContent(); };
  }
  function commitContent() {
    for (const pg of Object.keys(E.content)) { for (const id of Object.keys(E.content[pg])) if (!PE.live(E.content[pg][id])) delete E.content[pg][id]; if (!Object.keys(E.content[pg]).length) delete E.content[pg]; }
    drawObjects(); updateCBar(); refreshContent();
  }
  let cTok = 0;
  async function refreshContent() {
    const my = ++cTok; E.cbusy = true; let h = $('#ehint'); if (h) h.innerHTML = editorHint();
    try {
      await BP.sleep(40); if (my !== cTok) return;
      const r = await PE.build(E.pe, E.content); if (my !== cTok) return;
      const old = E.pd; E.pd = await BP.pdfjsDoc(r.bytes); if (old) old.destroy();
      E.cwarn = r.warns.join(' ');
      E.thumbs[E.page] = null;
      E.cbusy = false;
      await drawPage(); drawThumbs();
    } catch (e) { console.error(e); E.cbusy = false; E.cwarn = 'This change could not be applied: ' + e.message; }
    h = $('#ehint'); if (h && E.tool === 'content') h.innerHTML = editorHint();
  }
  function placeImage(url, w, h, x, y, type, targetW) {
    snap();
    const ww = targetW, hh = ww * h / w;
    const o = { id: ++seq, page: E.page, type, src: url, x: x - ww / 2, y: y - hh / 2, w: ww, h: hh, opacity: 1 };
    E.objects.push(o); E.sel = o.id; renderEditor($('#work'));
  }
  function pickImage() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp,image/gif';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      const img = await BP.fileToImage(f);
      const c = document.createElement('canvas'); const s = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const url = /png|gif|webp/.test(f.type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .9);
      const v = E.vps[E.page];
      placeImage(url, c.width, c.height, v.width / 2, v.height / 2, 'image', Math.min(240, v.width * 0.5));
      E.tool = 'select'; renderEditor($('#work'));
    };
    inp.click();
  }

  /* signature dialog */
  function sigDialog(kind) {
    const title = kind === 'initials' ? 'Your initials' : 'Your signature';
    let tab = 'draw', typed = '', font = 0, color = '#1a3a8a', upload = null, removeBg = true;
    const FONTS = ['Caveat', 'Dancing Script', 'Homemade Apple'];
    const render = () => {
      dlgRoot.innerHTML = '<div class="dlg" role="dialog" aria-modal="true" aria-label="' + title + '"><div><h3 style="font-size:22px">' + title + '</h3>' +
        '<div class="seg">' + [['draw', 'Draw'], ['type', 'Type'], ['upload', 'Upload']].map(([k, n]) => '<button data-tab="' + k + '" aria-pressed="' + (tab === k) + '">' + n + '</button>').join('') + '</div>' +
        (tab === 'draw' ? '<canvas class="sigpad" id="pad"></canvas><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span>Ink</span>' + ['#10223a', '#1a3a8a', '#b3261e'].map(c => '<button class="btn icon sm" data-ink="' + c + '" aria-label="Ink colour" style="background:' + c + ';' + (c === color ? 'outline:3px solid var(--acc)' : '') + '"></button>').join('') + '<span style="flex:1"></span><button class="btn sm" id="clr">Clear</button></div>' : '') +
        (tab === 'type' ? '<input class="inp" id="tname" placeholder="Type your ' + (kind === 'initials' ? 'initials' : 'name') + '" value="' + esc(typed) + '"><div class="sigtypes">' + FONTS.map((f, i) => '<button data-font="' + i + '" aria-pressed="' + (font === i) + '" style="font-family:\'' + f + '\',cursive;color:' + color + '">' + esc(typed || 'Your name') + '</button>').join('') + '</div>' : '') +
        (tab === 'upload' ? '<label class="btn" style="justify-self:start">Choose an image<input type="file" hidden id="up" accept="image/*"></label>' + (upload ? '<img src="' + upload.src + '" style="max-height:140px;max-width:100%;background:#fff;border:1px solid var(--line);border-radius:8px" alt="Uploaded signature">' : '<small style="color:var(--mute)">A photo or scan of your signature on white paper works best.</small>') + '<label class="check"><input type="checkbox" id="rbg"' + (removeBg ? ' checked' : '') + '> Remove white background</label>' : '') +
        '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn" id="cancel">Cancel</button><button class="btn main" id="ok" style="min-height:44px;font-size:15px">Use this ' + (kind === 'initials' ? 'set of initials' : 'signature') + '</button></div><p id="sigerr" class="msg err hidden"></p></div></div>';
      $$('[data-tab]', dlgRoot).forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
      $('#cancel', dlgRoot).onclick = close;
      $('#ok', dlgRoot).onclick = done;
      if (tab === 'draw') setupPad();
      if (tab === 'type') { const ti = $('#tname', dlgRoot); ti.focus(); ti.setSelectionRange(typed.length, typed.length); ti.oninput = () => { typed = ti.value; $$('[data-font]', dlgRoot).forEach(b => b.textContent = typed || 'Your name'); }; $$('[data-font]', dlgRoot).forEach(b => b.onclick = () => { font = +b.dataset.font; render(); }); }
      if (tab === 'upload') { $('#up', dlgRoot).onchange = async e => { const f = e.target.files[0]; if (f) { upload = await BP.fileToImage(f); render(); } }; $('#rbg', dlgRoot).onchange = e => removeBg = e.target.checked; }
      $$('[data-ink]', dlgRoot).forEach(b => b.onclick = () => { color = b.dataset.ink; render(); });
    };
    let strokes = [];
    function setupPad() {
      const c = $('#pad', dlgRoot); const r = c.getBoundingClientRect(); const dpr = 2; c.width = r.width * dpr; c.height = r.height * dpr;
      const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = color; x.lineWidth = 2.6;
      const redraw = () => { x.clearRect(0, 0, c.width, c.height); for (const s of strokes) { x.beginPath(); s.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); } };
      redraw();
      let cur = null;
      c.onpointerdown = e => { c.setPointerCapture(e.pointerId); cur = [[e.offsetX, e.offsetY]]; strokes.push(cur); };
      c.onpointermove = e => { if (!cur) return; cur.push([e.offsetX, e.offsetY]); redraw(); };
      c.onpointerup = () => { cur = null; };
      $('#clr', dlgRoot).onclick = () => { strokes = []; redraw(); };
    }
    function trim(c) {
      const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 10) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      const pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad);
      const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
    }
    async function done() {
      let c = document.createElement('canvas');
      if (tab === 'draw') { if (!strokes.length) return err('Draw your signature first.'); const p = $('#pad', dlgRoot); c.width = p.width; c.height = p.height; const x = c.getContext('2d'); x.scale(2, 2); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = color; x.lineWidth = 2.6; for (const s of strokes) { x.beginPath(); s.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); } }
      else if (tab === 'type') { if (!typed.trim()) return err('Type your name first.'); await document.fonts.load('96px "' + FONTS[font] + '"').catch(() => { }); const x0 = c.getContext('2d'); x0.font = '96px "' + FONTS[font] + '", cursive'; c.width = Math.ceil(x0.measureText(typed).width + 60); c.height = 200; const x = c.getContext('2d'); x.font = '96px "' + FONTS[font] + '", cursive'; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(typed, 30, 100); }
      else { if (!upload) return err('Choose an image first.'); const s = Math.min(1, 1600 / upload.naturalWidth); c.width = upload.naturalWidth * s; c.height = upload.naturalHeight * s; const x = c.getContext('2d'); x.drawImage(upload, 0, 0, c.width, c.height); if (removeBg) { const d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { const l = (a[i] + a[i + 1] + a[i + 2]) / 3; a[i + 3] = l > 200 ? 0 : l > 150 ? Math.round(255 * (200 - l) / 50) : 255; } x.putImageData(d, 0, 0); } }
      const t = trim(c); if (!t) return err('The signature looks empty.');
      const val = { url: t.toDataURL('image/png'), w: t.width, h: t.height };
      if (kind === 'initials') E.initials = val; else E.sig = val;
      try { localStorage.setItem('bagapdf-sig', JSON.stringify({ sig: E.sig, initials: E.initials })); } catch (e) { }
      E.tool = kind; close();
      const v = E.vps[E.page]; placeImage(val.url, val.w, val.h, v.width * 0.7, v.height * 0.85, 'signature', kind === 'initials' ? 70 : 170);
    }
    const err = m => { const p = $('#sigerr', dlgRoot); p.textContent = m; p.classList.remove('hidden'); };
    const close = () => { dlgRoot.innerHTML = ''; };
    render();
  }

  /* find & redact */
  async function findRedact() {
    const kind = $('#fk').value, q = $('#fq').value.trim();
    const res = { email: /[\w.+-]+@[\w-]+\.[\w.-]+/g, phone: /(?:\+?\d[\d\s().-]{7,}\d)/g, digits: /\b\d[\d\s-]{6,}\d\b/g };
    let re;
    if (kind === 'text') { if (!q) { $('#fmsg').textContent = 'Type something to find.'; return; } re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); } else re = res[kind];
    snap(); let n = 0;
    for (let i = 0; i < E.vps.length; i++) {
      const page = await E.pd.getPage(i + 1); const tc = await page.getTextContent(); const vp = E.vps[i];
      for (const it of tc.items) {
        if (!it.str) continue; re.lastIndex = 0; let m;
        const tr = pdfjsLib.Util.transform(vp.transform, it.transform);
        const size = Math.hypot(tr[2], tr[3]) || 10; const len = it.str.length; const cw = (it.width * vp.scale) / Math.max(1, len);
        const ang = Math.atan2(tr[1], tr[0]);
        while ((m = re.exec(it.str))) {
          if (!m[0].length) { re.lastIndex++; continue; }
          const ox = m.index * cw, wd = m[0].length * cw;
          if (Math.abs(ang) < 0.01) E.objects.push({ id: ++seq, page: i, type: 'redact', x: tr[4] + ox - 1, y: tr[5] - size * 0.9, w: wd + 2, h: size * 1.2 });
          else { const c = Math.cos(ang), s = Math.sin(ang); const pts = [[ox, 0.25 * size], [ox + wd, 0.25 * size], [ox, -0.9 * size], [ox + wd, -0.9 * size]].map(([u, v]) => [tr[4] + u * c - v * s, tr[5] + u * s + v * c]); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); E.objects.push({ id: ++seq, page: i, type: 'redact', x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }); }
          n++;
        }
      }
    }
    if (!n) E.undo.pop();
    renderEditor($('#work'));
    $('#fmsg').textContent = n ? n + ' match' + (n > 1 ? 'es' : '') + ' marked. Check each page before applying.' : 'No matches. Scanned pages need OCR first.';
  }

  /* ================= compare ================= */
  let C = null;
  function renderCompare(w) {
    const ready = S.files.filter(f => f.status === 'ready');
    if (ready.length < 2) {
      w.innerHTML = '<p class="msg">' + (ready.length ? 'Now add the second version to compare against.' : 'Add the two versions you want to compare.') + '</p>';
      const holder = document.createElement('div'); renderFileList(holder); w.appendChild(holder);
      if (S.files.length < 2) w.appendChild(dropzone());
      return;
    }
    if (!C) { C = { page: 0, mode: 'side', a: null, b: null, sum: null }; compareInit(ready); }
    w.innerHTML = '<div class="pagebar"><b>' + esc(ready[0].name) + '</b><span>vs</span><b>' + esc(ready[1].name) + '</b><span class="sp"></span><button class="btn sm" id="swap">Swap</button><button class="btn sm" id="creset">Choose other files</button></div>' +
      '<div id="csum" class="msg">Comparing text on every page…</div>' +
      '<div class="pagebar" style="margin-top:12px"><div class="seg" style="flex:none">' + [['side', 'Side by side'], ['overlay', 'Highlight differences']].map(([k, n]) => '<button data-cm="' + k + '" aria-pressed="' + (C.mode === k) + '">' + n + '</button>').join('') + '</div><span class="sp"></span><button class="btn sm" id="cprev">‹</button><span id="cpg" style="font-variant-numeric:tabular-nums"></span><button class="btn sm" id="cnext">›</button></div>' +
      '<div class="cmp" id="cview"></div><h3 style="margin:18px 0 8px;font-size:18px">Text changes on this page</h3><div class="diff" id="cdiff">…</div><div style="margin-top:12px"><button class="btn" id="crep">Download change report (.txt)</button> <small id="crmsg" style="color:var(--mute)"></small></div>';
    $('#swap').onclick = () => { [S.files[0], S.files[1]] = [S.files[1], S.files[0]]; C = null; renderBench(); };
    $('#creset').onclick = () => { S.files = []; C = null; renderBench(); };
    $$('[data-cm]').forEach(b => b.onclick = () => { C.mode = b.dataset.cm; renderBench(); });
    $('#cprev').onclick = () => { if (C.page > 0) { C.page--; renderBench(); } };
    $('#cnext').onclick = () => { if (C.page < C.max - 1) { C.page++; renderBench(); } };
    $('#crep').onclick = async () => { if (!C.sum) return; const r = await BP.download(BP.baseName(ready[0].name) + '-vs-' + BP.baseName(ready[1].name) + '.txt', C.report); $('#crmsg').textContent = r.ok ? 'Saved.' : r.msg; };
    compareShow(ready);
  }
  function tokens(s) { return s.split(/\s+/).filter(Boolean); }
  function diffWords(a, b) {
    const A = tokens(a), B = tokens(b);
    if (A.length * B.length > 6e6) { return [{ t: a === b ? 'eq' : 'chg', a: A.join(' '), b: B.join(' ') }]; }
    const n = A.length, m = B.length; const dp = new Array(n + 1); for (let i = 0; i <= n; i++) dp[i] = new Uint32Array(m + 1);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = []; let i = 0, j = 0;
    const push = (t, w) => { const l = out[out.length - 1]; if (l && l.t === t) l.w.push(w); else out.push({ t, w: [w] }); };
    while (i < n && j < m) { if (A[i] === B[j]) { push('eq', A[i]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) { push('del', A[i]); i++; } else { push('ins', B[j]); j++; } }
    while (i < n) push('del', A[i++]); while (j < m) push('ins', B[j++]);
    return out;
  }
  async function compareInit(ready) {
    const [a, b] = await Promise.all([BP.pdfjsDoc(ready[0].bytes), BP.pdfjsDoc(ready[1].bytes)]);
    C.a = a; C.b = b; C.max = Math.max(a.numPages, b.numPages); C.texts = [];
    const lines = []; let changed = [];
    for (let i = 0; i < C.max; i++) {
      const ta = i < a.numPages ? await BP.pageText(a, i) : '', tb = i < b.numPages ? await BP.pageText(b, i) : '';
      const d = diffWords(ta, tb); C.texts[i] = d;
      const nd = d.filter(x => x.t !== 'eq').reduce((s, x) => s + (x.w ? x.w.length : 1), 0);
      if (nd) { changed.push(i + 1); lines.push('Page ' + (i + 1) + ': ' + nd + ' word' + (nd > 1 ? 's' : '') + ' changed'); d.forEach(x => { if (x.t === 'del') lines.push('  - ' + x.w.join(' ')); if (x.t === 'ins') lines.push('  + ' + x.w.join(' ')); }); }
    }
    C.sum = changed; C.report = 'BagaPDF comparison\n' + ready[0].name + ' (old)  vs  ' + ready[1].name + ' (new)\nPages: ' + a.numPages + ' vs ' + b.numPages + '\n\n' + (lines.length ? lines.join('\n') : 'No text differences found.');
    compareShow(ready);
  }
  async function compareShow(ready) {
    const sum = $('#csum'); if (!sum || !C) return;
    $('#cpg').textContent = 'Page ' + (C.page + 1) + ' of ' + (C.max || '…');
    if (C.sum) {
      sum.className = 'msg' + (C.sum.length ? '' : ' ok');
      sum.innerHTML = C.sum.length ? 'Text differs on ' + C.sum.length + ' page' + (C.sum.length > 1 ? 's' : '') + ': ' + C.sum.map(p => '<button class="btn sm" data-goto="' + (p - 1) + '">' + p + '</button>').join(' ') + (C.a.numPages !== C.b.numPages ? ' · Page count: ' + C.a.numPages + ' vs ' + C.b.numPages : '') : 'No text differences found' + (C.a.numPages !== C.b.numPages ? ', but the page count differs (' + C.a.numPages + ' vs ' + C.b.numPages + ').' : '. Use “Highlight differences” to check images and layout.');
      $$('[data-goto]', sum).forEach(b => b.onclick = () => { C.page = +b.dataset.goto; renderBench(); });
      const d = C.texts[C.page] || [];
      $('#cdiff').innerHTML = d.length ? d.map(x => x.t === 'eq' ? esc(x.w.join(' ')) : x.t === 'del' ? '<del>' + esc(x.w.join(' ')) + '</del>' : '<ins>' + esc(x.w.join(' ')) + '</ins>').join(' ') : '<i>No text on this page.</i>';
    }
    if (!C.a) return;
    const view = $('#cview'); const pg = C.page;
    const rend = async (doc) => { if (pg >= doc.numPages) return null; const p = await doc.getPage(pg + 1); const v = p.getViewport({ scale: 1 }); return (await BP.renderPage(doc, pg, 700 / v.width, { read: true })).canvas; };
    const [ca, cb] = [await rend(C.a), await rend(C.b)];
    if (pg !== C.page || !$('#cview')) return;
    view.innerHTML = '';
    if (C.mode === 'side') {
      [[ca, ready[0].name], [cb, ready[1].name]].forEach(([c, n]) => { const f = document.createElement('figure'); if (c) f.appendChild(c); else f.innerHTML = '<div class="msg">No page ' + (pg + 1) + ' in this file.</div>'; const cap = document.createElement('figcaption'); cap.textContent = n; f.appendChild(cap); view.appendChild(f); });
    } else {
      view.style.gridTemplateColumns = 'minmax(0,1fr)';
      if (!ca || !cb) { view.innerHTML = '<div class="msg">This page exists in only one of the files.</div>'; return; }
      const W = Math.max(ca.width, cb.width), H = Math.max(ca.height, cb.height);
      const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d');
      const get = c => { const t = document.createElement('canvas'); t.width = W; t.height = H; const g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(c, 0, 0); return g.getImageData(0, 0, W, H).data; };
      const A = get(ca), B = get(cb); const out = x.createImageData(W, H), d = out.data; let diff = 0;
      for (let i = 0; i < d.length; i += 4) {
        const la = (A[i] + A[i + 1] + A[i + 2]) / 3, lb = (B[i] + B[i + 1] + B[i + 2]) / 3;
        const ch = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 90;
        if (ch) { diff++; if (lb < la) { d[i] = 15; d[i + 1] = 150; d[i + 2] = 90; } else { d[i] = 220; d[i + 1] = 40; d[i + 2] = 40; } d[i + 3] = 255; }
        else { const l = 255 - (255 - Math.min(la, lb)) * 0.3; d[i] = d[i + 1] = d[i + 2] = l; d[i + 3] = 255; }
      }
      x.putImageData(out, 0, 0);
      const f = document.createElement('figure'); f.style.maxWidth = '760px'; f.style.margin = '0 auto'; f.appendChild(o);
      const cap = document.createElement('figcaption'); cap.textContent = diff ? 'Red: only in the first file. Green: only in the second file. Unchanged content is faded.' : 'These pages look identical.'; f.appendChild(cap); view.appendChild(f);
    }
  }

  /* ---------------- router ---------------- */
  function route() {
    const id = location.hash.replace('#', '');
    if (id && TOOLS.byId[id]) openTool(id); else { if (E && E.pd) { try { E.pd.destroy(); } catch (e) { } } E = null; S.tool = null; renderHome(); }
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', () => { if (E && $('#stage')) { clearTimeout(window.__rz); window.__rz = setTimeout(drawPage, 150); } });
  if (!window.PDFLib || !window.pdfjsLib) { app.innerHTML = '<header class="top band"><div class="wrap"><b style="font:700 26px Outfit,sans-serif">BagaPDF</b><p class="msg err" style="margin-top:16px">The PDF engine could not load. Check your connection and reload the page.</p></div></header>'; } else route();
  window.__BP_UI = { S, addFiles, run, get E() { return E; }, get C() { return C; } };
}
