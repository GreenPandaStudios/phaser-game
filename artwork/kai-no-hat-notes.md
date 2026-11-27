# Kai's no-hat pixel sprites

Mode: built-in ImageGen edit, followed by the user-requested Python/Pillow native pixel processing.

References: the first design in `kai-first-design.png` and the user-supplied Kai portrait. The generated edit is saved as `kai-no-hat-source.png`.

Production: `public/gameAssets/Players/Kai_Wood/{kai-idle,kai-run,kai-jump,portrait}.png`.

Preview: `kai-no-hat-preview.png` and `kai-sprite-preview.png`.

The generation prompt requested a coarse 32-pixel appearance. The production pipeline retains 64 native pixels per frame because reducing the first face to 32 erased his glasses and smile. The final sprites use exact native pixel cells, a fixed 16-color palette, binary transparency, and nearest-neighbor enlargement. They preserve the first design's proportions and animation poses, with natural hair and no cyan hair band or brim.

## ImageGen prompt

Use case: precise-object-edit. Edit target: Image 1, the ORIGINAL Kai game sprite sheet. Identity reference: Image 2, Kai's portrait. Preserve the original friendly chibi design, facial likeness, rectangular glasses, broad white smile, blue button-down shirt, navy trousers, shoes, body proportions, all twelve poses, their positions, and the four-column by three-row equal-square-cell atlas. CHANGE ONLY the cap-like hair and the pixel rendering. Remove the apparent hat/band/brim completely from EVERY pose. Replace it with SHORT, close-to-the-head dark brown/black side-parted human hair like the portrait, an exposed forehead and small natural hairline; no headwear of any kind. Remove all cyan/blue rim pixels from the head, no cyan outline, no headphones, no accessory, no beanie, no brim or oversized mass of swept hair. Keep his cheerful face and glasses visible. Convert the illustration to disciplined low-resolution PIXEL ART: each sprite should read as a native 32-by-32 sprite, enlarged by an integer factor with hard square pixels. Use flat colors from one small consistent palette, sharp one-pixel outlines and coherent clusters. NO gradients, antialiasing, blur, painterly shading, dither, or uneven tiny pseudo-pixels. This is a production sprite atlas with genuine transparent background, no text, no shadows beneath the sprites, no gridlines. Maintain exact 4x3 atlas layout and enough transparent padding inside every cell. Do not make him tall/thin or change his original proportions. All idle/run/jump frames must consistently show short natural hair and absolutely NO HAT.
