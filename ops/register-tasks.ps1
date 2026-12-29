# Registra las tareas programadas de AMG.
# Ejecutar en la sesión interactiva del usuario (Interactive no requiere admin).
# Si el equipo no tiene sesión interactiva, usar: .\register-tasks.ps1 -S4U  (requiere admin)
param(
  [switch]$S4U
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$me = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$logon = if ($S4U) { 'S4U' } else { 'Interactive' }
$principal = New-ScheduledTaskPrincipal -UserId $me -LogonType $logon -RunLevel Limited

function Register-AmTask {
  param($Name, $Script, $Trigger, $Settings, $Description)
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$Script`""
  Unregister-ScheduledTask -TaskName $Name -Confirm:$false -ErrorAction SilentlyContinue
  Register-ScheduledTask -TaskName $Name -Action $action -Trigger $Trigger -Settings $Settings -Principal $principal -Description $Description | Out-Null
  Write-Output "registered $Name ($logon)"
}

$backupScript = Join-Path $root 'ops\backup-local-platform.ps1'
$healthScript = Join-Path $root 'ops\healthcheck.ps1'

Register-AmTask -Name 'AMG-Core-Backup' -Script $backupScript `
  -Trigger (New-ScheduledTaskTrigger -Daily -At '03:00') `
  -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 20)) `
  -Description 'Backup diario de bases locales AMG con ensayo de restauración (requiere Docker y Python 3)'

Register-AmTask -Name 'AMG-Healthcheck' -Script $healthScript `
  -Trigger (New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 15) -RepetitionDuration (New-TimeSpan -Days 3650)) `
  -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 5)) `
  -Description 'Healthcheck publico AMG cada 15 min (log en logs\health.log)'

Write-Output 'Listo. Probar: Start-ScheduledTask -TaskName AMG-Core-Backup'
