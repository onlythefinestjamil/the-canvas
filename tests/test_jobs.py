import os
import tempfile
import threading
import time
import unittest
from pathlib import Path

from the_canvas.jobs import JobCancelled, JobRunner, JobTimedOut, TransientFailure, cleanup_stale
from the_canvas.pipeline import CanvasPipeline


class CleanupTests(unittest.TestCase):
    def test_stale_files_go_and_fresh_files_stay(self):
        with tempfile.TemporaryDirectory() as tmp:
            old = Path(tmp) / "old.bin"
            fresh = Path(tmp) / "fresh.bin"
            old.write_bytes(b"old")
            fresh.write_bytes(b"new")
            past = time.time() - 50
            os.utime(old, (past, past))
            removed = cleanup_stale(tmp, 10)
            self.assertIn(str(old), removed)
            self.assertFalse(old.exists())
            self.assertTrue(fresh.exists())


class RunnerTests(unittest.TestCase):
    def test_retries_a_transient_failure_once(self):
        calls = {"n": 0}

        def work(_cancel: threading.Event) -> str:
            calls["n"] += 1
            if calls["n"] == 1:
                raise TransientFailure()
            return "ok"

        result = JobRunner(timeout_s=2, retries=1).run(work, threading.Event())
        self.assertEqual(result, "ok")
        self.assertEqual(calls["n"], 2)

    def test_cancel_clears_the_scratch_dir(self):
        with tempfile.TemporaryDirectory() as tmp:
            cancel = threading.Event()
            Path(tmp, "partial.bin").write_bytes(b"x")

            def work(flag: threading.Event) -> str:
                flag.wait(2)
                raise JobCancelled()

            cancel.set()
            with self.assertRaises(JobCancelled):
                JobRunner(timeout_s=2, retries=0).run(work, cancel, scratch_dir=tmp)
            self.assertFalse((Path(tmp) / "partial.bin").exists())

    def test_timeout_stops_a_stuck_job(self):
        def work(flag: threading.Event) -> str:
            flag.wait(2)
            return "late"

        with self.assertRaises(JobTimedOut):
            JobRunner(timeout_s=0.05, retries=0).run(work, threading.Event())


class MockCleanupTests(unittest.TestCase):
    def test_mock_render_removes_stale_temp_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            old = Path(tmp) / "stale.bin"
            old.write_bytes(b"stale")
            past = time.time() - 50
            os.utime(old, (past, past))
            previous = {
                "CANVAS_MOCK": os.environ.get("CANVAS_MOCK"),
                "CANVAS_TEMP_DIR": os.environ.get("CANVAS_TEMP_DIR"),
                "CANVAS_OUTPUT_DIR": os.environ.get("CANVAS_OUTPUT_DIR"),
                "CANVAS_MODEL_DIR": os.environ.get("CANVAS_MODEL_DIR"),
                "CANVAS_STALE_AFTER_S": os.environ.get("CANVAS_STALE_AFTER_S"),
            }
            os.environ["CANVAS_MOCK"] = "1"
            os.environ["CANVAS_TEMP_DIR"] = tmp
            os.environ["CANVAS_OUTPUT_DIR"] = tmp
            os.environ["CANVAS_MODEL_DIR"] = tmp
            os.environ["CANVAS_STALE_AFTER_S"] = "1"
            try:
                output = CanvasPipeline("config.yaml").create("15 second harbor")
            finally:
                for key, value in previous.items():
                    if value is None:
                        os.environ.pop(key, None)
                    else:
                        os.environ[key] = value
            self.assertFalse(old.exists())
            self.assertTrue(Path(output).exists())
            self.assertNotIn(b"harbor", Path(output).read_bytes())
