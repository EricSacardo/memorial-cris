@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Para Sempre, Cris

echo.
echo PARA SEMPRE, CRIS
echo Preparando o memorial nesta pasta...
echo.

where node >nul 2>&1
if errorlevel 1 goto :node_missing
where npm.cmd >nul 2>&1
if errorlevel 1 goto :npm_missing

node -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>22||(m===22&&n>=13)?0:1)"
if errorlevel 1 goto :node_old
if not exist "package-lock.json" goto :package_missing

node -e "const f=require('node:fs'),c=require('node:crypto'),p='package-lock.json',m='node_modules/.cris-lock.sha256';if(!f.existsSync(m)||!f.existsSync('node_modules/next/package.json'))process.exit(1);const h=c.createHash('sha256').update(f.readFileSync(p)).digest('hex');process.exit(f.readFileSync(m,'utf8').trim()===h?0:1)"
if errorlevel 1 goto :install
goto :setup

:install
echo Instalando as dependencias. Aguarde alguns minutos...
call npm ci
if errorlevel 1 goto :install_failed
node -e "const f=require('node:fs'),c=require('node:crypto');f.writeFileSync('node_modules/.cris-lock.sha256',c.createHash('sha256').update(f.readFileSync('package-lock.json')).digest('hex'))"
if errorlevel 1 goto :install_failed

:setup
if exist ".dev.vars" goto :run
echo.
echo Vamos criar o acesso administrativo.
call npm run setup
if errorlevel 1 goto :setup_failed
echo.
echo Guarde a chave de acesso mostrada acima no seu gerenciador de senhas.
echo Ela nao sera mostrada novamente. Depois de guardar, pressione uma tecla.
pause >nul

:run
echo.
echo O servidor sera iniciado agora.
echo Quando estiver pronto, abra http://localhost:3000
echo Painel administrativo: http://localhost:3000/admin
echo Mantenha esta janela aberta. Para encerrar, pressione Ctrl+C.
echo.
call npm run dev
set "CRIS_EXIT_CODE=%ERRORLEVEL%"
echo.
echo O servidor foi encerrado.
if not "%CRIS_EXIT_CODE%"=="0" echo Consulte a mensagem acima. Se a porta estiver ocupada, encerre o Next.js anterior.
pause
exit /b %CRIS_EXIT_CODE%

:node_missing
echo Node.js nao encontrado. Instale a versao LTS em https://nodejs.org/
goto :failure

:node_old
echo Este projeto precisa de Node.js 22.13 ou mais recente.
echo Atualize pelo site https://nodejs.org/ e abra este arquivo novamente.
goto :failure

:npm_missing
echo O npm nao foi encontrado. Reinstale o Node.js LTS com o npm incluido.
goto :failure

:package_missing
echo O pacote esta incompleto. Extraia o ZIP inteiro antes de abrir INICIAR.bat.
goto :failure

:install_failed
echo A instalacao nao foi concluida. Verifique a conexao e a mensagem acima.
goto :failure

:setup_failed
echo O acesso administrativo nao foi criado. Veja a mensagem acima e tente novamente.
goto :failure

:failure
echo.
pause
exit /b 1
