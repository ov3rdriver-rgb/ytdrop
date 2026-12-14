// analyze.js is part of YTDrop. Copyright (C) 2026 Brendan Fernandes.
// YTDrop is free software, licensed under the GNU Affero General Public License v3
// or later. See LICENSE.txt. It comes WITHOUT ANY WARRANTY.

// analyze.js - key and tempo detection for YTDrop, run as a child process so the device stays responsive.
//
//   node analyze.js "<audio file>" "<ffmpeg.exe>"
//
// Prints one JSON line:
//   { "bpm": 128, "bpmConfidence": 3.1, "bpmAlt": 128.2, "bpmAgree": true,
//     "tempoKind": "steady" | "drifts" | "varies" | "free", "bpmLo": 126, "bpmHi": 129,
//     "meter": "4/4", "meterConfidence": 0.8, "feel": "straight" | "triplet",
//     "key": "A", "scale": "minor", "relative": "C major", "keyStrength": 0.84, "camelot": "8A", "seconds": 221.3 }
// Uses essentia.js (WebAssembly build of Essentia, https://essentia.upf.edu). ffmpeg decodes the
// file to mono 44.1 kHz float so every format YTDrop writes (wav/flac/mp3/m4a) works the same way.

const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const file = process.argv[2];
const ffmpeg = process.argv[3] || 'ffmpeg';
const MAX_SECONDS = 300; // analyse at most the first 5 minutes; plenty for key and tempo

function fail(msg) {
  process.stdout.write(JSON.stringify({ error: msg }) + '\n');
  process.exit(1);
}

if (!file) fail('no file given');

// ---- decode ----
const dec = spawnSync(ffmpeg, ['-v', 'error', '-i', file, '-t', String(MAX_SECONDS), '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'],
  { maxBuffer: 1 << 30, windowsHide: true });
if (dec.status !== 0 || !dec.stdout || dec.stdout.length < 44100 * 4 * 2) {
  fail('decode failed: ' + ((dec.stderr && dec.stderr.toString().trim()) || 'no audio'));
}
const raw = new Float32Array(dec.stdout.buffer, dec.stdout.byteOffset, Math.floor(dec.stdout.length / 4));
const audio = new Float32Array(raw); // own copy: aligned, and safe to hand to both analysers

// ---- analyse ----
let esLib;
try {
  esLib = require(path.join(__dirname, 'node_modules', 'essentia.js'));
} catch (e) {
  fail('essentia.js not installed next to analyze.js (run: npm install essentia.js)');
}
const essentia = new esLib.Essentia(esLib.EssentiaWASM);
const vec = essentia.arrayToVector(audio);

const key = essentia.KeyExtractor(vec);
const rhythm = essentia.RhythmExtractor2013(vec, 208, 'multifeature', 40);
let alt = null;
try { alt = essentia.PercivalBpmEstimator(vec).bpm; } catch (e) { /* optional */ }
vec.delete();

// ---- tidy up ----
const PITCH = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
// Camelot wheel: index by pitch class
const CAMELOT_MAJOR = { 0: '8B', 1: '3B', 2: '10B', 3: '5B', 4: '12B', 5: '7B', 6: '2B', 7: '9B', 8: '4B', 9: '11B', 10: '6B', 11: '1B' };
const CAMELOT_MINOR = { 0: '5A', 1: '12A', 2: '7A', 3: '2A', 4: '9A', 5: '4A', 6: '11A', 7: '6A', 8: '1A', 9: '8A', 10: '3A', 11: '10A' };

const pc = PITCH[key.key];
const scale = key.scale === 'major' ? 'major' : 'minor';
const keyName = pc === undefined ? key.key : NAMES[pc];
const camelot = pc === undefined ? '' : (scale === 'major' ? CAMELOT_MAJOR[pc] : CAMELOT_MINOR[pc]);
// relative key shares every note (A minor <-> C major); major/minor is the usual detector miss
const relPc = pc === undefined ? undefined : (scale === 'major' ? (pc + 9) % 12 : (pc + 3) % 12);
const relative = relPc === undefined ? '' : NAMES[relPc] + ' ' + (scale === 'major' ? 'minor' : 'major');

function tidyBpm(b) {
  const r = Math.round(b);
  return Math.abs(b - r) < 0.35 ? r : Math.round(b * 10) / 10;
}
const ratioClose = (a, b) => Math.abs(a / b - 1) < 0.03;
// RhythmExtractor2013 confidence: <1 poor, 1-1.5 fair, 1.5-3.5 good, >3.5 excellent.
// When it is unsure and the Percival estimator disagrees, Percival is the safer bet.
let bpm = rhythm.bpm;
let bpmAlt = alt;
const agree = alt ? (ratioClose(alt, bpm) || ratioClose(alt, bpm * 2) || ratioClose(alt, bpm / 2)) : null;
if (alt && !agree && rhythm.confidence < 1.5) { bpm = alt; bpmAlt = rhythm.bpm; }

// ---- tempo stability, time signature, feel (rhythm.js) ----
let rh = null;
try { rh = require(path.join(__dirname, 'rhythm.js')).analyzeRhythm(audio, bpm); } catch (e) { rh = null; }
let tempoKind = 'steady', bpmLo = null, bpmHi = null, meter = null, meterConfidence = 0, feel = 'straight';
let warp = null; // for "Warp clip": grid of tatum times (s), downbeat index, quarter notes per tatum, tatums per bar
if (rh && rh.tempo.kind !== 'unknown') {
  tempoKind = rh.tempo.kind;
  const q = rh.meter && rh.meter.confidence >= 0.35 ? rh.meter.quarterFactor : 1;
  bpm = rh.tempo.median * q; bpmLo = rh.tempo.lo * q; bpmHi = rh.tempo.hi * q;
  if (rh.meter) {
    meter = rh.meter.label; meterConfidence = rh.meter.confidence;
    warp = { grid: rh.meter.grid, downbeat: rh.meter.downbeat, quarterPerTatum: rh.meter.quarterPerTatum, tatumsPerBar: rh.meter.tatumsPerBar, gridPerBeat: rh.meter.gridPerBeat };
  } else if (rh.beats.length > 2) {
    warp = { grid: rh.beats, downbeat: 0, quarterPerTatum: 1, tatumsPerBar: 4, gridPerBeat: 1 };
  }
  feel = rh.feel;
}

const result = {
  bpm: tempoKind === 'steady' ? tidyBpm(bpm) : Math.round(bpm), // a decimal on a moving tempo is false precision
  bpmConfidence: Math.round(rhythm.confidence * 100) / 100,
  bpmAlt: bpmAlt ? tidyBpm(bpmAlt) : null,
  bpmAgree: agree,
  tempoKind,
  bpmLo: bpmLo ? Math.round(bpmLo) : null,
  bpmHi: bpmHi ? Math.round(bpmHi) : null,
  meter,
  meterConfidence,
  feel,
  key: keyName,
  scale,
  relative,
  keyStrength: Math.round(key.strength * 100) / 100,
  camelot,
  seconds: Math.round(audio.length / 44100 * 10) / 10,
};
// sidecar next to the audio: everything above plus the beat grid, read later by "Warp clip"
const sidecar = file + '.ytdrop.json';
try { fs.writeFileSync(sidecar, JSON.stringify(Object.assign({ version: 1, file: path.basename(file), warp }, result))); result.sidecar = sidecar; } catch (e) { result.sidecarError = e.message; }
process.stdout.write(JSON.stringify(result) + '\n');
