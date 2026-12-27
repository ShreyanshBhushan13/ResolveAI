$ErrorActionPreference = "Stop"

$RootDir = $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host "1/3 Starting PostgreSQL & ChromaDB (Docker)..." -ForegroundColor Cyan
Set-Location $RootDir
docker compose up -d

Write-Host "2/3 Starting Spring Boot Backend (demo profile on :8080)..." -ForegroundColor Cyan
$backendCmd = "cd /d `"$BackendDir`" && .\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=demo"
Start-Process cmd.exe -ArgumentList "/k", $backendCmd

Write-Host "Waiting for backend to be ready on http://localhost:8080/api/health..." -ForegroundColor Yellow
$ready = $false
for ($i = 0; $i -lt 45; $i++) {
    try {
        $res = Invoke-RestMethod -Uri "http://localhost:8080/api/health" -TimeoutSec 2
        if ($res.status -eq "ok") {
            $ready = $true
            break
        }
    } catch {
        Start-Sleep -Seconds 2
    }
}

if (-not $ready) {
    Write-Host "Backend did not respond in time - check the backend cmd window for errors." -ForegroundColor Red
    exit 1
}

Write-Host "3/3 Backend is UP! Starting React Frontend (:5173)..." -ForegroundColor Green
Set-Location $FrontendDir
npm run dev
