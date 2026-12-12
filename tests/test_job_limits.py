import unittest

from the_canvas.job_limits import JobSlots, parse_resolution, size_error
from the_canvas.prompt_parser import parse_prompt


class SizeLimitTests(unittest.TestCase):
    def test_default_plan_fits_and_a_long_one_does_not(self):
        short = parse_prompt("15 second clip of a harbor")
        width, height = parse_resolution(short.resolution)
        self.assertIsNone(size_error(short.total_duration_s, width, height, duration_cap=120, edge_cap=1920))
        long = parse_prompt("10 minute film of a harbor at dusk with a boat")
        self.assertEqual(
            size_error(long.total_duration_s, width, height, duration_cap=120, edge_cap=1920),
            "duration_too_long",
        )
        self.assertEqual(size_error(30, 3840, 2160, duration_cap=120, edge_cap=1920), "resolution_too_high")
        self.assertEqual(parse_resolution("nope"), (0, 0))


class SlotTests(unittest.TestCase):
    def test_one_subject_cannot_overlap_and_another_can(self):
        slots = JobSlots(1)
        self.assertTrue(slots.try_start("ada"))
        self.assertFalse(slots.try_start("ada"))
        self.assertTrue(slots.try_start("grace"))
        slots.finish("ada")
        self.assertTrue(slots.try_start("ada"))
        slots.finish("ada")
        slots.finish("ada")
        self.assertTrue(slots.try_start("ada"))
