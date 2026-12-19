@echo off
setlocal
cd /d "%~dp0"
if not exist "app\node.exe" (
  echo Extract the entire ZIP before opening Start.cmd.
  pause
  exit /b 1
)
echo Classroom mode shares the demo with people on your local network.
echo Use only on trusted Wi-Fi with fictional details. Close the window to stop.
choice /c YN /n /m "Start classroom mode? [Y/N] "
if errorlevel 2 exit /b 0
if not errorlevel 1 exit /b 0
"app\node.exe" --disable-warning=ExperimentalWarning "app\desktop.cjs" --classroom
if errorlevel 1 pause
