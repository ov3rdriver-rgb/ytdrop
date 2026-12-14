// build.js is part of YTDrop. Copyright (C) 2026 Brendan Fernandes.
// YTDrop is free software, licensed under the GNU Affero General Public License v3
// or later. See LICENSE.txt. It comes WITHOUT ANY WARRANTY.

// build.js - generates ytdrop.maxpat (editable patcher) and YTDrop.amxd (drop-on-a-track device).
// Run:  node build.js

const fs = require('fs');
const path = require('path');

const W = 560;           // device width in Live
const H = 169;           // Live's device height
const boxes = [];
const lines = [];

const DARK = [0.16, 0.16, 0.18, 1.0];
const DARKER = [0.11, 0.11, 0.12, 1.0];
const ORANGE = [1.0, 0.65, 0.0, 1.0];
const WHITE = [0.95, 0.95, 0.95, 1.0];
const GREY = [0.7, 0.7, 0.7, 1.0];

function add(b) { boxes.push({ box: b }); return b.id; }
function link(src, so, dst, di) { lines.push({ patchline: { source: [src, so], destination: [dst, di] } }); }

function obj(id, text, x, y, w, nin, nout, types, extra) {
  return add(Object.assign({ id, maxclass: 'newobj', text, patching_rect: [x, y, w, 22], numinlets: nin, numoutlets: nout, outlettype: types }, extra || {}));
}
function msg(id, text, x, y, w, extra) {
  return add(Object.assign({ id, maxclass: 'message', text, patching_rect: [x, y, w, 22], numinlets: 2, numoutlets: 1, outlettype: [''] }, extra || {}));
}
function pres(rect) { return { presentation: 1, presentation_rect: rect }; }

function liveButton(id, label, x, y, rect) {
  return add(Object.assign({
    id, maxclass: 'live.text', mode: 0, text: label, fontsize: 10,
    numinlets: 1, numoutlets: 2, outlettype: ['', ''],
    parameter_enable: 1, varname: id,
    patching_rect: [x, y, rect[2], rect[3]],
    saved_attribute_attributes: {
      valueof: {
        parameter_longname: label, parameter_shortname: label, parameter_type: 2,
        parameter_mmax: 1, parameter_enum: ['val1', 'val2'], parameter_invisible: 1,
      },
    },
  }, pres(rect)));
}

// ---------------- UI (presentation) ----------------

const url = add(Object.assign({
  id: 'url', maxclass: 'textedit', text: '', fontsize: 11,
  numinlets: 1, numoutlets: 4, outlettype: ['', 'int', '', ''],
  bgcolor: DARK, textcolor: WHITE, patching_rect: [30, 40, 392, 22], hint: 'YouTube / SoundCloud / Bandcamp link, then Grab (or press Enter)',
}, pres([6, 6, 392, 22])));

const grab = liveButton('grab', 'Grab', 440, 40, [404, 6, 72, 22]);
const paste = liveButton('paste', 'Paste + Grab', 520, 40, [482, 6, 72, 22]);

const fmt = add(Object.assign({
  id: 'fmt', maxclass: 'umenu', items: ['wav', ',', 'flac', ',', 'mp3', ',', 'm4a'], fontsize: 10,
  numinlets: 1, numoutlets: 3, outlettype: ['int', '', ''],
  bgcolor: DARK, textcolor: WHITE, patching_rect: [30, 130, 74, 22], hint: 'output format',
}, pres([6, 34, 74, 22])));

const clip = add(Object.assign({
  id: 'clip', maxclass: 'textedit', text: '', fontsize: 11,
  numinlets: 1, numoutlets: 4, outlettype: ['', 'int', '', ''],
  bgcolor: DARK, textcolor: WHITE, patching_rect: [130, 130, 120, 22], hint: 'optional clip range: 1:00-1:30  or  0:45-  or  -0:30',
}, pres([86, 34, 120, 22])));

