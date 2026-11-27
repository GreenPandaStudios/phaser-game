# Kai Wood in Ballgust

Kai Wood, Kai’s Campus, Woodgrain Ball, and Kai’s Second Wind ability unlock together when a player reaches **420 or more points in a single rally**. The best score and equipped set save on the current browser/device. Existing submitted high scores are migrated. Unlocks do not require submitting a leaderboard score.

The Loadout button pauses play. Selecting a character selects its matching set; unlocked backgrounds and balls can then be mixed. Equip & restart applies the selection and starts a fresh rally. Second Wind adds one extra jump per airborne sequence, restored on landing. A held key or finger cannot repeatedly trigger it; release and press/tap again. Both characters keep the original Float behavior.

## Art and pixels

Scenery and ball art were created with the built-in ImageGen tool. The campus photo supplied the barn, hillside, timber walkway, and bridge composition. Kai’s portrait photo supplied his short dark hair, glasses, smile, and blue button-down shirt.

Kai keeps the **first generated design** retained in `artwork/kai-first-design.png`. The built-in ImageGen edit in `artwork/kai-no-hat-source.png` replaces its cap-like cyan hair rim with natural short, side-parted dark hair. His glasses, smile, blue button-down, body proportions, and source poses are retained.

`scripts/redraw_kai.py` processes the edited artwork into true native **64×64** frames with one shared nearest-neighbor scale, a fixed 16-color palette, no dithering, and binary transparency. It removes stray alpha islands and aligns grounded feet without resizing individual characters. Four source poses per animation are mapped to the existing 4/6/6 frame counts. Each saved pixel occupies one whole native grid cell; enlarged previews use integer nearest-neighbor scaling. The native resolution retains the first design's small glasses and smile.

Kai displays at 64×64 game pixels, the same frame size as Dude Monster's 32×32 art at 2× scale. Kai's world collision body remains 32×60. Image generation mode, prompt, sources, and production outputs are recorded in `artwork/kai-no-hat-notes.md`.

The scenery uses an opaque lavender/periwinkle clouded sky and a transparent red barn campus and green hillside with the elevated timber walkway. The foreground bridge was removed at the user’s request. The ball uses honey-brown woodgrain arcs, an indigo outline, a cream highlight, and a cyan rim.

`scripts/prepare_kai_assets.py` processes the generated scenery and ball using Pillow, then runs the native character redraw. Scenery uses nearest-neighbor reduction, 48 colors per layer, and binary alpha; the ball uses 12 colors. Canvas scaling and textures use nearest-neighbor rendering.

| Asset | Native dimensions |
| --- | --- |
| `public/gameAssets/Players/Kai_Wood/kai-idle.png` | 256×64; four 64×64 frames |
| `public/gameAssets/Players/Kai_Wood/kai-run.png` | 384×64; six 64×64 frames |
| `public/gameAssets/Players/Kai_Wood/kai-jump.png` | 384×64; six 64×64 frames; frames 2–4 used in air |
| `public/gameAssets/Players/Kai_Wood/portrait.png` | 64×64 |
| `public/gameAssets/Backgrounds/Kai_Campus/{sky,campus}.png` | 400×300 per layer |
| `public/gameAssets/objects/woodgrain-ball.png` | 16×16 |

`artwork/kai-sprite-preview.png` is a nearest-neighbor enlarged preview of the restored idle, run, and jump frames. `artwork/kai-no-hat-preview.png` enlarges the current portrait by whole pixels. Older comparison images retain prior attempts; production sprites use the restored first design at native dimensions.

The parallax sky and campus move at 0.12× and 0.45× the smoothed player offset. Reduced-motion preferences disable the movement. These layers are scenery and have no collision bodies.

## Retro UI

The game uses one compact score strip, a loadout button, and a single control/status footer. The play canvas preserves its 4:3 proportions. The loadout dialog, leaderboard, and high-score popup share the same pixel font, square borders, green phosphor colors, and amber score highlights.

A full-page SVG post-processing filter adds barrel curvature, displaced red/blue channels, and phosphor bloom to the rendered UI and game canvas. `scripts/prepare_crt.py` builds the signed radial displacement map. A separate glass pass adds stronger scanlines, an RGB phosphor mask, a curved bezel, reflections, and a deep corner vignette. A slow scan band crosses the screen; reduced-motion preferences disable it. The native loadout dialog receives the same phosphor treatment and glass overlay in the browser’s top layer. The overlay cannot intercept pointer input. Sprite assets remain at their original native dimensions; CRT bloom is applied only to the rendered screen.

## Impact feedback

`GameJuice` provides dense pixel sparks, a neon ball trail, running/landing dust, jump bursts, expanding diamond shockwaves, colored hit flashes, floating point values, score-counter punches, multiplier confetti, and celebrations every 25 points and at 420. Particle pools are bounded and all scene listeners are removed on shutdown/re-equipping.

Camera and cabinet shake are restricted to **player impacts at 600 pixels/second or faster**. Wall bounces, normal contacts, jumping, landing, rally resets, and milestones do not initiate shake. Hard scored impacts get 55 ms of physics slowdown, restored automatically or on scene shutdown. Reduced-motion preferences disable shake, flash, and slowdown and reduce particle emission.

Short synthesized arcade tones play after the browser unlocks audio through user input. The SFX button mutes them; the setting saves independently of progression.

## Verification

Run `npm test` (Node 22.18+ or 24), `npm run typecheck`, and `npm run build`. The local development page `/tests/browser.html` provides locked/Kai gameplay checks for asset sizes, ball scoring, animation and input listener cleanup, keyboard/touch double jump, pause/resume, saved equipment, and parallax. It seeds a test save on its localhost origin and never submits scores. It is not included in the production build.

The local `/tests/performance.html` page runs the actual React UI, Phaser game, and CRT. It tests repeated floor contacts, a three-minute idle soak, three large effect bursts, and CRT timing. It counts active callbacks, scene objects, textures, particles, tweens, and listeners and restores its test save when closed. Findings and verification are in `docs/idle-performance.md`.
