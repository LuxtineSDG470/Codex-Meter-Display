@echo off
setlocal
cd /d "%~dp0"
if "%~1"=="portable" goto build
where npm.cmd >nul 2>nul || goto download
where npx.cmd >nul 2>nul || goto download
node -e "if(+process.versions.node.split('.')[0]<24)process.exit(1)" || goto download
goto build
:download
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; Write-Host 'Downloading portable Node 24 with npm from nodejs.org for this build only.'; $arch=if($env:PROCESSOR_ARCHITECTURE -eq 'ARM64'){'arm64'}else{'x64'}; $base='https://nodejs.org/dist/latest-v24.x'; $dir=New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString())); $list=(Invoke-WebRequest ($base+'/SHASUMS256.txt') -UseBasicParsing).Content; if($list -is [byte[]]){$list=[Text.Encoding]::UTF8.GetString($list)}; if($list -notmatch ('(?m)^([a-f0-9]{64})\s+(node-v24\.\d+\.\d+-win-'+$arch+'\.zip)\s*$')){throw 'Node archive unavailable'}; $hash=$Matches[1]; $name=$Matches[2]; $zip=Join-Path $dir.FullName $name; Invoke-WebRequest ($base+'/'+$name) -UseBasicParsing -OutFile $zip; if((Get-FileHash $zip -Algorithm SHA256).Hash -ne $hash){throw 'Node checksum mismatch'}; Expand-Archive $zip $dir.FullName; $bin=Join-Path $dir.FullName ([IO.Path]::GetFileNameWithoutExtension($name)); if((Get-AuthenticodeSignature (Join-Path $bin 'node.exe')).Status -ne 'Valid'){throw 'Node signature verification failed'}; $env:Path=$bin+';'+$env:Path; & .\build.cmd portable; exit $LASTEXITCODE"
if errorlevel 1 goto failed
exit /b 0
:build
set "P=com.luxtinesdg470.codexmeter.sdPlugin"
node --test tests/regression.cjs || goto failed
call npm.cmd --prefix "%P%" install --omit=dev --ignore-scripts --no-audit --no-fund || goto failed
if exist "%P%\sdk-check.mjs" goto failed
copy tests\sdk.mjs "%P%\sdk-check.mjs" >nul || goto failed
pushd "%P%" || goto failed
node sdk-check.mjs
set "probe=%errorlevel%"
popd
del "%P%\sdk-check.mjs"
if exist "%P%\sdk-check.mjs" goto failed
if not "%probe%"=="0" goto failed
call npx.cmd --yes --package=@elgato/cli@1.10.7 streamdeck validate "%P%" || goto failed
call npx.cmd --yes --package=@elgato/cli@1.10.7 streamdeck pack "%P%" || goto failed
echo Build complete. Test before uploading.
pause
exit /b 0
:failed
echo Build failed. See the error above.
if not "%~1"=="portable" pause
exit /b 1


