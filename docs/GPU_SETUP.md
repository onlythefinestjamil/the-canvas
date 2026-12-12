# GPU and model weights

The engine can run without weights. `CANVAS_MOCK=1` writes a tiny black MP4 and is what CI uses. A real render needs the files below on a machine that can load them.

## Layout

Weights default to `./models`. Outputs go to `./outputs`. Scratch files go to `./temp`. Override those with `CANVAS_MODEL_DIR`, `CANVAS_OUTPUT_DIR`, and `CANVAS_TEMP_DIR`. Folder names are `org_repo`, matching `model_folder()` in `the_canvas/paths.py`.

```bash
bash download_models.sh
# or: bash download_models.sh /data/models
```

The script asks Hugging Face for:

| Folder | Repo | Role |
|---|---|---|
| `Wan-AI_Wan2.2-T2V-A14B` | Wan-AI/Wan2.2-T2V-A14B | Higher-quality video |
| `Wan-AI_Wan2.2-TI2V-5B` | Wan-AI/Wan2.2-TI2V-5B | Lighter video |
| `black-forest-labs_FLUX.2-Klein-4B` | black-forest-labs/FLUX.2-Klein-4B | Images |
| `Lightricks_LTX-2.3` | Lightricks/LTX-2.3 | Faster video |
| `hexgrad_Kokoro-82M` | hexgrad/Kokoro-82M | Voiceover |

`config.yaml` points at the same relative directories. Do not put a drive letter in those paths. Set the env vars instead.

## Hardware this config was written for

`config.yaml` names an AMD Radeon RX 6800 (16 GB) with 128 GB of system RAM, DirectML, and CPU offload for the large Wan weights. That is the Windows GPU box the config describes. It is not a promise that every GPU can load every model.

CUDA and Apple MPS are named in the model records. They are not wired as a tested path in this branch. A Linux CPU box can still run `CANVAS_MOCK=1` and the unit tests. It should not be expected to finish a full Wan render.

## Python

The API process used by Docker and CI is `requirements-engine.txt` (no torch). A weight-backed render needs the fuller `requirements.txt`, plus FFmpeg on the path. This guide does not install torch for you.

## After the files are on disk

```bash
export CANVAS_API_TOKEN=replace-with-a-long-random-string
# leave CANVAS_MOCK unset
python web_ui.py
```

The first real generation still has to be confirmed on the GPU machine. CI does not download weights and does not call a GPU.
