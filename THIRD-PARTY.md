# Third-party software

YTDrop is licensed under the GNU Affero General Public License, version 3 or later. See `LICENSE.txt`. YTDrop uses the software below.

## Included in the download

| Component    | Version | License    | Use                                     | Source                                   |
|--------------|---------|------------|-----------------------------------------|------------------------------------------|
| essentia.js  | 0.1.3   | AGPL-3.0   | Key and tempo detection (`analyze.js`)  | https://github.com/MTG/essentia.js       |
| node-wav     | 0.0.2   | MIT        | Dependency of essentia.js               | https://www.npmjs.com/package/node-wav   |

The full license texts are in `node_modules/essentia.js/LICENSE` and `node_modules/node-wav/`.

Note: essentia.js is licensed under the GNU Affero General Public License, version 3. YTDrop is licensed under the same license.

## Not included. The user installs these programs.

| Component | License                            | Use                               | Source                              |
|-----------|------------------------------------|-----------------------------------|-------------------------------------|
| yt-dlp    | The Unlicense                      | Download                          | https://github.com/yt-dlp/yt-dlp    |
| FFmpeg    | GPL-2.0 or later (Gyan.dev builds) | Conversion and decoding           | https://ffmpeg.org                  |
| Deno      | MIT                                | JavaScript runtime for yt-dlp     | https://deno.com                    |

## Part of Max for Live

| Component     | Use                                             |
|---------------|-------------------------------------------------|
| Node for Max  | Runs `ytdrop.js`, `analyze.js`, and `rhythm.js` |
| Max `js`      | Runs `lom.js`                                   |

## Written for YTDrop

`ytdrop.js`, `analyze.js`, `rhythm.js`, `lom.js`, `build.js`, `DragChip.cs`, `DragChip.exe`, and `YTDrop.amxd` were written for YTDrop. They are licensed under the GNU Affero General Public License, version 3 or later. See `LICENSE.txt`.
