# YTDrop 1.0 — User Manual

## Get YTDrop

To use the device, download `YTDrop.zip` from the latest release: https://github.com/ov3rdriver-rgb/ytdrop/releases/latest. Then follow this manual.

CAUTION: Do not use the green "Code" button on GitHub to get the device. That download contains the source code only. It does not contain the audio analysis library, and the folders are different.

To build the device from the source code (Windows, with Node.js installed):

1. Clone the repository.
2. In the folder of the repository, run `npm ci`.
3. Run `powershell -ExecutionPolicy Bypass -File make-release.ps1 -Install`. This makes `dist/YTDrop.zip` and copies the device into the `Packages` folder of Max.

For more information, read `TECHNICAL.md`.

## 1. What YTDrop does

YTDrop is a Max for Live device for Ableton Live on Windows and macOS.

- It downloads the audio from a YouTube link or a SoundCloud link.
- It finds the tempo (BPM), the time signature, and the key of the audio.
- It tells you if the tempo is not constant.
- On Windows, it shows a small orange chip. You drag the chip into your set to put the audio on a track.
- It can set the warp markers and the time signature of a clip in Live.

Note: The device does not change the audio of the track it is on.

## 2. What you need

- Windows 10 or Windows 11, or macOS 12 or later.
- Ableton Live 12 Suite, or Ableton Live 12 Standard with the Max for Live add-on.
- An internet connection.

Note: On macOS, YTDrop is a beta version. The orange drag chip is not available on macOS. You drag the file from the browser of Live instead (section 8). Please report problems.

## 3. The files in the download

The download contains one folder with the name `YTDrop`.

| File or folder              | Function                                                         |
|-----------------------------|------------------------------------------------------------------|
| `YTDrop.amxd`               | The device. You put this file on a track in Live.                |
| `javascript`                | The folder with the scripts and the helper program.              |
| `javascript/ytdrop.js`      | The script that downloads the audio.                            |
| `javascript/analyze.js`     | The script that finds the key and the tempo.                     |
| `javascript/rhythm.js`      | The script that finds the time signature and tempo changes.      |
| `javascript/lom.js`         | The script that sets warp markers in Live.                       |
| `javascript/node_modules`   | The audio analysis library.                                      |
| `javascript/package.json`   | The list of libraries. Do not delete it.                         |
| `javascript/package-lock.json` | The exact versions of the libraries.                          |
| `javascript/DragChip.exe`   | The helper program that shows the orange chip (Windows only).    |
| `javascript/DragChip.cs`    | The source code of the helper program.                           |
| `ytdrop.maxpat`             | The device as a Max file. You can open it in Max to change it.  |
| `build.js`                  | A script that makes `YTDrop.amxd` and `ytdrop.maxpat`.          |
| `make-release.ps1`          | A script that makes the release (Windows).                       |
| `README.md`                 | This manual.                                                     |
| `TECHNICAL.md`              | Technical information for users who want to change the device.   |
| `THIRD-PARTY.md`            | The licenses of the software that YTDrop uses.                   |
| `CHANGELOG.md`              | The list of changes in each version.                             |
| `LICENSE.txt`               | The license.                                                     |

## 4. Install the tools (one time only)

The device uses three free programs: yt-dlp, FFmpeg, and Deno.

### 4.1 Windows

You install the programs with `winget`. `winget` is part of Windows.

1. Open Windows Terminal or PowerShell.
2. Type this command and press ENTER:

   ```
   winget install yt-dlp.yt-dlp
   ```

3. Type this command and press ENTER:

   ```
   winget install Gyan.FFmpeg
   ```

4. Type this command and press ENTER:

   ```
   winget install DenoLand.Deno
   ```

5. If Ableton Live is open, close it.
6. Start Ableton Live again.

Note: Step 6 is necessary. Live must start again to find the new programs.

### 4.2 macOS

You install the programs with Homebrew. If Homebrew is not installed, go to https://brew.sh and do the installation steps there.

1. Open Terminal.
2. Type this command and press RETURN:

   ```
   brew install yt-dlp ffmpeg deno
   ```

3. If Ableton Live is open, close it.
4. Start Ableton Live again.

Note: The device looks for the programs in the Homebrew folders `/opt/homebrew/bin` and `/usr/local/bin`.

## 5. Install the device

### 5.1 Copy the folder (one time only)

1. Unzip the download.
2. Copy the folder `YTDrop` into the `Packages` folder of Max:

   | System  | Folder                              |
   |---------|-------------------------------------|
   | Windows | `Documents\Max 9\Packages`         |
   | macOS   | `Documents/Max 9/Packages`          |

3. If Ableton Live is open, close it.
4. Start Ableton Live again.

