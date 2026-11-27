"""Sprite regressions: run with Python and Pillow after preparing Kai's art."""
from pathlib import Path
import unittest
from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / "public/gameAssets/Players/Kai_Wood"


def frames(name, count):
    image = Image.open(ASSETS / f"kai-{name}.png").convert("RGBA")
    assert image.size == (64 * count, 64)
    return [image.crop((i * 64, 0, (i + 1) * 64, 64)) for i in range(count)]


class KaiSprites(unittest.TestCase):
    def test_run_has_six_distinct_poses(self):
        poses = frames("run", 6)
        self.assertEqual(len({frame.tobytes() for frame in poses}), 6,
                         "The run must not pad its cycle with duplicate frames")
        legs = [frame.crop((0, 44, 64, 64)).tobytes() for frame in poses]
        self.assertEqual(len(set(legs)), 6,
                         "Legs must change pose in every part of the stride")

    def test_pixels_have_no_soft_alpha_or_frame_bleed(self):
        for name, count in (("idle", 4), ("run", 6), ("jump", 6)):
            for frame in frames(name, count):
                self.assertEqual(set(frame.getchannel("A").tobytes()), {0, 255})
                self.assertLessEqual(len({color for _, color in frame.getcolors(4096) if color[3]}), 24)
                self.assertFalse(frame.crop((0, 0, 2, 64)).getbbox())
                self.assertFalse(frame.crop((62, 0, 64, 64)).getbbox())

    def test_near_leg_exchanges_front_and_back(self):
        # The light trouser seam identifies the near thigh. Its knee must
        # switch sides of the pelvis in the opposite contact frame, catching
        # six slightly different drawings that still keep the same leg ahead.
        poses = frames("run", 6)
        centers = []
        for index in (0, 3):
            points = [x for y in range(47, 53) for x in range(64)
                      if poses[index].getpixel((x, y)) == (66, 89, 135, 255)]
            self.assertTrue(points, "The near thigh must remain readable")
            centers.append(sum(points) / len(points))
        self.assertGreater(centers[0], 31, "First contact puts the near knee forward")
        self.assertLess(centers[1], 29, "Opposite contact puts the near knee behind")


if __name__ == "__main__":
    unittest.main()
