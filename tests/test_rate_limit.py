import unittest

from the_canvas.rate_limit import SlidingWindow, rate_subject


class RateSubjectTests(unittest.TestCase):
    def test_loopback_may_claim_the_browser(self):
        self.assertEqual(rate_subject("127.0.0.1", "203.0.113.9"), "203.0.113.9")

    def test_remote_peer_cannot_spoof(self):
        self.assertEqual(rate_subject("198.51.100.4", "203.0.113.9"), "198.51.100.4")

    def test_missing_peer(self):
        self.assertEqual(rate_subject(None, None), "unknown")


class SlidingWindowTests(unittest.TestCase):
    def test_blocks_after_limit(self):
        window = SlidingWindow(2, 60)
        self.assertTrue(window.allow("gen:a", now=10))
        self.assertTrue(window.allow("gen:a", now=11))
        self.assertFalse(window.allow("gen:a", now=12))
        self.assertTrue(window.allow("gen:b", now=12))

    def test_window_expires(self):
        window = SlidingWindow(1, 10)
        self.assertTrue(window.allow("gen:a", now=0))
        self.assertFalse(window.allow("gen:a", now=9))
        self.assertTrue(window.allow("gen:a", now=11))
