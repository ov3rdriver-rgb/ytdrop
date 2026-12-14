// lom.js is part of YTDrop. Copyright (C) 2026 Brendan Fernandes.
// YTDrop is free software, licensed under the GNU Affero General Public License v3
// or later. See LICENSE.txt. It comes WITHOUT ANY WARRANTY.

// lom.js - the Live side of YTDrop's "Warp clip" button. Runs in Max's [js] object inside Live,
// so this file is ES5 only (no let/const, arrows or template strings).
//
// Flow:  button -> warp()          : find the clip in Live's Clip View, ask node for its beat grid
//        node   -> begin/grid/end  : beat grid arrives in chunks (outlet of node.script via [route lom])
//        applyWarp()               : warping on, old markers out, new markers in, time signature set
//
// Warp markers in the Live API: sample_time in seconds, beat_time in quarter notes, and the list
// always ends with a hidden "shadow" marker that cannot be removed or moved.
//
// outlet 0 -> node.script   (warpdata <clip id> <file path>)
// outlet 1 -> status line   (plain text)

autowatch = 1;
inlets = 1;
outlets = 2;

var pending = null;

function status(t) { outlet(1, t); }
function log(t) { post("[ytdrop lom] " + t + "\n"); }

function warp() {
  if (typeof LiveAPI === "undefined") { status("Warp clip only works inside Live"); return; }
  var clip = new LiveAPI("live_set view detail_clip");
  if (!clip || String(clip.id) === "0") { status("click a clip first so it shows in Clip View, then Warp clip"); return; }
  if (Number(clip.get("is_audio_clip")[0]) !== 1) { status("that is a MIDI clip - select an audio clip"); return; }
  var fp = clip.get("file_path");
  fp = (fp && fp.length) ? String(fp[0]) : "";
  if (!fp) { status("Live gave no file path for this clip"); return; }
  pending = null;
  status("reading beat grid ...");
  outlet(0, "warpdata", String(clip.id), fp);
}

// ---- messages from node ----

function begin() {
  var a = arrayfromargs(arguments);
  pending = {
    id: String(a[0]), bpm: Number(a[1]), num: Number(a[2]), den: Number(a[3]), kind: String(a[4]),
    qpt: Number(a[5]), B: Number(a[6]), downbeat: Number(a[7]), count: Number(a[8]), grid: []
  };
}

function grid() {
  if (!pending) return;
  var a = arrayfromargs(arguments);
  for (var i = 0; i < a.length; i++) pending.grid.push(Number(a[i]));
}

function end() {
  if (!pending) return;
  var p = pending;
  pending = null;
  if (p.grid.length < 2) { status("beat grid too short to warp"); return; }
  applyWarp(p);
}

function fail() {
  var a = arrayfromargs(arguments);
  pending = null;
  status(a.join(" "));
}

// ---- Live ----

function readMarkers(clip) {
  try {
    var raw = clip.get("warp_markers");
    if (raw && typeof raw !== "string" && raw.length !== undefined) raw = raw.join(" ");
    var o = JSON.parse(raw);
    return o.warp_markers || [];
  } catch (e) {
    log("could not read warp_markers: " + e);
    return [];
  }
}

function applyWarp(p) {
  var clip = new LiveAPI("id " + p.id);
  if (!clip || String(clip.id) === "0") { status("the clip is gone"); return; }
  var sampleLen = Number(clip.get("sample_length")[0]);
  var sr = Number(clip.get("sample_rate")[0]);
  var lenSec = sr > 0 ? sampleLen / sr : 0;
  var g = p.grid, n = g.length, d = Math.max(0, Math.min(n - 1, p.downbeat)), qpt = p.qpt, B = Math.max(1, p.B);

  clip.set("warping", 1);

  // which grid points become markers
  var idx = [], j;
  if (p.kind === "steady") {
    idx = [d, n - 1];                                   // two markers: the tempo is constant
  } else if (p.kind === "drifts") {
    for (j = d % B; j < n; j += B) idx.push(j);          // one per bar follows a live band
  } else {
    for (j = 0; j < n; j++) idx.push(j);                 // rubato: one per beat
  }

  // clear every visible marker except the first; the shadow marker at the end cannot be removed
  var wm = readMarkers(clip);
  for (var i = wm.length - 2; i >= 1; i--) clip.call("remove_warp_marker", wm[i].beat_time);
  wm = readMarkers(clip);

  // put the detected downbeat on beat 0 (Live's 1.1.1) by sliding the first marker's beat time,
  // so the lead-in before it keeps the detected tempo instead of being stretched
  var first = wm.length ? wm[0] : null;
  var tD = g[d];
  var dt = (d + 1 < n) ? (g[d + 1] - g[d]) : (g[d] - g[d - 1]);
  if (first && dt > 0 && Math.abs(tD - first.sample_time) > 0.02) {
    var targetBeat = -(tD - first.sample_time) / dt * qpt;
    clip.call("move_warp_marker", first.beat_time, targetBeat - first.beat_time);
    wm = readMarkers(clip);
    first = wm.length ? wm[0] : null;
    if (first && Math.abs(first.beat_time - targetBeat) > 0.01) {
      // Live refused the negative beat time: fall back to a whole number of bars in the lead-in
      var barsIn = Math.max(1, Math.round((tD / dt * qpt) / (B * qpt)));
      d = -1; // marker beat times below are offset so the downbeat lands on bar "barsIn"
      p.offset = barsIn * B * qpt;
      log("first marker could not move; lead-in stretched to " + barsIn + " bar(s)");
    }
  }
  var offset = p.offset || 0;
  var dIdx = (d < 0) ? p.downbeat : d;

  // add the new markers, monotonic in both sample and beat time, inside the sample
  var added = 0, lastSample = first ? first.sample_time : -1, lastBeat = first ? first.beat_time : -Infinity;
  for (var k = 0; k < idx.length; k++) {
    j = idx[k];
    var st = g[j];
    var bt = (j - dIdx) * qpt + offset;
    if (st <= lastSample + 0.005 || bt <= lastBeat + 0.001) continue;
    if (lenSec && st >= lenSec - 0.005) continue;
    clip.call("add_warp_marker", JSON.stringify({ beat_time: bt, sample_time: st }));
    added++; lastSample = st; lastBeat = bt;
  }

  if (p.num > 0 && p.den > 0) {
    clip.set("signature_numerator", p.num);
    clip.set("signature_denominator", p.den);
  }

  var sig = (p.num > 0) ? (p.num + "/" + p.den) : "";
  status("warped: " + added + " markers" + (sig ? ", " + sig : "") + ", ~" + p.bpm + " BPM (" + p.kind + ")");
  log("applied " + added + " markers to clip id " + p.id + (sig ? " signature " + sig : ""));
}
