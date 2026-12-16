@echo off
set "TUJUAN=%APPDATA%\Adobe\CEP\extensions\ketik-efek"
if exist "%TUJUAN%" rmdir /s /q "%TUJUAN%"
echo Ketik Efek sudah dihapus. PlayerDebugMode dibiarkan aktif.
pause
