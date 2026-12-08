# Inicia TODO el entorno local de Geinz con un clic (nada toca producción):
#   · Emuladores de Firebase + sitio  → http://localhost:5000
#   · Editor de permisos              → http://localhost:5050
#   · Panel de emuladores             → http://localhost:4000
param([switch]$SinNavegador)
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
$Host.UI.RawUI.WindowTitle = "Geinz LOCAL - iniciando"

function Puerto($p) { [bool](Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue) }

Write-Host "`n  Geinz LOCAL (emuladores, no es producción)`n" -ForegroundColor Yellow

# 1) Editor de permisos (segundo plano, sin ventana)
if (-not (Puerto 5050)) {
  Start-Process node -ArgumentList "reglas-visual/servir.js" -WindowStyle Hidden
  Write-Host "  · Editor de permisos iniciado"
} else { Write-Host "  · Editor de permisos ya estaba abierto" }

# 2) Emuladores + sitio (en su propia ventana; si la cierras, se apagan)
$primeraVez = -not (Test-Path ".emulator-data/firebase-export-metadata.json")
if (-not (Puerto 5000)) {
  Start-Process cmd -ArgumentList '/c title Geinz LOCAL - emuladores (no cierres esta ventana) && node local.js' -WindowStyle Minimized
  Write-Host "  · Emuladores iniciándose (puede tardar ~1 min)..."
} else { Write-Host "  · Emuladores ya estaban abiertos"; $primeraVez = $false }

# 3) Esperar a que estén listos
$t = 0
while (-not ((Puerto 5000) -and (Puerto 8085) -and (Puerto 9099) -and (Puerto 5001)) -and $t -lt 180) { Start-Sleep -Seconds 2; $t += 2 }
if (-not (Puerto 5000)) { Write-Host "`n  No arrancaron a tiempo. Revisa la ventana minimizada 'emuladores'." -ForegroundColor Red; Read-Host "Enter para cerrar"; exit 1 }
Start-Sleep -Seconds 6

# 4) Datos de prueba: solo la primera vez (después se conservan tus trabajadores y cambios)
if ($primeraVez) {
  Write-Host "  · Creando negocio y cuentas de prueba (primera vez)..."
  & node functions-local/seed.js 2>$null | Out-Null
}

# 5) Abrir en el navegador
if (-not $SinNavegador) {
  Start-Process "http://localhost:5000/logindata/login"
  Start-Process "http://localhost:5050"
}
Write-Host "`n  Listo. Sitio: http://localhost:5000   Permisos: http://localhost:5050   Emuladores: http://localhost:4000" -ForegroundColor Green
Write-Host "  Para apagar y GUARDAR tus datos usa el acceso directo 'Geinz Local - Detener'.`n"
Start-Sleep -Seconds 6
