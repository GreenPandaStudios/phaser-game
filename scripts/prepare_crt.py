"""Create the signed radial displacement field used by the whole-page CRT pass."""
from pathlib import Path
from PIL import Image

destination = Path(__file__).resolve().parents[1] / "public/gameAssets/Effects"
destination.mkdir(parents=True, exist_ok=True)
size = 256
field = Image.new("RGB", (size, size))
for y in range(size):
    for x in range(size):
        nx = 2 * x / (size - 1) - 1
        ny = 2 * y / (size - 1) - 1
        radius_squared = (nx * nx + ny * ny) / 2
        field.putpixel((x, y), (round(128 + nx * radius_squared * 110),
                                round(128 + ny * radius_squared * 110), 128))
field.save(destination / "crt-displacement.png", optimize=True)
print("Prepared 256×256 CRT barrel displacement field.")
