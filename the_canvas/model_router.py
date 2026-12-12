"""Model catalog for /api/models and /api/status.

The pipeline does not ask this router where to run. Generation stays on the
local pipeline, or on the mock file when CANVAS_MOCK is set. fal.ai, Replicate,
and RunPod are named in the catalog and are not called.
"""
from typing import Optional


class ModelRouter:
    """Catalog of models the API can list. It does not dispatch a generation."""

    def __init__(self, config):
        self.config = config
        self.local_available = False  # Set by Melene after testing
        self.local_gpu_vram = 16  # GB — RX 6800
        self.local_ram = 128  # GB — DDR5
        self.api_enabled = config.api.get("enabled", False)
        self.fal_api_key = config.api.get("fal_ai", {}).get("api_key", "")
        self.replicate_api_key = config.api.get("replicate", {}).get("api_key", "")
        self.cloud_gpu_enabled = config.api.get("cloud_gpu", {}).get("enabled", False)

        # Model registry — what's available where
        self.models = {
            "image": {
                "flux_klein": {
                    "name": "FLUX.2 Klein 4B",
                    "license": "Apache 2.0",
                    "local": True,
                    "vram_gb": 13,
                    "api": "fal.ai/flux",
                    "api_cost": 0.01,
                    "local_cost": 0.0,
                },
                "qwen_image": {
                    "name": "Qwen-Image 2.0",
                    "license": "Apache 2.0",
                    "local": True,
                    "vram_gb": 16,
                    "api": None,
                    "api_cost": 0.0,
                    "local_cost": 0.0,
                },
            },
            "video": {
                "wan_22_a14b": {
                    "name": "Wan 2.2 T2V A14B",
                    "license": "Apache 2.0",
                    "local": True,
                    "vram_gb": 16,  # With CPU offload
                    "needs_offload": True,
                    "api": "fal.ai/wan-2.2",
                    "api_cost": 0.50,
                    "local_cost": 0.0,
                    "local_time_s": 600,  # ~10 min with offload
                    "api_time_s": 30,
                },
                "wan_22_5b": {
                    "name": "Wan 2.2 TI2V 5B",
                    "license": "Apache 2.0",
                    "local": True,
                    "vram_gb": 24,
                    "needs_offload": True,
                    "api": "fal.ai/wan-2.2",
                    "api_cost": 0.30,
                    "local_cost": 0.0,
                    "local_time_s": 300,
                    "api_time_s": 20,
                },
                "ltx_23": {
                    "name": "LTX-2.3",
                    "license": "Apache 2.0",
                    "local": True,
                    "vram_gb": 8,
                    "needs_offload": False,
                    "api": "fal.ai/ltx",
                    "api_cost": 0.10,
                    "local_cost": 0.0,
                    "local_time_s": 60,
                    "api_time_s": 10,
                },
                "hunyvideo": {
                    "name": "HunyuanVideo 1.5",
                    "license": "Apache 2.0",
                    "local": True,
                    "vram_gb": 14,
                    "needs_offload": False,
                    "api": "replicate/hunyuan",
                    "api_cost": 0.20,
                    "local_cost": 0.0,
                    "local_time_s": 120,
                    "api_time_s": 15,
                },
                "kling_3": {
                    "name": "Kling 3.0",
                    "license": "Proprietary (API only)",
                    "local": False,
                    "vram_gb": 999,
                    "api": "fal.ai/kling-3",
                    "api_cost": 0.75,
                    "local_cost": 0.0,
                },
                "veo_3": {
                    "name": "Google Veo 3.1",
                    "license": "Proprietary (API only)",
                    "local": False,
                    "vram_gb": 999,
                    "api": "fal.ai/veo-3",
                    "api_cost": 1.00,
                    "local_cost": 0.0,
                },
            },
            "tts": {
                "kokoro": {
                    "name": "Kokoro 82M",
                    "license": "Apache 2.0",
                    "local": True,
                    "vram_gb": 2,
                    "api": None,
                    "local_cost": 0.0,
                    "api_cost": 0.0,
                },
            },
            "lip_sync": {
                "sadtalker": {
                    "name": "SadTalker",
                    "license": "Apache 2.0",
                    "local": True,
                    "vram_gb": 4,
                    "api": None,
                    "local_cost": 0.0,
                    "api_cost": 0.0,
                },
            },
        }

    def list_available_models(self, capability: Optional[str] = None) -> dict:
        """List all available models, optionally filtered by capability."""
        if capability:
            return {capability: self.models.get(capability, {})}
        return self.models

    def status(self) -> dict:
        """Get router status for the API."""
        return {
            "local_available": self.local_available,
            "local_gpu_vram": self.local_gpu_vram,
            "local_ram": self.local_ram,
            "api_enabled": self.api_enabled,
            "cloud_gpu_enabled": self.cloud_gpu_enabled,
            "fal_ai_configured": bool(self.fal_api_key),
            "replicate_configured": bool(self.replicate_api_key),
            "models": {
                cap: {
                    mid: {
                        "name": m["name"],
                        "license": m["license"],
                        "local": m.get("local", False),
                        "api": m.get("api"),
                        "cost": m.get("local_cost", 0) if m.get("local") else m.get("api_cost", 0),
                    }
                    for mid, m in models.items()
                }
                for cap, models in self.models.items()
            },
        }
