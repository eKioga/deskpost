@echo off
rem The Windows shim for `library`: the kernel, from this checkout's source or a release's binary.
rem %~dp0 keeps it beside the program wherever the program is installed, so nothing here names a machine.
rem No PowerShell (U4 item 5, kickoffs/s228 row 3): a checkout runs the kernel's front door with Node.
if not exist "%~dp0kernel\src\cli.ts" goto binary
where node >nul 2>nul
if errorlevel 1 goto nonode
node "%~dp0kernel\src\cli.ts" %*
exit /b %ERRORLEVEL%

:nonode
echo library: Node.js is not on PATH, and this checkout runs the kernel from source ("%~dp0kernel\src\cli.ts"). Install Node.js and try again. 1>&2
exit /b 1

:binary
if not exist "%~dp0bin\library.exe" goto none
"%~dp0bin\library.exe" %*
exit /b %ERRORLEVEL%

:none
echo library: neither kernel\src\cli.ts nor bin\library.exe is in "%~dp0", so there is no kernel to run. 1>&2
exit /b 1
