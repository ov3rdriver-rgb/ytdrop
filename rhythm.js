'use strict';
// rhythm.js is part of YTDrop. Copyright (C) 2026 Brendan Fernandes.
// YTDrop is free software, licensed under the GNU Affero General Public License v3
// or later. See LICENSE.txt. It comes WITHOUT ANY WARRANTY.

// rhythm.js - tempo stability (steady / drifting / rubato) and time-signature estimation for YTDrop.
//
//   const { analyzeRhythm } = require('./rhythm');
//   analyzeRhythm(float32Mono44100, globalBpm) ->
//     { tempo: { kind, median, lo, hi, spread, clarity },
//       meter: { label, family, halfBeatsPerBar, confidence, scores } | null,
//       feel: 'straight' | 'triplet', beats: [seconds...] }
//
// Pipeline (all plain JS, no dependencies):
//   1. multi-band spectral-flux onset envelope + chroma, ~100 frames/s
//   2. local tempo curve: windowed autocorrelation that follows the pulse from window to window
//   3. dynamic-programming beat tracker (Ellis 2007) with a time-varying period, so it can follow rubato
//   4. bar length: features sampled on a half-beat grid (accent, low-band accent, harmonic change,
//      chroma), autocorrelated; a comb over each candidate bar length picks the best-supported one
//   5. sub-beat profile decides straight vs triplet feel
//
// Honest limits: 3/4 vs 4/4 is fairly reliable on music with clear accents. 5 and 7 need a clear
// repeating pattern. 6/8 vs 3/4 vs "4/4 with triplets" is genuinely ambiguous. Free-time music gets
// "free tempo" and no meter.

const SR = 22050;
const N = 1024;
const HOP = 220;
const FPS = SR / HOP;

// ---------- small DSP helpers ----------

function decimate2(x) {
  const n = x.length >> 1;
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) y[i] = 0.5 * (x[2 * i] + x[2 * i + 1]);
  return y;
}

function makeFFT(n) {
  const levels = Math.round(Math.log2(n));
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < levels; b++) r |= ((i >> b) & 1) << (levels - 1 - b); rev[i] = r; }
  return function fft(re, im) {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = i, k = 0; j < i + half; j++, k += step) {
          const tre = re[j + half] * cos[k] + im[j + half] * sin[k];
          const tim = -re[j + half] * sin[k] + im[j + half] * cos[k];
          re[j + half] = re[j] - tre; im[j + half] = im[j] - tim;
          re[j] += tre; im[j] += tim;
        }
      }
    }
  };
}

