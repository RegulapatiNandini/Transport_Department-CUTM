# Starts a local MongoDB (mongod) using the project's own data directory, so no
# Windows service or admin rights are required. Leave this window open while
# using the app (run the server in a second terminal with `npm run dev`).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dbpath = Join-Path $root 'data\mongodb'
New-Item -ItemType Directory -Force -Path $dbpath | Out-Null

# Locate the newest installed mongod.exe.
$candidates = Get-ChildItem 'C:\Program Files\MongoDB\Server' -Directory -ErrorAction SilentlyContinue |
  Sort-Object Name -Descending |
  ForEach-Object { Join-Path $_.FullName 'bin\mongod.exe' } |
  Where-Object { Test-Path $_ }

if (-not $candidates) {
  Write-Host 'ERROR: mongod.exe not found under C:\Program Files\MongoDB\Server.' -ForegroundColor Red
  Write-Host 'Install MongoDB Community Server or adjust this script / your MONGODB_URI.' -ForegroundColor Yellow
  exit 1
}
$mongod = $candidates[0]
Write-Host "Starting MongoDB: $mongod" -ForegroundColor Cyan
Write-Host "Data path:        $dbpath" -ForegroundColor Cyan
Write-Host 'Listening on 127.0.0.1:27017  (Ctrl+C to stop)' -ForegroundColor Green
& $mongod --dbpath $dbpath --port 27017 --bind_ip 127.0.0.1
