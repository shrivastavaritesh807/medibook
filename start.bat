@echo off
REM MediBook one-click demo launcher
cd /d "%~dp0"

echo === MediBook launcher ===

REM If MediBook is already running, just open the browser.
powershell -NoProfile -Command "try { $null = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:4000/api/health; exit 0 } catch { exit 1 }" >nul 2>&1
if %errorlevel%==0 (
  echo MediBook is already running - opening http://localhost:4000
  start "" http://localhost:4000
  echo.
  echo This window can be closed.
  pause
  exit /b 0
)

if not exist server\node_modules (
  echo Installing server dependencies...
  cd server && call npm install --no-audit --no-fund && cd ..
)
if not exist client\node_modules (
  echo Installing client dependencies...
  cd client && call npm install --no-audit --no-fund && cd ..
)
if not exist client\dist (
  echo Building frontend...
  cd client && call npm run build && cd ..
)
if not exist server\medibook.db (
  echo Seeding database with demo data...
  cd server && call npm run seed && cd ..
)

echo Starting MediBook at http://localhost:4000 ...
start "" http://localhost:4000
cd server && npm start
pause
