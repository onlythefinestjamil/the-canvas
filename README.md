# The Canvas

**Powered by Momentum Labs**

AI creative generation pipeline — a self-hosted alternative to ElevenLabs Creative Studio. Part of the Momentum Labs creation suite (The Engine Room · The Canvas · the apps).

## What it does

Give it a text description, get back a finished video with:
- AI-generated visuals (images and video clips)
- AI voiceover narration
- Audio mixing
- Optional burned captions
- Final H.264 export

Guides: [architecture](docs/ARCHITECTURE.md), [GPU and weights](docs/GPU_SETUP.md).

## How it works

```
Prompt → Production Plan → Image/Video per shot → Voiceover → Audio Mix → Composite → Export
```

## Which client you are running

Three programs share this repo. Copy the matching example env file and replace every placeholder. Do not commit the copy.

### Desktop studio (Electron)

From the repo root:

```bash
npm ci
npm run dev          # Vite on :5173, then Electron
npm run lint         # tsc --noEmit
npm test
npx vite build
```

Provider keys are entered in Settings. They are stored with the operating system's encrypted store, not in `VITE_*` variables and not in `localStorage`. Checkout stays off until `VITE_STRIPE_PUBLISHABLE_KEY` and `VITE_CHECKOUT_ENDPOINT` are both set, and even then a plan changes only after a checkout session URL comes back.

### Next.js studio

See [frontend/README.md](frontend/README.md). It proxies the engine. The browser does not receive `CANVAS_API_TOKEN`.

### Local engine

```bash
python -m pip install -r requirements-engine.txt   # API only, no torch
# full local models: pip install -r requirements.txt
cp .env.example .env   # then replace CANVAS_API_TOKEN
export CANVAS_API_TOKEN=replace-with-a-long-random-string
python web_ui.py       # http://127.0.0.1:8787
```

`CANVAS_MOCK=1` skips weights and writes a tiny black MP4. `CANVAS_MODEL_DIR`, `CANVAS_OUTPUT_DIR`, and `CANVAS_TEMP_DIR` override `./models`, `./outputs`, and `./temp`.

```bash
python -m unittest discover -s tests -v
bash download_models.sh
```

Docker Compose publishes `127.0.0.1:8787` and `127.0.0.1:3000` only. It reads `CANVAS_API_TOKEN` from the environment or from `.env` and passes that value to both services.

## Models (all Apache 2.0 / MIT, no patent issues)

| Capability | Model | License | Runs locally? |
|---|---|---|---|
| Image | FLUX.2 Klein 4B | Apache 2.0 | ✅ 13GB VRAM |
| Video (quality) | Wan 2.2 T2V-A14B | Apache 2.0 | ✅ with CPU offload (128GB RAM) |
| Video (fast) | LTX-2.3 | Apache 2.0 | ✅ 8GB VRAM |
| TTS | Kokoro 82M | Apache 2.0 | ✅ 2GB |
| Lip sync | SadTalker | Apache 2.0 | ✅ 4GB |
| Compositing | FFmpeg | LGPL | ✅ |

**Optional API fallback:** fal.ai (only if local models OOM or are too slow)

## Hardware

| Machine | GPU | Use for |
|---|---|---|
| Windows PC (Melene) | AMD Radeon RX 6800 (16GB) + 128GB RAM | Full pipeline — all models run locally |
| Mac (Forge) | M4 Pro (24GB unified) | Image generation via MLX |

## Setup (Windows)

```bash
# 1. Install FFmpeg
winget install ffmpeg

# 2. Install Python dependencies
pip install -r requirements.txt
pip install torch-directml  # For AMD GPU support

# 3. Install Kokoro TTS
pip install kokoro

# 4. Download models into the model directory (default: ./models)
pip install huggingface_hub[cli]
huggingface-cli download Wan-AI/Wan2.2-T2V-A14B --local-dir models/Wan-AI_Wan2.2-T2V-A14B
huggingface-cli download Wan-AI/Wan2.2-TI2V-5B --local-dir models/Wan-AI_Wan2.2-TI2V-5B
# FLUX.2 Klein, LTX-2.3, Kokoro — same pattern: models/<org>_<repo>
# Or: bash download_models.sh
# Another disk: set CANVAS_MODEL_DIR to that path (no drive letter is assumed)

# 5. Edit config.yaml only if you want a path other than ./models, ./outputs, ./temp

# 6. Run
python main.py "Create a 30-second promo for Herm's Heavy Hauling junk removal service"
```

## Usage

```bash
# Basic — auto quality (Wan 2.2)
python main.py "30-second promo for a junk hauling business"

# Fast mode (LTX-2.3, quicker but lower quality)
python main.py "15s TikTok ad for fitness app" --quality fast

# With captions
python main.py "Product showcase video" --captions hud

# Without voiceover
python main.py "Cinematic landscape montage" --no-voiceover

# Check generation credits/costs
python main.py --credits
```

## Cost

**$0 per generation.** All models run locally on your hardware.

The only cost is if you enable the optional fal.ai API fallback:
- ~$0.01 per image
- ~$0.50 per video clip

The credit tracker logs every generation so you know exactly what each creation costs.

## License

The Canvas code is your own. All models used are Apache 2.0 or MIT licensed for commercial use.
No patent issues — we're composing our own pipeline from legal building blocks, not
reverse-engineering any proprietary platform.
