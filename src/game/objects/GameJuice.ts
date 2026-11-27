import Phaser from "phaser";
import { RegisterEvent, RemoveEvent } from "../EventBus";
import type { Ball } from "./Ball";
import type { Player } from "./Player";

export interface BallImpact {
	x: number;
	y: number;
	score: number;
	points: number;
	multiplier: number;
	power: number;
	kind: "player" | "wall" | "contact";
}

const COLORS = [0x9bffa9, 0x8df5ff, 0xffdd81, 0xffaa60, 0xff78c8];

/** Cosmetic feedback only. Scoring, collision sizes and jump rules stay in Ball/Player. */
export class GameJuice {
	private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
	private confetti: Phaser.GameObjects.Particles.ParticleEmitter;
	private trail: Phaser.GameObjects.Particles.ParticleEmitter;
	private dust: Phaser.GameObjects.Particles.ParticleEmitter;
	private flash: Phaser.GameObjects.Rectangle;
	private lastMultiplier = 1;
	private lastScore = 0;
	private lastContact = -Infinity;
	private slowMotion?: Phaser.Time.TimerEvent;
	private reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	private muted = false;
	private scene: Phaser.Scene;
	private ball: Ball;
	private player: Player;
	private grounded = false;
	private lastStep = 0;
	private lossOverlay?: Phaser.GameObjects.Container;

