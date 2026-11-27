import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_LOADOUT } from "../src/game/catalog.ts";
import { PROGRESS_KEY, equipCharacter, normalizeLoadout, readProgress, recordScore, saveProgress, shouldPromptForHighScore } from "../src/game/progression.ts";

function memoryStorage(entries = {}) {
	const data = new Map(Object.entries(entries));
	return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}

test("new players start with the original set and no unlocks", () => {
	assert.deepEqual(readProgress(memoryStorage()), { version: 1, bestScore: 0, loadout: DEFAULT_LOADOUT });
});

test("419 remains locked and reaching 420 unlocks Kai's entire set and ability", () => {
	const before = recordScore(readProgress(memoryStorage()), 419);
	assert.deepEqual(equipCharacter(before, "kai"), DEFAULT_LOADOUT);
	const at = recordScore(before, 420);
	assert.deepEqual(equipCharacter(at, "kai"), { character: "kai", background: "campus", ball: "woodgrain", ability: "double-jump" });
	const over = recordScore(before, 421);
	assert.equal(equipCharacter(over, "kai").character, "kai");
});

test("points are a single-rally best, never added across rallies", () => {
	let progress = readProgress(memoryStorage());
	progress = recordScore(progress, 210);
	progress = recordScore(progress, 210);
	assert.equal(progress.bestScore, 210);
	assert.equal(equipCharacter(progress, "kai").character, "dude");
});

test("unlock and equipment persist independently of leaderboard submission", () => {
	const storage = memoryStorage();
	const progress = recordScore(readProgress(storage), 420);
	progress.loadout = equipCharacter(progress, "kai");
	saveProgress(progress, storage);
	assert.deepEqual(readProgress(storage), progress);
	assert.equal(storage.getItem("highScore"), null);
});

test("existing players receive unlocks from their previously submitted records", () => {
	const progress = readProgress(memoryStorage({ highScore: "500" }));
	assert.equal(progress.bestScore, 500);
	assert.equal(equipCharacter(progress, "kai").ability, "double-jump");
});

test("lower scores and invalid score values cannot decrease or invent progress", () => {
	const progress = recordScore(readProgress(memoryStorage()), 420);
	for (const value of [0, 1, 419, -1, Infinity, NaN, 420.5, "1000"]) {
		assert.equal(recordScore(progress, value), progress);
	}
});

test("locked or unknown equipment in a saved file falls back to the original set", () => {
	assert.deepEqual(normalizeLoadout({ character: "kai", background: "campus", ball: "woodgrain", ability: "double-jump" }, 419), DEFAULT_LOADOUT);
	assert.deepEqual(normalizeLoadout({ character: "unknown", background: "unknown", ball: "unknown", ability: "unknown" }, 999), DEFAULT_LOADOUT);
});

test("unlocked cosmetics can be mixed while Second Wind requires Kai", () => {
	assert.deepEqual(normalizeLoadout({ character: "dude", background: "campus", ball: "woodgrain", ability: "double-jump" }, 420),
		{ character: "dude", background: "campus", ball: "woodgrain", ability: "float" });
});

test("corrupt files, future formats and blocked storage do not stop the game", () => {
	for (const raw of ["{bad json", "null", "[]", JSON.stringify({ version: 2, bestScore: 9999 }), JSON.stringify({ version: 1, bestScore: -100 })]) {
		assert.equal(readProgress(memoryStorage({ [PROGRESS_KEY]: raw })).bestScore, 0);
	}
	const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
	assert.deepEqual(readProgress(blocked).loadout, DEFAULT_LOADOUT);
	assert.doesNotThrow(() => saveProgress(readProgress(blocked), blocked));
});

test("a valid legacy record survives a corrupt newer file", () => {
	assert.equal(readProgress(memoryStorage({ highScore: "420", [PROGRESS_KEY]: "broken" })).bestScore, 420);
});

test("saving unlock progress still allows submitting the new record", () => {
	assert.equal(shouldPromptForHighScore(420, 100, 420), true);
	assert.equal(shouldPromptForHighScore(420, 420, 420), false);
	assert.equal(shouldPromptForHighScore(1, 0, 420), false);
	assert.equal(shouldPromptForHighScore(0, 0, 0), false);
});