Note: If the folder `Max 9` does not exist, use the folder `Max 8`. Live makes this folder the first time that you use a Max for Live device.

CAUTION: Do not change the contents of the folder `YTDrop` in `Packages`. The device gets its scripts from this folder.

### 5.2 Put the device on a track

1. In Live, select an audio track. If there is no audio track, make one.
2. Drag `YTDrop.amxd` from the folder `YTDrop` onto the track.

The device shows in the device area at the bottom of the Live window.

Note: You can save the device to your User Library, or save it as a preset. The device continues to operate, because the scripts stay in the `Packages` folder.

## 6. Download the audio from a link

1. In your web browser, copy the link of the video or the sound.
2. In the device, click PASTE + GRAB.

   Alternative: Paste the link in the long box at the top of the device. Then click GRAB.

3. Wait. The status line and the orange bar show the progress.
4. When the download is complete, the device finds the tempo, the time signature, and the key. The status line shows `analysing key & tempo`. This step takes 2 to 20 seconds.
5. When the status line shows `ready`, the large box shows the name of the audio file. The orange line below the name shows the tempo, the time signature, and the key.

Note: A download of a long video can take one minute or more. If the status line shows a time that increases, the device is not stopped.

Note: The device puts the results in the file name. Example: `Song [id] - 107bpm Bbm.wav`.

## 7. Read the orange line

Examples of the orange line:

```
121 BPM · 4/4 · G maj 9B (rel. E min)
~170 BPM (165-176) · 5/4 · Eb min 2A (rel. F# maj)
free tempo ~92 (81-101) · Db maj 3B (rel. Bb min)
```

**Tempo**

| Text                        | Meaning                                                                   |
|-----------------------------|---------------------------------------------------------------------------|
| `121 BPM`                   | The tempo is constant.                                                    |
| `~170 BPM (165-176)`        | The tempo changes a small amount. The numbers in parentheses show the range. |
| `~100 BPM (89-138, varies)` | The tempo changes much. An example is a song that becomes faster.         |
| `free tempo ~92 (81-101)`   | There is no constant beat. An example is solo piano music.                |
| `(or 141?)`                 | The device is not sure. The tempo can be the second value.                |

**Time signature**

| Text                                     | Meaning                                                              |
|------------------------------------------|----------------------------------------------------------------------|
| `4/4`, `3/4`, `5/4`, `7/4`, `7/8`, `9/8` | The time signature.                                                  |
| `4/4?`                                   | The device is not sure.                                              |
| No time signature                        | The device did not find the time signature. This is usual for free tempo. |

**Key**

| Text              | Meaning                                                                   |
|-------------------|---------------------------------------------------------------------------|
| `Eb min`          | The key (E flat minor).                                                   |
| `2A`              | The key in the Camelot system, for DJ mixing.                             |
| `(rel. F# maj)`   | The relative key. It has the same notes. The device can confuse the two.  |

Note: The file name shows the same results. Example: `Song [id] - ~170bpm 5-4 Ebm.wav`. The file name does not show `4-4`, because it is the usual time signature. If the tempo is free, the file name shows `free`.

Note: The device cannot tell the difference between 3/4 and 6/8, or between 6/8 and 12/8. The length of one bar is the same in each pair.

Note: The detection is automatic and is not always correct. Listen to the audio to make sure.

## 8. Put the audio in your set

### 8.1 Windows

1. Click the large box in the device. A small orange chip shows at the mouse pointer.
2. Press and hold the mouse button on the chip.
3. Drag the chip to the location you want in Live. Examples: a track in the Arrangement View, a clip slot, Simpler, a Drum Rack pad.
4. Release the mouse button.

The chip closes after the drop. The chip also closes after 25 seconds, or when you press ESC.

### 8.2 macOS

1. In the browser of Live, open User Library > Samples > YTDrop.
2. Drag the file to the location you want in Live.

Alternative: Click the large box in the device. The file shows in Finder. Drag the file from Finder into Live.

## 9. Warp the clip in Live (optional)

The device can set the warp markers and the time signature of a clip in Live. Then the clip plays in time with your set, also when the tempo of the recording changes.

1. Put the audio in your set (section 8).
2. Click the clip in Live. The clip shows in the Clip View at the bottom of the window.
3. In the device, click WARP CLIP.
4. Wait. The status line shows `warped: ... markers` when the operation is complete.

| Tempo of the recording  | What the device does                                          |
|-------------------------|---------------------------------------------------------------|
| Constant                | Sets two warp markers. The first beat of a bar is at 1.1.1.   |
| Changes a small amount  | Sets one warp marker at the start of each bar.                |
| Changes much, or free   | Sets one warp marker on each beat.                            |

The device also sets the time signature of the clip, if it found the time signature.

