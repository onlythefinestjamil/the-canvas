import os
import tempfile
import unittest
from pathlib import Path

from the_canvas.mock_render import mock_enabled, write_placeholder
from the_canvas.pipeline import CanvasPipeline


class MockFlagTests(unittest.TestCase):
    def test_flag_values(self):
        self.assertTrue(mock_enabled("1"))
        self.assertTrue(mock_enabled("true"))
        self.assertFalse(mock_enabled(""))
        self.assertTrue(mock_enabled("YES"))
        self.assertFalse(mock_enabled("0"))
        self.assertFalse(mock_enabled("no"))


class MockPipelineTests(unittest.TestCase):
    def test_create_writes_a_tiny_mp4_without_models(self):
        with tempfile.TemporaryDirectory() as tmp:
            previous = os.environ.get("CANVAS_MOCK")
            os.environ["CANVAS_MOCK"] = "1"
            os.environ["CANVAS_OUTPUT_DIR"] = tmp
            os.environ["CANVAS_TEMP_DIR"] = tmp
            os.environ["CANVAS_MODEL_DIR"] = tmp
            try:
                pipeline = CanvasPipeline("config.yaml")
                output = pipeline.create("a private prompt that must not be required to render")
            finally:
                if previous is None:
                    os.environ.pop("CANVAS_MOCK", None)
                else:
                    os.environ["CANVAS_MOCK"] = previous
                os.environ.pop("CANVAS_OUTPUT_DIR", None)
                os.environ.pop("CANVAS_TEMP_DIR", None)
                os.environ.pop("CANVAS_MODEL_DIR", None)
            data = Path(output).read_bytes()
            self.assertTrue(data.startswith(b"\x00\x00\x00"))
            self.assertIn(b"ftyp", data[:32])
            self.assertNotIn(b"private prompt", data)
            self.assertLess(len(data), 20_000)
