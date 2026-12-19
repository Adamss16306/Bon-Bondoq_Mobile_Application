@echo off
setlocal
cd /d "%~dp0"
if not exist "app\node.exe" (
  echo Extract the entire ZIP before opening Start.cmd.
  pause
  exit /b 1
)
echo Bon and Bondoq - keep this window open while using the app.
"app\node.exe" --disable-warning=ExperimentalWarning "app\desktop.cjs"
if errorlevel 1 pause
