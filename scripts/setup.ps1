# ==============================================================================
# InSitu AI - First-Time Environment Setup Script (PowerShell)
# Configures Conda (Python 3.11), installs AI dependencies, sets up Frontend npm
# packages, pre-builds Backend Maven dependencies, and pulls Ollama models.
# ==============================================================================

$ProjectRoot = (Resolve-Path "$PSScriptRoot\..").Path

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "      InSitu AI - Automated Platform Setup" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Project Root: $ProjectRoot`n" -ForegroundColor DarkGray

# ------------------------------------------------------------------------------
# Prerequisite Verification
# ------------------------------------------------------------------------------
Write-Host "[Step 1/5] Verifying installed tools..." -ForegroundColor Yellow

$HasConda = Get-Command conda -ErrorAction SilentlyContinue
$HasNode = Get-Command node -ErrorAction SilentlyContinue
$HasNpm = Get-Command npm -ErrorAction SilentlyContinue
$HasMvn = Get-Command mvn -ErrorAction SilentlyContinue
$HasOllama = Get-Command ollama -ErrorAction SilentlyContinue

if (-not $HasConda) {
    Write-Host "  [!] Conda not found in PATH. Please install Anaconda/Miniconda." -ForegroundColor Red
} else {
    Write-Host "  [OK] Conda detected" -ForegroundColor Green
}

if (-not $HasNode -or -not $HasNpm) {
    Write-Host "  [!] Node.js / npm not found. Please install Node.js 20+." -ForegroundColor Red
} else {
    Write-Host "  [OK] Node.js and npm detected" -ForegroundColor Green
}

if (-not $HasMvn) {
    Write-Host "  [!] Maven (mvn) not found. Please install Maven 3.9+." -ForegroundColor Red
} else {
    Write-Host "  [OK] Maven detected" -ForegroundColor Green
}

if (-not $HasOllama) {
    Write-Host "  [!] Ollama CLI not found in PATH (install from https://ollama.com if needed)." -ForegroundColor Yellow
} else {
    Write-Host "  [OK] Ollama detected" -ForegroundColor Green
}

Write-Host ""

# ------------------------------------------------------------------------------
# Step 2: Conda Environment & Python AI Engine Setup
# ------------------------------------------------------------------------------
Write-Host "[Step 2/5] Setting up Python AI Engine (Conda: insitu-ai)..." -ForegroundColor Yellow

if ($HasConda) {
    $CondaEnvs = conda env list
    if ($CondaEnvs -match "insitu-ai") {
        Write-Host "  -> Conda environment 'insitu-ai' already exists." -ForegroundColor Cyan
    } else {
        Write-Host "  -> Creating Conda environment 'insitu-ai' (Python 3.11)..." -ForegroundColor Cyan
        conda create -n insitu-ai python=3.11 -y
    }

    Write-Host "  -> Installing Python AI dependencies from requirements.txt..." -ForegroundColor Cyan
    $AiRequirements = Join-Path $ProjectRoot "ai\requirements.txt"
    conda run -n insitu-ai pip install -r "$AiRequirements"
    if ($LASTEXITCODE -eq 0) {
        Write-Host "  [OK] Python AI dependencies installed successfully." -ForegroundColor Green
    } else {
        Write-Host "  [!] Warning: Some Python packages failed to install. Check output above." -ForegroundColor Red
    }
} else {
    Write-Host "  Skipping Conda setup (Conda not found)." -ForegroundColor DarkGray
}

Write-Host ""

# ------------------------------------------------------------------------------
# Step 3: Frontend Dependencies (npm install)
# ------------------------------------------------------------------------------
Write-Host "[Step 3/5] Setting up React Web Frontend (npm install)..." -ForegroundColor Yellow

$FrontendDir = Join-Path $ProjectRoot "frontend"
if (Test-Path $FrontendDir) {
    Push-Location $FrontendDir
    Write-Host "  -> Installing npm dependencies in frontend/..." -ForegroundColor Cyan
    npm install
    if ($LASTEXITCODE -eq 0) {
        Write-Host "  [OK] Frontend npm packages installed successfully." -ForegroundColor Green
    } else {
        Write-Host "  [!] Warning: npm install reported issues." -ForegroundColor Red
    }
    Pop-Location
}

Write-Host ""

# ------------------------------------------------------------------------------
# Step 4: Java Backend Pre-build (mvn compile)
# ------------------------------------------------------------------------------
Write-Host "[Step 4/5] Pre-building Java Backend Gateway (Maven compile)..." -ForegroundColor Yellow

$BackendDir = Join-Path $ProjectRoot "backend"
if (Test-Path $BackendDir) {
    Push-Location $BackendDir
    Write-Host "  -> Pre-downloading dependencies and compiling backend..." -ForegroundColor Cyan
    mvn compile -DskipTests
    if ($LASTEXITCODE -eq 0) {
        Write-Host "  [OK] Backend compiled successfully." -ForegroundColor Green
    } else {
        Write-Host "  [!] Warning: Maven compile had issues. Verify your Java JDK version." -ForegroundColor Red
    }
    Pop-Location
}

Write-Host ""

# ------------------------------------------------------------------------------
# Step 5: Ollama Models Verification & Download
# ------------------------------------------------------------------------------
Write-Host "[Step 5/5] Checking Ollama Models..." -ForegroundColor Yellow

if ($HasOllama) {
    Write-Host "  -> Pulling language model 'qwen2.5:3b'..." -ForegroundColor Cyan
    ollama pull qwen2.5:3b

    Write-Host "  -> Pulling embedding model 'nomic-embed-text'..." -ForegroundColor Cyan
    ollama pull nomic-embed-text

    Write-Host "  [OK] Ollama models ready." -ForegroundColor Green
} else {
    Write-Host "  Ollama CLI not in PATH. Please ensure Ollama is installed and run:" -ForegroundColor Yellow
    Write-Host "    ollama pull qwen2.5:3b" -ForegroundColor White
    Write-Host "    ollama pull nomic-embed-text" -ForegroundColor White
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "       InSitu AI Setup Completed Successfully!            " -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "You can now start all services anytime using:" -ForegroundColor Cyan
Write-Host "  powershell -ExecutionPolicy Bypass -File .\scripts\run_local.ps1`n" -ForegroundColor White
