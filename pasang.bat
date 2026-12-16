@echo off
setlocal
set "TUJUAN=%APPDATA%\Adobe\CEP\extensions\ketik-efek"
echo Memasang Ketik Efek ke %TUJUAN%
if exist "%TUJUAN%" rmdir /s /q "%TUJUAN%"
robocopy "%~dp0." "%TUJUAN%" /E /NFL /NDL /NJH /NJS /XD node_modules test .git .github docs /XF *.md package.json package-lock.json eslint.config.js .gitignore
if errorlevel 8 (
  echo GAGAL menyalin file.
  pause
  exit /b 1
)
reg add "HKCU\Software\Adobe\CSXS.9" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
echo Selesai. Tutup lalu buka lagi Premiere Pro.
echo Buka: Window ^> Extensions ^> Ketik Efek
pause