	constructor(scene: Phaser.Scene, ball: Ball, player: Player) {
		this.scene = scene;
		this.ball = ball;
		this.player = player;
		try { this.muted = localStorage.getItem("ballgust.sfx") === "off"; } catch { /* Use sound by default. */ }
		if (!scene.textures.exists("juice-pixel")) {
			const graphics = scene.add.graphics();
			graphics.fillStyle(0xffffff).fillRect(0, 0, 2, 2).generateTexture("juice-pixel", 2, 2);
			graphics.clear().fillStyle(0xffffff).fillRect(3, 0, 2, 8).fillRect(0, 3, 8, 2)
				.generateTexture("juice-star", 8, 8);
			graphics.destroy();
		}
		this.sparks = scene.add.particles(0, 0, "juice-pixel", {
			emitting: false, maxAliveParticles: 2200,
			lifespan: { min: 250, max: 900 }, speed: { min: 80, max: 560 },
			angle: { min: 0, max: 360 }, gravityY: 420,
			scale: { start: 2.5, end: 0.25 }, alpha: { start: 1, end: 0 }, tint: COLORS,
		}).setDepth(20).setBlendMode(Phaser.BlendModes.ADD);
		this.confetti = scene.add.particles(0, 0, "juice-star", {
			emitting: false, maxAliveParticles: 1800,
			lifespan: { min: 900, max: 1800 }, speed: { min: 140, max: 620 },
			angle: { min: 190, max: 350 }, gravityY: 340,
			scale: { start: 1.2, end: 0 }, alpha: { start: 1, end: 0 },
			rotate: { min: -180, max: 180 }, tint: COLORS,
		}).setDepth(19).setBlendMode(Phaser.BlendModes.ADD);
		this.trail = scene.add.particles(0, 0, "juice-pixel", {
			frequency: this.reducedMotion ? 40 : 8, quantity: this.reducedMotion ? 1 : 4,
			maxAliveParticles: 420, lifespan: { min: 200, max: 550 },
			speed: { min: 10, max: 90 }, scale: { start: 2, end: 0 },
			alpha: { start: 0.9, end: 0 }, tint: [0xffdd81, 0xffaa60, 0x8df5ff],
		}).startFollow(ball).setDepth(9).setBlendMode(Phaser.BlendModes.ADD);
		this.dust = scene.add.particles(0, 0, "juice-pixel", {
			emitting: false, maxAliveParticles: 600, lifespan: { min: 150, max: 450 },
			speed: { min: 30, max: 180 }, angle: { min: 200, max: 340 }, gravityY: 240,
			scale: { start: 2, end: 0 }, alpha: { start: 0.8, end: 0 }, tint: [0x9bffa9, 0x8df5ff, 0xffdd81],
		}).setDepth(8).setBlendMode(Phaser.BlendModes.ADD);
		this.flash = scene.add.rectangle(400, 300, 800, 600, 0xffdd81, 0).setDepth(30);
		scene.events.on("ball-impact", this.impact);
		scene.events.on("player-jump", this.jump);
		scene.events.on("rally-end", this.rallyEnd);
		RegisterEvent("sfx-changed", this.setMuted);
		scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy);
		scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy);
	}

	update(): void {
		// Keep the comet alive during a rally; fade its emission on the floor.
		this.trail.emitting = !!this.ball.body && this.ball.body.velocity.length() > 70;
		const body = this.player.body;
		const onGround = !!body && (body.blocked.down || body.touching.down);
		if (onGround && !this.grounded) {
			this.dust.explode(this.reducedMotion ? 8 : 110, this.player.x, this.player.y + 26);
			this.ring(this.player.x, this.player.y + 26, 0x9bffa9, 0.5);
		}
		if (onGround && body && Math.abs(body.velocity.x) > 50 && this.scene.time.now - this.lastStep > 45) {
			this.dust.explode(this.reducedMotion ? 2 : 18, this.player.x, this.player.y + 26);
			this.lastStep = this.scene.time.now;
		}
		this.grounded = onGround;
	}

	private impact = (hit: BallImpact): void => {
		if (hit.kind === "contact" && this.scene.time.now - this.lastContact < 90) return;
		if (hit.kind === "contact") this.lastContact = this.scene.time.now;
		const level = hit.multiplier;
		const color = COLORS[Math.min(level - 1, COLORS.length - 1)];
		const amount = hit.kind === "contact" ? 75 : 130 + level * 45;
		const hardHit = hit.kind !== "wall" && hit.power >= 600;
		this.sparks.explode(this.reducedMotion ? 16 : amount, hit.x, hit.y);
		this.ring(hit.x, hit.y, color, 1 + level * 0.4);
		if (!this.reducedMotion) {
			if (hardHit) this.scene.cameras.main.shake(130 + level * 35, Math.min(0.045, 0.015 + level * 0.006), true);
			this.scene.tweens.killTweensOf(this.flash);
			this.flash.setFillStyle(color, hit.kind === "contact" ? 0.08 : 0.12 + level * 0.018);
			this.scene.tweens.add({ targets: this.flash, fillAlpha: 0, duration: 180 });
		}
		if (hit.points === 0) return;
		this.floatingPoints(hit.x, hit.y, hit.points, color);
		this.tone(260 + level * 100, 620 + level * 140, 0.09);
		if (hardHit && hit.kind === "player" && !this.reducedMotion) {
			// Brief impact slowdown. The scene clock/input continue normally.
			this.slowMotion?.remove();
			const world = this.scene.physics.world;
			world.timeScale = 2.8;
			this.slowMotion = this.scene.time.delayedCall(55, () => { world.timeScale = 1; });
		}
		if (level > this.lastMultiplier) this.celebrate(`${level}X COMBO!`, color, 360);
		if (Math.floor(hit.score / 25) > Math.floor(this.lastScore / 25)) {
			this.celebrate(`${Math.floor(hit.score / 25) * 25}!`, 0xffdd81, 480);
		}
		if (this.lastScore < 420 && hit.score >= 420) this.celebrate("KAI UNLOCKED!", 0x9bffa9, 1100);
		this.lastScore = hit.score;
		this.lastMultiplier = level;
	};

	private jump = ({ x, y, second }: { x: number; y: number; second: boolean }): void => {
		this.sparks.explode(this.reducedMotion ? 8 : second ? 170 : 75, x, y + 22);
		this.ring(x, y + 22, second ? 0x8df5ff : 0x9bffa9, second ? 2 : 1);
		this.tone(second ? 550 : 220, second ? 1100 : 500, 0.1);
	};

	private rallyEnd = ({ score, x, y }: { score: number; x: number; y: number }): void => {
		if (score > 0) {
			this.sparks.explode(this.reducedMotion ? 12 : 180, x, y - 8);
			this.tone(220, 70, 0.18);
			this.showLoss(score);
		}
		this.lastScore = 0;
		this.lastMultiplier = 1;
	};

	private showLoss(score: number): void {
		if (this.lossOverlay) {
			this.scene.tweens.killTweensOf([this.lossOverlay, ...this.lossOverlay.list]);
			this.lossOverlay.destroy();
		}
		const shade = this.scene.add.rectangle(400, 300, 800, 600, 0x090711, 0.45);
		const cross = this.scene.add.graphics().setPosition(400, 235);
		// Overlapping blocks make a solid, chunky 280-pixel X under the CRT.
		for (const [color, padding] of [[0x140a18, 6], [0xff5474, 0]] as const) {
			cross.fillStyle(color);
			for (let index = 0; index < 9; index += 1) {
				const y = -140 + index * 28;
				for (const x of [-140 + index * 28, 84 - index * 28]) {
					cross.fillRect(x - padding, y - padding, 56 + padding * 2, 56 + padding * 2);
				}
			}
		}
		const label = this.scene.add.text(400, 405, "POINTS LOST", {
			fontFamily: '"Press Start 2P", monospace', fontSize: "24px", color: "#fff2e2",
			stroke: "#140a18", strokeThickness: 6,
		}).setOrigin(0.5);
		const count = this.scene.add.text(400, 460, `-${score}`, {
			fontFamily: '"Press Start 2P", monospace', fontSize: "56px", color: "#ff7890",
			stroke: "#140a18", strokeThickness: 8,
		}).setOrigin(0.5);
		const overlay = this.scene.add.container(0, 0, [shade, cross, label, count]).setDepth(40).setName("score-loss");
		this.lossOverlay = overlay;
		if (!this.reducedMotion) this.scene.tweens.add({ targets: cross, scale: { from: 0.7, to: 1 }, duration: 120, ease: "Back.Out" });
		this.scene.tweens.add({ targets: overlay, alpha: 0, delay: 1000, duration: 200, onComplete: () => {
			overlay.destroy();
			if (this.lossOverlay === overlay) this.lossOverlay = undefined;
		} });
	}

	private ring(x: number, y: number, color: number, strength: number): void {
		const ring = this.scene.add.rectangle(x, y, 20, 20).setStrokeStyle(3, color)
			.setAngle(45).setDepth(18).setBlendMode(Phaser.BlendModes.ADD);
		this.scene.tweens.add({ targets: ring, scale: 2.5 + strength, alpha: 0,
			angle: 135, duration: this.reducedMotion ? 100 : 320, onComplete: () => ring.destroy() });
	}

	private floatingPoints(x: number, y: number, points: number, color: number): void {
		const text = this.scene.add.text(Phaser.Math.Clamp(x, 55, 745), Phaser.Math.Clamp(y - 35, 45, 530), `+${points}`, {
			fontFamily: '"Press Start 2P", monospace', fontSize: "24px", color: `#${color.toString(16)}`,
			stroke: "#0a100f", strokeThickness: 5,
		}).setOrigin(0.5).setDepth(25);
		this.scene.tweens.add({ targets: text, y: text.y - 75, alpha: 0, scale: { from: 1.5, to: 0.8 },
			duration: 650, ease: "Cubic.Out", onComplete: () => text.destroy() });
	}

	private celebrate(label: string, color: number, particles: number): void {
		const count = this.reducedMotion ? 20 : particles;
		this.confetti.explode(Math.round(count / 2), 100, 570);
		this.confetti.explode(Math.round(count / 2), 700, 570);
		const banner = this.scene.add.text(400, 115, label, {
			fontFamily: '"Press Start 2P", monospace', fontSize: "30px", color: `#${color.toString(16)}`,
			stroke: "#0a100f", strokeThickness: 7,
		}).setOrigin(0.5).setDepth(26);
		this.scene.tweens.add({ targets: banner, scale: { from: 0.3, to: 1 }, duration: 280, ease: "Back.Out" });
		this.scene.tweens.add({ targets: banner, y: 80, alpha: 0, delay: 700, duration: 450,
			onComplete: () => banner.destroy() });
		this.tone(440, 660, 0.1);
		this.tone(660, 880, 0.1, 0.1);
		this.tone(880, 1320, 0.15, 0.2);
	}

	private tone(from: number, to: number, duration: number, delay = 0): void {
		if (this.muted || !(this.scene.sound instanceof Phaser.Sound.WebAudioSoundManager)) return;
		const context = this.scene.sound.context;
		if (context.state !== "running") return;
		const oscillator = context.createOscillator();
		const gain = context.createGain();
		const start = context.currentTime + delay;
		oscillator.type = "square";
		oscillator.frequency.setValueAtTime(from, start);
		oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
		gain.gain.setValueAtTime(0, start);
		gain.gain.linearRampToValueAtTime(0.035, start + 0.005);
		gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
		oscillator.connect(gain).connect(context.destination);
		oscillator.start(start);
		oscillator.stop(start + duration + 0.02);
		oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
	}

	private setMuted = (enabled: boolean): void => { this.muted = !enabled; };

	private destroy = (): void => {
		if (this.lossOverlay) {
			this.scene.tweens.killTweensOf([this.lossOverlay, ...this.lossOverlay.list]);
			this.lossOverlay.destroy();
			this.lossOverlay = undefined;
		}
		this.slowMotion?.remove();
		if (this.scene.physics.world) this.scene.physics.world.timeScale = 1;
		this.scene.events.off("ball-impact", this.impact);
		this.scene.events.off("player-jump", this.jump);
		this.scene.events.off("rally-end", this.rallyEnd);
		this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy);
		this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.destroy);
		RemoveEvent("sfx-changed", this.setMuted);
	};
}
