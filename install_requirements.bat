@echo off
setlocal
title DrishyaNS/AI - Automatic Requirements Installer
color 0B

echo ================================================================
echo   DrishyaNS/AI - Nifty 50 Stock Prediction Project
echo   Automatic Setup ^& Requirements Installer (Windows)
echo ================================================================
echo.

pushd "%~dp0" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Could not access project directory.
    pause
    exit /b 1
)

REM ---------------------------------------------------------------
REM Step 1: Check Python (install via winget if missing)
REM ---------------------------------------------------------------
echo [1/4] Checking Python installation...
set "PYTHON_CMD="
where python >nul 2>&1
if %errorlevel%==0 (
    python --version >nul 2>&1
    if not errorlevel 1 set "PYTHON_CMD=python"
)

if not defined PYTHON_CMD (
    where py >nul 2>&1
    if %errorlevel%==0 (
        py --version >nul 2>&1
        if not errorlevel 1 set "PYTHON_CMD=py"
    )
)

if not defined PYTHON_CMD (
    echo [WARN] Python was not found on PATH.
    where winget >nul 2>&1
    if %errorlevel%==0 (
        echo Installing Python 3.12 via winget...
        winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
        echo.
        echo [IMPORTANT] Please CLOSE this window, open a new terminal, and
        echo run install_requirements.bat again so Windows updates PATH.
        pause
        popd
        exit /b 0
    ) else (
        echo [ERROR] winget is not available. Please install Python 3.10+
        echo from https://www.python.org/downloads/ and check "Add Python to PATH".
        pause
        popd
        exit /b 1
    )
)

for /f "delims=" %%v in ('%PYTHON_CMD% --version 2^>^&1') do echo     Found: %%v
echo.

REM ---------------------------------------------------------------
REM Step 2: Check Node.js & npm (install via winget if missing)
REM ---------------------------------------------------------------
echo [2/4] Checking Node.js and npm...
where node >nul 2>&1
if errorlevel 1 goto :install_node
where npm >nul 2>&1
if errorlevel 1 goto :install_node

for /f "delims=" %%v in ('node --version 2^>^&1') do echo     Found Node.js: %%v
for /f "delims=" %%v in ('npm --version 2^>^&1') do echo     Found npm:     %%v
echo.
goto :install_python_pkgs

:install_node
echo [WARN] Node.js / npm was not found on PATH.
where winget >nul 2>&1
if %errorlevel%==0 (
    echo Installing Node.js LTS via winget...
    winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
    echo.
    echo [IMPORTANT] Please CLOSE this window, open a new terminal, and
    echo run install_requirements.bat again so Windows updates PATH.
    pause
    popd
    exit /b 0
) else (
    echo [ERROR] winget is not available. Please install Node.js LTS
    echo from https://nodejs.org/ and re-run this script.
    pause
    popd
    exit /b 1
)

REM ---------------------------------------------------------------
REM Step 3: Install Python Backend / AI / ML Packages
REM ---------------------------------------------------------------
:install_python_pkgs
echo [3/4] Installing Python AI/ML backend packages...
echo     File: backend\requirements.txt
echo.
%PYTHON_CMD% -m pip install --upgrade pip
if errorlevel 1 (
    echo [WARN] Could not upgrade pip; continuing with current pip version...
)

%PYTHON_CMD% -m pip install -r backend\requirements.txt
if errorlevel 1 (
    echo.
    echo [WARN] Standard install returned an error. Retrying with --user...
    %PYTHON_CMD% -m pip install --user -r backend\requirements.txt
    if errorlevel 1 (
        echo.
        echo [ERROR] Failed to install Python packages.
        echo Check your internet connection or Python version compatibility.
        echo Note: TensorFlow officially supports Python 3.10 - 3.12 on all platforms.
        pause
        popd
        exit /b 1
    )
)
echo.

REM ---------------------------------------------------------------
REM Step 4: Install Frontend Packages (React + Vite + Tailwind)
REM ---------------------------------------------------------------
echo [4/4] Installing React frontend packages...
echo     Folder: frontend\
echo.
pushd frontend
call npm install
if errorlevel 1 (
    popd
    echo.
    echo [ERROR] npm install failed inside the frontend folder.
    echo Check your internet connection and try again.
    pause
    popd
    exit /b 1
)
popd
echo.

REM ---------------------------------------------------------------
REM Quick verification
REM ---------------------------------------------------------------
echo Verifying core Python imports...
%PYTHON_CMD% -c "import fastapi, uvicorn, pydantic, pandas, numpy, yfinance, sklearn, xgboost, joblib, matplotlib, requests; print('    Core backend libraries: OK')"
if errorlevel 1 (
    echo [WARN] One or more core Python libraries failed to import.
)

%PYTHON_CMD% -c "import os; os.environ['TF_CPP_MIN_LOG_LEVEL']='3'; import tensorflow; print('    TensorFlow (LSTM):      OK')" 2>nul
if errorlevel 1 (
    echo [WARN] TensorFlow could not be imported. Ridge, Random Forest, and
    echo        XGBoost will still work; LSTM requires TensorFlow.
)
echo.

REM ---------------------------------------------------------------
REM Optional: Initialize database & download Nifty 50 data if missing
REM ---------------------------------------------------------------
if not exist "data\nifty50_ai.sqlite3" (
    echo [NOTE] No local SQLite database found yet.
    set /p SEED_CHOICE="Download 5 years of Nifty 50 data and train models now? [Y/N]: "
    if /i "%SEED_CHOICE%"=="Y" (
        echo.
        echo Running backend\seed.py ^(this may take 1-2 minutes^)...
        %PYTHON_CMD% backend\seed.py
        echo.
    )
)

echo ================================================================
echo   SETUP COMPLETE!
echo   All DrishyaNS/AI requirements have been installed.
echo.
echo   To launch the app now, double-click:  start.bat
echo   Web UI:   http://localhost:5173
echo   API Docs: http://127.0.0.1:8000/docs
echo ================================================================
echo.
popd
pause
exit /b 0
