#!/usr/bin/env powershell
# The Canvas — Windows Setup Script (for Melene)
# Run this on the Windows PC to download models and install dependencies
#
# Usage: powershell -ExecutionPolicy Bypass -File setup.ps1
#
# This downloads model weights into .\models (or $env:CANVAS_MODEL_DIR) and installs Python deps.
# Your RX 6800 (16GB VRAM) + 128GB RAM handles everything locally.
# Folder names match the loader: org/repo becomes org_repo.

$ErrorActionPreference = "Stop"
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  The Canvas — Windows Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ─── 1. Create directories ───
Write-Host "[1/6] Creating directories..." -ForegroundColor Yellow
$Root = $PSScriptRoot
if ($env:CANVAS_MODEL_DIR) { $ModelDir = $env:CANVAS_MODEL_DIR } else { $ModelDir = Join-Path $Root "models" }
if ($env:CANVAS_OUTPUT_DIR) { $OutputDir = $env:CANVAS_OUTPUT_DIR } else { $OutputDir = Join-Path $Root "outputs" }
if ($env:CANVAS_TEMP_DIR) { $TempDir = $env:CANVAS_TEMP_DIR } else { $TempDir = Join-Path $Root "temp" }
$dirs = @($ModelDir, $OutputDir, $TempDir, (Join-Path $OutputDir "logs"))
foreach ($d in $dirs) {
    if (!(Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}
Write-Host "  ✓ Directories: $ModelDir" -ForegroundColor Green

# ─── 2. Install Python dependencies ───
Write-Host ""
Write-Host "[2/6] Installing Python dependencies..." -ForegroundColor Yellow
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu118 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "  Standard torch failed, trying CPU version..." -ForegroundColor DarkYellow
    pip install torch torchvision torchaudio
}
pip install diffusers transformers accelerate safetensors
pip install huggingface_hub[cli]
pip install -r (Join-Path $Root "requirements.txt")
pip install soundfile scipy imageio imageio-ffmpeg
pip install click rich pydantic pyyaml
pip install torch-directml 2>$null  # For AMD GPU
if ($LASTEXITCODE -ne 0) {
    Write-Host "  torch-directml not available — will use CPU fallback or CUDA" -ForegroundColor DarkYellow
}
Write-Host "  ✓ Python dependencies installed" -ForegroundColor Green

# ─── 3. Install FFmpeg ───
Write-Host ""
Write-Host "[3/6] Checking FFmpeg..." -ForegroundColor Yellow
$ffmpeg = Get-Command ffmpeg -ErrorAction SilentlyContinue
if (!$ffmpeg) {
    Write-Host "  Installing FFmpeg via winget..." -ForegroundColor Yellow
    winget install ffmpeg
} else {
    Write-Host "  ✓ FFmpeg already installed" -ForegroundColor Green
}

# ─── 4. Download models ───
Write-Host ""
Write-Host "[4/6] Downloading models to $ModelDir..." -ForegroundColor Yellow
Write-Host "  This will take a while — models are large." -ForegroundColor DarkYellow
Write-Host "  Folders use org_repo so the loader can find them." -ForegroundColor DarkYellow
Write-Host ""

function Get-ModelFolder([string]$RepoId) {
    return ($RepoId -replace '[\\/]', '_')
}

$models = @(
    @{ Repo = "Wan-AI/Wan2.2-T2V-A14B"; Label = "Wan 2.2 T2V-A14B (~50GB)" },
    @{ Repo = "Wan-AI/Wan2.2-TI2V-5B"; Label = "Wan 2.2 TI2V-5B (~20GB)" },
    @{ Repo = "black-forest-labs/FLUX.2-Klein-4B"; Label = "FLUX.2 Klein 4B (~13GB)" },
    @{ Repo = "Lightricks/LTX-2.3"; Label = "LTX-2.3 (~8GB)" },
    @{ Repo = "hexgrad/Kokoro-82M"; Label = "Kokoro TTS (~2GB)" }
)
foreach ($m in $models) {
    $dest = Join-Path $ModelDir (Get-ModelFolder $m.Repo)
    Write-Host "  $($m.Label) -> $dest" -ForegroundColor Yellow
    huggingface-cli download $m.Repo --local-dir $dest
}

Write-Host ""
Write-Host "  HunyuanVideo 1.5 (~14GB) is optional." -ForegroundColor DarkYellow
$huny = Read-Host "  Download HunyuanVideo? (y/n)"
if ($huny -eq "y") {
    $repo = "tencent/HunyuanVideo-1.5"
    huggingface-cli download $repo --local-dir (Join-Path $ModelDir (Get-ModelFolder $repo))
}

Write-Host ""
Write-Host "  ✓ Models downloaded to $ModelDir" -ForegroundColor Green

# ─── 5. Stay in this checkout ───
Write-Host ""
Write-Host "[5/6] Using this checkout..." -ForegroundColor Yellow
Set-Location $Root
Write-Host "  ✓ $Root" -ForegroundColor Green

# ─── 6. Test ───
Write-Host ""
Write-Host "[6/6] Running smoke test..." -ForegroundColor Yellow
python -c "from the_canvas.config import CanvasConfig; c = CanvasConfig.load('config.yaml'); print('Config OK:', c.model_dir)"
if ($LASTEXITCODE -eq 0) {
    Write-Host "  ✓ Smoke test passed" -ForegroundColor Green
} else {
    Write-Host "  ✗ Smoke test failed — check dependencies" -ForegroundColor Red
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Setup Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  To generate:" -ForegroundColor White
Write-Host "    cd $Root" -ForegroundColor White
Write-Host "    python main.py `"30-second ad for a clothing brand`"" -ForegroundColor White
Write-Host ""
Write-Host "  To start the web UI:" -ForegroundColor White
Write-Host "    python web_ui.py" -ForegroundColor White
Write-Host ""
