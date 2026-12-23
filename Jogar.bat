@echo off
title As Minas de Eldor
cd /d "%~dp0"
echo O jogo vai abrir no navegador: http://localhost:4180
echo Deixe esta janela aberta enquanto joga. Para encerrar, feche-a.
where py >nul 2>nul && (set PY=py) || (set PY=python)
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4180"
%PY% -m http.server 4180 --bind 127.0.0.1
pause
