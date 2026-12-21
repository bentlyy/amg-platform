param(
  [switch]$Apply
)

$ErrorActionPreference = 'Stop'
$token = $env:CF_API_TOKEN
if (-not $token) { $token = $env:CLOUDFLARE_API_TOKEN }
if (-not $token) { throw 'Define CF_API_TOKEN con permiso Tunnel:Edit antes de ejecutar este script.' }

$credPath = 'C:\ProgramData\cloudflared\ea876c59-f9b0-4b16-9e47-1225734fe8f8.json'
if (-not (Test-Path -LiteralPath $credPath)) { throw 'No se encontró la credencial local del túnel.' }
$cred = Get-Content -LiteralPath $credPath -Raw | ConvertFrom-Json

$headers = @{ Authorization = 'Bearer ' + $token }
$listUri = 'https://api.cloudflare.com/client/v4/accounts/{0}/cfd_tunnel' -f $cred.AccountTag
$tunnels = Invoke-RestMethod -Method Get -Uri $listUri -Headers $headers -TimeoutSec 30
$tunnel = $tunnels.result | Where-Object { $_.name -eq 'amg-proyectos' } | Select-Object -First 1
if (-not $tunnel) { throw 'No se encontró el túnel amg-proyectos en la cuenta.' }

$uri = 'https://api.cloudflare.com/client/v4/accounts/{0}/cfd_tunnel/{1}/configurations' -f $cred.AccountTag, $tunnel.id
$current = Invoke-RestMethod -Method Get -Uri $uri -Headers $headers -TimeoutSec 30
if (-not $current.success) { throw 'No se pudo leer la configuración remota del túnel.' }
$cfg = $current.result.config
if ($null -eq $cfg -or $null -eq $cfg.ingress) { throw 'La configuración remota no contiene ingress.' }

$rule = [pscustomobject][ordered]@{
  hostname = 'admin.amgdeveloper.cl'
  service  = 'http://127.0.0.1:3110'
}
$ingress = @()
$inserted = $false
foreach ($entry in $cfg.ingress) {
  if ($entry.hostname -eq 'admin.amgdeveloper.cl') { continue }
  if (-not $inserted -and [string]::IsNullOrEmpty([string]$entry.hostname)) {
    $ingress += $rule
    $inserted = $true
  }
  $ingress += $entry
}
if (-not $inserted) { $ingress += $rule }

$bodyConfig = [ordered]@{}
foreach ($p in $cfg.PSObject.Properties) {
  if ($p.Name -ne 'ingress') { $bodyConfig[$p.Name] = $p.Value }
}
$bodyConfig['ingress'] = $ingress
$body = @{ config = $bodyConfig } | ConvertTo-Json -Depth 30

Write-Host 'Ingress resultante:'
foreach ($entry in $ingress) {
  if ($entry.hostname) { '  {0} -> {1}' -f $entry.hostname, $entry.service }
  else { '  catch-all -> {0}' -f $entry.service }
}

if (-not $Apply) {
  Write-Host 'Dry-run: no se escribió en Cloudflare. Ejecuta con -Apply para aplicar.'
  exit 0
}

$updated = Invoke-RestMethod -Method Put -Uri $uri -Headers $headers -Body $body -ContentType 'application/json' -TimeoutSec 30
if (-not $updated.success) { throw 'Cloudflare rechazó la actualización del ingress.' }
Write-Host 'Ingress aplicado: admin.amgdeveloper.cl -> http://127.0.0.1:3110'
