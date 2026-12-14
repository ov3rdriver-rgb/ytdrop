# YTDrop 1.0 — Technical Reference

This document is for users who want to change the device or to understand how it operates. For installation and use, read `README.md`.

## 1. Components

| File            | Runs in                      | Function                                                                 |
|-----------------|------------------------------|--------------------------------------------------------------------------|
| `YTDrop.amxd`   | Live                         | The device. Contains the user interface and the connections.             |
| `ytdrop.maxpat` | Max                          | The same device as a Max patcher file.                                   |
| `build.js`      | Node.js                      | Makes `ytdrop.maxpat` and `YTDrop.amxd`. Run `node build.js`.            |
| `ytdrop.js`     | Node for Max (`node.script`) | Runs `yt-dlp`, reports progress, renames files, starts the other scripts. |
| `analyze.js`    | Node for Max (child process) | Finds key and tempo with essentia.js. Writes the `.ytdrop.json` file.    |
| `rhythm.js`     | Node for Max (child process) | Finds tempo changes, the time signature, the beat grid, and the downbeat.|
| `lom.js`        | Max `js` object              | Sets warp markers and the time signature through the Live API.           |
| `DragChip.exe`  | Windows                      | Shows the orange chip and starts a Windows file drag.                    |
| `DragChip.cs`   | —                            | Source of `DragChip.exe`. `ytdrop.js` compiles it with `csc.exe` if the `.exe` is missing. |

External programs, installed by the user: `yt-dlp` (download), `ffmpeg` (conversion and decoding), `deno` (JavaScript runtime for `yt-dlp`).

## 1.0 Package layout

The release is a Max package. The user copies the folder `YTDrop` into `Documents/Max 9/Packages`. Max adds the `javascript` folder of each package to its search path. Thus `node.script ytdrop.js` and `js lom.js` find their files from each location of `YTDrop.amxd`. This is necessary because Live copies only the `.amxd` file when the user saves the device or a preset to the User Library.

`ytdrop.js` finds `analyze.js`, `rhythm.js`, `node_modules`, and `DragChip.exe` relative to its own folder (`__dirname`).

If `ytdrop.js` is in the same folder as the device, Max uses that file first. This is how the development folder operates.

## 1.1 Platforms

| Function              | Windows                                   | macOS (beta)                                   |
|-----------------------|-------------------------------------------|------------------------------------------------|
| Find the tools        | `bin` folder, winget Links, winget Packages, `where.exe` | `bin` folder, `/opt/homebrew/bin`, `/usr/local/bin`, `~/.deno/bin`, `which` |
| Default folder        | `Samples\YTDrop` in the User Library. The location comes from the newest `%APPDATA%\Ableton\Live x\Preferences\Library.cfg`. | `Samples/YTDrop` in the User Library. The location comes from the newest `~/Library/Preferences/Ableton/Live x/Library.cfg`. |
| Paste button          | PowerShell `Get-Clipboard`                | `pbpaste`                                      |
| Reveal file           | `explorer /select`                        | `open -R`                                      |
| Cancel                | `taskkill /t`                             | `SIGKILL` to the process group                 |
| Drag chip             | `DragChip.exe`                            | Not available. The box opens Finder instead.   |
| Warp clip             | Live API                                  | Live API                                       |

`ytdrop.js` selects the behaviour with `process.platform`. The macOS version was written from the documentation of the macOS commands and was not tested on a Mac. Live on macOS starts Node for Max with a minimal `PATH`. This is the reason for the list of Homebrew folders.

## 2. Download

1. The patcher sends `url`, `section`, `format`, and `grab` to `ytdrop.js`.
2. `ytdrop.js` finds the tools in this order: the `bin` folder next to the device, the platform folders (section 1.1), then the `PATH`.
3. `ytdrop.js` runs `yt-dlp` with these options: `-f bestaudio/best -x --audio-format <format> --force-overwrites --windows-filenames --print after_move:filepath --no-simulate --progress --newline`. If Deno is installed, it adds `--js-runtimes deno:<path>`. If not, it adds `--js-runtimes node:<node.exe of Max>`.
4. `yt-dlp` prints the path of the file. If the path does not exist (this occurs with some Unicode characters in the title), `ytdrop.js` takes the newest file with the selected format in the folder.
5. `ytdrop.js` starts `analyze.js` (section 3), then renames the file with the results, then reports `ready`.

Note: The winget version of `ffmpeg` is used before the `ffmpeg` on the `PATH`. Some applications put an `ffmpeg.exe` without HTTPS support on the `PATH`. That version cannot download clip ranges.

## 3. Analysis

`analyze.js` decodes the first 5 minutes of the file with `ffmpeg` to mono, 44100 Hz, 32-bit float. Then:

1. **Key.** `KeyExtractor` from essentia.js gives the key, the scale, and a strength value. The relative key is calculated. The Camelot code is calculated from the pitch class.
2. **Tempo.** `RhythmExtractor2013` (multifeature) gives a BPM and a confidence value. `PercivalBpmEstimator` gives a second BPM. If the two values do not agree and the confidence is below 1.5, the second value is used. The other value shows as `(or N?)`.
3. **Rhythm.** `rhythm.js` receives the audio and the BPM (section 4).
4. **Output.** The script prints one JSON line. It also writes `<file>.ytdrop.json` with the same data plus the beat grid.

The JSON fields: `bpm`, `bpmAlt`, `bpmAgree`, `bpmConfidence`, `tempoKind`, `bpmLo`, `bpmHi`, `meter`, `meterConfidence`, `feel`, `key`, `scale`, `relative`, `keyStrength`, `camelot`, `seconds`, `sidecar`. The sidecar file also has `warp` with `grid` (times in seconds), `downbeat` (index into `grid`), `quarterPerTatum`, `tatumsPerBar`, `gridPerBeat`.

