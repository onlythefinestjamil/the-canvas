import os
import unittest

from the_canvas.auth_token import token_ok
from the_canvas.messages import progress_envelope


class EnvelopeTests(unittest.TestCase):
    def test_done_is_not_progress(self):
        msg = progress_envelope("done", "Complete", {"output_path": "outputs/a.mp4"})
        self.assertEqual(msg["type"], "done")
        self.assertEqual(msg["status"], "done")
        self.assertEqual(msg["output_path"], "outputs/a.mp4")

    def test_error_type(self):
        msg = progress_envelope("error", "boom")
        self.assertEqual(msg["type"], "error")

    def test_planning_stays_progress(self):
        msg = progress_envelope("planning", "Parsing your prompt...")
        self.assertEqual(msg["type"], "progress")
        self.assertEqual(msg["status"], "planning")


class TokenTests(unittest.TestCase):
    def setUp(self):
        self._prev = os.environ.get("CANVAS_API_TOKEN")
        os.environ["CANVAS_API_TOKEN"] = "test-token-value"

    def tearDown(self):
        if self._prev is None:
            os.environ.pop("CANVAS_API_TOKEN", None)
        else:
            os.environ["CANVAS_API_TOKEN"] = self._prev

    def test_bearer_and_raw(self):
        self.assertTrue(token_ok("Bearer test-token-value"))
        self.assertTrue(token_ok("test-token-value"))

    def test_rejects_missing_and_wrong(self):
        self.assertFalse(token_ok(None))
        self.assertFalse(token_ok("nope"))

    def test_unset_refuses(self):
        os.environ["CANVAS_API_TOKEN"] = ""
        self.assertFalse(token_ok("Bearer test-token-value"))


if __name__ == "__main__":
    unittest.main()