const clipLabel = add(Object.assign({
  id: 'cliplabel', maxclass: 'comment', text: 'clip', fontsize: 9, textcolor: GREY,
  numinlets: 1, numoutlets: 0, patching_rect: [130, 108, 40, 18],
}, pres([176, 37, 30, 18])));

const status = add(Object.assign({
  id: 'status', maxclass: 'comment', text: 'starting ...', fontsize: 10, textcolor: GREY,
  numinlets: 1, numoutlets: 0, patching_rect: [700, 300, 342, 20],
}, pres([214, 36, 340, 20])));

// Max draws earlier boxes on top of later ones: button first, then text, panel last (backmost).
const tileBtn = add(Object.assign({
  id: 'tilebtn', maxclass: 'ubutton', numinlets: 1, numoutlets: 4, outlettype: ['bang', 'bang', '', 'int'],
  patching_rect: [700, 450, 412, 100], hint: 'click to get a drag chip for the last download',
}, pres([6, 62, 412, 100])));

const tileName = add(Object.assign({
  id: 'tilename', maxclass: 'comment', text: 'nothing downloaded yet', fontsize: 12, fontface: 1, textcolor: WHITE,
  numinlets: 1, numoutlets: 0, patching_rect: [710, 350, 392, 24],
}, pres([16, 72, 392, 24])));

const tileInfo = add(Object.assign({
  id: 'tileinfo', maxclass: 'comment', text: '', fontsize: 11, fontface: 1, textcolor: ORANGE,
  numinlets: 1, numoutlets: 0, patching_rect: [710, 376, 392, 20],
}, pres([16, 96, 392, 20])));

const tileHint = add(Object.assign({
  id: 'tilehint', maxclass: 'comment', fontsize: 9, textcolor: GREY, linecount: 2,
  text: '1. paste a link   2. Grab   3. click this box: an orange chip appears under your mouse.\nDrag the chip onto a track, into Simpler, or anywhere Live takes a file.',
  numinlets: 1, numoutlets: 0, patching_rect: [710, 400, 392, 32],
}, pres([16, 118, 392, 32])));

// progress bar along the bottom edge of the tile (drawn under the button, over the panel)
const bar = add(Object.assign({
  id: 'bar', maxclass: 'rslider', size: 101, orientation: 1, ignoreclick: 1,
  bgcolor: DARKER, fgcolor: ORANGE, bordercolor: DARKER,
  numinlets: 2, numoutlets: 2, outlettype: ['', ''], patching_rect: [700, 570, 412, 8],
}, pres([9, 150, 406, 8])));

const tilePanel = add(Object.assign({
  id: 'tilepanel', maxclass: 'panel', bgcolor: DARKER, bordercolor: ORANGE, border: 2, rounded: 8,
  numinlets: 1, numoutlets: 0, patching_rect: [700, 340, 412, 100],
}, pres([6, 62, 412, 100])));

const openBtn = liveButton('openfolder', 'Open folder', 440, 130, [424, 62, 130, 22]);
const revealBtn = liveButton('reveal', 'Reveal file', 440, 160, [424, 90, 130, 22]);
const cancelBtn = liveButton('cancel', 'Cancel', 440, 190, [424, 118, 130, 22]);

const warpBtn = liveButton('warpclip', 'Warp clip', 440, 220, [424, 146, 130, 20]);

add({
  id: 'credit', maxclass: 'comment', text: 'YTDrop 1.0  ·  AGPL-3.0', fontsize: 8, textcolor: GREY,
  numinlets: 1, numoutlets: 0, patching_rect: [440, 250, 180, 18],
});

// ---------------- wiring (patching view only) ----------------

const node = obj('node', 'node.script ytdrop.js @autostart 1 @watch 1', 30, 520, 260, 1, 2, ['', ''], {
  saved_object_attributes: { autostart: 1, defer: 0, watch: 1 },
});

