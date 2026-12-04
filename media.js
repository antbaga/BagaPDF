/* BagaPDF video and audio tools, powered by ffmpeg compiled to WebAssembly (ffmpeg.wasm core), running in a worker. */
'use strict';
var MEDIA = (function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const CORE = CDN + '@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js', WASM = CDN + '@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.wasm';
  const VIDEO = '.mp4,.mov,.m4v,.mkv,.webm,.avi,.wmv,.flv,.3gp,.mpg,.mpeg,.ts,.mts,.ogv,video/*';
  const AUDIO = '.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.wma,.aif,.aiff,.amr,audio/*';
  const T = [];
  const add = t => T.push(Object.assign({ cat: 'media', multi: true }, t));
  const base = n => BP.baseName(n);
  const ext = n => (n.split('.').pop() || '').toLowerCase();

  /* ---------- worker ---------- */
  const WORKER_SRC = `
let ff = null;
self.onmessage = async (e) => {
  const { id, type, data } = e.data;
  try {
    let out;
    if (type === 'load') {
      importScripts(data.coreURL);
      ff = await self.createFFmpegCore({ mainScriptUrlOrBlob: data.coreURL + '#' + btoa(JSON.stringify({ wasmURL: data.wasmURL })) });
      ff.setLogger(d => self.postMessage({ type: 'log', data: d }));
      ff.setProgress(d => self.postMessage({ type: 'progress', data: d }));
      out = true;
    } else if (type === 'exec') { ff.setTimeout(-1); ff.exec(...data); out = ff.ret; ff.reset(); }
    else if (type === 'write') { ff.FS.writeFile(data.path, data.bytes); out = true; }
    else if (type === 'read') { const b = ff.FS.readFile(data.path); self.postMessage({ id, ok: true, data: b }, [b.buffer]); return; }
    else if (type === 'rm') { try { ff.FS.unlink(data.path); } catch (x) {} out = true; }
    self.postMessage({ id, ok: true, data: out });
  } catch (err) { self.postMessage({ id, ok: false, error: String(err && err.message || err) }); }
};`;
  let W = null, ready = null, seqId = 0; const pending = {}; let onLog = null, onProg = null;
  function worker() {
    if (W) return ready;
    W = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })));
    W.onmessage = e => {
      const m = e.data;
      if (m.type === 'log') { if (onLog) onLog(m.data.message || ''); return; }
      if (m.type === 'progress') { if (onProg) onProg(m.data); return; }
      const p = pending[m.id]; if (!p) return; delete pending[m.id];
      m.ok ? p.res(m.data) : p.rej(new Error(m.error));
    };
    W.onerror = e => { const err = new Error('The video engine stopped (' + (e.message || 'out of memory?') + '). Try a shorter or smaller file.'); Object.values(pending).forEach(p => p.rej(err)); kill(); };
    ready = call('load', { coreURL: CORE, wasmURL: WASM }).catch(e => { kill(); throw new Error('Could not start the video engine: ' + e.message); });
    return ready;
  }
  function kill() { if (W) W.terminate(); W = null; ready = null; Object.keys(pending).forEach(k => delete pending[k]); }
  function call(type, data, transfer) { return new Promise((res, rej) => { const id = ++seqId; pending[id] = { res, rej }; W.postMessage({ id, type, data }, transfer || []); }); }

  // run ffmpeg with the given input files; returns { files: {name: bytes}, log }
  async function ffmpeg(inputs, args, outNames, progress, total) {
    progress && progress(0.02, 'Starting the video engine (first time: about 30 MB to download)…');
    await worker();
    const log = []; onLog = m => { log.push(m); if (log.length > 400) log.shift(); };
    onProg = d => { if (progress && total) { const t = d.time / 1e6; if (t > 0) progress(Math.min(0.98, t / total), 'Processing… ' + fmtT(t) + ' of ' + fmtT(total)); } else if (progress && d.progress > 0 && d.progress <= 1) progress(Math.min(0.98, d.progress), 'Processing…'); };
    try {
      for (const f of inputs) await call('write', { path: f.path, bytes: f.bytes.slice() });
      progress && progress(0.05, 'Processing…');
      const ret = await call('exec', args);
      const files = {};
      for (const n of outNames) { try { files[n] = await call('read', { path: n }); } catch (e) { } }
      if (ret !== 0 && !outNames.some(n => files[n] && files[n].length)) throw new Error(explain(log));
      for (const n of outNames) if (!files[n] || !files[n].length) throw new Error(explain(log));
      return { files, log };
    } finally {
      onLog = onProg = null;
      if (W) { for (const f of inputs) await call('rm', { path: f.path }).catch(() => { }); for (const n of outNames) await call('rm', { path: n }).catch(() => { }); }
    }
  }
  function explain(log) {
    const t = log.join('\n');
    if (/does not contain any stream|Output file .* does not contain any stream|matches no streams/i.test(t)) return 'The file has no stream of the kind needed for this (for example, no audio track).';
    if (/Invalid data found|could not find codec parameters|moov atom not found/i.test(t)) return 'This file could not be read. It may be damaged, or use a format the engine does not know.';
    if (/out of memory|Cannot allocate|OOM|Aborted/i.test(t)) return 'Your device ran out of memory. Try a shorter or lower-resolution file.';
    const last = log.filter(l => /error|invalid|unknown|failed/i.test(l)).slice(-2).join(' ');
    return 'The conversion failed' + (last ? ': ' + last.trim().slice(0, 240) : '.');
  }
  // basic info from ffmpeg's banner
  async function probe(f) {
    await worker(); const log = []; onLog = m => log.push(m);
    const path = 'probe.' + (ext(f.name) || 'bin');
    try { await call('write', { path, bytes: f.bytes.slice() }); await call('exec', ['-hide_banner', '-i', path]); }
    finally { onLog = null; await call('rm', { path }).catch(() => { }); }
    const t = log.join('\n');
    const d = t.match(/Duration:\s*(\d+):(\d+):([\d.]+)/); const v = t.match(/Stream #[^\n]*Video:[^\n]*?(\d{2,5})x(\d{2,5})/); const fps = t.match(/([\d.]+) fps/);
    return { duration: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0, video: !!v, w: v ? +v[1] : 0, h: v ? +v[2] : 0, audio: /Stream #[^\n]*Audio:/.test(t), fps: fps ? +fps[1] : 0 };
  }
  const fmtT = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(r % 1 ? 1 : 0); };
  function parseT(v) {
    v = String(v || '').trim().replace(',', '.'); if (!v) return null;
    const p = v.split(':').map(Number); if (p.some(isNaN)) throw new Error('Could not read the time "' + v + '". Use seconds (75) or minutes:seconds (1:15).');
    return p.reduce((a, x) => a * 60 + x, 0);
  }
  const isVideo = f => /^video\//.test(f.mime || '') || /\.(mp4|mov|m4v|mkv|webm|avi|wmv|flv|3gp|mpg|mpeg|ts|mts|ogv)$/i.test(f.name);
  const bigWarn = files => { const tot = files.reduce((a, f) => a + f.bytes.length, 0); if (tot > 1.5e9) throw new Error('These files are too large to process in the browser (over 1.5 GB).'); };
  const NOTE = 'Runs on your device with ffmpeg. Expect it to take about as long as the video itself, or longer for HD on a phone.';

  /* ---------- tools ---------- */
  add({ id: 'vcompress', name: 'Compress video', desc: 'Make videos much smaller for sharing, with the quality and size you choose.', accept: VIDEO, action: 'Compress', note: NOTE,
    opts: [{ id: 'q', type: 'seg', label: 'Quality', value: '28', options: [['33', 'Smallest file'], ['28', 'Balanced'], ['23', 'High quality']] },
      { id: 'res', type: 'select', label: 'Maximum size', value: '0', options: [['0', 'Keep the original size'], ['1080', '1080p'], ['720', '720p'], ['480', '480p'], ['360', '360p']] },
      { id: 'mute', type: 'checkbox', label: 'Remove the sound', value: false }],
    async run({ files, o, progress }) {
      bigWarn(files); const outs = []; let before = 0, after = 0;
      for (const f of files) {
        const info = await probe(f); const inp = 'in.' + ext(f.name);
        const vf = +o.res ? ['-vf', "scale='if(gt(iw,ih),-2,min(" + o.res + ",iw))':'if(gt(iw,ih),min(" + o.res + ",ih),-2)'"] : ['-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'];
        const args = ['-i', inp, '-map', '0:v:0'].concat(o.mute || !info.audio ? ['-an'] : ['-map', '0:a:0?', '-c:a', 'aac', '-b:a', '128k']).concat(vf, ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', o.q, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'out.mp4']);
        const r = await ffmpeg([{ path: inp, bytes: f.bytes }], args, ['out.mp4'], progress, info.duration);
        before += f.bytes.length; after += r.files['out.mp4'].length;
        outs.push({ name: base(f.name) + '-compressed.mp4', data: r.files['out.mp4'] });
      }
      return { outputs: outs, message: BP.fmtSize(before) + ' → ' + BP.fmtSize(after) + (after < before ? ' (' + Math.round((1 - after / before) * 100) + '% smaller).' : '. The original was already well compressed; try “Smallest file” or a lower size.') };
    } });

  add({ id: 'mtrim', name: 'Trim video or audio', desc: 'Cut the start and end off a video or a sound file.', accept: VIDEO + ',' + AUDIO, multi: false, action: 'Trim', note: NOTE, range: { start: 'start', end: 'end' },
    opts: [{ id: 'start', type: 'text', label: 'Start at', value: '0:00', placeholder: '0:15' }, { id: 'end', type: 'text', label: 'End at (empty: until the end)', value: '', placeholder: '1:30' },
      { id: 'exact', type: 'checkbox', label: 'Cut exactly at these times (slower: the video is re-encoded)', value: true }],
    async run({ files, o, progress }) {
      const f = files[0]; bigWarn(files); const info = await probe(f);
      const s = parseT(o.start) || 0, e = parseT(o.end);
      if (e != null && e <= s) throw new Error('The end must be after the start.');
      if (info.duration && s >= info.duration) throw new Error('The start is after the end of the file (' + fmtT(info.duration) + ').');
      const x = ext(f.name), inp = 'in.' + x; let out = 'out.' + x;
      const range = ['-ss', String(s)].concat(e != null ? ['-to', String(e)] : []);
      let args;
      if (!o.exact) args = range.concat(['-i', inp, '-c', 'copy', '-avoid_negative_ts', 'make_zero', out]);
      else if (info.video) { out = 'out.mp4'; args = ['-i', inp].concat(range, ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out]); }
      else { const map = { mp3: ['libmp3lame', '-q:a', '2'], m4a: ['aac', '-b:a', '192k'], aac: ['aac', '-b:a', '192k'], ogg: ['libvorbis', '-q:a', '5'], oga: ['libvorbis', '-q:a', '5'], opus: ['libopus', '-b:a', '128k'], flac: ['flac'], wav: ['pcm_s16le'] }; const c = map[x]; if (!c) out = 'out.mp3'; args = ['-i', inp].concat(range, ['-c:a'].concat(c || map.mp3), [out]); }
      const r = await ffmpeg([{ path: inp, bytes: f.bytes }], args, [out], progress, (e != null ? e : info.duration) - s);
      return { outputs: [{ name: base(f.name) + '-trimmed.' + ext(out), data: r.files[out] }], message: 'Kept ' + fmtT(s) + ' to ' + (e != null ? fmtT(e) : 'the end') + '.' + (!o.exact && info.video ? ' Fast mode cuts at the nearest keyframe, so the start can be off by a second or two.' : '') };
    } });

  const VFMT = { mp4: { e: 'mp4', a: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart'] },
    webm: { e: 'webm', a: ['-c:v', 'libvpx', '-crf', '10', '-b:v', '2M', '-deadline', 'realtime', '-cpu-used', '8', '-c:a', 'libvorbis', '-q:a', '4'] },
    mov: { e: 'mov', a: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k'] },
    mkv: { e: 'mkv', a: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-c:a', 'aac', '-b:a', '160k'] },
    avi: { e: 'avi', a: ['-c:v', 'mpeg4', '-q:v', '4', '-c:a', 'libmp3lame', '-q:a', '3'] } };
  add({ id: 'vconvert', name: 'Convert video', desc: 'Convert videos to MP4, WebM, MOV, MKV or AVI.', accept: VIDEO, action: 'Convert', note: NOTE,
    opts: [{ id: 'to', type: 'seg', label: 'Convert to', value: 'mp4', options: [['mp4', 'MP4'], ['webm', 'WebM'], ['mov', 'MOV'], ['mkv', 'MKV'], ['avi', 'AVI']] }],
    async run({ files, o, progress }) {
      bigWarn(files); const outs = []; const F = VFMT[o.to];
      for (const f of files) {
        const info = await probe(f); const inp = 'in.' + ext(f.name), out = 'out.' + F.e;
        const r = await ffmpeg([{ path: inp, bytes: f.bytes }], ['-i', inp, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'].concat(F.a, [out]), [out], progress, info.duration);
        outs.push({ name: base(f.name) + '.' + F.e, data: r.files[out] });
      }
      return { outputs: outs };
    } });

  const AFMT = { mp3: { e: 'mp3', a: b => ['-c:a', 'libmp3lame', '-b:a', b + 'k'] }, m4a: { e: 'm4a', a: b => ['-c:a', 'aac', '-b:a', b + 'k'] }, ogg: { e: 'ogg', a: b => ['-c:a', 'libvorbis', '-b:a', b + 'k'] },
    opus: { e: 'opus', a: b => ['-c:a', 'libopus', '-b:a', Math.min(+b, 256) + 'k'] }, wav: { e: 'wav', a: () => ['-c:a', 'pcm_s16le'] }, flac: { e: 'flac', a: () => ['-c:a', 'flac'] } };
  const aOpts = [{ id: 'to', type: 'seg', label: 'Format', value: 'mp3', options: [['mp3', 'MP3'], ['m4a', 'M4A (AAC)'], ['ogg', 'OGG'], ['opus', 'Opus'], ['wav', 'WAV'], ['flac', 'FLAC']] },
    { id: 'br', type: 'select', label: 'Quality', value: '192', options: [['96', '96 kbps (voice)'], ['128', '128 kbps'], ['192', '192 kbps (good)'], ['256', '256 kbps'], ['320', '320 kbps (best)']], show: o => !/wav|flac/.test(o.to) }];
  add({ id: 'aconvert', name: 'Convert audio', desc: 'Convert sound files to MP3, M4A, OGG, Opus, WAV or FLAC.', accept: AUDIO + ',' + VIDEO, action: 'Convert', note: NOTE, opts: aOpts,
    async run({ files, o, progress }) {
      bigWarn(files); const outs = []; const F = AFMT[o.to];
      for (const f of files) {
        const info = await probe(f); if (!info.audio) throw new Error(f.name + ' has no sound.');
        const inp = 'in.' + ext(f.name), out = 'out.' + F.e;
        const r = await ffmpeg([{ path: inp, bytes: f.bytes }], ['-i', inp, '-vn', '-map', '0:a:0'].concat(F.a(o.br), [out]), [out], progress, info.duration);
        outs.push({ name: base(f.name) + '.' + F.e, data: r.files[out] });
      }
      return { outputs: outs };
    } });

  add({ id: 'xaudio', name: 'Extract audio', desc: 'Save the sound of a video as an MP3, M4A or WAV file.', accept: VIDEO, action: 'Extract audio', note: NOTE, opts: aOpts,
    async run({ files, o, progress }) { return TOOLS.byId.aconvert.run({ files, o, progress }); } });

  add({ id: 'vid2gif', name: 'Video to GIF', desc: 'Turn a short video clip into an animated GIF.', accept: VIDEO, multi: false, action: 'Create GIF', note: 'GIFs get big quickly: keep clips short (under 15 seconds) and small.', range: { start: 'start', dur: 'dur' },
    opts: [{ id: 'start', type: 'text', label: 'Start at', value: '0:00' }, { id: 'dur', type: 'number', label: 'Length (seconds)', value: 5, min: 1, max: 60 },
      { id: 'w', type: 'select', label: 'Width', value: '480', options: [['240', '240 px'], ['320', '320 px'], ['480', '480 px'], ['640', '640 px'], ['800', '800 px']] },
      { id: 'fps', type: 'select', label: 'Smoothness', value: '12', options: [['8', '8 frames/s (smaller)'], ['12', '12 frames/s'], ['15', '15 frames/s'], ['24', '24 frames/s (smoother)']] }],
    async run({ files, o, progress }) {
      const f = files[0]; bigWarn(files); const info = await probe(f); const s = parseT(o.start) || 0, d = Math.max(0.5, Math.min(60, +o.dur || 5));
      if (info.duration && s >= info.duration) throw new Error('The start is after the end of the video (' + fmtT(info.duration) + ').');
      const inp = 'in.' + ext(f.name);
      const fc = 'fps=' + o.fps + ',scale=' + o.w + ':-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle';
      const r = await ffmpeg([{ path: inp, bytes: f.bytes }], ['-ss', String(s), '-t', String(d), '-i', inp, '-filter_complex', fc, '-loop', '0', 'out.gif'], ['out.gif'], progress, Math.min(d, (info.duration || d) - s));
      return { outputs: [{ name: base(f.name) + '.gif', data: r.files['out.gif'] }] };
    } });

  add({ id: 'mmerge', name: 'Merge video or audio', desc: 'Join several videos, or several sound files, one after the other.', accept: VIDEO + ',' + AUDIO, min: 2, action: 'Merge', note: NOTE + ' Videos are resized to match the first one.',
    async run({ files, progress }) {
      bigWarn(files);
      const infos = []; for (const f of files) infos.push(await probe(f));
      const allAudio = infos.every(i => !i.video), anyAudio = infos.some(i => i.audio);
      if (!allAudio && infos.some(i => !i.video)) throw new Error('Mix of video and audio-only files: merge videos together, or sound files together.');
      const ins = files.map((f, i) => ({ path: 'in' + i + '.' + ext(f.name), bytes: f.bytes }));
      const total = infos.reduce((a, i) => a + i.duration, 0);
      let args, out;
      if (allAudio) {
        out = 'out.mp3';
        args = ins.flatMap(x => ['-i', x.path]).concat(['-filter_complex', ins.map((_, i) => '[' + i + ':a:0]').join('') + 'concat=n=' + ins.length + ':v=0:a=1[a]', '-map', '[a]', '-c:a', 'libmp3lame', '-q:a', '2', out]);
      } else {
        out = 'out.mp4'; const W0 = infos[0].w - infos[0].w % 2 || 1280, H0 = infos[0].h - infos[0].h % 2 || 720;
        const pre = []; const parts = [];
        ins.forEach((x, i) => {
          pre.push('-i', x.path);
          let f = '[' + i + ':v:0]scale=' + W0 + ':' + H0 + ':force_original_aspect_ratio=decrease,pad=' + W0 + ':' + H0 + ':(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v' + i + ']';
          if (anyAudio) f += ';' + (infos[i].audio ? '[' + i + ':a:0]aresample=44100,aformat=channel_layouts=stereo[a' + i + ']' : 'anullsrc=r=44100:cl=stereo,atrim=duration=' + (infos[i].duration || 1) + '[a' + i + ']');
          parts.push(f);
        });
        const cat = ins.map((_, i) => '[v' + i + ']' + (anyAudio ? '[a' + i + ']' : '')).join('') + 'concat=n=' + ins.length + ':v=1:a=' + (anyAudio ? 1 : 0) + '[v]' + (anyAudio ? '[a]' : '');
        args = pre.concat(['-filter_complex', parts.join(';') + ';' + cat, '-map', '[v]'].concat(anyAudio ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '160k'] : []), ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-movflags', '+faststart', out]);
      }
      const r = await ffmpeg(ins, args, [out], progress, total);
      return { outputs: [{ name: 'merged.' + ext(out), data: r.files[out] }], message: files.length + ' files joined, ' + fmtT(total) + ' in total.' };
    } });

  for (const t of T) { TOOLS.list.push(t); TOOLS.byId[t.id] = t; }
  return { ffmpeg, probe, kill, list: T };
})();