Note: WARP CLIP operates on each audio clip in your set, not only on clips from this device. For other clips, the analysis takes 2 to 20 seconds.

CAUTION: WARP CLIP replaces the warp markers that are in the clip. If the result is not correct, press CTRL+Z in Live.

## 10. Options

**Format.** The menu at the left has four formats. Live can import all of them.

| Format | Use                                          |
|--------|----------------------------------------------|
| wav    | Default. Best quality, largest file.         |
| flac   | Same quality as wav, smaller file.           |
| mp3    | Smallest file.                               |
| m4a    | Small file, better quality than mp3.         |

**Clip.** Use the CLIP box to download only a part of the audio. Type the start time and the end time with a dash between them. Then click GRAB.

| You type    | Result                                         |
|-------------|------------------------------------------------|
| `1:00-1:30` | From 1 minute 0 seconds to 1 minute 30 seconds |
| `0:45-`     | From 45 seconds to the end                     |
| `-0:30`     | The first 30 seconds                           |

Note: Leave the CLIP box empty to download the full audio.

**Buttons at the right.**

| Button      | Function                                                  |
|-------------|-----------------------------------------------------------|
| OPEN FOLDER | Opens the download folder in Windows Explorer.            |
| REVEAL FILE | Shows the last downloaded file in Windows Explorer.       |
| CANCEL      | Stops the download that is in progress.                   |
| WARP CLIP   | Sets the warp markers of the selected clip (section 9).   |

## 11. Where the audio files are

The device puts all files in the folder `Samples/YTDrop` of your User Library. The device reads the location of the User Library from the settings of Live. The default locations are:

| System  | Folder                                               |
|---------|------------------------------------------------------|
| Windows | `Documents\Ableton\User Library\Samples\YTDrop`      |
| macOS   | `Music/Ableton/User Library/Samples/YTDrop`           |

The files also show in the browser of Live, under User Library > Samples > YTDrop. You can drag a file from the browser of Live if you do not want to use the chip.

Next to each audio file there is a small file with the same name and the extension `.ytdrop.json`. It contains the analysis results. WARP CLIP uses this file. You can delete it. Then WARP CLIP does the analysis again.

## 12. If the device does not operate correctly

| What you see                                      | Cause                                                        | What to do                                                                 |
|---------------------------------------------------|--------------------------------------------------------------|----------------------------------------------------------------------------|
| The status line shows `starting ...` and does not change | The device cannot find its scripts. The folder `YTDrop` is not in the `Packages` folder of Max, or Live did not start again. | Do section 5.1 again. Make sure that you close Live and start it again. |
| `yt-dlp not found`                                | The tools are not installed, or Live did not start again.    | Do section 4 again. Make sure that you close Live and start it again.      |
| `yt-dlp not found` on macOS, after the installation | Homebrew is installed in a folder that the device does not look in. | Open Terminal. Type `which yt-dlp` and press RETURN. Copy the folder that shows. In the Max editor of the device, send `ytdlp <path>` to the `node.script` object. |
| `failed: ...` with a YouTube link                 | YouTube changed. The download program is not up to date.     | Open Windows Terminal. Type `yt-dlp -U` and press ENTER. Try again.        |
| `failed: ... Sign in ...`                         | The video is only for users who are logged in.               | This device does not support these videos.                                 |
| The chip does not show when you click the box (Windows) | `DragChip.exe` is not in the folder `javascript`, or antivirus software stopped it. | Make sure that `DragChip.exe` is in the folder `Packages/YTDrop/javascript`. |
| The chip does not show when you click the box (macOS) | The chip is not available on macOS.                    | Drag the file from the browser of Live (section 8.2).                      |
| `nothing downloaded yet`                          | No download is complete.                                     | Do section 6 first.                                                        |
| `key/tempo analysis failed`                       | The folder `node_modules` is not in the folder `javascript`. | Do section 5.1 again. The audio file is complete and you can use it. |
| WARP CLIP shows `click a clip first`              | No clip shows in the Clip View of Live.                      | Click the clip in Live. Then click WARP CLIP.                              |
| WARP CLIP shows `only works inside Live`          | The device is open in Max, not in Live.                      | Use the device in Live.                                                    |

If a problem continues, open the Max editor of the device (the button at the top right of the device) and look at the Max Console. It shows the messages of the scripts.

## 13. License

YTDrop is free software under the GNU Affero General Public License, version 3 or later. You can use it, change it, and give it to others under the conditions of that license. The full text is in `LICENSE.txt`. The download contains all source code.

YTDrop comes without warranty.

## 14. Legal note

Make sure that you have permission to use the audio that you download. The terms of service of YouTube do not permit downloads. You are responsible for how you use the audio.
