# InSitu AI Local Development & First-Time Bootstrap Launcher (PowerShell)
# Handles zero-configuration onboarding:
# - Checks and launches Ollama (pulling required local models if missing)
# - Creates Conda/Venv environment and installs Python dependencies (including Native OCR)
# - Creates local storage directories
# - Installs frontend node_modules if missing
# - Launches AI Service, Spring Boot Backend, and React Frontend in separate windows

$ProjectRoot = (Resolve-Path "$PSScriptRoot\..").Path

Write-Host "=========================================================" -ForegroundColor Cyan
Write-Host "       Starting InSitu AI Sovereign Local Platform        " -ForegroundColor Cyan
Write-Host "=========================================================" -ForegroundColor Cyan

# ---------------------------------------------------------
# Step 0: Ensure Storage Directories Exist
# ---------------------------------------------------------
$StorageDirs = @(
    (Join-Path $ProjectRoot "storage\uploads"),
    (Join-Path $ProjectRoot "storage\vectors")
)
foreach ($dir in $StorageDirs) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
    }
}

# ---------------------------------------------------------
# Step 1: Ensure Local Ollama Engine is Running & Models Pulled
# ---------------------------------------------------------
Write-Host "`n[1/4] Checking Local Ollama Inference Engine..." -ForegroundColor Yellow
$OllamaExe = Get-Command ollama -ErrorAction SilentlyContinue

if (-not $OllamaExe) {
    Write-Host "  [!] WARNING: 'ollama' CLI not found on PATH." -ForegroundColor Red
    Write-Host "      Please install Ollama from https://ollama.com to enable local AI inference." -ForegroundColor Red
} else {
    $OllamaProcess = Get-Process -Name "ollama" -ErrorAction SilentlyContinue
    if (-not $OllamaProcess) {
        Write-Host "  Starting local Ollama server in background (http://localhost:11434)..." -ForegroundColor Cyan
        Start-Process $OllamaExe.Source -ArgumentList "serve" -WindowStyle Hidden
        Start-Sleep -Seconds 3
    } else {
        Write-Host "  Ollama server is active." -ForegroundColor Green
    }

    # Verify and pull required local models if missing
    try {
        $ExistingModels = & ollama list 2>$null
        $RequiredModels = @("nomic-embed-text", "qwen2.5:3b")
        foreach ($model in $RequiredModels) {
            if ($ExistingModels -notmatch $model) {
                Write-Host "  First-time setup: Downloading required model '$model' via Ollama..." -ForegroundColor Cyan
                & ollama pull $model
            } else {
                Write-Host "  Model '$model' is ready." -ForegroundColor Green
            }
        }
    } catch {
        Write-Host "  Could not verify Ollama models automatically. Proceeding..." -ForegroundColor DarkGray
    }
}

# ---------------------------------------------------------
# Step 2: Prepare & Start Python AI Service
# ---------------------------------------------------------
Write-Host "`n[2/4] Initializing Python AI Service (with Native OCR)..." -ForegroundColor Yellow
$AiDir = Join-Path $ProjectRoot "ai"
$HasConda = Get-Command conda -ErrorAction SilentlyContinue

if ($HasConda) {
    # Check if insitu-ai conda env exists
    $CondaEnvs = & conda env list 2>$null
    if ($CondaEnvs -notmatch "insitu-ai") {
        Write-Host "  First-time setup: Creating 'insitu-ai' Conda environment (Python 3.11)..." -ForegroundColor Cyan
        & conda create -n insitu-ai python=3.11 -y
        Write-Host "  Installing AI & Native OCR dependencies..." -ForegroundColor Cyan
        & conda run -n insitu-ai pip install -r (Join-Path $AiDir "requirements.txt") "numpy<2.0.0" "opencv-python<4.11.0"
    } else {
        Write-Host "  Found 'insitu-ai' Conda environment." -ForegroundColor Green
        # Ensure rapidocr and pymupdf are installed
        $CheckOcr = & conda run -n insitu-ai python -c "import rapidocr_onnxruntime, pymupdf" 2>$null
        if ($LASTEXITCODE -ne 0) {
            Write-Host "  Installing missing Native OCR dependencies into insitu-ai..." -ForegroundColor Cyan
            & conda run -n insitu-ai pip install -r (Join-Path $AiDir "requirements.txt") "numpy<2.0.0" "opencv-python<4.11.0"
        }
    }
    Start-Process cmd.exe -ArgumentList "/k title InSitu AI Service && cd /d `"$AiDir`" && conda run --no-capture-output -n insitu-ai uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
} else {
    # Fallback to local python venv
    $AiVenv = Join-Path $AiDir ".venv\Scripts\python.exe"
    if (-not (Test-Path $AiVenv)) {
        Write-Host "  First-time setup: Creating Python virtual environment in ai\.venv..." -ForegroundColor Cyan
        python -m venv (Join-Path $AiDir ".venv")
        & $AiVenv -m pip install -r (Join-Path $AiDir "requirements.txt") "numpy<2.0.0" "opencv-python<4.11.0"
    }
    Start-Process cmd.exe -ArgumentList "/k title InSitu AI Service && cd /d `"$AiDir`" && `"$AiVenv`" -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
}

# ---------------------------------------------------------
# Step 3: Start Java Spring Boot Backend
# ---------------------------------------------------------
Write-Host "`n[3/4] Starting Java Spring Boot Backend on http://localhost:8080..." -ForegroundColor Yellow
$BackendDir = Join-Path $ProjectRoot "backend"
Start-Process cmd.exe -ArgumentList "/k title InSitu AI Backend API && cd /d `"$BackendDir`" && mvn spring-boot:run"

# ---------------------------------------------------------
# Step 4: Prepare & Start React Web Frontend
# ---------------------------------------------------------
Write-Host "`n[4/4] Starting React Web UI on http://localhost:5173..." -ForegroundColor Yellow
$FrontendDir = Join-Path $ProjectRoot "frontend"
$FrontendNodeModules = Join-Path $FrontendDir "node_modules"

if (-not (Test-Path $FrontendNodeModules)) {
    Write-Host "  First-time setup: Installing frontend npm dependencies..." -ForegroundColor Cyan
    Start-Process cmd.exe -ArgumentList "/k title InSitu AI Web UI && cd /d `"$FrontendDir`" && npm install && npm run dev"
} else {
    Start-Process cmd.exe -ArgumentList "/k title InSitu AI Web UI && cd /d `"$FrontendDir`" && npm run dev"
}

Write-Host "`n=========================================================" -ForegroundColor Green
Write-Host " All InSitu AI services launched successfully!" -ForegroundColor Green
Write-Host " Access Web Workspace: http://localhost:5173" -ForegroundColor Green
Write-Host " Backend API Gateway : http://localhost:8080" -ForegroundColor DarkCyan
Write-Host " Python AI Service   : http://localhost:8000" -ForegroundColor DarkCyan
Write-Host "=========================================================" -ForegroundColor Green
Write-Host "(Keep the service CMD windows open while working)`n" -ForegroundColor DarkGray
