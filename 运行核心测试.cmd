@echo off
cd /d "%~dp0"
"%~dp0runtime\node.exe" --test tests\core.test.mjs tests\atlas-contests.test.mjs tests\planner.test.mjs
pause
