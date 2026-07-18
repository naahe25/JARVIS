@echo off
REM ============================================================================
REM  JARVIS — graphify live knowledge-graph watcher (survives reboot)
REM ----------------------------------------------------------------------------
REM  Rebuilds graphify-out\graph.json the moment any CODE file changes so the
REM  graph is never stale (event-driven; ~1s debounce; 0 CPU when idle).
REM  Registered as a Windows Scheduled Task ("JARVIS-GraphifyWatch") that runs at
REM  logon. Launched windowless via pythonw.exe. Doc/markdown changes still need a
REM  manual `graphify update .` (they require an LLM key).
REM
REM  graphify is installed via uv (NOT on PATH); the venv dir is "graphifyy".
REM  To run once by hand:   scripts\graphify-watch.cmd
REM  To stop the task:      schtasks /End  /TN "JARVIS-GraphifyWatch"
REM  To remove the task:    schtasks /Delete /TN "JARVIS-GraphifyWatch" /F
REM ============================================================================
setlocal
set "JARVIS_DIR=C:\Users\NAAHE\Desktop\JARVIS"
set "GRAPHIFY_PYW=C:\Users\NAAHE\AppData\Roaming\uv\tools\graphifyy\Scripts\pythonw.exe"

cd /d "%JARVIS_DIR%"
"%GRAPHIFY_PYW%" -m graphify.watch . --debounce 1