function mean(a) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }
function percentile(sorted, p) {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
function median(a) { return percentile(Array.from(a).sort((x, y) => x - y), 0.5); }

// ---------- 1. features ----------

function extractFeatures(audio44) {
  const x = decimate2(audio44);
  const nFrames = Math.max(0, Math.floor((x.length - N) / HOP) + 1);
  const fft = makeFFT(N);
  const win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
  const re = new Float64Array(N), im = new Float64Array(N);
  const half = N / 2;
  const prev = new Float32Array(half + 1);
  const binHz = SR / N;
  const kLowEnd = Math.floor(150 / binHz), kMidEnd = Math.floor(2000 / binHz), kHighEnd = Math.min(half, Math.floor(8000 / binHz));
  const pcOfBin = new Int8Array(half + 1).fill(-1);
  for (let k = 1; k <= half; k++) {
    const f = k * binHz;
    if (f >= 55 && f <= 2000) pcOfBin[k] = ((Math.round(12 * Math.log2(f / 440)) % 12) + 12 + 9) % 12; // 0 = C
  }
  const envLow = new Float32Array(nFrames), envMid = new Float32Array(nFrames), envHigh = new Float32Array(nFrames);
  const chroma = new Float32Array(nFrames * 12);
  const rms = new Float32Array(nFrames);
  for (let t = 0; t < nFrames; t++) {
    const off = t * HOP;
    let e = 0;
    for (let i = 0; i < N; i++) { const v = x[off + i]; re[i] = v * win[i]; im[i] = 0; e += v * v; }
    rms[t] = Math.sqrt(e / N);
    fft(re, im);
    let lo = 0, mid = 0, hi = 0;
    for (let k = 1; k <= kHighEnd; k++) {
      const mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
      const lm = Math.log1p(mag);
      const d = lm - prev[k];
      prev[k] = lm;
      if (d > 0) { if (k <= kLowEnd) lo += d; else if (k <= kMidEnd) mid += d; else hi += d; }
      const pc = pcOfBin[k];
      if (pc >= 0) chroma[t * 12 + pc] += mag;
    }
    envLow[t] = lo; envMid[t] = mid; envHigh[t] = hi;
  }
  const mLow = mean(envLow) || 1, mMid = mean(envMid) || 1, mHigh = mean(envHigh) || 1;
  const envAll = new Float32Array(nFrames);
  for (let t = 0; t < nFrames; t++) envAll[t] = envLow[t] / mLow + envMid[t] / mMid + envHigh[t] / mHigh;

  // onset detection function: remove the slow-moving average, rectify, normalise
  const w = Math.round(0.6 * FPS);
  const odf = new Float32Array(nFrames);
  let acc = 0;
  const csum = new Float64Array(nFrames + 1);
  for (let t = 0; t < nFrames; t++) { acc += envAll[t]; csum[t + 1] = acc; }
  for (let t = 0; t < nFrames; t++) {
    const a = Math.max(0, t - w), b = Math.min(nFrames, t + w + 1);
    const v = envAll[t] - (csum[b] - csum[a]) / (b - a);
    odf[t] = v > 0 ? v : 0;
  }
  let sd = 0; const mo = mean(odf);
  for (let t = 0; t < nFrames; t++) sd += (odf[t] - mo) * (odf[t] - mo);
  sd = Math.sqrt(sd / Math.max(1, nFrames)) || 1;
  for (let t = 0; t < nFrames; t++) odf[t] /= sd;

  return { nFrames, envLow, envAll, odf, chroma, rms };
}

// ---------- 2. local tempo curve ----------

// For each 6 s window: autocorrelation of the onset envelope over beat periods within half an
// octave of the global tempo. A Viterbi search then picks one period per window so that the path
// is well supported, moves smoothly (rubato and drift are cheap, a jump to a 4:3 or 3:2 related
// pulse is not) and leans gently towards the global tempo.
function localTempoCurve(odf, bpm0) {
  const win = Math.round(6 * FPS), hop = Math.round(0.5 * FPS);
  const p0 = FPS * 60 / bpm0;
  const lMin = Math.max(8, Math.floor(p0 / 1.5)), lMax = Math.min(win >> 1, Math.ceil(p0 * 1.5));
  const nL = lMax - lMin + 1;
  if (nL < 3) return [];
  const frames = [], acfs = [], voiced = [];
  const seg = new Float64Array(win);
  for (let s0 = 0; s0 + win <= odf.length; s0 += hop) {
    let m = 0;
    for (let i = 0; i < win; i++) m += odf[s0 + i];
    m /= win;
    let r0 = 0;
    for (let i = 0; i < win; i++) { seg[i] = odf[s0 + i] - m; r0 += seg[i] * seg[i]; }
    r0 /= win;
    const acf = new Float64Array(nL + 2); // index 0 = lag lMin-1
    const ok = r0 >= 1e-4;
    if (ok) {
      for (let l = lMin - 1; l <= lMax + 1; l++) {
        let r = 0;
        for (let i = 0; i + l < win; i++) r += seg[i] * seg[i + l];
        acf[l - lMin + 1] = (r / (win - l)) / r0;
      }
    }
    frames.push(s0 + win / 2); acfs.push(acf); voiced.push(ok);
  }
  const W = frames.length;
  if (!W) return [];
  const oct = new Float64Array(nL);
  for (let i = 0; i < nL; i++) oct[i] = Math.log2((lMin + i) / p0);
  const PRIOR = 1.0, SMOOTH = 30, REACH = 0.15;
  let score = new Float64Array(nL);
  const back = [];
  for (let i = 0; i < nL; i++) score[i] = Math.max(0, acfs[0][i + 1]) - PRIOR * oct[i] * oct[i];
  for (let w = 1; w < W; w++) {
    const next = new Float64Array(nL);
    const bk = new Int16Array(nL);
    for (let i = 0; i < nL; i++) {
      let best = -Infinity, bj = i;
      for (let j = i; j >= 0 && oct[i] - oct[j] <= REACH; j--) { const d = oct[i] - oct[j]; const v = score[j] - SMOOTH * d * d; if (v > best) { best = v; bj = j; } }
      for (let j = i + 1; j < nL && oct[j] - oct[i] <= REACH; j++) { const d = oct[j] - oct[i]; const v = score[j] - SMOOTH * d * d; if (v > best) { best = v; bj = j; } }
      next[i] = best + Math.max(0, acfs[w][i + 1]) - PRIOR * oct[i] * oct[i];
      bk[i] = bj;
    }
    back.push(bk);
    score = next;
  }
  let end = 0;
  for (let i = 1; i < nL; i++) if (score[i] > score[end]) end = i;
  const path = new Int32Array(W);
  path[W - 1] = end;
  for (let w = W - 1; w > 0; w--) path[w - 1] = back[w - 1][path[w]];
  const points = [];
  for (let w = 0; w < W; w++) {
    if (!voiced[w]) { points.push({ frame: frames[w], lag: null, clarity: 0 }); continue; }
    const i = path[w], acf = acfs[w];
    const y0 = acf[i], y1 = acf[i + 1], y2 = acf[i + 2];
    const den = y0 - 2 * y1 + y2;
    let lag = lMin + i;
    if (den < 0) lag += Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / den)); // sub-frame refinement
    points.push({ frame: frames[w], lag, clarity: Math.max(0, y1) });
  }
  return points;
}

