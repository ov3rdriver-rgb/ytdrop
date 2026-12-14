# make-release.ps1 is part of YTDrop. Copyright (C) 2026 Brendan Fernandes.
# YTDrop is free software, licensed under the GNU Affero General Public License v3
# or later. See LICENSE.txt. It comes WITHOUT ANY WARRANTY.
#
# Builds the YTDrop release. Run "npm ci" first (it makes node_modules).
#
#   powershell -ExecutionPolicy Bypass -File make-release.ps1            make dist\package\YTDrop and dist\YTDrop.zip
#   powershell -ExecutionPolicy Bypass -File make-release.ps1 -Install   also copy the package to Documents\Max 9\Packages
#
# Operates in the repository (scripts next to this file) and in the release (scripts in "javascript").
param([switch]$Install)
$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $src
$code = if (Test-Path (Join-Path $src 'ytdrop.js')) { $src } else { Join-Path $src 'javascript' }
if (-not (Test-Path (Join-Path $code 'node_modules\essentia.js'))) { throw "node_modules is missing. Run 'npm ci' in $code first." }

node build.js
if ($LASTEXITCODE -ne 0) { throw 'build.js failed' }

$dist = Join-Path $src 'dist'
if (Test-Path $dist) { [System.IO.Directory]::Delete($dist, $true) }
$root = Join-Path $dist 'package'
$pkg = Join-Path $root 'YTDrop'
$js = Join-Path $pkg 'javascript'
New-Item -ItemType Directory -Force $js | Out-Null

foreach ($f in 'ytdrop.js', 'analyze.js', 'rhythm.js', 'lom.js', 'package.json', 'package-lock.json', 'DragChip.exe', 'DragChip.cs') { Copy-Item (Join-Path $code $f) $js }
Copy-Item (Join-Path $code 'node_modules') $js -Recurse
foreach ($f in 'YTDrop.amxd', 'ytdrop.maxpat', 'build.js', 'make-release.ps1', 'README.md', 'TECHNICAL.md', 'THIRD-PARTY.md', 'CHANGELOG.md', 'LICENSE.txt') { Copy-Item (Join-Path $src $f) $pkg }

# Write the entries one by one: CreateFromDirectory in Windows PowerShell puts backslashes in
# the entry names, and the zip then does not unpack to folders on macOS.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zip = Join-Path $dist 'YTDrop.zip'
$archive = [System.IO.Compression.ZipFile]::Open($zip, 'Create')
try {
  foreach ($f in Get-ChildItem $root -Recurse -File -Force) {
    $name = $f.FullName.Substring($root.Length + 1).Replace('\', '/')
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $f.FullName, $name, 'Optimal')
  }
} finally { $archive.Dispose() }
"zip: $zip  $([math]::Round((Get-Item $zip).Length / 1MB, 1)) MB"

if ($Install) {
  $docs = [Environment]::GetFolderPath('MyDocuments')
  $maxDir = @('Max 9', 'Max 8') | ForEach-Object { Join-Path $docs $_ } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $maxDir) { throw "No 'Max 9' or 'Max 8' folder in $docs" }
  $target = Join-Path (Join-Path $maxDir 'Packages') 'YTDrop'
  if ($target -eq $src) { throw 'This is the installed package. Run -Install from a different folder.' }
  if (Test-Path $target) { [System.IO.Directory]::Delete($target, $true) }
  Copy-Item $pkg $target -Recurse
  "installed: $target"
}
