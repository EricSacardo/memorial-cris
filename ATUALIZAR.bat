@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
title Atualizar Para Sempre, Cris

where node >nul 2>&1
if errorlevel 1 goto :node_missing
node -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>22||(m===22&&n>=13)?0:1)"
if errorlevel 1 goto :node_old
if not exist "%~dp0scripts\update-project.mjs" goto :package_missing

node "%~dp0scripts\update-project.mjs"
set "CRIS_UPDATE_EXIT=%ERRORLEVEL%"
echo.
pause
exit /b %CRIS_UPDATE_EXIT%

:node_missing
echo Node.js nao encontrado. Use a mesma instalacao de Node que inicia o memorial.
goto :failure

:node_old
echo Esta atualizacao precisa de Node.js 22.13 ou mais recente.
goto :failure

:package_missing
echo Extraia o ZIP novo inteiro antes de abrir ATUALIZAR.bat.
goto :failure

:failure
echo.
pause
exit /b 1