function summariseTempo(points, bpm0) {
  const good = points.filter((p) => p.lag && p.clarity > 0.05);
  if (good.length < 3) return { kind: 'unknown', median: bpm0, lo: bpm0, hi: bpm0, spread: 1, clarity: 0 };
  const RATIOS = [2, 1.5, 4 / 3, 0.75, 2 / 3, 0.5];
  const bpms = good.map((p) => {
    let b = 60 * FPS / p.lag;
    for (const r of RATIOS) if (Math.abs(b / (bpm0 * r) - 1) < 0.04) { b /= r; break; }
    return b;
  }).sort((a, b) => a - b);
  const med = percentile(bpms, 0.5), lo = percentile(bpms, 0.1), hi = percentile(bpms, 0.9);
  const spread = hi / lo;
  const clarity = median(good.map((p) => p.clarity));
  const voiced = good.length / points.length;
  let kind = 'steady';
  if (spread >= 1.12) kind = (clarity < 0.2 || voiced < 0.6) ? 'free' : 'varies';
  else if (spread >= 1.035) kind = 'drifts';
  else if (clarity < 0.06) kind = 'free';
  return { kind, median: med, lo, hi, spread, clarity };
}

// ---------- 3. beat tracking (dynamic programming, time-varying period) ----------

function periodPerFrame(points, nFrames, bpm0) {
  const p0 = FPS * 60 / bpm0;
  const per = new Float32Array(nFrames).fill(p0);
  const good = points.filter((p) => p.lag && p.clarity > 0.05);
  if (!good.length) return per;
  let gi = 0;
  for (let t = 0; t < nFrames; t++) {
    while (gi + 1 < good.length && good[gi + 1].frame <= t) gi++;
    const a = good[gi], b = good[Math.min(gi + 1, good.length - 1)];
    if (t <= a.frame || a === b) per[t] = a.lag;
    else { const f = (t - a.frame) / (b.frame - a.frame); per[t] = a.lag + (b.lag - a.lag) * Math.min(1, Math.max(0, f)); }
  }
  return per;
}

function trackBeats(odf, per, tightness) {
  const n = odf.length;
  const C = new Float64Array(n);
  const back = new Int32Array(n).fill(-1);
  for (let t = 0; t < n; t++) {
    const p = per[t];
    const a = Math.max(0, Math.round(t - 2 * p)), b = Math.round(t - p / 2);
    let best = 0, bi = -1; // starting a new chain costs nothing
    for (let tau = a; tau < b && tau < t; tau++) {
      if (tau < 0) continue;
      const lg = Math.log((t - tau) / p);
      const sc = C[tau] - tightness * lg * lg;
      if (sc > best) { best = sc; bi = tau; }
    }
    C[t] = odf[t] + best;
    back[t] = bi;
  }
  // start from the best score in the final beat period
  const tail = Math.max(0, n - Math.round(per[n - 1] * 1.5));
  let end = tail;
  for (let t = tail; t < n; t++) if (C[t] > C[end]) end = t;
  const beats = [];
  for (let t = end; t >= 0; t = back[t]) { beats.push(t); if (back[t] < 0) break; }
  beats.reverse();
  return beats;
}

