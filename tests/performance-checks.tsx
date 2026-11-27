import Phaser from "phaser";
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import App from "../src/App";
import { GameScreen } from "../src/components/GameScreen";
import { Ball } from "../src/game/objects/Ball";
import { Player } from "../src/game/objects/Player";
import { RegisterEvent, RemoveEvent } from "../src/game/EventBus";
import type { GameScene } from "../src/game/scenes/GameScene";
import { readProgress, saveProgress, equipCharacter } from "../src/game/progression";
import "../src/index.css";

const output = document.querySelector<HTMLPreElement>("#perf-results")!;
const previousSave = localStorage.getItem("ballgust.progress.v1");
const previousSound = localStorage.getItem("ballgust.sfx");
const previousHigh = localStorage.getItem("highScore");
const previous = readProgress();
saveProgress({ ...previous, bestScore: Math.max(420, previous.bestScore), loadout: equipCharacter({ ...previous, bestScore: Math.max(420, previous.bestScore) }, "kai") });
localStorage.setItem("ballgust.sfx", "off");

// Observe real scheduled callbacks without changing their delays or behavior.
const pending = new Set<number>();
const nativeTimeout = window.setTimeout.bind(window);
const nativeClear = window.clearTimeout.bind(window);
window.setTimeout = (handler: TimerHandler, delay?: number, ...args: unknown[]) => {
  if (typeof handler !== "function") return nativeTimeout(handler, delay, ...args);
  const id = nativeTimeout(() => { pending.delete(id); handler(...args); }, delay);
  pending.add(id);
  return id;
};
window.clearTimeout = id => { if (id !== undefined) pending.delete(id); nativeClear(id); };

let scene: GameScene;
let endings = 0;
let busy = false;
const ready = (next: GameScene) => { scene = next; output.textContent = "Ready. The real game and CRT are running."; };
const ended = () => { endings += 1; };
RegisterEvent("current-scene-ready", ready);
RegisterEvent("gameOver", ended);
const root = createRoot(document.getElementById("root")!);
root.render(<RouterProvider router={createMemoryRouter([{ path: "/", element: <App />, children: [{ index: true, element: <GameScreen /> }] }])} />);

