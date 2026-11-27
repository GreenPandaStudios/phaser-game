# Idle performance fix

A resting ball received floor contact every physics step. `resetHitCounter()` emitted `gameOver` even after the rally had ended, so ScoreKeeper scheduled another one-second callback and reset UI state on every idle contact. Resting player contacts could also emit particle effects.

## Reproduction

The real React UI and Phaser game, including the whole-page CRT, run in `/tests/performance.html`. Before the fix, 240 resting floor contacts created 240 game-over events and 240 new UI callbacks. A 24-second idle check recorded 1,441 extra game-over events, roughly 60 per second, with about 60 callbacks continuously pending. Short-run frame timing remained stable; this establishes idle churn, rather than confirming an unbounded heap leak.

## Changes

- Ball ends a rally only when there are points to reset, and resets its internal score before notifying listeners. Resting floor contact does no further rally work.
- Near-stationary player contacts below 80 pixels/second generate no impact effects. Scoring and collision physics retain their existing rules.
- ScoreKeeper keeps one set of event listeners, uses functional best-score updates, cancels the previous drop timer, and clears it on unmount.
- Particle emitters use `maxAliveParticles` so expired particles can be reused. Phaser's `maxParticles` check counts alive and dead particles and stopped later bursts after the pool filled. The four live limits total 5,020 particles.

The CRT and large impact effects remain enabled. Camera/cabinet shake still requires a hard player hit at 600 pixels/second or faster.

## Verification

After the fix, 240 floor contacts produced one rally-end event and one UI callback. A 24-second idle run stayed at 9 scene objects, 14 textures, 3 live canvases, zero live particles, zero tweens, and zero pending UI callbacks. Three bursts of 128 scored impacts continued to emit particles each time; drained pools stayed at 4,317 particles, with one impact listener and one world-bound listener, and no texture/live-canvas growth. All transient text, rings, and tweens expired.

The final three-minute test placed the ball directly on Kai and left the actual UI and CRT running. It recorded zero impact events, zero live particles, zero pending callbacks, zero new rally-end events, and zero tweens after settling. Scene counts remained at 9 objects, 14 textures, 3 live canvases, and 194 pooled particles throughout five checkpoints. Frame timing stayed at 8.3 ms median / 10 ms p95, with 117.3 FPS early and 118.6 FPS late. The test's extra impact observer was removed afterward; production keeps one listener.

`npm run typecheck`, `npm test` (11 progression tests), and `npm run build` passed. Browser gameplay checks passed for the original character (45 assertions) and Kai (47 assertions), including stationary contact, hard-hit-only shake, jump limits, parallax, and listener cleanup after re-equipping. Kai's four output PNGs have binary alpha and share 15 used colors from the fixed 16-color palette.

Object counts cover the game and its effects; they are not a browser heap allocation profile. The reproduced idle work is fixed, but a short soak cannot rule out every possible long-session browser or GPU issue.

## Animation and loss-feedback follow-up

The run cycle now has six distinct leg poses with near/far legs alternating. A browser regression reproduced the old airborne freeze, then passed after jump poses were tied to vertical velocity. The new 280-pixel point-loss X uses at most one transient overlay and destroys its graphics/text after 1.2 seconds. Updated gameplay checks pass 52 assertions for Kai and 47 for Dude Monster. Repeated floor-contact and three-burst pool tests still pass with the loss marker enabled.
