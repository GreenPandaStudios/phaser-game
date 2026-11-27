import Phaser from "phaser";

export class ParallaxBackground {
	private layers: { image: Phaser.GameObjects.Image; speed: number }[];
	private offset = 0;
	private reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	constructor(scene: Phaser.Scene) {
		this.layers = [
			{ texture: "campus-sky", speed: 0.12 },
			{ texture: "campus", speed: 0.45 },
		].map(({ texture, speed }, index) => ({
			image: scene.add.image(400, 300, texture).setDisplaySize(880, 660).setDepth(-30 + index),
			speed,
		}));
	}

	update(playerX: number, delta: number): void {
		const target = this.reducedMotion ? 0 : (playerX - 400) / 400 * 32;
		this.offset = Phaser.Math.Linear(this.offset, target, 1 - Math.exp(-delta / 160));
		for (const layer of this.layers) {
			layer.image.x = 400 - this.offset * layer.speed;
		}
	}

	static preload(scene: Phaser.Scene): void {
		scene.load.image("campus-sky", "/gameAssets/Backgrounds/Kai_Campus/sky.png");
		scene.load.image("campus", "/gameAssets/Backgrounds/Kai_Campus/campus.png");
	}
}
