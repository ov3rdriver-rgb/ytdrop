# Changelog

## 1.1

- The device removes the silence at the start of each download.
- CANCEL now shows `cancelled` and not `failed`.
- WARP CLIP is removed.
- The device does not write `.ytdrop.json` files. You can delete the files from version 1.0.

## 1.0

First release.

- Download of audio from YouTube, SoundCloud, and other sites that yt-dlp supports.
- Formats: WAV, FLAC, MP3, M4A.
- Clip ranges.
- Progress bar and status line.
- Detection of tempo, tempo changes (constant, small changes, large changes, free), time signature, and key with Camelot code.
- Results in the file name.
- Orange drag chip for drag and drop into Live.
- WARP CLIP: warp markers and time signature set through the Live API.
- Windows: full support. macOS: beta, without the drag chip.
- License: GNU Affero General Public License v3 or later.
