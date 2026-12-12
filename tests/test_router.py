import unittest
from typing import ClassVar

from the_canvas.model_router import ModelRouter


class Config:
    api: ClassVar[dict[str, object]] = {}


class RouterCatalogTests(unittest.TestCase):
    def test_catalog_lists_models_and_does_not_dispatch(self):
        router = ModelRouter(Config())
        self.assertFalse(hasattr(router, "route"))
        listed = router.list_available_models("video")
        self.assertIn("ltx_23", listed["video"])
        self.assertIn("sadtalker", router.list_available_models("lip_sync")["lip_sync"])
        status = router.status()
        self.assertFalse(status["api_enabled"])
        self.assertIn("flux_klein", status["models"]["image"])
