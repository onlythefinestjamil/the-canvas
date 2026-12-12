import unittest

from the_canvas.credit_tracker import public_credit_entry


class PublicCreditTests(unittest.TestCase):
    def test_omits_prompt_and_path(self):
        view = public_credit_entry({
            "timestamp": "2026-12-12T00:00:00",
            "capability": "image",
            "model": "FLUX",
            "backend": "local",
            "cost_usd": 0,
            "duration_seconds": 1.5,
            "prompt": "secret scene",
            "output": "/home/user/outputs/secret.mp4",
        })
        self.assertNotIn("prompt", view)
        self.assertNotIn("output", view)
        self.assertEqual(view["model"], "FLUX")
        self.assertEqual(view["cost_usd"], 0)
