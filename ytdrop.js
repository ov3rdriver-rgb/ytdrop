// ytdrop.js is part of YTDrop. Copyright (C) 2026 Brendan Fernandes.
// YTDrop is free software, licensed under the GNU Affero General Public License v3
// or later. See LICENSE.txt. It comes WITHOUT ANY WARRANTY.

// ytdrop.js - Node for Max script behind the YTDrop Max for Live device.
//
// Messages from the patcher (all handled below):
//   url <text>        remember the link (sent by the URL box)
//   section <text>    optional clip range, e.g. "1:00-1:30", "45-", "-0:30"
//   format <wav|flac|mp3|m4a>
//   reset             forget url + section (sent before the text boxes re-send)
//   grab              download the remembered url
//   paste             read a link from the clipboard, then grab
//   cancel            kill the running download
//   drag              pop the drag chip for the last finished file
//   reveal            show the last file in Explorer
//   openfolder        open the download folder
//   folder <path>     change the download folder (default: User Library/Samples/YTDrop)
//   ytdlp <path>      override the yt-dlp.exe location
//   update            run yt-dlp -U
//
// Messages back to the patcher (left outlet of node.script):
//   status <text>     one-line status for the display
//   name <text>       file name of the last finished download
//   file <path>       full path of the last finished download
//   info <text>       tempo / meter / key line, e.g. "128 BPM · 4/4 · A min 8A (rel. C maj)"
//   progress <0-100>  download progress
//   seturl <text>     fills the URL box after a paste
//   ready             bang once the script is up
//   hint <text>       help text for the large box (differs per platform)
//   done              bang when a download finished OK
//
// Extra messages in: trim 0/1 (remove silence at the start, default on), analyze 0/1 (key+tempo detection, default on), tag 0/1 (rename file
// with " - 128bpm Am", default on).

const maxApi = require('max-api');
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HERE = __dirname;
const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
const EXE = IS_WIN ? '.exe' : '';
const FORMATS = ['wav', 'flac', 'mp3', 'm4a'];

const state = {
  url: '',
  section: '',
  format: 'wav',
  folder: null,
  proc: null,
  lastFile: null,
  chip: null,
  tools: null,
  ytdlpOverride: null,
  supportsJsRuntimes: null,
  analyze: true,   // detect key + tempo after each download
  tag: true,       // append " - 128bpm Am" to the file name
  analyzer: null,
  trim: true,      // remove the silence at the start of each download
  cancelled: false,
};

// ---------- helpers ----------

function post(...a) { maxApi.post('[ytdrop] ' + a.join(' ')); }
function status(t) {
  let s = String(t).replace(/\s+/g, ' ').trim();
  if (s.length > 88) s = s.slice(0, 85) + '...';
  maxApi.outlet('status', s);
}

function argsToText(args) {
  const a = args.map(String);
  if (a.length && a[0] === 'text') a.shift(); // textedit may prefix its output with "text"
  return a.join(' ').trim();
}

function which(exe) {
  try {
    const r = spawnSync(IS_WIN ? 'where.exe' : 'which', [exe], { encoding: 'utf8', windowsHide: true });
    if (r.status === 0) {
      const lines = r.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (lines.length) return lines[0];
    }
  } catch (e) { /* ignore */ }
  return null;
}

// winget "portable" installs land in %LOCALAPPDATA%\Microsoft\WinGet\Packages\<id>\[<subdir>\bin\]name.exe
function wingetPackageExe(name) {
  if (!IS_WIN) return null;
  const root = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  let pkgs = [];
  try { pkgs = fs.readdirSync(root); } catch (e) { return null; }
  for (const pkg of pkgs) {
    const d = path.join(root, pkg);
    const direct = path.join(d, name + '.exe');
    if (fs.existsSync(direct)) return direct;
    let subs = [];
    try { subs = fs.readdirSync(d); } catch (e) { continue; }
    for (const sub of subs) {
      for (const c of [path.join(d, sub, 'bin', name + '.exe'), path.join(d, sub, name + '.exe')]) {
        if (fs.existsSync(c)) return c;
      }
    }
  }
  return null;
}