const pUrl = obj('purl', 'prepend url', 30, 80, 80, 1, 1, ['']);
const pSec = obj('psec', 'prepend section', 130, 160, 100, 1, 1, ['']);
const pFmt = obj('pfmt', 'prepend format', 30, 160, 95, 1, 1, ['']);
link(url, 0, pUrl, 0); link(pUrl, 0, node, 0);
link(clip, 0, pSec, 0); link(pSec, 0, node, 0);
link(fmt, 1, pFmt, 0); link(pFmt, 0, node, 0);

// Grab: reset -> re-send clip -> re-send url -> grab  (trigger fires right to left)
const trigGrab = obj('triggrab', 't b b b b', 440, 70, 70, 1, 4, ['bang', 'bang', 'bang', 'bang']);
const mGrab = msg('mgrab', 'grab', 300, 240, 40);
const mReset = msg('mreset', 'reset', 440, 240, 40);
link(grab, 0, trigGrab, 0);
link(trigGrab, 0, mGrab, 0); link(mGrab, 0, node, 0);
link(trigGrab, 1, url, 0);
link(trigGrab, 2, clip, 0);
link(trigGrab, 3, mReset, 0); link(mReset, 0, node, 0);

// Paste + Grab: reset -> re-send clip -> paste (node reads clipboard, fills URL box, grabs)
const trigPaste = obj('trigpaste', 't b b b', 520, 70, 60, 1, 3, ['bang', 'bang', 'bang']);
const mPaste = msg('mpaste', 'paste', 360, 240, 40);
link(paste, 0, trigPaste, 0);
link(trigPaste, 0, mPaste, 0); link(mPaste, 0, node, 0);
link(trigPaste, 1, clip, 0);
link(trigPaste, 2, mReset, 0);

// simple buttons
const mOpen = msg('mopen', 'openfolder', 440, 260, 70);
const mReveal = msg('mreveal', 'reveal', 520, 260, 45);
const mCancel = msg('mcancel', 'cancel', 580, 260, 45);
const mDrag = msg('mdrag', 'drag', 700, 560, 40);
link(openBtn, 0, mOpen, 0); link(mOpen, 0, node, 0);
link(revealBtn, 0, mReveal, 0); link(mReveal, 0, node, 0);
link(cancelBtn, 0, mCancel, 0); link(mCancel, 0, node, 0);
link(tileBtn, 0, mDrag, 0); link(mDrag, 0, node, 0);

// node -> displays; "ready" (sent once the script is up) re-sends the format menu
const route = obj('route', 'route status name seturl ready progress info lom hint', 30, 560, 320, 1, 9, ['', '', '', '', '', '', '', '', '']);
const sHint = obj('shint', 'prepend set', 600, 600, 75, 1, 1, ['']);
link(route, 7, sHint, 0); link(sHint, 0, tileHint, 0);
// Live side of "Warp clip": js talks to the Live API, node supplies the beat grid
const lom = obj('lom', 'js lom.js', 500, 520, 60, 1, 2, ['', '']);
const mWarp = msg('mwarp', 'warp', 500, 480, 40);
link(warpBtn, 0, mWarp, 0); link(mWarp, 0, lom, 0);
link(lom, 0, node, 0);
link(route, 6, lom, 0);
const sInfo = obj('sinfo', 'prepend set', 400, 600, 75, 1, 1, ['']);
link(route, 5, sInfo, 0); link(sInfo, 0, tileInfo, 0);
const sStatus = obj('sstatus', 'prepend set', 30, 600, 75, 1, 1, ['']);
const sName = obj('sname', 'prepend set', 120, 600, 75, 1, 1, ['']);
const sUrl = obj('surl', 'prepend set', 210, 600, 75, 1, 1, ['']);
const mZero = msg('mzero', '0', 30, 100, 30);
link(node, 0, route, 0);
link(route, 0, sStatus, 0); link(sStatus, 0, status, 0);
link(lom, 1, sStatus, 0); // lom.js status text -> same status line
link(route, 1, sName, 0); link(sName, 0, tileName, 0);
link(route, 2, sUrl, 0); link(sUrl, 0, url, 0);
link(route, 3, mZero, 0); link(mZero, 0, fmt, 0);
const mBar = msg('mbar', '0 $1', 300, 600, 40); // rslider wants a low/high pair
link(route, 4, mBar, 0); link(mBar, 0, bar, 0);

