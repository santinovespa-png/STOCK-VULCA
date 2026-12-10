@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Puente STOCK VULCA

:menu
cls
echo.
echo   ==================================================
echo    PUENTE STOCK VULCA   (sistema  -^>  pagina web)
echo   ==================================================
echo.
echo    1  Instalar lo necesario (una sola vez)
echo    2  Explorar la base (buscar donde esta el stock)
echo    3  Probar la consulta (no manda nada)
echo    4  Activar el puente (queda andando solo)
echo    5  Desactivar el puente
echo    6  Ver el registro (que hizo el puente)
echo    0  Salir
echo.
choice /c 1234560 /n /m "  Elegi una opcion: "
if errorlevel 7 goto :eof
if errorlevel 6 goto registro
if errorlevel 5 goto desactivar
if errorlevel 4 goto activar
if errorlevel 3 goto probar
if errorlevel 2 goto explorar
if errorlevel 1 goto instalar
goto menu


:buscar_python
set "PY="
py -3 -c "import sys" >nul 2>nul && set "PY=py -3"
if not defined PY (
  python -c "import sys" >nul 2>nul && set "PY=python"
)
if not defined PY (
  echo.
  echo   No esta instalado Python. Se abre la pagina para bajarlo.
  echo   Al instalarlo marca la opcion "Add python.exe to PATH"
  echo   y despues volve a abrir este menu.
  start "" https://www.python.org/downloads/windows/
  exit /b 1
)
exit /b 0


:instalar
echo.
call :buscar_python || goto pausa
%PY% --version
echo   Instalando pyodbc (para leer SQL Server)...
%PY% -m pip install --upgrade --disable-pip-version-check pyodbc
if errorlevel 1 (
  echo   No se pudo instalar pyodbc. Revisa la conexion a internet.
  goto pausa
)
if not exist config.ini (
  copy /y config.ejemplo.ini config.ini >nul
  echo   Se creo config.ini
)
findstr /r /c:"^clave_puente *= *[A-Za-z0-9_-]" config.ini >nul
if errorlevel 1 %PY% puente_stock.py generar-clave
echo.
echo   Ahora completa config.ini: se abre el Bloc de notas.
start "" notepad config.ini
goto pausa


:explorar
echo.
call :buscar_python || goto pausa
echo   Si sabes un codigo de articulo (ej 93248693) lo busca en toda la base.
set "VALOR="
set /p "VALOR=  Codigo o texto a buscar (Enter para saltear): "
if defined VALOR (
  %PY% puente_stock.py explorar "%VALOR%"
) else (
  %PY% puente_stock.py explorar
)
goto pausa


:probar
echo.
call :buscar_python || goto pausa
%PY% puente_stock.py probar
goto pausa


:activar
echo.
call :buscar_python || goto pausa
echo   Probando una vuelta completa (lee el sistema y manda a la pagina)...
%PY% puente_stock.py una-vez
if errorlevel 1 (
  echo.
  echo   NO se activo: primero tiene que andar esta prueba. Mira el error de arriba.
  goto pausa
)
set "PYW="
for /f "usebackq delims=" %%i in (`%PY% -c "import sys, os; print(os.path.join(os.path.dirname(sys.executable), 'pythonw.exe'))"`) do set "PYW=%%i"
if not exist "%PYW%" (
  echo   No se encontro pythonw.exe junto a Python.
  goto pausa
)
if exist DETENER del /q DETENER
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0activar.ps1" -Pythonw "%PYW%" -Carpeta "%~dp0."
if errorlevel 1 (
  echo   No se pudo crear la tarea programada de Windows.
  goto pausa
)
goto pausa


:desactivar
echo.
echo detener> DETENER
schtasks /Delete /TN "STOCK VULCA puente" /F
echo   El puente se cierra en unos segundos. La pagina va a mostrar
echo   "Sin conexion" hasta que lo vuelvas a activar.
goto pausa


:registro
echo.
if exist puente.log (
  powershell -NoProfile -Command "Get-Content -Tail 40 -Encoding UTF8 -LiteralPath '%~dp0puente.log'"
) else (
  echo   Todavia no hay registro.
)
goto pausa


:pausa
echo.
pause
goto menu