function restoreSave() {
  for (const [key, value] of [["ballgust.progress.v1", previousSave], ["ballgust.sfx", previousSound], ["highScore", previousHigh]]) {
    if (value === null) localStorage.removeItem(key!); else localStorage.setItem(key!, value!);
  }
}
window.addEventListener("pagehide", () => { RemoveEvent("current-scene-ready", ready); RemoveEvent("gameOver", ended); root.unmount(); restoreSave(); }, { once: true });
const sleep = (ms: number) => new Promise<void>(resolve => nativeTimeout(resolve, ms));
const ball = () => scene.children.list.find(child => child instanceof Ball) as Ball;
function snapshot() {
  const emitters = scene.children.list.filter(child => child instanceof Phaser.GameObjects.Particles.ParticleEmitter) as Phaser.GameObjects.Particles.ParticleEmitter[];
  return { objects: scene.children.list.length, textures: scene.textures.getTextureKeys().length,
    canvasUsed: Phaser.Display.Canvas.CanvasPool.total(), canvasFree: Phaser.Display.Canvas.CanvasPool.free(),
    particles: emitters.reduce((sum, emitter) => sum + emitter.getParticleCount(), 0),
    alive: emitters.reduce((sum, emitter) => sum + emitter.getAliveParticleCount(), 0),
    tweens: scene.tweens.getTweens().length, timeouts: pending.size, endings,
    impactListeners: scene.events.listenerCount("ball-impact"), worldListeners: scene.physics.world.listenerCount("worldbounds") };
}
const log = (label: string, data: unknown) => { output.textContent += `${label}: ${JSON.stringify(data)}\n`; };
function check(ok: boolean, message: string) { log(ok ? "PASS" : "FAIL", message); if (!ok) throw new Error(message); }
async function sample(ms: number) {
  const times: number[] = [];
  const start = performance.now();
  let last = start;
  await new Promise<void>(resolve => {
    function frame(now: number) { times.push(now - last); last = now; if (now - start < ms) requestAnimationFrame(frame); else resolve(); }
    requestAnimationFrame(frame);
  });
  times.sort((a, b) => a - b);
  return { p50: +times[Math.floor(times.length * .5)].toFixed(2), p95: +times[Math.floor(times.length * .95)].toFixed(2), fps: +(times.length * 1000 / (last - start)).toFixed(1), visibility: document.visibilityState };
}
function run(id: string, task: () => Promise<void>) {
  document.getElementById(id)!.addEventListener("click", async () => {
    if (busy || !scene) return;
    busy = true; output.textContent = "";
    try { await task(); log("RESULT", "PASS"); } catch (error) { log("RESULT", `FAIL: ${String(error)}`); }
    scene.physics.resume();
    busy = false;
  });
}
run("floor", async () => {
  scene.physics.pause();
  ball().handleScored("wall", 200);
  const before = snapshot();
  for (let index = 0; index < 240; index += 1) ball().handleWorldBounds(ball().body as Phaser.Physics.Arcade.Body, false, true, false, false);
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  const after = snapshot(); log("before", before); log("after", after);
  scene.physics.resume();
  check(after.endings - before.endings === 1, "A scored rally ends once; a resting ball cannot flood game-over callbacks");
  check(after.timeouts - before.timeouts <= 1, "Resting floor contact schedules at most one UI callback");
});
run("idle", async () => {
  // Reproduce the user's resting ball/player contact, not just an empty floor.
  const player = scene.children.list.find(child => child instanceof Player) as Player;
  player.setPosition(400, 570).setVelocity(0, 0);
  ball().setPosition(400, 524).setVelocity(0, 0);
  (player.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
  (ball().body as Phaser.Physics.Arcade.Body).updateFromGameObject();
  await sleep(2000);
  let impacts = 0;
  const observeImpact = () => { impacts += 1; };
  scene.events.on("ball-impact", observeImpact);
  try {
    const early = snapshot(); log("initial resting contact", early);
    const first = await sample(8000); log("early timing", first); log("early objects", snapshot());
    for (let checkpoint = 1; checkpoint <= 5; checkpoint += 1) {
      await sleep(30000);
      log(`idle checkpoint ${checkpoint}`, { ...snapshot(), observedImpactEffects: impacts });
    }
    await sleep(14000);
    const last = await sample(8000); const late = snapshot(); log("late timing", last); log("late objects", late);
    check(impacts === 0 && late.alive === 0, "A ball resting on Kai produces no ongoing hit effects or particles");
    check(late.endings - early.endings <= 2, "Idle physics does not continuously publish rally-end events");
    check(late.objects <= early.objects + 8 && late.textures <= early.textures + 4, "Idle scene objects/textures remain bounded");
    check(last.p95 <= Math.max(34, first.p95 * 1.35), "Idle frame timing stays stable over the three-minute soak");
  } finally {
    scene.events.off("ball-impact", observeImpact);
  }
});
run("effects", async () => {
  scene.physics.pause();
  const snapshots = [];
  for (let pass = 0; pass < 3; pass += 1) {
    for (let hit = 0; hit < 128; hit += 1) ball().handleScored("wall", 800);
    check(snapshot().alive > 0, "New bursts still emit particles after the pools have warmed");
    await sleep(4000);
    const current = snapshot(); snapshots.push(current); log(`after burst ${pass + 1}`, current);
    check(current.objects < 25 && current.tweens === 0, "Transient rings, score text, and tweens expire after each burst");
    check(current.particles <= 5020 && current.impactListeners === 1 && current.worldListeners === 1, "Particle pools and scene listeners stay bounded");
  }
  scene.physics.resume();
  check(snapshots[2].textures <= snapshots[0].textures + 1 && snapshots[2].canvasUsed <= snapshots[0].canvasUsed + 1, "Repeated effects cannot accumulate textures or live canvases");
});
run("crt", async () => {
  const filter = document.querySelector<HTMLElement>(".crt-screen") ?? document.querySelector<HTMLElement>(".app-wrapper")!;
  const original = filter.style.filter;
  const bounds = filter.getBoundingClientRect(); log("filter CSS pixels", { width: bounds.width, height: bounds.height, area: Math.round(bounds.width * bounds.height) });
  log("CRT on", await sample(4000));
  filter.style.filter = "none";
  log("CRT off", await sample(4000));
  filter.style.filter = original;
  log("CRT restored", await sample(4000));
  check(true, "CRT restored after comparison");
});

// Visual inspection controls exercise the real game and UI; they are never
// bundled into the production app. Pause only after the loss marker appears.
document.getElementById("preview-run")!.addEventListener("click", () => {
  if (busy || !scene) return;
  scene.scene.resume(); scene.physics.pause();
  const player = scene.children.list.find(child => child instanceof Player) as Player;
  player.setPosition(400, 570).setVelocity(0, 0);
  const body = player.body as Phaser.Physics.Arcade.Body;
  body.blocked.down = true; body.touching.down = false;
  scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D).emit("down");
  output.textContent = "Running preview: physics held, real sprite animation playing.";
});
document.getElementById("preview-loss")!.addEventListener("click", () => {
  if (busy || !scene) return;
  scene.scene.resume(); scene.physics.pause();
  for (let point = 0; point < 17; point += 1) ball().handleScored("wall", 200);
  ball().resetHitCounter();
  scene.time.delayedCall(220, () => {
    scene.scene.pause();
    output.textContent = "Loss preview paused for inspection: a large red X and lost point count are visible. Resume game to continue.";
  });
});
document.getElementById("resume")!.addEventListener("click", () => {
  scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D).emit("up");
  scene.scene.resume(); scene.physics.resume();
});
document.getElementById("hide-controls")!.addEventListener("click", () => { document.getElementById("perf-panel")!.hidden = true; });
