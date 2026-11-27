import Phaser from "phaser";
import { Ball, DudeMonster } from "../objects";
import { KaiWood } from "../objects/KaiWood";
import { ParallaxBackground } from "../objects/ParallaxBackground";
import { EmitEvent, RegisterEvent, RemoveEvent } from "../EventBus";
import { balls } from "../catalog";
import type { Loadout } from "../catalog";
import { readProgress } from "../progression";
import type { Player } from "../objects/Player";
import { GameJuice } from "../objects/GameJuice";

export class GameScene extends Phaser.Scene {
	private player!: Player;
	private background?: ParallaxBackground;
	private juice?: GameJuice;
	private pausedReasons = new Set<string>();

	constructor() { super({ key: "GameScene" }); }
	public getKey(): string { return "GameScene"; }

	preload(): void {
		this.load.image("background", "/gameAssets/Backgrounds/background.png");
		DudeMonster.preload(this);
		KaiWood.preload(this);
		ParallaxBackground.preload(this);
		Ball.preload(this);
	}

	create(data?: { loadout?: Loadout }): void {
		const loadout = data?.loadout ?? readProgress().loadout;
		this.background = undefined;
		this.pausedReasons.clear();
		if (this.input.keyboard) this.input.keyboard.enabled = true;
		if (loadout.background === "campus") this.background = new ParallaxBackground(this);
		else this.add.image(0, 0, "background").setOrigin(0.1, 0).setScale(0.5).setDepth(-30);
		this.player = loadout.character === "kai"
			? new KaiWood(this, 400, 200, loadout.ability === "double-jump")
			: new DudeMonster(this, 400, 200);
		this.player.setDepth(10);
		const ballTexture = balls.find(ball => ball.id === loadout.ball)!.texture;
		const ball = new Ball(this, 300, 300, this.player, ballTexture).setDepth(11);
		this.juice = new GameJuice(this, ball, this.player);
		RegisterEvent("loadout-changed", this.changeLoadout);
		RegisterEvent("pause-game", this.pauseGame);
		const cleanup = () => {
			RemoveEvent("loadout-changed", this.changeLoadout);
			RemoveEvent("pause-game", this.pauseGame);
			this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup);
			this.events.off(Phaser.Scenes.Events.DESTROY, cleanup);
		};
		this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
		this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
		EmitEvent("current-scene-ready", this);
	}

	private changeLoadout = (loadout: Loadout): void => {
		EmitEvent("game-reset", undefined);
		this.scene.restart({ loadout });
	};

	private pauseGame = ({ reason, paused }: { reason: string; paused: boolean }): void => {
		if (!this.scene.manager) return;
		if (paused) this.pausedReasons.add(reason);
		else this.pausedReasons.delete(reason);
		this.player.clearInput();
		this.input.keyboard?.resetKeys();
		if (this.input.keyboard) this.input.keyboard.enabled = this.pausedReasons.size === 0;
		if (this.pausedReasons.size) this.scene.pause();
		else this.scene.resume();
	};

	update(_time: number, delta: number): void {
		this.background?.update(this.player.x, delta);
		this.juice?.update();
	}
}
