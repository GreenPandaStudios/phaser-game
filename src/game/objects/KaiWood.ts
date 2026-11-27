import Phaser from "phaser";
import { Player } from "./Player";

export class KaiWood extends Player {
	constructor(scene: Phaser.Scene, x: number, y: number, doubleJump: boolean) {
		super(scene, x, y, "kai-idle");
		this.speed = 500;
		this.maxForce = 500;
		this.bindMobileControls();
		// The first Kai design needs 64 native pixels to retain his face.
		// Keep the same 64-pixel display and 32×60 world collision body.
		this.setScale(1);
		this.setSize(32, 60);
		this.doubleJumpEnabled = doubleJump;
		this.setupAnimations(
			{ key: "kai-idle", frames: [
				{ key: "kai-idle", frame: 0, duration: 600 },
				{ key: "kai-idle", frame: 1, duration: 80 },
				{ key: "kai-idle", frame: 2, duration: 0 },
				{ key: "kai-idle", frame: 3, duration: 80 },
			], frameRate: 10, repeat: -1 },
			{ key: "kai-run", frames: scene.anims.generateFrameNumbers("kai-run"), frameRate: 10, repeat: -1 },
		);
	}

	protected override playAirAnimation(): void {
		const velocity = this.body?.velocity.y ?? 0;
		// Match the pose to the jump: launch, rise, tuck, apex, fall, landing.
		// A one-fps loop used to hold the same drawing for most of the jump.
		const frame = velocity < -240 ? 0 : velocity < -100 ? 1 : velocity < -25 ? 2
			: velocity < 60 ? 3 : velocity < 180 ? 4 : 5;
		this.anims.stop();
		this.setTexture("kai-jump", frame);
	}

	static override preload(scene: Phaser.Scene): void {
		for (const [name, count] of [["idle", 4], ["run", 6], ["jump", 6]] as const) {
			scene.load.spritesheet(`kai-${name}`, `/gameAssets/Players/Kai_Wood/kai-${name}.png`, {
				frameWidth: 64, frameHeight: 64, endFrame: count - 1,
			});
		}
	}
}
