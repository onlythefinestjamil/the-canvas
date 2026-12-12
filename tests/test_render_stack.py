"""Exercise the render stack with fakes. No torch, no network, no weights."""
import os
import subprocess
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

try:
    import requests as _requests
except ImportError:
    _requests = mock.Mock()
    sys.modules["requests"] = _requests

from the_canvas.cloud_gpu import CloudGPUClient
from the_canvas.compositor import Compositor
from the_canvas.credit_tracker import CreditTracker
from the_canvas.image_engine import ImageEngine
from the_canvas.pipeline import CanvasPipeline, ContentRefused
from the_canvas.prompt_parser import parse_prompt, plan_to_text
from the_canvas.video_engine import VideoEngine


def _completed(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.CompletedProcess(cmd, 0, "", "")


class _Cfg:
    def __init__(self, root: Path) -> None:
        self.model_dir = str(root / "models")
        self.temp_dir = str(root / "temp")
        Path(self.model_dir).mkdir()
        Path(self.temp_dir).mkdir()
        self.models: dict[str, object] = {}
        self.api: dict[str, object] = {"enabled": False, "fal_ai": {"api_key": "test-key"}}
        self.credits: dict[str, object] = {"costs": {"api_fal_video": 0.5, "api_fal_image": 0.01}}
        self.compositor = {
            "ffmpeg_path": "ffmpeg",
            "default_fps": 12,
            "default_resolution": "320x240",
            "default_format": "mp4",
            "default_codec": "h264",
        }

    def model_path(self, repo_id: str) -> str:
        return str(Path(self.model_dir) / repo_id.replace("/", "_"))


class _Frame:
    def __init__(self) -> None:
        self.saved: list[str] = []

    def save(self, path: str) -> None:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_bytes(b"frame")
        self.saved.append(path)


class _Image:
    def save(self, path: str) -> None:
        Path(path).write_bytes(b"png")


class _Pipe:
    def __init__(self) -> None:
        self.offloaded = False
        self.moved: object = None
        self.kwargs: dict[str, object] = {}

    def enable_model_cpu_offload(self) -> None:
        self.offloaded = True

    def to(self, device: object) -> "_Pipe":
        self.moved = device
        return self

    def __call__(self, **kwargs: object) -> object:
        self.kwargs = kwargs
        image = _Image()
        return types.SimpleNamespace(images=[image], frames=[[_Frame(), _Frame()]])


def _install_torch(kind: str = "cpu") -> types.ModuleType:
    torch = types.ModuleType("torch")
    torch.bfloat16 = "bf16"  # type: ignore[attr-defined]
    torch.device = lambda name: name  # type: ignore[attr-defined]

    class _Mps:
        @staticmethod
        def is_available() -> bool:
            return kind == "mps"

    torch.backends = types.SimpleNamespace(mps=_Mps)  # type: ignore[attr-defined]
    torch.cuda = types.SimpleNamespace(is_available=lambda: kind == "cuda")  # type: ignore[attr-defined]

    class _Generator:
        def __init__(self, device: str = "cpu") -> None:
            self.device = device

        def manual_seed(self, seed: int) -> "_Generator":
            self.seed = seed
            return self

    torch.Generator = _Generator  # type: ignore[attr-defined]
    sys.modules["torch"] = torch
    sys.modules.pop("torch_directml", None)
    return torch


def _install_diffusers(pipe: _Pipe) -> None:
    diffusers = types.ModuleType("diffusers")

    class _Loader:
        @staticmethod
        def from_pretrained(*_args: object, **_kwargs: object) -> _Pipe:
            return pipe

    diffusers.AutoPipelineForText2Video = _Loader  # type: ignore[attr-defined]
    diffusers.FluxPipeline = _Loader  # type: ignore[attr-defined]
    sys.modules["diffusers"] = diffusers


def _response(payload: dict[str, object] | None = None, content: bytes = b"") -> mock.Mock:
    resp = mock.Mock()
    resp.raise_for_status.return_value = None
    resp.json.return_value = payload or {}
    resp.content = content
    return resp


class CreditTrackerTests(unittest.TestCase):
    def test_log_totals_and_summary(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tracker = CreditTracker(str(Path(tmp) / "credits.json"))
            tracker.log("image", "FLUX", "local", 0.0, prompt="harbor", output_path="out.png", duration_s=1.2)
            tracker.log("image", "FLUX", "fal.ai", 0.01, prompt="x" * 600)
            self.assertEqual(tracker.total_local(), 1)
            self.assertEqual(tracker.total_api(), 1)
            self.assertAlmostEqual(tracker.total_cost(), 0.01)
            text = tracker.summary()
            self.assertIn("Total generations: 2", text)
            self.assertIn("$0.01", text)
            reloaded = CreditTracker(str(Path(tmp) / "credits.json"))
            self.assertEqual(len(reloaded.entries), 2)
            self.assertLessEqual(len(reloaded.entries[1]["prompt"]), 500)


class CloudGpuTests(unittest.TestCase):
    def test_disabled_and_unknown_provider(self) -> None:
        client = CloudGPUClient(_Cfg(Path(tempfile.mkdtemp())))
        with self.assertRaises(RuntimeError):
            client.generate_video("red boat", "out.mp4")
        client.enabled = True
        client.api_key = "test-key"
        client.provider = "other"
        with self.assertRaises(RuntimeError):
            client.generate_video("red boat", "out.mp4")

    def test_vast_is_not_implemented(self) -> None:
        client = CloudGPUClient(_Cfg(Path(tempfile.mkdtemp())))
        client.enabled = True
        client.api_key = "test-key"
        client.provider = "vast"
        with self.assertRaises(NotImplementedError):
            client.generate_video("red boat", "out.mp4")

    def test_runpod_completed_and_failed(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            client = CloudGPUClient(_Cfg(Path(tmp)))
            client.enabled = True
            client.api_key = "test-key"
            client.provider = "runpod"
            client.endpoint_id = "endpoint"
            done = _response({"status": "COMPLETED", "output": {"video_url": "https://example.test/clip.mp4"}})
            video = _response(content=b"mp4-bytes")
            failed = _response({"status": "FAILED", "error": "busy"})
            with (
                mock.patch("the_canvas.cloud_gpu.time.sleep"),
                mock.patch("the_canvas.cloud_gpu.requests.post", return_value=_response({"id": "job-1"})),
                mock.patch("the_canvas.cloud_gpu.requests.get", side_effect=[done, video]),
            ):
                path = client.generate_video("red boat", str(Path(tmp) / "out.mp4"))
            self.assertEqual(Path(path).read_bytes(), b"mp4-bytes")
            with (
                mock.patch("the_canvas.cloud_gpu.time.sleep"),
                mock.patch("the_canvas.cloud_gpu.requests.post", return_value=_response({"id": "job-2"})),
                mock.patch("the_canvas.cloud_gpu.requests.get", return_value=failed),
                self.assertRaises(RuntimeError),
            ):
                client.generate_video("red boat", str(Path(tmp) / "fail.mp4"))


class CompositorTests(unittest.TestCase):
    def _compositor(self, root: Path) -> Compositor:
        return Compositor(_Cfg(root))

    def test_ffmpeg_plans_and_failure(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            comp = self._compositor(root)
            calls: list[list[str]] = []

            def run(cmd: list[str], *_args: object, **_kwargs: object) -> subprocess.CompletedProcess[str]:
                calls.append(cmd)
                return _completed(cmd)

            with mock.patch("the_canvas.compositor.subprocess.run", side_effect=run):
                still = root / "still.png"
                still.write_bytes(b"png")
                out = str(root / "clip.mp4")
                self.assertEqual(comp.image_to_video(str(still), out, duration_s=2, zoom=1.2, fps=10), out)
                self.assertIn("zoompan", calls[-1][calls[-1].index("-vf") + 1])

                one = root / "only.mp4"
                one.write_bytes(b"one")
                single = str(root / "single.mp4")
                self.assertEqual(comp.concat_videos([str(one)], single), single)
                self.assertEqual(Path(single).read_bytes(), b"one")

                second = root / "two.mp4"
                second.write_bytes(b"two")
                joined = str(root / "joined.mp4")
                self.assertEqual(comp.concat_videos([str(one), str(second)], joined), joined)
                self.assertIn("concat", calls[-1])

                self.assertEqual(comp.mix_audio(joined, [], str(root / "unused.mp4")), joined)
                mixed = str(root / "mixed.mp4")
                comp.mix_audio(joined, [(str(one), "voiceover"), (str(second), "music")], mixed, duck_factor=0.2)
                graph = calls[-1][calls[-1].index("-filter_complex") + 1]
                self.assertIn("volume=1.0", graph)
                self.assertIn("volume=0.2", graph)

                sfx = str(root / "sfx.mp4")
                comp.mix_audio(joined, [(str(second), "sfx")], sfx)
                self.assertIn("volume=0.5", calls[-1][calls[-1].index("-filter_complex") + 1])

                sub = root / "cap.srt"
                sub.write_text("1\n00:00:00,000 --> 00:00:01,000\nHi\n")
                burned = str(root / "burned.mp4")
                self.assertEqual(comp.burn_captions(joined, str(sub), burned, style="hud"), burned)
                self.assertIn("Fontsize=20", calls[-1][calls[-1].index("-vf") + 1])
                comp.burn_captions(joined, str(sub), burned, style="unknown")
                self.assertIn("Fontsize=24", calls[-1][calls[-1].index("-vf") + 1])

                exported = str(root / "final.mp4")
                self.assertEqual(comp.export_final(joined, exported, codec="prores", quality="web"), exported)
                self.assertIn("prores_ks", calls[-1])
                comp.export_final(joined, exported, codec="nope", quality="nope")
                self.assertIn("libx264", calls[-1])

            def fail(cmd: list[str], *_args: object, **_kwargs: object) -> subprocess.CompletedProcess[str]:
                return subprocess.CompletedProcess(cmd, 1, "", "boom" * 200)

            with mock.patch("the_canvas.compositor.subprocess.run", side_effect=fail), self.assertRaises(RuntimeError):
                comp.image_to_video(str(still), out)


class PromptPlanTests(unittest.TestCase):
    def test_formats_and_print(self) -> None:
        vertical = parse_prompt("15-second vertical tiktok of a harbor")
        self.assertEqual(vertical.aspect_ratio, "9:16")
        self.assertEqual(vertical.resolution, "1080x1920")
        self.assertEqual(vertical.total_duration_s, 15)

        square = parse_prompt("square instagram post of a harbor at dusk")
        self.assertEqual(square.aspect_ratio, "1:1")
        self.assertEqual(square.resolution, "1080x1080")

        wide = parse_prompt("2 minute cinematic film of a harbor at dusk with a boat")
        self.assertEqual(wide.aspect_ratio, "16:9")
        self.assertEqual(wide.content_type, "movie")
        self.assertEqual(wide.total_duration_s, 120)

        short = parse_prompt("hi")
        self.assertEqual(len(short.shots), 1)
        self.assertIn("Production Plan", plan_to_text(short))
        self.assertIn("Shot 1", plan_to_text(short))


class EngineTests(unittest.TestCase):
    def test_video_load_generate_and_api_fallback(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            cfg = _Cfg(Path(tmp))
            credits = CreditTracker(str(Path(tmp) / "credits.json"))
            engine = VideoEngine(cfg, credits)
            pipe = _Pipe()
            _install_torch("cpu")
            _install_diffusers(pipe)
            engine._load_wan()
            self.assertTrue(pipe.offloaded)
            self.assertEqual(engine._model_type, "wan")
            engine._load_wan()

            cfg.models = {"video": {"primary": {"offload_model": False, "repo_id": "Wan-AI/Wan2.2-T2V-A14B"}}}
            local = Path(cfg.model_path("Wan-AI/Wan2.2-T2V-A14B"))
            local.mkdir()
            engine._pipe = None
            engine._model_type = None
            pipe.offloaded = False
            _install_torch("cuda")
            engine._load_wan()
            self.assertFalse(pipe.offloaded)
            self.assertEqual(engine._device, "cuda")

            engine._pipe = None
            engine._model_type = None
            _install_torch("mps")
            engine._load_ltx()
            self.assertEqual(engine._model_type, "ltx")
            self.assertIsNotNone(pipe.moved)

            sys.modules["imageio"] = None  # type: ignore[assignment]
            out = str(Path(tmp) / "clip.mp4")
            with mock.patch("the_canvas.video_engine.subprocess.run", return_value=_completed(["ffmpeg"])):
                saved = engine.generate("red boat", out, seed=3, quality="fast", num_frames=4, image_path=str(local))
            self.assertEqual(saved, out)
            self.assertEqual(credits.total_local(), 1)

            def explode() -> None:
                raise RuntimeError("weights missing")

            engine._load_wan = explode  # type: ignore[method-assign]
            cfg.api["enabled"] = False
            with self.assertRaises(RuntimeError):
                engine.generate("red boat", out, quality="high", fallback_to_api=False)

            cfg.api["enabled"] = True
            post = _response({"video": {"url": "https://example.test/v.mp4"}})
            get = _response(content=b"api-mp4")
            with (
                mock.patch("requests.post", return_value=post),
                mock.patch("requests.get", return_value=get),
            ):
                api_path = engine.generate("red boat", str(Path(tmp) / "api.mp4"), quality="high")
            self.assertEqual(Path(api_path).read_bytes(), b"api-mp4")
            self.assertEqual(credits.total_api(), 1)

    def test_video_imageio_writer(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            engine = VideoEngine(_Cfg(Path(tmp)), CreditTracker(str(Path(tmp) / "c.json")))
            imageio = types.ModuleType("imageio")
            written: list[object] = []

            class _Writer:
                def append_data(self, frame: object) -> None:
                    written.append(frame)

                def close(self) -> None:
                    return None

            imageio.get_writer = lambda *_a, **_k: _Writer()  # type: ignore[attr-defined]
            numpy = types.ModuleType("numpy")
            numpy.array = lambda frame: frame  # type: ignore[attr-defined]
            sys.modules["imageio"] = imageio
            sys.modules["numpy"] = numpy
            engine._save_video([_Frame()], str(Path(tmp) / "io.mp4"), fps=8)
            self.assertEqual(len(written), 1)

    def test_image_local_and_api(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            cfg = _Cfg(Path(tmp))
            credits = CreditTracker(str(Path(tmp) / "c.json"))
            engine = ImageEngine(cfg, credits)
            pipe = _Pipe()
            _install_torch("cpu")
            _install_diffusers(pipe)
            out = str(Path(tmp) / "img.png")
            self.assertEqual(engine.generate("red boat", out, seed=2), out)
            self.assertEqual(Path(out).read_bytes(), b"png")
            engine._load_pipeline()
            local = Path(cfg.model_path("black-forest-labs/FLUX.2-Klein-4B"))
            local.mkdir()
            engine._pipe = None
            engine._load_pipeline()
            self.assertIsNotNone(pipe.moved)

            def explode() -> None:
                raise RuntimeError("no flux")

            engine._load_pipeline = explode  # type: ignore[method-assign]
            with self.assertRaises(RuntimeError):
                engine.generate("red boat", out)
            cfg.api["enabled"] = True
            post = _response({"images": [{"url": "https://example.test/i.png"}]})
            get = _response(content=b"api-png")
            with (
                mock.patch("requests.post", return_value=post),
                mock.patch("requests.get", return_value=get),
            ):
                api_path = engine.generate("red boat", str(Path(tmp) / "api.png"))
            self.assertEqual(Path(api_path).read_bytes(), b"api-png")

    def test_audio_fallback_and_local(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            cfg = _Cfg(Path(tmp))
            credits = CreditTracker(str(Path(tmp) / "c.json"))
            from the_canvas.audio_engine import AudioEngine

            engine = AudioEngine(cfg, credits)
            engine._model = {"type": "transformers", "repo": "hexgrad/Kokoro-82M"}
            with self.assertRaises(RuntimeError):
                engine.generate_voiceover("hello harbor", str(Path(tmp) / "a.wav"))

            openai = types.ModuleType("openai")

            class _Speech:
                def create(self, **_kwargs: object) -> object:
                    result = mock.Mock()
                    result.stream_to_file.side_effect = lambda path: Path(path).write_bytes(b"wav")
                    return result

            class _OpenAI:
                def __init__(self) -> None:
                    self.audio = types.SimpleNamespace(speech=_Speech())

            openai.OpenAI = _OpenAI  # type: ignore[attr-defined]
            sys.modules["openai"] = openai
            cfg.api["enabled"] = True
            os.environ["OPENAI_API_KEY"] = "test-key"
            try:
                path = engine.generate_voiceover("hello harbor", str(Path(tmp) / "b.wav"), speed=1.1)
                self.assertEqual(Path(path).read_bytes(), b"wav")
            finally:
                os.environ.pop("OPENAI_API_KEY", None)

            soundfile = types.ModuleType("soundfile")
            soundfile.write = lambda path, _data, _rate: Path(path).write_bytes(b"local")  # type: ignore[attr-defined]
            numpy = types.ModuleType("numpy")
            numpy.concatenate = lambda parts: parts[0]  # type: ignore[attr-defined]
            sys.modules["soundfile"] = soundfile
            previous_numpy = sys.modules.get("numpy")
            sys.modules["numpy"] = numpy

            def kokoro(text: str, voice: str = "", speed: float = 1.0) -> object:
                yield ("g", "p", [0.1, 0.2])

            engine._model = kokoro
            try:
                local = engine.generate_voiceover("hello harbor", str(Path(tmp) / "c.wav"), voice="af_heart")
                self.assertEqual(Path(local).read_bytes(), b"local")
            finally:
                if previous_numpy is None:
                    sys.modules.pop("numpy", None)
                else:
                    sys.modules["numpy"] = previous_numpy


class PipelineFlowTests(unittest.TestCase):
    def _pipeline(self, tmp: str) -> CanvasPipeline:
        os.environ["CANVAS_MODEL_DIR"] = str(Path(tmp) / "models")
        os.environ["CANVAS_OUTPUT_DIR"] = str(Path(tmp) / "outputs")
        os.environ["CANVAS_TEMP_DIR"] = str(Path(tmp) / "temp")
        previous = os.getcwd()
        os.chdir(tmp)
        try:
            return CanvasPipeline("config.yaml")
        finally:
            os.chdir(previous)

    def tearDown(self) -> None:
        for key in ("CANVAS_MODEL_DIR", "CANVAS_OUTPUT_DIR", "CANVAS_TEMP_DIR", "CANVAS_MOCK"):
            os.environ.pop(key, None)

    def test_refusal_cancel_and_mock(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pipeline = self._pipeline(tmp)
            with self.assertRaises(ContentRefused):
                pipeline.create("csam")
            import threading

            cancel = threading.Event()
            cancel.set()
            with self.assertRaises(Exception) as caught:
                pipeline.create("a quiet harbor", cancel=cancel)
            self.assertEqual(caught.exception.__class__.__name__, "JobCancelled")
            os.environ["CANVAS_MOCK"] = "1"
            written = pipeline.create("harbor dusk", output_path=str(Path(tmp) / "outputs" / "custom.mp4"))
            self.assertTrue(written.endswith("custom.mp4"))
            self.assertGreater(Path(written).stat().st_size, 0)

    def test_shot_loop_with_stubs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pipeline = self._pipeline(tmp)
            os.environ["CANVAS_MOCK"] = "0"

            def no_video(**_kwargs: object) -> str:
                raise RuntimeError("no gpu")

            pipeline.video_engine.generate = no_video  # type: ignore[assignment,method-assign]
            pipeline.image_engine.generate = lambda **kwargs: str(kwargs["output_path"])  # type: ignore[method-assign]
            pipeline.compositor.image_to_video = lambda *_a, **_k: "clip.mp4"  # type: ignore[method-assign]
            pipeline.compositor.concat_videos = lambda _paths, out: out  # type: ignore[assignment,method-assign]
            pipeline.compositor.mix_audio = lambda _v, _a, out, **_k: out  # type: ignore[method-assign]
            pipeline.compositor.burn_captions = lambda *_a, **_k: "captioned.mp4"  # type: ignore[method-assign]
            pipeline.compositor.export_final = lambda _src, out, **_k: out  # type: ignore[method-assign]
            pipeline.audio_engine.generate_voiceover = lambda **_k: "voice.wav"  # type: ignore[method-assign]

            out = pipeline.create(
                "A clip of a boat on the harbor. A quiet pier with warm lamps along the water.",
                caption_style="bold",
            )
            self.assertTrue(out.endswith(".mp4"))

            def no_voice(**_kwargs: object) -> str:
                raise RuntimeError("no voice")

            pipeline.audio_engine.generate_voiceover = no_voice  # type: ignore[assignment,method-assign]
            silent = pipeline.create("A quiet pier with warm lamps along the water tonight.", include_voiceover=True)
            self.assertTrue(silent.endswith(".mp4"))
            skipped = pipeline.create("A quiet pier with warm lamps along the water tonight.", include_voiceover=False)
            self.assertTrue(skipped.endswith(".mp4"))
