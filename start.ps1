$ErrorActionPreference = "Stop"

$RootDir = $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host "1/4 Starting PostgreSQL & ChromaDB (Docker)..." -ForegroundColor Cyan
Set-Location $RootDir
docker compose up -d

Write-Host "Waiting for PostgreSQL (:5432) and ChromaDB (:8000)..." -ForegroundColor Yellow
$pgReady = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient("127.0.0.1", 5432)
        $tcp.Close()
        $pgReady = $true
        break
    } catch {
        Start-Sleep -Seconds 1
    }
}
if (-not $pgReady) {
    Write-Host "PostgreSQL did not become ready on :5432." -ForegroundColor Red
    exit 1
}

$chromaReady = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        Invoke-RestMethod -Uri "http://localhost:8000/api/v2/heartbeat" -TimeoutSec 2 | Out-Null
        $chromaReady = $true
        break
    } catch {
        try {
            Invoke-RestMethod -Uri "http://localhost:8000/api/v1/heartbeat" -TimeoutSec 2 | Out-Null
            $chromaReady = $true
            break
        } catch {
            Start-Sleep -Seconds 1
        }
    }
}
if (-not $chromaReady) {
    Write-Host "Warning: ChromaDB did not respond on :8000 (RAG features will be unavailable until it is up)." -ForegroundColor Yellow
}

Write-Host "2/4 Starting Spring Boot Backend (demo profile on :8080)..." -ForegroundColor Cyan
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