// audio pass-through so the device sits on an audio track without muting it
const plugin = obj('plugin', 'plugin~', 700, 60, 50, 1, 2, ['signal', 'signal']);
const plugout = obj('plugout', 'plugout~', 700, 110, 55, 2, 2, ['signal', 'signal']);
link(plugin, 0, plugout, 0); link(plugin, 1, plugout, 1);

add({
  id: 'note', maxclass: 'comment', linecount: 6, fontsize: 11,
  text: 'YTDrop 1.0\nThe device downloads the audio from a link, finds tempo, time signature and key, and lets you drag the file into the set.\nIt needs yt-dlp, FFmpeg and Deno. See README.md.\nKeep all files of the download in one folder with this device.\nDownloads go to User Library/Samples/YTDrop.\nMessages to node.script: folder <path>, analyze 0/1, tag 0/1, update, cancel. See TECHNICAL.md.\nLicense: GNU AGPL v3 or later. See LICENSE.txt.',
  numinlets: 1, numoutlets: 0, patching_rect: [30, 630, 620, 90],
});

// ---------------- patcher ----------------

const patcher = {
  patcher: {
    fileversion: 1,
    appversion: { major: 9, minor: 0, revision: 2, architecture: 'x64', modernui: 1 },
    classnamespace: 'box',
    rect: [80, 80, 1180, 800],
    openrect: [0, 0, 0, H],
    bglocked: 0,
    openinpresentation: 1,
    default_fontsize: 12,
    default_fontface: 0,
    default_fontname: 'Arial',
    gridonopen: 1,
    gridsize: [15, 15],
    gridsnaponopen: 1,
    objectsnaponopen: 1,
    statusbarvisible: 2,
    toolbarvisible: 1,
    lefttoolbarpinned: 0,
    toptoolbarpinned: 0,
    righttoolbarpinned: 0,
    bottomtoolbarpinned: 0,
    toolbars_unpinned_last_save: 0,
    tallnewobj: 0,
    boxanimatetime: 200,
    enablehscroll: 1,
    enablevscroll: 1,
    devicewidth: W,
    description: 'YTDrop 1.0. Downloads the audio from a YouTube or SoundCloud link, finds tempo, time signature and key, and lets you drag the file into the set.',
    digest: '',
    tags: '',
    style: '',
    subpatcher_template: '',
    assistshowspatcherame: 0,
    boxes,
    lines,
    dependency_cache: [],
    autosave: 0,
  },
};

const json = JSON.stringify(patcher, null, '\t') + '\n';
fs.writeFileSync(path.join(__dirname, 'ytdrop.maxpat'), json);

// .amxd = "ampf" u32(4) "aaaa" "meta" u32(4) u32(0) "ptch" u32(len) json NUL
function u32(n) { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }
const body = Buffer.concat([Buffer.from(json, 'utf8'), Buffer.from([0])]);
const amxd = Buffer.concat([
  Buffer.from('ampf'), u32(4), Buffer.from('aaaa'),
  Buffer.from('meta'), u32(4), u32(0),
  Buffer.from('ptch'), u32(body.length), body,
]);
fs.writeFileSync(path.join(__dirname, 'YTDrop.amxd'), amxd);

console.log('wrote ytdrop.maxpat (' + json.length + ' bytes) and YTDrop.amxd (' + amxd.length + ' bytes), ' + boxes.length + ' boxes, ' + lines.length + ' lines');
