param(
  [switch]$Clean,
  [switch]$Build
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'amg-lib.ps1')

$logName = 'start-control-center.log'
$stateDir = Join-Path $script:AmgRoot 'ops\state'
$stateFile = Join-Path $stateDir 'amg.up'
$ccFile = Join-Path $stateDir 'control-center.up'
$lock = Join-Path $script:AmgRoot 'ops\logs\start-control-center.lock'
New-Item -ItemType Directory -Force -Path $stateDir | Out-Null

Write-AmgLog -Message '=== Control Center start (arranque independiente) ===' -LogName $logName

function Test-AmgCore {
  $code = Get-HttpCode -Url 'http://localhost:3108/health' -TimeoutSec 4
  return ($code -eq 200)
}

function Sync-StaleState {
  Remove-Item -LiteralPath $lock -Force -ErrorAction SilentlyContinue
  if (Test-AmgCore) {
    Set-Content -LiteralPath $stateFile -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss')) -Encoding UTF8
  } else {
    Remove-Item -LiteralPath $stateFile -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $ccFile -Force -ErrorAction SilentlyContinue
  }
}

if ($Clean) {
  Sync-StaleState
  Write-AmgLog -Message 'Marcadores sincronizados con el estado real de AMG.' -LogName $logName
}

if (Test-Path -LiteralPath $lock) {
  $age = (Get-Date) - (Get-Item -LiteralPath $lock).LastWriteTime
  if ($age.TotalMinutes -lt 20) {
    Write-AmgLog -Message ("Start de Control Center ya en curso ({0:N0} min)." -f $age.TotalMinutes) -LogName $logName
    exit 0
  }
  Remove-Item -LiteralPath $lock -Force -ErrorAction SilentlyContinue
}
New-Item -ItemType File -Force -Path $lock | Out-Null

try {
  if (-not (Test-Path -LiteralPath $stateFile)) {
    Write-AmgLog -Message 'Marcador amg.up ausente: Control Center no puede iniciarse sin la plataforma AMG.' -LogName $logName
    Write-Host 'AMG no esta iniciado. Ejecuta primero "Iniciar AMG" en el menu de Nilesoft Shell.' -ForegroundColor Yellow
    Write-Host 'Si AMG ya responde pero el marcador quedo desactualizado, ejecuta este script con -Clean.' -ForegroundColor Yellow
    exit 2
  }

  if (-not (Test-AmgCore)) {
    Write-AmgLog -Message 'AMG Core no responde en localhost:3108. Se descartan marcadores de AMG y Control Center.' -LogName $logName
    Write-Host 'AMG no esta iniciado. Ejecuta primero "Iniciar AMG" en el menu de Nilesoft Shell.' -ForegroundColor Yellow
    Remove-Item -LiteralPath $stateFile -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $ccFile -Force -ErrorAction SilentlyContinue
    exit 2
  }

  if (-not (Test-Docker)) {
    if (-not (Ensure-Docker -TimeoutSec 180)) { exit 1 }
  }

  $hubFile = Join-Path $script:AmgRoot '.env.hub'
  $hubConfig = if (Test-Path -LiteralPath $hubFile) { Get-Content -LiteralPath $hubFile -Raw } else { '' }
  if ($hubConfig -notmatch '(?m)^\s*AMG_CONTROL_CENTER_URL\s*=\s*https://admin\.amgdeveloper\.cl/?\s*$' -or
      $hubConfig -notmatch '(?m)^\s*AMG_CONTROL_CENTER_SECRET\s*=\s*\S{43,}\s*$') {
    Write-AmgLog -Message 'Faltan variables de Control Center en .env.hub.' -LogName $logName
    exit 1
  }

  $stack = Get-AmgControlCenterStack
  if ($stack.Files -notcontains 'docker-compose.control-center.yml') {
    Write-AmgLog -Message 'No se pudo resolver el overlay docker-compose.control-center.yml.' -LogName $logName
    exit 1
  }

  $args = New-AmgComposeArgs -Stack $stack -Tail @('up','-d','control-center') -Build:$Build
  Write-AmgLog -Message ("docker compose {0}" -f ($args -join ' ')) -LogName $logName
  $code = Invoke-AmgDocker -DockerArgs $args -WorkDir $stack.Dir
  if ($code -ne 0) {
    Write-AmgLog -Message ("ERROR docker compose exit {0}" -f $code) -LogName $logName
    exit 1
  }

  $ccCode = Wait-Http -Url 'http://localhost:3110/health' -TimeoutSec 60 -Expect @(200)
  if ($null -eq $ccCode) {
    Write-AmgLog -Message 'Control Center no respondio en localhost:3110.' -LogName $logName
    Remove-Item -LiteralPath $ccFile -Force -ErrorAction SilentlyContinue
    exit 1
  }

  Set-Content -LiteralPath $ccFile -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss')) -Encoding UTF8
  Write-AmgLog -Message 'Control Center OK en http://localhost:3110/health; AMG no fue reiniciado.' -LogName $logName
  Write-Host 'Control Center: https://admin.amgdeveloper.cl/dashboard  (acceso web; localhost:3110 solo para health)'
  exit 0
} finally {
  Remove-Item -LiteralPath $lock -Force -ErrorAction SilentlyContinue
}
