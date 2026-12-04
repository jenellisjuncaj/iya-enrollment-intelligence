@echo off
setlocal
cd /d "%~dp0"
set "TASK_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%TASK_NODE%" set "TASK_NODE=node"
powershell.exe -NoProfile -Command "try { $previewState=Invoke-RestMethod -Uri 'http://127.0.0.1:4173/api/faculty-config' -TimeoutSec 2; if ($previewState.mode -eq 'local') { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 (
  start "" "http://127.0.0.1:4173/"
  exit /b
)
if not exist ".private\fall-2025.json" (
  echo Private faculty data is not prepared on this computer.
  echo See START-HERE-FACULTY.md. Do not upload private data to GitHub.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo Run pnpm install and node build.cjs first. See START-HERE-FACULTY.md.
  pause
  exit /b 1
)
echo Opening your private local preview. Keep this window open while reviewing.
start "" "http://127.0.0.1:4173/"
"%TASK_NODE%" scripts\preview.cjs
pause
