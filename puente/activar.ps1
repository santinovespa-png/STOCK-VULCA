# Crea la tarea programada de Windows que deja el puente andando.
# La llama PUENTE.bat (opcion 4); no hace falta abrirla a mano.
#
# - Arranca ya y despues cada 5 minutos se fija que siga andando: si se cerro
#   (corte de luz, reinicio, error), lo vuelve a abrir. Si ya esta andando no
#   abre otro.
# - Corre con tu usuario de Windows (el mismo con el que entras al sistema) y
#   solo mientras tu sesion esta iniciada.
# - No tiene limite de tiempo y anda tambien si la PC es una notebook a bateria.
param(
  [Parameter(Mandatory = $true)][string]$Pythonw,
  [Parameter(Mandatory = $true)][string]$Carpeta
)
$ErrorActionPreference = 'Stop'

try {
  $Carpeta = (Resolve-Path -LiteralPath $Carpeta).Path
  $script  = Join-Path $Carpeta 'puente_stock.py'
  $nombre  = 'STOCK VULCA puente'
  $usuario = "$env:USERDOMAIN\$env:USERNAME"

  $accion = New-ScheduledTaskAction -Execute $Pythonw -Argument ('"{0}"' -f $script) `
            -WorkingDirectory $Carpeta
  $disparo = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(30) `
             -RepetitionInterval (New-TimeSpan -Minutes 5) `
             -RepetitionDuration (New-TimeSpan -Days 3650)
  $ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
             -StartWhenAvailable -MultipleInstances IgnoreNew `
             -ExecutionTimeLimit ([TimeSpan]::Zero)
  $quien = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited

  Register-ScheduledTask -TaskName $nombre -Action $accion -Trigger $disparo -Settings $ajustes `
    -Principal $quien -Force `
    -Description 'Lee el stock del sistema y lo manda a la pagina STOCK VULCA (Supabase).' | Out-Null
  Start-ScheduledTask -TaskName $nombre

  Write-Host ''
  Write-Host '  LISTO: el puente quedo andando y se va a abrir solo cada vez que entres a Windows.'
  Write-Host '  En la pagina, arriba a la izquierda, tiene que aparecer "EN VIVO" con un punto verde.'
  exit 0
}
catch {
  Write-Host ('  Error: ' + $_.Exception.Message)
  exit 1
}
