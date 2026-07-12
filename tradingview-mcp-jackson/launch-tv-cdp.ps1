# Launch TradingView Desktop (MSIX) with Chrome DevTools Protocol on :9222
#
# Windows ships TradingView Desktop as an MSIX package, which IGNORES the
# --remote-debugging-port flag when launched normally. This uses Microsoft's
# Invoke-CommandInDesktopPackage to run the app's own exe INSIDE its package
# context WITH the flag - the only reliable way to expose CDP on Windows.
#
# Run this before using the tradingview MCP (so JARVIS can read the chart):
#   powershell -ExecutionPolicy Bypass -File launch-tv-cdp.ps1
param([int]$Port = 9222)

$pkg = Get-AppxPackage *TradingView*
if (-not $pkg) {
  Write-Host "TradingView Desktop (MSIX) not installed." -ForegroundColor Red
  exit 1
}

$exe = Join-Path $pkg.InstallLocation 'TradingView.exe'
$pfn = $pkg.PackageFamilyName

Write-Host "Quitting any running TradingView (clears Electron single-instance lock)..."
Get-Process TradingView -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 3

Write-Host "Launching TradingView in package context with --remote-debugging-port=$Port ..."
$splat = @{
  PackageFamilyName = $pfn
  AppId             = 'TradingView.Desktop'
  Command           = $exe
  Args              = "--remote-debugging-port=$Port"
}
Invoke-CommandInDesktopPackage @splat

Write-Host "Waiting for CDP to come up..."
for ($i = 0; $i -lt 15; $i++) {
  Start-Sleep -Seconds 2
  if ((Test-NetConnection 127.0.0.1 -Port $Port -WarningAction SilentlyContinue).TcpTestSucceeded) {
    Write-Host "CDP is live on port $Port - JARVIS can now read the chart." -ForegroundColor Green
    exit 0
  }
}
Write-Host "CDP did not open on port $Port within 30s. Try re-running." -ForegroundColor Yellow
exit 1
