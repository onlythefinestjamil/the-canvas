import os
import tempfile
import unittest

from the_canvas.content_policy import prompt_refusal


class ContentPolicyTests(unittest.TestCase):
    def test_allows_an_ordinary_prompt(self):
        self.assertIsNone(prompt_refusal("a child painting a mural at sunset", blocklist_file=""))

    def test_refuses_a_baseline_phrase_without_echoing_it(self):
        code = prompt_refusal("make a child sexual video", blocklist_file="")
        self.assertEqual(code, "content_refused")

    def test_extra_phrase_and_file(self):
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False) as handle:
            handle.write("# note\ncustom banned phrase\n")
            path = handle.name
        try:
            self.assertEqual(
                prompt_refusal("please include the custom banned phrase here", blocklist_file=path),
                "content_refused",
            )
            self.assertEqual(
                prompt_refusal("include the studio secret", extra=["studio secret"], blocklist_file=""),
                "content_refused",
            )
        finally:
            os.unlink(path)

    def test_empty_prompt_is_not_a_policy_refusal(self):
        self.assertIsNone(prompt_refusal("   ", blocklist_file=""))
        self.assertIsNone(prompt_refusal(None, blocklist_file=""))
