#!/usr/bin/env bash
# The Canvas — Model Download Script
# Folder names match the_canvas.paths.model_folder (org/repo -> org_repo).
#
# Usage: bash download_models.sh [model_dir]
# Default: $CANVAS_MODEL_DIR or ./models

MODEL_DIR="${1:-${CANVAS_MODEL_DIR:-./models}}"
mkdir -p "$MODEL_DIR"

echo "========================================"
echo "  The Canvas — Downloading Models"
echo "  Destination: $MODEL_DIR"
echo "========================================"
echo ""

pip install -q "huggingface_hub[cli]" 2>/dev/null

download() {
  local repo="$1"
  local label="$2"
  local folder="${repo//\//_}"
  echo "$label"
  huggingface-cli download "$repo" --local-dir "$MODEL_DIR/$folder"
  echo "  ✓ $folder"
  echo ""
}

download "Wan-AI/Wan2.2-T2V-A14B" "[1/5] Wan 2.2 T2V-A14B (~50GB) — text-to-video, highest quality..."
download "Wan-AI/Wan2.2-TI2V-5B" "[2/5] Wan 2.2 TI2V-5B (~20GB) — lighter, T2V + I2V..."
download "black-forest-labs/FLUX.2-Klein-4B" "[3/5] FLUX.2 Klein 4B (~13GB) — image generation..."
download "Lightricks/LTX-2.3" "[4/5] LTX-2.3 (~8GB) — fast video generation..."
download "hexgrad/Kokoro-82M" "[5/5] Kokoro TTS (~2GB) — voiceover..."

echo "========================================"
echo "  All models downloaded to $MODEL_DIR"
echo "========================================"
