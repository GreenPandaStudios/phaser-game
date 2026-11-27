import Phaser from "phaser";
import { createGame } from "../src/game/main";
import { EmitEvent, RegisterEvent, RemoveEvent } from "../src/game/EventBus";
import { DEFAULT_LOADOUT } from "../src/game/catalog";
import { equipCharacter, readProgress, saveProgress } from "../src/game/progression";
import { Ball } from "../src/game/objects/Ball";
import { KaiWood } from "../src/game/objects/KaiWood";
import { Player } from "../src/game/objects/Player";
import type { GameScene } from "../src/game/scenes/GameScene";

const results = document.querySelector<HTMLPreElement>("#results")!;
let game: Phaser.Game | undefined;
let passes = 0;
function check(condition: unknown, message: string) {
	if (!condition) throw new Error(message);
	passes += 1;
	results.textContent += `PASS: ${message}\n`;
}
function ready() {
	return new Promise<GameScene>((resolve, reject) => {
		const timeout = setTimeout(() => reject(new Error("Scene did not become ready")), 10000);
		const callback = (scene: GameScene) => {
			clearTimeout(timeout);
			RemoveEvent("current-scene-ready", callback);
			resolve(scene);
		};
		RegisterEvent("current-scene-ready", callback);
	});
}
function seed(kai: boolean) {
	const progress = { version: 1 as const, bestScore: kai ? 420 : 419, loadout: { ...DEFAULT_LOADOUT } };
	if (kai) progress.loadout = equipCharacter(progress, "kai");
	localStorage.removeItem("highScore");
	saveProgress(progress);
	return progress;
}
async function run(kai: boolean) {
	passes = 0;
	results.textContent = "";
	game?.destroy(true);
	await new Promise(resolve => requestAnimationFrame(resolve));
	const progress = seed(kai);
	let waiting = ready();
	game = createGame("game-container");
	let scene = await waiting;
	const updateListeners = scene.events.listenerCount("update");
	const findPlayer = () => scene.children.list.find(child => child instanceof Player) as Player;
	const findBall = () => scene.children.list.find(child => child instanceof Ball) as Ball;
	check(findPlayer() instanceof KaiWood === kai, "Correct character is selected for the saved unlock state");
	check(scene.children.list.filter(child => child instanceof Ball).length === 1, "One ball is active");
	for (const key of ["kai-idle", "kai-run", "kai-jump", "campus-sky", "campus", "woodgrain-ball"]) {
		check(scene.textures.exists(key), `Asset loaded: ${key}`);
	}
	check(scene.textures.get("kai-idle").get(0).width === 64, "Kai's original face uses true 64-pixel animation frames");
	check(scene.textures.get("woodgrain-ball").getSourceImage().width === 16, "Woodgrain ball is 16 pixels");
	check(scene.textures.get("campus").getSourceImage().width === 400, "Campus layer uses a native 400-pixel canvas");
	let scoreEvents = 0;
	const onScore = () => { scoreEvents += 1; };
	RegisterEvent("scored", onScore);
	try {
		scene.physics.world.emit("worldbounds", findPlayer().body, true, false, false, false);
		check(scoreEvents === 0, "Player world-bound contact cannot award ball points");
		scene.physics.world.emit("worldbounds", findBall().body, true, false, false, false);
		check(scoreEvents === 1, "A ball wall contact awards exactly one score event");
		for (let index = 0; index < 3; index += 1) {
			waiting = ready();
			EmitEvent("loadout-changed", progress.loadout);
			scene = await waiting;
			check(scene.physics.world.listenerCount("worldbounds") === 1, "No stale scoring listeners after equipping");
			check(scene.input.listenerCount("pointerdown") === 1, "No stale touch listeners after equipping");
			check(scene.events.listenerCount("update") === updateListeners, "No stale player update listeners after equipping");
			check(scene.events.listenerCount("ball-impact") === 1, "One impact-effects listener after equipping");
		}
	} finally { RemoveEvent("scored", onScore); }
	const player = findPlayer();
	const body = player.body as Phaser.Physics.Arcade.Body;
	body.updateFromGameObject();
	check(player.displayWidth === 64 && player.displayHeight === 64, "Both characters keep the same on-screen frame size");
	check(body.width === 32 && body.height === 60, "Restoring Kai's artwork preserves the original world collision size");
	scene.physics.pause();
	if (kai) {
		body.blocked.down = true;
		body.touching.down = false;
		body.setVelocity(0, 0);
		const right = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D);
		const seen = new Set<string | number>();
		const observe = (_animation: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame) => seen.add(frame.textureFrame);
		player.on(Phaser.Animations.Events.ANIMATION_UPDATE, observe);
		right.emit("down");
		player.update(scene.time.now, 16);
		await new Promise(resolve => setTimeout(resolve, 700));
		player.off(Phaser.Animations.Events.ANIMATION_UPDATE, observe);
		check(player.anims.currentAnim?.key === "kai-run" && seen.size === 6, "Running actually advances through all six stride frames");
		right.emit("up");
		body.blocked.down = false;
		body.setVelocityY(-290);
		player.update(scene.time.now, 16);
		const rising = player.frame.name;
		body.setVelocityY(220);
		player.update(scene.time.now, 16);
		check(player.texture.key === "kai-jump" && player.frame.name !== rising, "Rising and falling immediately use different jump poses");
		body.blocked.down = true;
		body.setVelocityY(0);
		player.update(scene.time.now, 16);
		check(player.anims.currentAnim?.key === "kai-idle", "Landing returns Kai to his idle animation");
	}
	const space = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
	body.blocked.down = true;
	body.setVelocity(0, 0);
	space.emit("down");
	check(body.velocity.y === -300, "Ground jump works");
	body.blocked.down = false;
	body.setVelocityY(75);
	space.emit("down");
	check(body.velocity.y === 75, "Holding jump cannot spend another jump");
	space.emit("up"); space.emit("down");
	check(body.velocity.y === (kai ? -300 : 75), kai ? "Kai gets one extra jump in midair" : "Original character cannot double jump");
	body.setVelocityY(75);
	space.emit("up"); space.emit("down");
	check(body.velocity.y === 75, "A third jump is rejected");
	space.emit("up");
	body.blocked.down = true; body.setVelocityY(0);
	space.emit("down");
	check(body.velocity.y === -300, "Landing restores the jump budget");
	space.emit("up");
	body.blocked.down = true; body.setVelocityY(0);
	const upperTouch = { id: 1, x: 400, y: 100, isDown: true };
	scene.input.emit("pointerdown", upperTouch);
	check(body.velocity.y === -300, "Touch starts a ground jump");
	body.blocked.down = false; body.setVelocityY(75);
	scene.input.emit("pointermove", upperTouch);
	check(body.velocity.y === 75, "Moving a held touch cannot spend another jump");
	scene.input.emit("pointerup", upperTouch);
	scene.input.emit("pointerdown", upperTouch);
	check(body.velocity.y === (kai ? -300 : 75), kai ? "A fresh touch triggers Kai's second jump" : "Original character cannot double jump with touch");
	scene.input.emit("pointerupoutside", upperTouch);
	scene.input.emit("pointerdown", { id: 2, x: 100, y: 500 });
	EmitEvent("pause-game", { reason: "collection", paused: true });
	await new Promise(resolve => requestAnimationFrame(resolve));
	check(scene.scene.isPaused(), "Collection pauses the scene");
	EmitEvent("pause-game", { reason: "high-score", paused: true });
	EmitEvent("pause-game", { reason: "collection", paused: false });
	await new Promise(resolve => requestAnimationFrame(resolve));
	check(scene.scene.isPaused(), "One open overlay keeps the scene paused");
	EmitEvent("pause-game", { reason: "high-score", paused: false });
	await new Promise(resolve => requestAnimationFrame(resolve));
	check(!scene.scene.isPaused(), "Closing every overlay resumes the scene");
	scene.input.emit("pointerdown", { id: 3, x: 700, y: 500 });
	player.update(0, 16);
	check(body.acceleration.x > 0, "Pausing clears stale touch positions before new input");
	scene.input.emit("pointerupoutside", { id: 3, x: 700, y: 500 });
	const camera = scene.cameras.main;
	camera.shakeEffect.reset();
	const ball = findBall();
	const ballBody = ball.body as Phaser.Physics.Arcade.Body;
	const originalBallWidth = ballBody.width;
	let contactFeedback = 0;
	const onContactFeedback = () => { contactFeedback += 1; };
	scene.events.on("ball-impact", onContactFeedback);
	body.setVelocity(0, 0);
	ballBody.setVelocity(0, 0);
	ball.handleCollision(player);
	check(contactFeedback === 0, "A resting ball cannot continuously generate impact effects");
	scene.events.off("ball-impact", onContactFeedback);
	body.setVelocity(0, 0);
	ballBody.setVelocity(200, 0);
	ball.handleCollision(player);
	check(!camera.shakeEffect.isRunning, "Ordinary player contact does not shake the screen");
	ballBody.setVelocity(1000, 0);
	ball.handleWorldBounds(ballBody, true, false, false, false);
	check(!camera.shakeEffect.isRunning, "A fast wall bounce does not shake the screen");
	// Let the impact cooldown elapse on the scene clock before the hard contact.
	scene.time.now += 100;
	ballBody.setVelocity(1000, 0);
	ball.handleCollision(player);
	check(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? !camera.shakeEffect.isRunning : camera.shakeEffect.isRunning,
		"A hard player contact triggers shake and respects reduced motion");
	check(ballBody.width === originalBallWidth, "Visual feedback cannot resize the ball's collision body");
	camera.shakeEffect.reset();
	ball.handleScored("wall", 200);
	ball.resetHitCounter();
	const loss = scene.children.getByName("score-loss");
	check(loss instanceof Phaser.GameObjects.Container && loss.visible, "Losing points displays a large central X");
	await new Promise(resolve => setTimeout(resolve, 1500));
	check(!scene.children.getByName("score-loss"), "The loss marker expires without accumulating objects");
	if (kai) {
		player.x = 100;
		scene.update(0, 1000);
		const layer = (key: string) => scene.children.list.find(child => child instanceof Phaser.GameObjects.Image && child.texture.key === key) as Phaser.GameObjects.Image;
		const skyOffset = Math.abs(layer("campus-sky").x - 400);
		const campusOffset = Math.abs(layer("campus").x - 400);
		check(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? campusOffset === 0 && skyOffset === 0 : campusOffset > skyOffset,
			"Parallax layers move at different depths and respect reduced motion");
		check(!scene.children.list.some(child => child instanceof Phaser.GameObjects.Image && child.texture.key === "campus-bridge"), "Foreground bridge is removed");
	}
	check(readProgress().loadout.character === (kai ? "kai" : "dude"), "Equipment survives a storage reload");
	results.textContent += `\n${passes} gameplay checks passed.\n`;
}
for (const id of ["locked", "kai"]) document.getElementById(id)!.addEventListener("click", () => {
	run(id === "kai").catch(error => { results.textContent += `FAIL: ${error.message}\n`; });
});
document.getElementById("preview")!.addEventListener("click", () => { game?.destroy(true); seed(true); location.href = "/"; });