// ---------- 4. meter ----------

function acfSeries(x, maxLag) {
  const n = x.length;
  const m = mean(x);
  let r0 = 0;
  for (let i = 0; i < n; i++) r0 += (x[i] - m) * (x[i] - m);
  const r = new Float64Array(maxLag + 1);
  if (r0 <= 0) return r;
  for (let l = 1; l <= maxLag; l++) {
    let s = 0;
    for (let i = 0; i + l < n; i++) s += (x[i] - m) * (x[i + l] - m);
    r[l] = (s / (n - l)) / (r0 / n);
  }
  return r;
}

// subtract the mean of each position-within-the-beat separately: removes the plain
// "on the beat vs off the beat" alternation that every meter shares
function removePhase(x, s) {
  const y = new Float64Array(x.length);
  const sum = new Float64Array(s), cnt = new Float64Array(s);
  for (let i = 0; i < x.length; i++) { sum[i % s] += x[i]; cnt[i % s]++; }
  for (let i = 0; i < x.length; i++) y[i] = x[i] - (cnt[i % s] ? sum[i % s] / cnt[i % s] : 0);
  return y;
}

// s = grid points per beat: 2 for straight feel (tatum = half a beat), 3 for triplet/compound feel
function estimateMeter(feat, beats, s) {
  if (beats.length < 26) return null;
  const grid = [];
  for (let i = 0; i + 1 < beats.length; i++) for (let k = 0; k < s; k++) grid.push(beats[i] + (beats[i + 1] - beats[i]) * k / s);
  grid.push(beats[beats.length - 1]);
  const n = grid.length - 1;
  const aAll = new Float64Array(n), aLow = new Float64Array(n), nov = new Float64Array(n);
  const chr = new Float64Array(n * 12);
  const peakNear = (env, f, r) => {
    let best = 0;
    for (let t = Math.max(0, Math.round(f) - r); t <= Math.min(env.length - 1, Math.round(f) + r); t++) if (env[t] > best) best = env[t];
    return best;
  };
  for (let j = 0; j < n; j++) {
    aAll[j] = peakNear(feat.envAll, grid[j], 3);
    aLow[j] = peakNear(feat.envLow, grid[j], 3);
    const a = Math.round(grid[j]), b = Math.max(a + 1, Math.round(grid[j + 1]));
    let norm = 0;
    for (let t = a; t < b && t < feat.nFrames; t++) for (let c = 0; c < 12; c++) chr[j * 12 + c] += feat.chroma[t * 12 + c];
    for (let c = 0; c < 12; c++) norm += chr[j * 12 + c] * chr[j * 12 + c];
    norm = Math.sqrt(norm) || 1;
    for (let c = 0; c < 12; c++) chr[j * 12 + c] /= norm;
    if (j > 0) { let d = 0; for (let c = 0; c < 12; c++) d += chr[j * 12 + c] * chr[(j - 1) * 12 + c]; nov[j] = 1 - d; }
  }
  const maxLag = Math.min(s === 3 ? 84 : 56, Math.floor(n / 3));
  if (maxLag < 16) return null;

  const rAll = acfSeries(removePhase(aAll, s), maxLag);
  const rLow = acfSeries(removePhase(aLow, s), maxLag);
  const rNov = acfSeries(removePhase(nov, s), maxLag);
  // chroma self-similarity at lag L (centred)
  const cm = new Float64Array(12);
  for (let j = 0; j < n; j++) for (let c = 0; c < 12; c++) cm[c] += chr[j * 12 + c] / n;
  let c0 = 0;
  for (let j = 0; j < n; j++) for (let c = 0; c < 12; c++) { const v = chr[j * 12 + c] - cm[c]; c0 += v * v; }
  const rChr = new Float64Array(maxLag + 1);
  if (c0 > 0) {
    for (let l = 1; l <= maxLag; l++) {
      let s = 0;
      for (let j = 0; j + l < n; j++) for (let c = 0; c < 12; c++) s += (chr[j * 12 + c] - cm[c]) * (chr[(j + l) * 12 + c] - cm[c]);
      rChr[l] = (s / (n - l)) / (c0 / n);
    }
  }
  const R = new Float64Array(maxLag + 1);
  for (let l = 1; l <= maxLag; l++) R[l] = (rAll[l] + rLow[l] + rNov[l] + rChr[l]) / 4;

  const comb = (B) => {
    const K = Math.min(4, Math.floor(maxLag / B));
    if (K < 2) return -Infinity;
    let on = 0, off = 0, nOff = 0;
    for (let k = 1; k <= K; k++) on += R[k * B];
    for (let l = 1; l <= K * B; l++) if (l % B !== 0) { off += R[l]; nOff++; }
    return on / K - (nOff ? off / nOff : 0);
  };
  // candidate bar lengths in grid steps (tatums), grouped into families whose members are multiples
  const families = s === 3
    ? { compound: [6, 12, 24], nine: [9, 18], five: [5, 10, 15], seven: [7, 14, 21], eleven: [11], eight: [8, 16] }
    : { duple: [4, 8, 16], triple: [3, 6, 12], five: [5, 10], seven: [7, 14], nine: [9], eleven: [11] };
  // common meters are by far the most likely: unusual ones must win clearly
  const PRIOR = s === 3
    ? { compound: 0.03, nine: 0.0, five: -0.03, seven: -0.03, eleven: -0.06, eight: 0.0 }
    : { duple: 0.03, triple: 0.0, five: -0.03, seven: -0.03, nine: -0.05, eleven: -0.06 };
  const scores = {};
  const famScore = {}, famBest = {};
  for (const [name, members] of Object.entries(families)) {
    let bs = -Infinity, bm = members[0];
    for (const B of members) { scores[B] = comb(B); if (scores[B] > bs) { bs = scores[B]; bm = B; } }
    // a pattern that repeats every bar also repeats every 2 and 4 bars: take the shortest
    // bar length that is nearly as well supported as the best one
    if (bs > 0) for (const B of members) if (scores[B] >= 0.6 * bs) { bm = B; break; }
    famScore[name] = bs; famBest[name] = bm;
  }
  // 12 half-beats is "triple" only if 6 (or 3) is supported too; otherwise it is three bars of 2/4
  if (s === 2 && famBest.triple === 12 && Math.max(scores[3], scores[6]) < 0.5 * scores[12]) famScore.triple = Math.max(scores[3], scores[6]);
  const ranked = Object.keys(families).map((k) => ({ k, s: famScore[k] + PRIOR[k] })).sort((x, y) => y.s - x.s);
  const best = ranked[0], second = ranked[1];
  const confidence = Math.max(0, Math.min(1, (best.s - second.s) / 0.25)) * Math.max(0, Math.min(1, best.s / 0.2));
  const B = famBest[best.k];
  const LABEL = s === 3
    ? { compound: B === 12 ? '12/8' : '6/8', nine: '9/8', five: B === 5 ? '5/8' : '5/4', seven: B === 7 ? '7/8' : '7/4', eleven: '11/8', eight: '4/4' }
    : { duple: '4/4', triple: '3/4', five: B === 5 ? '5/8' : '5/4', seven: B === 7 ? '7/8' : '7/4', nine: '9/8', eleven: '11/8' };
  // asymmetric eighth-note meters felt in threes: musicians count the quarter note, 1.5x the tracked beat
  const quarterFactor = (s === 3 && ['five', 'seven', 'eleven'].includes(best.k) && B !== 15 && B !== 21) ? 1.5 : 1;
  // downbeat: the phase within the bar where accents and harmonic changes are strongest
  const mAll = mean(aAll) || 1, mLow = mean(aLow) || 1, mNov = mean(nov) || 1;
  let downbeat = 0, bestPhase = -Infinity;
  for (let p = 0; p < B; p++) {
    let sum = 0, cnt = 0;
    for (let j = p; j < n; j += B) { sum += aAll[j] / mAll + aLow[j] / mLow + nov[j] / mNov; cnt++; }
    if (cnt && sum / cnt > bestPhase) { bestPhase = sum / cnt; downbeat = p; }
  }
  return {
    label: LABEL[best.k], family: best.k, tatumsPerBar: B, gridPerBeat: s, confidence, runnerUp: second.k, quarterFactor, downbeat,
    grid: grid.map((f) => Math.round((f * HOP + N / 2) / SR * 1000) / 1000),
    scores: Object.fromEntries(Object.entries(famScore).map(([k, v]) => [k, Math.round(v * 1000) / 1000])),
  };
}

