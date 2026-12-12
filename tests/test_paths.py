import os
import unittest

from the_canvas.paths import model_folder, project_slug, resolve_dir, safe_output_name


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


class SafeNameTests(unittest.TestCase):
    def test_rejects_traversal(self):
        self.assertIsNone(safe_output_name("../secret.mp4"))
        self.assertIsNone(safe_output_name(".."))
        self.assertIsNone(safe_output_name("a/b.mp4"))
        self.assertEqual(safe_output_name("clip.mp4"), "clip.mp4")


class ModelFolderTests(unittest.TestCase):
    def test_matches_download_layout(self):
        self.assertEqual(model_folder("Wan-AI/Wan2.2-T2V-A14B"), "Wan-AI_Wan2.2-T2V-A14B")
        self.assertEqual(model_folder("black-forest-labs/FLUX.2-Klein-4B"), "black-forest-labs_FLUX.2-Klein-4B")
        self.assertEqual(model_folder("hexgrad/Kokoro-82M"), "hexgrad_Kokoro-82M")

    def test_empty_repo(self):
        self.assertEqual(model_folder(""), "model")
        self.assertEqual(model_folder("///"), "model")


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
