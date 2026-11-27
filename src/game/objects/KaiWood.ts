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
			{ key: "kai-idle", frames: scene.anims.generateFrameNumbers("kai-idle"), frameRate: 10, repeat: -1 },
			{ key: "kai-run", frames: scene.anims.generateFrameNumbers("kai-run"), frameRate: 10, repeat: -1 },
			{ key: "kai-air", frames: scene.anims.generateFrameNumbers("kai-jump", { start: 2, end: 4 }), frameRate: 1, repeat: -1, yoyo: true },
		);
	}

	static override preload(scene: Phaser.Scene): void {
		for (const [name, count] of [["idle", 4], ["run", 6], ["jump", 6]] as const) {
			scene.load.spritesheet(`kai-${name}`, `/gameAssets/Players/Kai_Wood/kai-${name}.png`, {
				frameWidth: 64, frameHeight: 64, endFrame: count - 1,
			});
		}
	}
}
