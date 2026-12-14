// trim.js is part of YTDrop. Copyright (C) 2026 Brendan Fernandes.
// YTDrop is free software, licensed under the GNU Affero General Public License v3
// or later. See LICENSE.txt. It comes WITHOUT ANY WARRANTY.

// trim.js - removes the silence at the start of a file and writes the final format.
//
//   node trim.js "<input>" "<output>" "<ffmpeg.exe>"
//
// The cut is 2 ms before the first sample above -60 dBFS. The input is the lossless WAV from
// yt-dlp, so MP3 and M4A are encoded one time only. Prints one JSON line: { "trimmedMs": 51.2 }

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const THRESHOLD = Math.pow(10, -60 / 20);
const PREROLL_S = 0.002;
const MIN_TRIM_S = 0.003;
const SCAN_S = 60; // a longer silence is left alone
const RATE = 48000, CH = 2;

const CODEC = {
  '.wav': ['-c:a', 'pcm_s16le'],
  '.flac': ['-c:a', 'flac'],
  '.mp3': ['-c:a', 'libmp3lame', '-q:a', '0'],
  '.m4a': ['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'],
};

function fail(msg) { process.stdout.write(JSON.stringify({ error: msg }) + '\n'); process.exit(1); }

const [input, output, ffmpeg = 'ffmpeg'] = process.argv.slice(2);
if (!input || !output) fail('usage: trim.js <input> <output> <ffmpeg>');
const codec = CODEC[path.extname(output).toLowerCase()];
if (!codec) fail('unknown format: ' + output);

const dec = spawnSync(ffmpeg, ['-v', 'error', '-i', input, '-t', String(SCAN_S), '-ac', String(CH), '-ar', String(RATE), '-f', 'f32le', '-'],
  { maxBuffer: 1 << 28, windowsHide: true });
if (dec.error || dec.status !== 0) fail('decode failed: ' + ((dec.error && dec.error.message) || dec.stderr.toString().trim()));

let first = -1;
for (let i = 0; i + 4 <= dec.stdout.length; i += 4) {
  if (Math.abs(dec.stdout.readFloatLE(i)) > THRESHOLD) { first = Math.floor(i / 4 / CH); break; }
}
let cut = first > 0 ? first / RATE - PREROLL_S : 0;
if (cut < MIN_TRIM_S) cut = 0;

const enc = spawnSync(ffmpeg, ['-v', 'error', '-y', '-i', input, '-vn', '-map_metadata', '-1',
  ...(cut ? ['-af', 'atrim=start=' + cut.toFixed(6) + ',asetpts=PTS-STARTPTS'] : []), ...codec, output],
  { encoding: 'utf8', windowsHide: true });
if (enc.error || enc.status !== 0 || !fs.existsSync(output)) fail('encode failed: ' + ((enc.error && enc.error.message) || enc.stderr.trim()));
process.stdout.write(JSON.stringify({ trimmedMs: Math.round(cut * 10000) / 10 }) + '\n');
