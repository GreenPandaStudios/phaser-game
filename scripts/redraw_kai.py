"""Prepare the first Kai design with natural hair on a true native pixel grid.

Every source cell uses the same nearest-neighbor scale and shared palette.
Cleanup removes stray alpha islands, never resizes a pose independently,
and aligns grounded feet. All output colors are flat, alpha is binary, and each pixel occupies
one whole cell in the game's existing 64×64 frame.
Run with Pillow: python scripts/redraw_kai.py
"""
from collections import deque
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "artwork/kai-no-hat-source.png"
DESTINATION = ROOT / "public/gameAssets/Players/Kai_Wood"
FRAME = 64
PIXELS = FRAME
WHITE = (255, 242, 226, 255)
INK = (17, 22, 37, 255)
COLORS = [INK, (40, 33, 33, 255), (69, 49, 43, 255),
          (255, 211, 163, 255), (247, 182, 129, 255), (210, 130, 98, 255),
          (67, 121, 205, 255), (120, 171, 235, 255), (37, 72, 132, 255),
          (23, 38, 75, 255), (43, 66, 108, 255), (56, 43, 37, 255),
          WHITE, (189, 60, 44, 255), (34, 174, 217, 255), (28, 28, 39, 255)]
NEAREST = Image.Resampling.NEAREST


def clean_cell(cell):
    """Keep the character's connected silhouette and binary transparency."""
    alpha = cell.getchannel("A").point(lambda value: 255 if value >= 180 else 0)
    opaque = {(x, y) for y in range(cell.height) for x in range(cell.width)
              if alpha.getpixel((x, y))}
    largest = set()
    while opaque:
        seed = opaque.pop()
        queue = deque([seed])
        component = {seed}
        while queue:
            x, y = queue.popleft()
            for point in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if point in opaque:
                    opaque.remove(point)
                    component.add(point)
                    queue.append(point)
        if len(component) > len(largest):
            largest = component
    assert largest, "A source cell has no character"
    alpha = Image.new("L", cell.size)
    for point in largest:
        alpha.putpixel(point, 255)
    cell.putalpha(alpha)
    return cell.resize((FRAME, FRAME), NEAREST)


def main():
    source = Image.open(SOURCE).convert("RGBA")
    cell = source.width // 4
    assert source.size == (cell * 4, cell * 3), "Expected the first four-column Kai sheet"
    DESTINATION.mkdir(parents=True, exist_ok=True)
    atlas = Image.new("RGBA", (FRAME * 4, FRAME * 3))
    frames = []
    for row in range(3):
        frames.append([])
        for column in range(4):
            bounds = (column * cell, row * cell, (column + 1) * cell, (row + 1) * cell)
            native = clean_cell(source.crop(bounds))
            frames[row].append(native)
            atlas.paste(native, (column * FRAME, row * FRAME))

    # Quantize the entire sheet together so colors do not flicker by pose.
    alpha = atlas.getchannel("A")
    rgb = Image.new("RGB", atlas.size)
    rgb.paste(atlas.convert("RGB"), mask=alpha)
    fixed = Image.new("P", (1, 1))
    entries = COLORS + [INK] * (256 - len(COLORS))
    fixed.putpalette([channel for color in entries for channel in color[:3]])
    quantized = rgb.quantize(palette=fixed, dither=Image.Dither.NONE).convert("RGBA")
    quantized.putalpha(alpha)
    # Reserve a bright tooth/glass highlight rather than blending it into skin.
    for y in range(atlas.height):
        for x in range(atlas.width):
            r, g, b, a = atlas.getpixel((x, y))
            if not a:
                quantized.putpixel((x, y), (0, 0, 0, 0))
            elif min(r, g, b) >= 240:
                quantized.putpixel((x, y), WHITE)
    palette = {color for _, color in quantized.getcolors(quantized.width * quantized.height)
               if color[3]}
    assert len(palette) <= 16

    for row in range(3):
        for column in range(4):
            bounds = (column * FRAME, row * FRAME, (column + 1) * FRAME, (row + 1) * FRAME)
            frames[row][column] = quantized.crop(bounds)

    grounded_shift = PIXELS - frames[0][0].getbbox()[3]
    jump_shift = min(grounded_shift, min(PIXELS - frame.getbbox()[3] for frame in frames[2]))
    preview = Image.new("RGBA", (FRAME * 6, FRAME * 3))
    # Expand the original four poses to the existing animation frame counts.
    sequences = [("idle", (0, 1, 2, 3)),
                 ("run", (0, 1, 2, 3, 2, 1)),
                 ("jump", (0, 1, 1, 2, 2, 3))]
    for row, (name, indices) in enumerate(sequences):
        sheet = Image.new("RGBA", (FRAME * len(indices), FRAME))
        for index, source_index in enumerate(indices):
            native = frames[row][source_index]
            shift = PIXELS - native.getbbox()[3] if row < 2 else jump_shift
            aligned = Image.new("RGBA", (PIXELS, PIXELS))
            aligned.paste(native, (0, shift))
            assert set(aligned.getchannel("A").tobytes()) <= {0, 255}
            assert {color for _, color in aligned.getcolors(FRAME * FRAME) if color[3]} <= palette
            aligned = aligned.resize((FRAME, FRAME), NEAREST)
            # Saving native dimensions gives every pixel one whole grid cell;
            # no interpolation or partially transparent edge pixels remain.
            sheet.paste(aligned, (index * FRAME, 0))
            preview.paste(aligned, (index * FRAME, row * FRAME))
            if name == "idle" and index == 0:
                aligned.save(DESTINATION / "portrait.png")
        sheet.save(DESTINATION / f"kai-{name}.png")

    preview.resize((1152, 576), NEAREST).save(ROOT / "artwork/kai-sprite-preview.png")
    # A close-up of the restored artwork, enlarged by whole pixels for review.
    portrait = Image.open(DESTINATION / "portrait.png")
    portrait.resize((256, 256), NEAREST).save(ROOT / "artwork/kai-restored-preview.png")
    portrait.resize((256, 256), NEAREST).save(ROOT / "artwork/kai-no-hat-preview.png")
    print("Prepared 16 Kai frames: no hat, native 64×64 pixel grid, binary alpha, shared 16-color palette.")


if __name__ == "__main__":
    main()
