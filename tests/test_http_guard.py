import io
import unittest
from contextlib import redirect_stdout

from the_canvas.http_guard import MAX_BODY_BYTES, body_size_error, generation_error, log_event, public_error


class ValidationTests(unittest.TestCase):
    def test_accepts_a_normal_request(self):
        self.assertIsNone(generation_error("a short film", "high", "af_heart", None))

    def test_rejects_empty_long_and_bad_voice(self):
        self.assertIn("Describe", generation_error("  ", "high", "af_heart", None))
        self.assertIn("too long", generation_error("x" * 4001, "high", "af_heart", "bold"))
        self.assertIn("quality", generation_error("ok", "ultra", "af_heart", None))
        self.assertIn("voice", generation_error("ok", "fast", "bad voice", None))
        self.assertIn("caption", generation_error("ok", "fast", "af_heart", "neon"))


class BodySizeTests(unittest.TestCase):
    def test_rejects_undeclared_and_oversized_bodies(self):
        self.assertIsNone(body_size_error(None, 10))
        self.assertIsNone(body_size_error(str(MAX_BODY_BYTES), MAX_BODY_BYTES))
        self.assertEqual(body_size_error("nope"), "Request is too large.")
        self.assertEqual(body_size_error(None, MAX_BODY_BYTES + 1), "Request is too large.")
        self.assertEqual(body_size_error("-1"), "Request is too large.")


class PublicErrorTests(unittest.TestCase):
    def test_hides_paths_and_tokens(self):
        message = public_error(RuntimeError("failed /home/me/models/secret token=abc"))
        self.assertNotIn("/home/me", message)
        self.assertNotIn("abc", message)
        self.assertIn("[redacted]", message)


class LogTests(unittest.TestCase):
    def test_drops_prompts_and_secrets(self):
        buffer = io.StringIO()
        with redirect_stdout(buffer):
            log_event("generate", status="done", prompt="secret scene", token="super-secret", shots=2)
        line = buffer.getvalue()
        self.assertNotIn("secret scene", line)
        self.assertNotIn("super-secret", line)
        self.assertIn("generate", line)
        self.assertIn("done", line)
