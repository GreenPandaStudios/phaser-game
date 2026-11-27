import { DEFAULT_LOADOUT, KAI_UNLOCK_SCORE, DOUBLE_JUMP_UNLOCK_SCORE } from "./catalog.ts";
import type { Loadout } from "./catalog.ts";

export const PROGRESS_KEY = "ballgust.progress.v1";

export interface Progress {
	version: 1;
	bestScore: number;
	loadout: Loadout;
}

export interface ProgressStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

function validScore(value: unknown): number {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function normalizeLoadout(value: unknown, bestScore: number): Loadout {
	const source = value && typeof value === "object" ? value as Partial<Loadout> : {};
	const kaiUnlocked = bestScore >= KAI_UNLOCK_SCORE;
	const character = source.character === "kai" && kaiUnlocked ? "kai" : "dude";
	return {
		character,
		background: source.background === "campus" && kaiUnlocked ? "campus" : "arcade",
		ball: source.ball === "woodgrain" && kaiUnlocked ? "woodgrain" : "classic",
		ability: source.ability === "double-jump" && character === "kai" && bestScore >= DOUBLE_JUMP_UNLOCK_SCORE
			? "double-jump" : "float",
	};
}

export function readProgress(storage?: ProgressStorage): Progress {
	let bestScore = 0;
	let loadout: Loadout = { ...DEFAULT_LOADOUT };
	try {
		storage ??= window.localStorage;
		// Keep existing players' previously submitted records.
		const legacyScore = Number(storage.getItem("highScore"));
		bestScore = validScore(legacyScore);
		const raw = storage.getItem(PROGRESS_KEY);
		if (raw) {
			const saved: unknown = JSON.parse(raw);
			if (saved && typeof saved === "object" && "version" in saved && saved.version === 1) {
				const data = saved as Partial<Progress>;
				bestScore = Math.max(bestScore, validScore(data.bestScore));
				loadout = normalizeLoadout(data.loadout, bestScore);
			}
		}
	} catch {
		// Private browsing, unavailable storage, or corrupt saves should never stop play.
	}
	return { version: 1, bestScore, loadout };
}

export function saveProgress(progress: Progress, storage?: ProgressStorage): void {
	try {
		(storage ?? window.localStorage).setItem(PROGRESS_KEY, JSON.stringify(progress));
	} catch {
		// Progress stays available for the current session when storage is blocked.
	}
}

export function recordScore(progress: Progress, score: number): Progress {
	const bestScore = Math.max(progress.bestScore, validScore(score));
	return bestScore === progress.bestScore ? progress : { ...progress, bestScore };
}

export function shouldPromptForHighScore(score: number, submittedScore: number, bestScore: number): boolean {
	return validScore(score) > validScore(submittedScore) && score >= validScore(bestScore);
}

export function equipCharacter(progress: Progress, character: Loadout["character"]): Loadout {
	const next: Loadout = character === "kai"
		? { character, background: "campus", ball: "woodgrain", ability: progress.bestScore >= DOUBLE_JUMP_UNLOCK_SCORE ? "double-jump" : "float" }
		: { ...DEFAULT_LOADOUT };
	return normalizeLoadout(next, progress.bestScore);
}