## 4. Tempo changes and time signature (`rhythm.js`)

`rhythm.js` has no dependencies. It takes about 0.5 seconds for a 5-minute file.

1. **Onset envelope.** Spectral flux in three frequency bands, 100 frames per second, plus a 12-bin chroma.
2. **Local tempo.** For each 6-second window, an autocorrelation over beat periods within half an octave of the global BPM. A Viterbi search selects one period per window. The path must be well supported and smooth. A jump to a 4:3 or 3:2 related pulse has a high cost.
3. **Tempo kind.** From the spread between the 10th and 90th percentile of the local tempo: `steady` (below 3.5 %), `drifts` (below 12 %), `varies`, or `free` (high spread and low pulse clarity).
4. **Beats.** A dynamic programming beat tracker with a period that follows the local tempo.
5. **Subdivision.** The average onset profile inside the beat. If the thirds are stronger than the halves, the feel is `triplet`, and the grid has 3 points per beat instead of 2.
6. **Time signature.** Accent, low-band accent, harmonic change, and chroma are sampled on the grid and autocorrelated. A comb filter scores each candidate bar length. Candidates on the straight grid: 4/4, 3/4, 5, 7, 9, 11. Candidates on the triplet grid: 6/8 or 12/8, 9/8, 5, 7, 11, 4/4. The most common meters get a small bonus. The shortest well-supported bar length in the best family gives the label.
7. **Downbeat.** The phase in the bar with the strongest accents and harmonic changes.

Display rule (`meterText` in `ytdrop.js`): the meter shows if the confidence is 0.35 or more (0.5 or more if the tempo is not steady). It shows `?` below 0.6. Only meters without `?` and other than 4/4 go into the file name.

Limits:

- 3/4 and 6/8 give the same bar length. 6/8 and 12/8 give the same bar length. The device cannot separate them.
- A change of time signature inside a track is not detected. The most common one wins.
- Music without clear accents can give a wrong result.

## 5. Warp clip (`lom.js`)

The device does not write Ableton `.asd` files. The `.asd` format is not documented and changes between Live versions. The device uses the Live API instead.

1. The WARP CLIP button sends `warp` to `lom.js`.
2. `lom.js` reads `live_set view detail_clip`. It makes sure that the clip is an audio clip. It reads `file_path`.
3. `lom.js` sends `warpdata <clip id> <file path>` to `ytdrop.js`.
4. `ytdrop.js` reads `<file>.ytdrop.json`. If the file does not exist, it runs `analyze.js` first. It sends the beat grid to `lom.js` in chunks: `begin`, `grid` (200 values per message), `end`.
5. `lom.js` applies the grid to the clip:
   - Sets `warping` to 1.
   - Removes all visible warp markers except the first one. The last marker in the list is a hidden marker that Live manages. It cannot be removed or moved.
   - Moves the first marker to a negative beat time, so that the detected downbeat is at beat 0 (1.1.1). If Live does not accept the move, the lead-in is stretched to a whole number of bars.
   - Adds markers. `steady`: the downbeat and the last grid point. `drifts`: one per bar. `varies` and `free`: one per grid point. `sample_time` is in seconds. `beat_time` is in quarter notes. Markers must increase in both values and must be inside the sample.
   - Sets `signature_numerator` and `signature_denominator` if the meter is known.

Note: `lom.js` runs in the `js` object of Max. This object supports ES5 only. Do not use `let`, `const`, arrow functions, or template strings in this file.

## 6. Messages to `node.script`

Send these from the Max editor to the `node.script ytdrop.js` object.

| Message          | Effect                                                   |
|------------------|----------------------------------------------------------|
| `folder <path>`  | Changes the download folder.                             |
| `ytdlp <path>`   | Uses a specific `yt-dlp.exe`.                            |
| `update`         | Runs `yt-dlp -U`.                                        |
| `cancel`         | Stops the download or the analysis that is in progress.  |
| `analyze 0` / `analyze 1` | Turns the key and tempo analysis off or on. Default: on. |
| `tag 0` / `tag 1` | Turns the file name tag off or on. Default: on.         |

Messages from `node.script` to the patcher: `status`, `name`, `file`, `info`, `progress` (0–100), `seturl`, `ready`, `done`, `lom`.

## 7. Change the device

1. Change `build.js`, `ytdrop.js`, `analyze.js`, `rhythm.js`, or `lom.js` in the development folder.
2. Run `node build.js`. This makes `ytdrop.maxpat` and `YTDrop.amxd`.
3. To test, put `YTDrop.amxd` from the development folder on a track. The device uses the scripts in the development folder.
4. To make a release, run `make-release.ps1` (Windows). Run `npm ci` first. The script makes the package folder `dist/package/YTDrop` and `dist/YTDrop.zip`. With the option `-Install`, it also copies the package into `Documents/Max 9/Packages`.

Note: The development folder is the repository: https://github.com/ov3rdriver-rgb/ytdrop. In the repository, the scripts are next to `build.js`. In the release, they are in the folder `javascript`. `make-release.ps1` operates in both.

The `node.script` object has `@watch 1`. Live reloads `ytdrop.js` when the file changes. Changes to `lom.js` also reload (`autowatch = 1`).

To change the helper program, change `DragChip.cs` and delete `DragChip.exe`. `ytdrop.js` compiles the program again at the next start with:

```
%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe /target:winexe /out:DragChip.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll DragChip.cs
```

## 8. Log files

- The Max Console shows the messages of `ytdrop.js` and `lom.js`, and the full `yt-dlp` command line.
- `%TEMP%\DragChip.log` shows each time the chip shows, hides, and drags.
