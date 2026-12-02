# Alternativa para quem inicia o projeto em um terminal PowerShell.
# Usa o mesmo iniciador, sem alterar a politica de execucao do Windows.
$ErrorActionPreference = 'Stop'
$projectDirectory = Split-Path -Parent $PSScriptRoot
$launcher = Join-Path $projectDirectory 'INICIAR.bat'

if (-not (Test-Path -LiteralPath $launcher -PathType Leaf)) {
    throw 'INICIAR.bat nao foi encontrado. Extraia o pacote completo do memorial.'
}

Push-Location -LiteralPath $projectDirectory
try {
    & $launcher
    $launcherExitCode = $LASTEXITCODE
}
finally {
    Pop-Location
}

exit $launcherExitCode
