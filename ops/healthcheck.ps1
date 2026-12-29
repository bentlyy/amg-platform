param([string]$LogName = 'health.log')

$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'amg-lib.ps1')

$checks = @(
  @{ Name = 'auth/health';      Url = 'https://auth.amgdeveloper.cl/health';        Expect = @(200); Required = $true },
  @{ Name = 'portafolio';       Url = 'https://portafolio.amgdeveloper.cl/';        Expect = @(200); Required = $true },
  @{ Name = 'portafolio/hub';   Url = 'https://portafolio.amgdeveloper.cl/hub';    Expect = @(307); Required = $true },
  @{ Name = 'agrobot';          Url = 'https://agrobot.amgdeveloper.cl/';           Expect = @(200); Required = $true },
  @{ Name = 'demo-taller';      Url = 'https://demo-taller.amgdeveloper.cl/';       Expect = @(200); Required = $true },
  @{ Name = 'taller->demo';     Url = 'https://taller.amgdeveloper.cl/';            Expect = @(301); Required = $false },
  @{ Name = 'demo-citas';       Url = 'https://demo-citas.amgdeveloper.cl/';        Expect = @(302); Required = $true },
  @{ Name = 'demo-vitaria';     Url = 'https://demo-vitaria.amgdeveloper.cl/';      Expect = @(403); Required = $false }
)

$failed = @()
foreach ($c in $checks) {
  $code = Get-HttpCode -Url $c.Url -TimeoutSec 12
  $ok = $c.Expect -contains $code
  $tag = if ($ok) { 'OK' } elseif ($c.Required) { 'FAIL' } else { 'WARN' }
  $line = ('[health] {0,-16} {1,3}  {2}' -f $c.Name, $code, $c.Url)
  Write-AmgLog -Message $line -LogName $LogName
  if (-not $ok -and $c.Required) { $failed += $c.Name }
}

# Tunnel local (best-effort; no credenciales).
$svc = Get-Service -Name 'Cloudflared' -ErrorAction SilentlyContinue
if ($svc) {
  Write-AmgLog -Message ("[health] cloudflared     {0}" -f $svc.Status) -LogName $LogName
} else {
  Write-AmgLog -Message '[health] cloudflared     no-service' -LogName $LogName
}

if ($failed.Count -gt 0) {
  Write-AmgLog -Message ("[health] resultado       FAIL ({0})" -f ($failed -join ', ')) -LogName $LogName
  exit 1
}
Write-AmgLog -Message '[health] resultado       OK' -LogName $LogName
exit 0
