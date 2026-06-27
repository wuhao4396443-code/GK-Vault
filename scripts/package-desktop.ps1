param(
  [ValidateSet('Dir', 'Pack')]
  [string]$Mode = 'Pack'
)

$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$releaseDir = Join-Path $root 'release'
$tempDir = Join-Path $env:TEMP 'tapbpm-desktop-package'

if (Test-Path $tempDir) {
  Remove-Item -LiteralPath $tempDir -Recurse -Force
}

New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null

Push-Location $root
try {
  npm run build

  if ($Mode -eq 'Dir') {
    npx electron-builder --win --x64 --dir --config.directories.output="$tempDir"

    $source = Join-Path $tempDir 'win-unpacked'
    $target = Join-Path $releaseDir 'win-unpacked'
    if (Test-Path $target) {
      Remove-Item -LiteralPath $target -Recurse -Force
    }
    Copy-Item -LiteralPath $source -Destination $target -Recurse -Force
    Write-Output "Desktop app directory written to $target"
  }
  else {
    npx electron-builder --win --x64 --config.directories.output="$tempDir"

    Get-ChildItem -LiteralPath $tempDir -Filter '*.exe' | ForEach-Object {
      Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $releaseDir $_.Name) -Force
      Write-Output "Desktop executable written to $(Join-Path $releaseDir $_.Name)"
    }
  }
}
finally {
  Pop-Location
}