// Live on macOS starts Node for Max with a minimal PATH, so Homebrew and friends are checked by hand
function unixCandidates(name) {
  const home = os.homedir();
  return [
    path.join('/opt/homebrew/bin', name),
    path.join('/usr/local/bin', name),
    path.join(home, '.deno', 'bin', name),
    path.join(home, '.local', 'bin', name),
    path.join('/usr/bin', name),
  ];
}

function findTool(name) {
  const cands = [path.join(HERE, 'bin', name + EXE)];
  if (IS_WIN) cands.push(path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', name + '.exe'));
  else cands.push(...unixCandidates(name));
  for (const c of cands) if (c && fs.existsSync(c)) return c;
  // winget's copy beats whatever is first on PATH: other apps ship crippled ffmpeg builds
  // (e.g. one without HTTPS support) under names that shadow the real thing.
  return wingetPackageExe(name) || which(name);
}

function getTools(refresh) {
  if (state.tools && !refresh) return state.tools;
  const ytdlp = state.ytdlpOverride || findTool('yt-dlp');
  const ffmpeg = findTool('ffmpeg');
  const deno = findTool('deno');
  state.tools = { ytdlp, ffmpeg, deno };
  post('yt-dlp:', ytdlp || 'NOT FOUND', '| ffmpeg:', ffmpeg || 'NOT FOUND', '| deno:', deno || 'none (using node)');
  return state.tools;
}

function ytdlpSupportsJsRuntimes(ytdlp) {
  if (state.supportsJsRuntimes !== null) return state.supportsJsRuntimes;
  try {
    const r = spawnSync(ytdlp, ['--help'], { encoding: 'utf8', windowsHide: true, timeout: 20000 });
    state.supportsJsRuntimes = /--js-runtimes/.test(r.stdout || '');
  } catch (e) {
    state.supportsJsRuntimes = false;
  }
  return state.supportsJsRuntimes;
}

// The User Library can be anywhere (another drive, OneDrive, ...). Live records its location in
// Library.cfg in the preferences folder of each Live version; the newest file wins.
function liveUserLibrary() {
  const home = os.homedir();
  const prefRoot = IS_MAC
    ? path.join(home, 'Library', 'Preferences', 'Ableton')
    : path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'Ableton');
  let best = null;
  try {
    for (const d of fs.readdirSync(prefRoot)) {
      if (!/^Live \d/.test(d)) continue;
      const cfg = IS_MAC ? path.join(prefRoot, d, 'Library.cfg') : path.join(prefRoot, d, 'Preferences', 'Library.cfg');
      try { const t = fs.statSync(cfg).mtimeMs; if (!best || t > best.t) best = { cfg, t }; } catch (e) { /* no cfg in this version */ }
    }
    if (!best) return null;
    const xml = fs.readFileSync(best.cfg, 'utf8');
    const block = (xml.match(/<UserLibrary>([\s\S]*?)<\/UserLibrary>/) || [])[1] || '';
    const dir = (block.match(/<ProjectPath Value="([^"]*)"/) || [])[1];
    const name = (block.match(/<ProjectName Value="([^"]*)"/) || [])[1] || 'User Library';
    if (!dir) return null;
    const lib = path.join(dir.replace(/&amp;/g, '&'), name.replace(/&amp;/g, '&'));
    return fs.existsSync(lib) ? lib : null;
  } catch (e) {
    return null;
  }
}

function defaultFolder() {
  const home = os.homedir();
  const fromLive = liveUserLibrary();
  if (fromLive) return path.join(fromLive, 'Samples', 'YTDrop');
  // Live's default User Library: Documents\Ableton on Windows, ~/Music/Ableton on macOS
  const userLib = IS_MAC ? path.join(home, 'Music', 'Ableton', 'User Library') : path.join(home, 'Documents', 'Ableton', 'User Library');
  return fs.existsSync(userLib) ? path.join(userLib, 'Samples', 'YTDrop') : path.join(home, IS_MAC ? 'Music' : 'Documents', 'YTDrop');
}

