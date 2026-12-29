$ErrorActionPreference = 'Stop'
$base = Join-Path $env:LOCALAPPDATA 'AMG-Private'
New-Item -ItemType Directory -Force -Path $base | Out-Null
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
& icacls $base /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE) { throw 'No se pudo proteger el directorio.' }
$dest = Join-Path $base ('sqlite-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-ffff'))
New-Item -ItemType Directory -Path $dest | Out-Null
$script = Join-Path $PSScriptRoot 'backup-production-sqlite.py'
$volumes = [ordered]@{'amg-core'='/app/data/core'; 'amg-control-center'='/app/data/control-center'}
foreach ($app in 'citas','espacios','solicitudes','inventario','cotizaciones','crm','activos','checklists','pagos') { $volumes["saasmini-$app"] = '/app/data' }
foreach ($container in $volumes.Keys) {
  $path = Join-Path $dest $container
  New-Item -ItemType Directory -Path $path | Out-Null
  & docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges --volumes-from "${container}:ro" --mount "type=bind,src=$path,dst=/backup" --mount "type=bind,src=$script,dst=/verify.py,readonly" python:3.12-alpine python -B /verify.py $volumes[$container] /backup
  if ($LASTEXITCODE) { throw "Copia incompleta: $container. No usar este conjunto como respaldo completo." }
}
"Copias SQLite verificadas: $dest"