// ---------- 5. straight vs triplet subdivision ----------

function subdivisionFeel(feat, beats) {
  const prof = new Float64Array(12);
  let count = 0;
  for (let i = 0; i + 1 < beats.length; i++) {
    const a = beats[i], d = beats[i + 1] - beats[i];
    if (d < 12) continue;
    for (let s = 0; s < 12; s++) {
      const f = Math.round(a + d * s / 12);
      let v = 0;
      for (let t = Math.max(0, f - 1); t <= Math.min(feat.nFrames - 1, f + 1); t++) if (feat.odf[t] > v) v = feat.odf[t];
      prof[s] += v;
    }
    count++;
  }
  if (!count) return { feel: 'straight', profile: [] };
  for (let s = 0; s < 12; s++) prof[s] /= count;
  const base = median(Array.from(prof).slice(1));
  const halfPos = prof[6], thirds = (prof[4] + prof[8]) / 2, quarters = (prof[3] + prof[9]) / 2;
  const triplet = thirds > 1.4 * Math.max(halfPos, quarters) && thirds > 1.5 * base + 0.05;
  return { feel: triplet ? 'triplet' : 'straight', profile: Array.from(prof).map((v) => Math.round(v * 100) / 100) };
}

// ---------- public ----------

function analyzeRhythm(audio44, bpm0) {
  const feat = extractFeatures(audio44);
  if (feat.nFrames < FPS * 10) return { tempo: { kind: 'unknown', median: bpm0, lo: bpm0, hi: bpm0, spread: 1, clarity: 0 }, meter: null, feel: 'straight', beats: [] };
  const points = localTempoCurve(feat.odf, bpm0);
  const tempo = summariseTempo(points, bpm0);
  const per = periodPerFrame(points, feat.nFrames, bpm0);
  const tightness = tempo.kind === 'steady' ? 400 : tempo.kind === 'drifts' ? 200 : 80;
  const beats = trackBeats(feat.odf, per, tightness);
  const sub = subdivisionFeel(feat, beats);
  const meter = estimateMeter(feat, beats, sub.feel === 'triplet' ? 3 : 2);
  // An odd number of half-beats per bar at a slow tracked tempo is really an odd number of
  // quarter notes at twice that tempo (a "5/8" at 95 BPM is what a player calls 5/4 at 190).
  if (meter && meter.gridPerBeat === 2 && (meter.tatumsPerBar % 2) === 1 && ['five', 'seven', 'eleven'].includes(meter.family) && tempo.median < 100) {
    meter.label = meter.tatumsPerBar + '/4';
    meter.quarterFactor = 2;
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  if (meter) {
    // tracked beat = quarter (straight), half note (slow odd meter relabel) or dotted quarter (triplet grid)
    const quartersPerBeat = meter.gridPerBeat === 3 ? 1.5 : (meter.quarterFactor === 2 ? 2 : 1);
    meter.quarterPerTatum = quartersPerBeat / meter.gridPerBeat;
  }
  return {
    tempo: { kind: tempo.kind, median: r1(tempo.median), lo: r1(tempo.lo), hi: r1(tempo.hi), spread: Math.round(tempo.spread * 1000) / 1000, clarity: Math.round(tempo.clarity * 100) / 100 },
    meter: meter ? Object.assign(meter, { confidence: Math.round(meter.confidence * 100) / 100 }) : null,
    feel: sub.feel,
    subProfile: sub.profile,
    beats: beats.map((f) => Math.round((f * HOP + N / 2) / SR * 1000) / 1000),
  };
}

module.exports = { analyzeRhythm };
