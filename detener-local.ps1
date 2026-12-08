# Apaga el entorno local de Geinz y GUARDA los datos de prueba (negocio, trabajadores, cambios).
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
$Host.UI.RawUI.WindowTitle = "Geinz LOCAL - deteniendo"

function Puerto($p) { [bool](Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue) }
Write-Host "`n  Deteniendo Geinz LOCAL...`n" -ForegroundColor Yellow

# Guardar los datos de los emuladores antes de apagar (orden directa al emulador)
if (Puerto 4400) {
  Write-Host "  · Guardando datos de prueba..."
  try {
    $cuerpo = @{ path = (Join-Path $PSScriptRoot ".emulator-data"); initiatedBy = "detener-local" } | ConvertTo-Json
    Invoke-RestMethod -Uri "http://127.0.0.1:4400/_admin/export" -Method Post -ContentType "application/json" -Body $cuerpo | Out-Null
    Write-Host "    guardado en .emulator-data"
  } catch { Write-Host "    NO se pudo guardar: $($_.Exception.Message)" -ForegroundColor Red }
}

# Apagar emuladores, sitio y editor (solo los procesos de este proyecto)
Get-CimInstance Win32_Process | Where-Object {
  $_.CommandLine -match 'firebase\.js.*emulators:start' -or $_.CommandLine -match 'cloud-firestore-emulator' -or
  $_.CommandLine -match 'cloud-storage-rules' -or $_.CommandLine -match 'node\s+local\.js' -or $_.CommandLine -match 'reglas-visual[\\/]servir\.js'
} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

Start-Sleep -Seconds 2
if ((Puerto 5000) -or (Puerto 5050)) { Write-Host "  Algo sigue abierto; ciérralo desde el Administrador de tareas." -ForegroundColor Red }
else { Write-Host "  Todo apagado." -ForegroundColor Green }
Start-Sleep -Seconds 3