function downloadFolder() {
  const dir = state.folder || defaultFolder();
  try {
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  } catch (e) {
    post('cannot create folder', dir + ':', e.message);
    if (state.folder) { state.folder = null; status('folder not usable, back to the default'); return downloadFolder(); }
    const fallback = path.join(os.tmpdir(), 'YTDrop');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

// "1:00-1:30" | "1:00-" | "-0:30" | "45-90" | "1:00"  ->  "*1:00-1:30" etc (yt-dlp syntax)
function parseSection(text) {
  let s = (text || '').replace(/\s+/g, '');
  if (!s) return null;
  s = s.replace(/to/i, '-');
  let m = s.match(/^([\d:.]*)-([\d:.]*)$/);
  if (!m) {
    if (/^[\d:.]+$/.test(s)) m = [s, s, ''];
    else return null;
  }
  const start = m[1] || '0';
  const end = m[2] || 'inf';
  return `*${start}-${end}`;
}

function extractUrl(text) {
  const m = String(text || '').match(/https?:\/\/[^\s"'<>]+/i);
  return m ? m[0] : '';
}

function killTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  if (IS_WIN) {
    try { spawnSync('taskkill', ['/pid', String(proc.pid), '/t', '/f'], { windowsHide: true }); } catch (e) { /* ignore */ }
  } else {
    try { process.kill(-proc.pid, 'SIGKILL'); } catch (e) { try { proc.kill('SIGKILL'); } catch (e2) { /* ignore */ } }
  }
}

// fire-and-forget launch of a desktop helper; a missing command is reported, never fatal
function launch(cmd, args) {
  try {
    const p = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    p.on('error', (e) => { post('could not run', cmd + ':', e.message); status('could not open ' + cmd); });
    p.unref();
  } catch (e) { post('could not run', cmd + ':', e.message); }
}

function revealFile(file) {
  if (IS_WIN) launch('explorer.exe', ['/select,' + file]);
  else if (IS_MAC) launch('open', ['-R', file]);
  else launch('xdg-open', [path.dirname(file)]);
}

function openFolder(dirPath) {
  if (IS_WIN) launch('explorer.exe', [dirPath]);
  else launch(IS_MAC ? 'open' : 'xdg-open', [dirPath]);
}

// text under the file name in the device; the drag chip exists on Windows only
function tileHint() {
  if (IS_WIN) return '1. paste a link   2. Grab   3. click this box: an orange chip appears under your mouse.\nDrag the chip onto a track, into Simpler, or anywhere Live takes a file.';
  return '1. paste a link   2. Grab   3. drag the file from the browser of Live: User Library > Samples > YTDrop.\nClick this box to show the file in Finder.';
}

// ---------- drag chip ----------

function chipExe() {
  if (!IS_WIN) return null; // DragChip is a Windows program; macOS users drag from Live's browser
  const exe = path.join(HERE, 'DragChip.exe');
  if (fs.existsSync(exe)) return exe;
  const src = path.join(HERE, 'DragChip.cs');
  const csc = path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  if (fs.existsSync(src) && fs.existsSync(csc)) {
    post('building DragChip.exe ...');
    const r = spawnSync(csc, ['/nologo', '/target:winexe', '/optimize+', '/out:' + exe,
      '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll', src], { encoding: 'utf8', windowsHide: true });
    if (r.status === 0 && fs.existsSync(exe)) return exe;
    post('DragChip build failed:', (r.stdout || '') + (r.stderr || ''));
  }
  return null;
}

function showChip(file) {
  if (!IS_WIN) { revealFile(file); status('drag the file from Finder or from the browser of Live'); return; }
  const exe = chipExe();
  if (!exe) { status('no drag helper - use Reveal and drag from Explorer'); return; }
  if (!state.chip || state.chip.exitCode !== null) {
    state.chip = spawn(exe, [], { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true });
    state.chip.on('exit', () => { state.chip = null; });
    state.chip.on('error', (e) => { post('DragChip error:', e.message); state.chip = null; });
  }
  try { state.chip.stdin.write('show ' + file + '\n'); } catch (e) { post('DragChip write failed:', e.message); }
}

function hideChip() {
  if (state.chip && state.chip.exitCode === null) {
    try { state.chip.stdin.write('hide\n'); } catch (e) { /* ignore */ }
  }
}

// ---------- download ----------

function grab() {
  if (state.proc) { status('already downloading - press Cancel first'); return; }
  const url = extractUrl(state.url);
  if (!url) { status('paste a YouTube / SoundCloud link first'); return; }

  const tools = getTools();
  if (!tools.ytdlp) {
    status('yt-dlp not found - run:  winget install yt-dlp.yt-dlp');
    return;
  }
  if (!tools.ffmpeg) post('WARNING: ffmpeg not found; conversion to', state.format, 'will fail');

  const dir = downloadFolder();
  const fmt = FORMATS.includes(state.format) ? state.format : 'wav';
  const section = parseSection(state.section);
  // a clip range with its own start time is taken literally: the user chose that start
  const trim = state.trim && !!tools.ffmpeg && (!section || section.startsWith('*0-'));
  const dlFmt = trim ? 'wav' : fmt; // trim.js makes the final format from a lossless file
  state.cancelled = false;
  const args = [
    url,
    '--no-playlist',
    '--no-warnings',
    '--newline',
    '--progress',
    '--progress-template', 'download:[dl] %(progress._percent_str)s %(progress._speed_str)s',
    '-f', 'bestaudio/best',
    '-x', '--audio-format', dlFmt, '--audio-quality', '0',
    '--force-overwrites',
    '--no-mtime',
    '--windows-filenames',
    '-o', path.join(dir, '%(title).120B [%(id)s]' + (trim ? TRIM_TMP : '') + '.%(ext)s'),
    '--print', 'after_move:filepath',
    '--no-simulate',
  ];
  if (tools.ffmpeg) args.push('--ffmpeg-location', path.dirname(tools.ffmpeg));
  if (ytdlpSupportsJsRuntimes(tools.ytdlp)) {
    // YouTube needs a JS runtime for its challenge scripts. Deno is yt-dlp's favourite;
    // point at it explicitly (it may not be on PATH), else hand over the node.exe running this script.
    if (tools.deno) args.push('--js-runtimes', 'deno:' + tools.deno);
    else args.push('--js-runtimes', 'node:' + process.execPath);
  }
  if (section) args.push('--download-sections', section, '--force-keyframes-at-cuts');

  hideChip();
  maxApi.outlet('info', '');
  const startedAt = Date.now();
  let stage = section ? 'downloading clip (ffmpeg, no progress available)' : 'fetching info';
  let lastStatusAt = 0;
  const say = (text, frac) => {
    lastStatusAt = Date.now();
    status(text);
    if (frac !== undefined) maxApi.outlet('progress', Math.round(Math.max(0, Math.min(1, frac)) * 100));
  };
  const elapsed = () => Math.round((Date.now() - startedAt) / 1000) + 's';
  maxApi.outlet('name', 'downloading ...');
  say('starting ' + (section ? section.slice(1) + ' of ' : '') + url, 0);
  post('yt-dlp', args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' '));

  let proc;
  try {
    proc = spawn(tools.ytdlp, args, {
      windowsHide: true,
      detached: !IS_WIN,
      cwd: dir,
      // make yt-dlp print file names as UTF-8 so titles with accents/emoji round-trip
      env: Object.assign({}, process.env, { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }),
    });
  } catch (e) {
    status('failed to start yt-dlp: ' + e.message);
    return;
  }
  state.proc = proc;

  // heartbeat: if nothing has been said for a while, show the stage and elapsed time
  const ticker = setInterval(() => {
    if (Date.now() - lastStatusAt > 2500) {
      lastStatusAt = Date.now();
      status(stage + ' ... ' + elapsed());
    }
  }, 1000);

  let filepath = null;
  let lastError = '';
  const buffers = { out: '', err: '' };

  const onLine = (line) => {
    const l = line.trim();
    if (!l) return;
    if (l.startsWith('[dl]')) {
      const m = l.match(/([\d.]+)%\s*(\S+)?/);
      const pct = m ? parseFloat(m[1]) : NaN;
      if (!isNaN(pct)) {
        if (pct >= 100) {
          stage = 'converting to ' + fmt;
          say(stage + ' ...', 1);
          maxApi.outlet('name', 'converting ...');
        } else {
          stage = 'downloading';
          say('downloading ' + pct.toFixed(0) + '%' + (m[2] ? '  ' + m[2] : ''), pct / 100);
          maxApi.outlet('name', 'downloading ' + pct.toFixed(0) + '%');
        }
      } else {
        say('downloading ' + l.slice(4).trim());
      }
      return;
    }
    if (/^[A-Za-z]:\\/.test(l)) { filepath = l; return; }
    if (/^ERROR/i.test(l)) { lastError = l.replace(/^ERROR:\s*/i, ''); post(l); return; }
    if (/^\[(ExtractAudio|Merger|download)\]/.test(l)) { stage = l.replace(/^\[\w+\]\s*/, ''); say(stage); }
    post(l);
  };

  // yt-dlp said OK but the printed path didn't resolve: take the newest matching file instead
  const newestOutput = () => {
    try {
      const files = fs.readdirSync(dir)
        .filter((f) => f.toLowerCase().endsWith((trim ? TRIM_TMP : '') + '.' + dlFmt))
        .map((f) => ({ f: path.join(dir, f), t: fs.statSync(path.join(dir, f)).mtimeMs }))
        .filter((x) => x.t >= startedAt - 5000)
        .sort((a, b) => b.t - a.t);
      return files.length ? files[0].f : null;
    } catch (e) {
      return null;
    }
  };
  const feed = (key) => (chunk) => {
    buffers[key] += chunk.toString('utf8');
    const parts = buffers[key].split(/\r?\n/);
    buffers[key] = parts.pop();
    parts.forEach(onLine);
  };
  proc.stdout.on('data', feed('out'));
  proc.stderr.on('data', feed('err'));
  proc.on('error', (e) => { clearInterval(ticker); status('yt-dlp error: ' + e.message); state.proc = null; });
  proc.on('close', (code) => {
    clearInterval(ticker);
    if (buffers.out) onLine(buffers.out);
    if (buffers.err) onLine(buffers.err);
    state.proc = null;
    if (code === 0) {
      if (!filepath || !fs.existsSync(filepath)) {
        post('printed path not found (' + (filepath || 'none') + '), scanning folder');
        filepath = newestOutput();
      }
    }
    if (code === 0 && filepath) {
      maxApi.outlet('progress', 100);
      const next = (file) => { maxApi.outlet('name', path.basename(file)); analyzeAndFinish(file, tools, startedAt); };
      if (trim) trimStart(filepath, fmt, tools, next);
      else next(filepath);
    } else if (code === null || state.cancelled) {
      say('cancelled', 0);
      maxApi.outlet('name', 'cancelled');
    } else {
      say('failed: ' + (lastError || ('yt-dlp exit ' + code + ', no output file found')), 0);
      maxApi.outlet('name', 'failed');
    }
  });
}

// ---------- silence at the start ----------

const TRIM_TMP = '.ytdrop-tmp';

// Makes the final file from the temporary WAV, without the silence at its start. If that fails,
// the untrimmed WAV is kept, so a download is never lost.
function trimStart(tmp, fmt, tools, next) {
  const base = tmp.slice(0, -path.extname(tmp).length).replace(TRIM_TMP, '');
  const out = base + '.' + fmt;
  status('removing silence at the start ...');
  const proc = spawn(process.execPath, [path.join(HERE, 'trim.js'), tmp, out, tools.ffmpeg], { windowsHide: true, detached: !IS_WIN });
  state.proc = proc;
  let text = '', ended = false;
  proc.stdout.on('data', (d) => { text += d; });
  proc.stderr.on('data', (d) => { text += d; });
  const end = (why) => {
    if (ended) return;
    ended = true;
    state.proc = null;
    const drop = (f) => { try { fs.unlinkSync(f); } catch (e) { /* not there */ } };
    if (state.cancelled) {
      drop(tmp); drop(out);
      maxApi.outlet('progress', 0); maxApi.outlet('name', 'cancelled'); status('cancelled');
      return;
    }
    let r = null;
    try { r = JSON.parse(text.trim().split(/\r?\n/).pop()); } catch (e) { /* handled below */ }
    if (r && !r.error && fs.existsSync(out)) {
      drop(tmp);
      post('silence removed at the start:', r.trimmedMs + ' ms');
      next(out);
      return;
    }
    post('trim failed, keeping the untrimmed WAV:', (r && r.error) || why || text.trim());
    const wav = base + '.wav';
    try { if (out !== wav) drop(out); fs.renameSync(tmp, wav); next(wav); } catch (e) { status('failed: ' + e.message); maxApi.outlet('name', 'failed'); }
  };
  proc.on('error', (e) => end(e.message));
  proc.on('close', () => end());
}

// ---------- key + tempo ----------

// meter is shown only when the detector is reasonably sure; "?" marks a weaker guess
function meterText(a) {
  if (!a.meter) return '';
  const unstable = a.tempoKind === 'varies' || a.tempoKind === 'free';
  if (a.meterConfidence < (unstable ? 0.5 : 0.35)) return '';
  return a.meter + (a.meterConfidence < 0.6 ? '?' : '');
}

function describeAnalysis(a) {
  const bits = [];
  if (a.bpm) {
    const range = (a.bpmLo && a.bpmHi) ? a.bpmLo + '-' + a.bpmHi : '';
    let b;
    if (a.tempoKind === 'free') b = 'free tempo ~' + a.bpm + (range ? ' (' + range + ')' : '');
    else if (a.tempoKind === 'varies') b = '~' + a.bpm + ' BPM (' + range + ', varies)';
    else if (a.tempoKind === 'drifts') b = '~' + a.bpm + ' BPM (' + range + ')';
    else { b = a.bpm + ' BPM'; if (a.bpmAgree === false && a.bpmAlt) b += ' (or ' + a.bpmAlt + '?)'; }
    bits.push(b);
  }
  const m = meterText(a);
  if (m) bits.push(m);
  if (a.key) {
    const short = (t) => t.replace('minor', 'min').replace('major', 'maj');
    bits.push(a.key + ' ' + short(a.scale) + (a.camelot ? ' ' + a.camelot : '') + (a.relative ? ' (rel. ' + short(a.relative) + ')' : ''));
  }
  return bits.join(' · ');
}

function tagName(file, a) {
  const ext = path.extname(file);
  const base = path.basename(file, ext);
  let tempo = '';
  if (a.bpm) tempo = a.tempoKind === 'free' ? 'free' : (a.tempoKind === 'varies' || a.tempoKind === 'drifts' ? '~' : '') + a.bpm + 'bpm';
  const m = meterText(a);
  const meter = (m && !m.endsWith('?') && m !== '4/4') ? m.replace('/', '-') : '';
  const key = a.key ? a.key + (a.scale === 'minor' ? 'm' : '') : '';
  const tag = [tempo, meter, key].filter(Boolean).join(' ');
  if (!tag) return file;
  return path.join(path.dirname(file), base + ' - ' + tag + ext);
}

function finish(filepath, startedAt, note) {
  state.lastFile = filepath;
  const name = path.basename(filepath);
  maxApi.outlet('name', name);
  maxApi.outlet('file', filepath);
  maxApi.outlet('progress', 100);
  status('ready: ' + name + '  (' + Math.round((Date.now() - startedAt) / 1000) + 's' + (note ? ', ' + note : '') + ')');
  maxApi.outlet('done');
}

// Runs analyze.js on a file in a child process (Max's own node.exe, so the device stays responsive).
// cb(err, result): result is the JSON analyze.js printed.
function runAnalysis(file, tools, onTick, cb) {
  const script = path.join(HERE, 'analyze.js');
  if (!fs.existsSync(script) || !tools.ffmpeg) { cb(new Error('analyze.js or ffmpeg missing')); return; }
  const t0 = Date.now();
  let lastTick = Date.now();
  const ticker = setInterval(() => {
    if (Date.now() - lastTick > 2500) { lastTick = Date.now(); onTick(Math.round((Date.now() - t0) / 1000)); }
  }, 1000);
  const proc = spawn(process.execPath, [script, file, tools.ffmpeg], { windowsHide: true });
  state.analyzer = proc;
  let out = '', err = '';
  proc.stdout.on('data', (d) => { out += d; });
  proc.stderr.on('data', (d) => { err += d; });
  proc.on('error', (e) => { clearInterval(ticker); state.analyzer = null; cb(e); });
  proc.on('close', (code) => {
    clearInterval(ticker);
    state.analyzer = null;
    let a = null;
    try { a = JSON.parse(out.trim().split(/\r?\n/).pop()); } catch (e) { /* fallthrough */ }
    if (code !== 0 || !a || a.error) { cb(new Error((a && a.error) || err.trim() || ('exit ' + code))); return; }
    a.elapsed = Math.round((Date.now() - t0) / 1000);
    cb(null, a);
  });
}

function analyzeAndFinish(filepath, tools, startedAt) {
  if (!state.analyze) { maxApi.outlet('info', ''); finish(filepath, startedAt); return; }
  status('analysing key & tempo ...');
  maxApi.outlet('info', 'analysing key & tempo ...');
  runAnalysis(filepath, tools, (secs) => status('analysing key & tempo ... ' + secs + 's'), (err, a) => {
    if (err) {
      post('analysis failed:', err.message);
      maxApi.outlet('info', 'key/tempo analysis failed (see Max console)');
      finish(filepath, startedAt, 'no analysis');
      return;
    }
    post('analysis:', JSON.stringify(a));
    maxApi.outlet('info', describeAnalysis(a));
    let finalPath = filepath;
    if (state.tag) {
      const tagged = tagName(filepath, a);
      try {
        if (tagged !== filepath) {
          if (fs.existsSync(tagged)) fs.unlinkSync(tagged);
          fs.renameSync(filepath, tagged);
          finalPath = tagged;
        }
      } catch (e) { post('could not rename:', e.message); }
    }
    finish(finalPath, startedAt, 'analysed in ' + a.elapsed + 's');
  });
}

function readClipboard() {
  try {
    const r = IS_WIN
      ? spawnSync('powershell.exe', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], { encoding: 'utf8', windowsHide: true, timeout: 5000 })
      : spawnSync(IS_MAC ? 'pbpaste' : 'xclip', IS_MAC ? [] : ['-selection', 'clipboard', '-o'], { encoding: 'utf8', timeout: 5000 });
    return (r.stdout || '').trim();
  } catch (e) {
    return '';
  }
}

// ---------- handlers ----------

maxApi.addHandlers({
  url: (...args) => { state.url = argsToText(args); },
  section: (...args) => { state.section = argsToText(args); },
  format: (f) => { state.format = String(f).toLowerCase(); },
  reset: () => { state.url = ''; state.section = ''; },
  grab: () => grab(),
  paste: () => {
    const url = extractUrl(readClipboard());
    if (!url) { status('clipboard has no link'); return; }
    state.url = url;
    maxApi.outlet('seturl', url);
    grab();
  },
  cancel: () => {
    if (state.analyzer) { killTree(state.analyzer); return; }
    if (!state.proc) { status('nothing to cancel'); return; }
    state.cancelled = true;
    killTree(state.proc);
  },
  analyze: (v) => { state.analyze = !!Number(v); status('key/tempo analysis ' + (state.analyze ? 'on' : 'off')); },
  trim: (v) => { state.trim = !!Number(v); status('silence removal ' + (state.trim ? 'on' : 'off')); },
  tag: (v) => { state.tag = !!Number(v); status('file name tagging ' + (state.tag ? 'on' : 'off')); },
  drag: () => {
    if (!state.lastFile || !fs.existsSync(state.lastFile)) { status('nothing downloaded yet'); return; }
    showChip(state.lastFile);
  },
  reveal: () => {
    if (!state.lastFile || !fs.existsSync(state.lastFile)) { status('nothing downloaded yet'); return; }
    revealFile(state.lastFile);
  },
  openfolder: () => {
    openFolder(downloadFolder());
  },
  folder: (...args) => {
    const p = argsToText(args);
    state.folder = p || null;
    status('folder: ' + downloadFolder());
  },
  ytdlp: (...args) => {
    const p = argsToText(args);
    state.ytdlpOverride = p || null;
    state.supportsJsRuntimes = null;
    getTools(true);
  },
  update: () => {
    const tools = getTools(true);
    if (!tools.ytdlp) { status('yt-dlp not found'); return; }
    status('updating yt-dlp ...');
    const r = spawn(tools.ytdlp, ['-U'], { windowsHide: true });
    let out = '';
    r.stdout.on('data', (d) => { out += d; });
    r.stderr.on('data', (d) => { out += d; });
    r.on('close', () => { const last = out.trim().split(/\r?\n/).pop() || 'done'; status(last); post(out); state.supportsJsRuntimes = null; });
  },
  [maxApi.MESSAGE_TYPES.ALL]: (handled, ...args) => {
    if (!handled) post('unknown message:', args.join(' '));
  },
});

process.on('exit', () => { killTree(state.proc); if (state.chip) { try { state.chip.stdin.write('quit\n'); } catch (e) { /* ignore */ } } });

getTools();
if (IS_WIN) chipExe();
maxApi.outlet('hint', tileHint());
if (!IS_WIN) post('platform:', process.platform, '(beta: no drag chip, use the browser of Live)');
post('download folder:', downloadFolder());
maxApi.outlet('ready');
status('ready - paste a link and hit Grab');
