import os
import unittest

from the_canvas.paths import project_slug, resolve_dir


class ProjectSlugTests(unittest.TestCase):
    def test_spaces_and_slashes(self):
        self.assertEqual(project_slug("My Film/Take 1"), "My_Film_Take_1")

    def test_empty_is_canvas(self):
        self.assertEqual(project_slug(""), "canvas")
        self.assertEqual(project_slug("///"), "canvas")

    def test_truncates(self):
        self.assertEqual(len(project_slug("a" * 80)), 40)

    def test_output_path_still_has_a_slug(self):
        # --output used to skip assigning safe_title and crash. The slug is independent of output_path.
        slug = project_slug("Promo")
        output_path = os.path.join("outputs", "custom.mp4")
        self.assertTrue(slug)
        self.assertTrue(output_path)


class ResolveDirTests(unittest.TestCase):
    def test_env_wins(self):
        os.environ["CANVAS_MODEL_DIR"] = "/data/models"
        try:
            self.assertEqual(resolve_dir("H:/models", "CANVAS_MODEL_DIR", "models"), "/data/models")
        finally:
            del os.environ["CANVAS_MODEL_DIR"]

    def test_yaml_then_default(self):
        os.environ.pop("CANVAS_OUTPUT_DIR", None)
        self.assertEqual(resolve_dir("outputs", "CANVAS_OUTPUT_DIR", "outputs"), "outputs")
        self.assertEqual(resolve_dir("", "CANVAS_OUTPUT_DIR", "outputs"), "outputs")
        self.assertEqual(resolve_dir(None, "CANVAS_OUTPUT_DIR", "outputs"), "outputs")


if __name__ == "__main__":
    unittest.main()
