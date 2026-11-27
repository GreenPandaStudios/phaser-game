"""Prepare generated scenery/ball and restore Kai's first design at native size.

Run with Pillow installed: python scripts/prepare_kai_assets.py --sky ...
--campus ... --ball ...
"""
import argparse
import json
from pathlib import Path
from PIL import Image
from redraw_kai import main as redraw_sprites

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/gameAssets"
NEAREST = Image.Resampling.NEAREST


def hard_alpha(image):
    image = image.convert("RGBA")
    image.putalpha(image.getchannel("A").point(lambda value: 255 if value >= 180 else 0))
    return image


def quantize(image, colors):
    # Quantize RGB independently so transparency remains exactly binary.
    alpha = image.getchannel("A")
    image = image.convert("RGB").quantize(colors=colors, dither=Image.Dither.NONE).convert("RGBA")
    image.putalpha(alpha)
    return image


def scenery(path, name):
    destination = ASSETS / "Backgrounds/Kai_Campus"
    destination.mkdir(parents=True, exist_ok=True)
    image = hard_alpha(Image.open(path)).resize((400, 300), NEAREST)
    image = quantize(hard_alpha(image), 48)
    if name == "sky":
        image.putalpha(255)
    image.save(destination / f"{name}.png")
    return image


def ball(path):
    image = hard_alpha(Image.open(path))
    image = image.crop(image.getbbox())
    image = quantize(hard_alpha(image.resize((16, 16), NEAREST)), 12)
    image.save(ASSETS / "objects/woodgrain-ball.png")


def main():
    parser = argparse.ArgumentParser()
    for name in ("sky", "campus", "ball"):
        parser.add_argument(f"--{name}", type=Path, required=True)
    args = parser.parse_args()
    redraw_sprites()
    layers = [scenery(getattr(args, name), name) for name in ("sky", "campus")]
    preview = layers[0].copy()
    for layer in layers[1:]:
        preview.alpha_composite(layer)
    preview.save(ASSETS / "Backgrounds/Kai_Campus/preview.png")
    (ASSETS / "Backgrounds/Kai_Campus/bridge.png").unlink(missing_ok=True)
    ball(args.ball)
    print(json.dumps({"sprite_frame": [64, 64], "idle_frames": 4, "run_frames": 6,
                      "jump_frames": 6, "parallax_layers": [400, 300], "ball": [16, 16]}))


if __name__ == "__main__":
    main()
