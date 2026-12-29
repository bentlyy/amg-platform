$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'backup-production-sqlite.ps1')
& python (Join-Path $PSScriptRoot 'backup-production-relational.py')
if ($LASTEXITCODE) { throw 'Falló la copia o restauración relacional.' }
