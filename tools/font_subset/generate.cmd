@echo off
setlocal
set "PYTHONUTF8=1"
pushd "%~dp0..\.." || exit /b 1
set "FONT_PYTHON=local\font-subset-venv\Scripts\python.exe"
if not exist "%FONT_PYTHON%" (
    python -m venv "local\font-subset-venv"
    if errorlevel 1 goto failed
)
"%FONT_PYTHON%" -m pip install --disable-pip-version-check --no-input -q -r "tools\font_subset\requirements.txt"
if errorlevel 1 goto failed
"%FONT_PYTHON%" -B "tools\font_subset\build.py" %*
set "FONT_EXIT=%ERRORLEVEL%"
popd
exit /b %FONT_EXIT%

:failed
popd
exit /b 1
