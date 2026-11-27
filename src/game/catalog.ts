export type CharacterId = "dude" | "kai";
export type BackgroundId = "arcade" | "campus";
export type BallId = "classic" | "woodgrain";
export type AbilityId = "float" | "double-jump";

export interface Loadout {
	character: CharacterId;
	background: BackgroundId;
	ball: BallId;
	ability: AbilityId;
}

export const KAI_UNLOCK_SCORE = 420;
export const DOUBLE_JUMP_UNLOCK_SCORE = KAI_UNLOCK_SCORE;
export const DEFAULT_LOADOUT: Loadout = {
	character: "dude", background: "arcade", ball: "classic", ability: "float",
};

export const characters = [
	{ id: "dude", name: "Dude Monster", description: "The original arcade all-star.", unlockScore: 0,
		preview: "/gameAssets/Players/Dude_Monster/Dude_Monster.png", background: "arcade", ball: "classic" },
	{ id: "kai", name: "Kai Wood", description: "Glasses on. Game on.", unlockScore: KAI_UNLOCK_SCORE,
		preview: "/gameAssets/Players/Kai_Wood/portrait.png", background: "campus", ball: "woodgrain" },
] as const;

export const backgrounds = [
	{ id: "arcade", name: "Neon Arcade", description: "The classic neon court.", unlockScore: 0,
		preview: "/gameAssets/Backgrounds/background.png" },
	{ id: "campus", name: "Kai’s Campus", description: "Red barns and rolling hills. Two layers of parallax.",
		unlockScore: KAI_UNLOCK_SCORE, preview: "/gameAssets/Backgrounds/Kai_Campus/preview.png" },
] as const;

export const balls = [
	{ id: "classic", name: "Classic Ball", description: "The original bounce.", unlockScore: 0,
		preview: "/gameAssets/objects/ball.png", texture: "ball" },
	{ id: "woodgrain", name: "Woodgrain Ball", description: "A warm wood finish with a bright cyan rim.", unlockScore: KAI_UNLOCK_SCORE,
		preview: "/gameAssets/objects/woodgrain-ball.png", texture: "woodgrain-ball" },
] as const;

export const abilities = [
	{ id: "float", name: "Float", description: "Hold jump to soften your landing.", unlockScore: 0 },
	{ id: "double-jump", name: "Second Wind", description: "Kai can jump once more in midair. Release and press jump again, or tap again on mobile.",
		unlockScore: DOUBLE_JUMP_UNLOCK_SCORE },
] as const;
