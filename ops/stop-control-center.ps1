$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'amg-lib.ps1')

$logName = 'stop-control-center.log'
$stateDir = Join-Path $script:AmgRoot 'ops\state'
$ccFile = Join-Path $stateDir 'control-center.up'
Write-AmgLog -Message '=== Control Center stop (sin detener AMG) ===' -LogName $logName

if (-not (Test-Docker)) {
  Remove-Item -LiteralPath $ccFile -Force -ErrorAction SilentlyContinue
  Write-AmgLog -Message 'Docker no responde; se retira el marcador de Control Center.' -LogName $logName
  exit 0
}

$stack = Get-AmgControlCenterStack
if ($stack.Files -notcontains 'docker-compose.control-center.yml') {
  Remove-Item -LiteralPath $ccFile -Force -ErrorAction SilentlyContinue
  Write-AmgLog -Message 'Overlay de Control Center no disponible; no hay servicio que detener.' -LogName $logName
  exit 0
}

$args = New-AmgComposeArgs -Stack $stack -Tail @('stop','control-center')
Write-AmgLog -Message ("docker compose {0}" -f ($args -join ' ')) -LogName $logName
$code = Invoke-AmgDocker -DockerArgs $args -WorkDir $stack.Dir

Remove-Item -LiteralPath $ccFile -Force -ErrorAction SilentlyContinue
if ($code -ne 0) {
  Write-AmgLog -Message ([string]::Format('WARN docker compose exit {0}', $code)) -LogName $logName
  exit 1
}

Write-AmgLog -Message 'Control Center detenido; AMG sigue corriendo.' -LogName $logName
exit 0
