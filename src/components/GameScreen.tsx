import { useEffect, useRef, useState } from "react";
import { PhaserGame } from "./PhaserGame";
import { ScoreKeeper } from "./ScoreKeeper";
import { EmitEvent, RegisterEvent, RemoveEvent } from "../game";
import { abilities, backgrounds, balls, characters, KAI_UNLOCK_SCORE } from "../game/catalog";
import type { Loadout } from "../game/catalog";
import { equipCharacter, normalizeLoadout, readProgress, recordScore, saveProgress } from "../game/progression";
import "./GameScreen.css";

export function GameScreen() {
	const [progress, setProgress] = useState(readProgress);
	const progressRef = useRef(progress);
	const [open, setOpen] = useState(false);
	const openRef = useRef(open);
	openRef.current = open;
	const [draft, setDraft] = useState(progress.loadout);
	const [notice, setNotice] = useState("");
	const [soundEnabled, setSoundEnabled] = useState(() => {
		try { return localStorage.getItem("ballgust.sfx") !== "off"; } catch { return true; }
	});
	const soundRef = useRef(soundEnabled);
	soundRef.current = soundEnabled;
	const dialogRef = useRef<HTMLDialogElement>(null);
	const collectionButton = useRef<HTMLButtonElement>(null);
	const loadout = progress.loadout;
	const character = characters.find(item => item.id === loadout.character)!;

	useEffect(() => {
		const onScore = ({ score }: { score: number }) => {
			const previous = progressRef.current;
			const next = recordScore(previous, score);
			if (next === previous) return;
			progressRef.current = next;
			saveProgress(next);
			setProgress(next);
			if (previous.bestScore < KAI_UNLOCK_SCORE && next.bestScore >= KAI_UNLOCK_SCORE) {
				setNotice("420! Kai’s set unlocked.");
			}
		};
		RegisterEvent("scored", onScore);
		const onSceneReady = () => {
			EmitEvent("pause-game", { reason: "collection", paused: openRef.current });
			EmitEvent("sfx-changed", soundRef.current);
		};
		RegisterEvent("current-scene-ready", onSceneReady);
		return () => {
			RemoveEvent("scored", onScore);
			RemoveEvent("current-scene-ready", onSceneReady);
		};
	}, []);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (open) dialog?.showModal();
		else dialog?.close();
		EmitEvent("pause-game", { reason: "collection", paused: open });
		return () => EmitEvent("pause-game", { reason: "collection", paused: false });
	}, [open]);

	function choose(field: keyof Loadout, value: string) {
		const next = field === "character"
			? equipCharacter(progress, value as Loadout["character"])
			: normalizeLoadout({ ...draft, [field]: value }, progress.bestScore);
		setDraft(next);
	}

	function apply() {
		const next = { ...progressRef.current, loadout: normalizeLoadout(draft, progressRef.current.bestScore) };
		progressRef.current = next;
		setProgress(next);
		saveProgress(next);
		setOpen(false);
		setNotice("");
		EmitEvent("loadout-changed", next.loadout);
		requestAnimationFrame(() => document.querySelector<HTMLCanvasElement>("#game-container canvas")?.focus());
	}

	function toggleSound() {
		const enabled = !soundEnabled;
		setSoundEnabled(enabled);
		try { localStorage.setItem("ballgust.sfx", enabled ? "on" : "off"); } catch { /* Keep the current setting in memory. */ }
		EmitEvent("sfx-changed", enabled);
	}

	return (
		<ScoreKeeper controls={<button ref={collectionButton} className="collection-button" onClick={() => { setDraft(progress.loadout); setOpen(true); }}>Loadout</button>}>
			<PhaserGame />
			<div className="game-footer">
				<span className="keyboard-controls">← → MOVE · SPACE JUMP{loadout.ability === "double-jump" ? " · 2× JUMP" : ""}</span>
				<span className="touch-controls">TOUCH SIDES: MOVE · TAP TOP: JUMP</span>
				<span role="status">{notice || (progress.bestScore >= KAI_UNLOCK_SCORE ? character.name : `KAI: ${progress.bestScore}/${KAI_UNLOCK_SCORE}`)}</span>
				<button className="sound-toggle" aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"} aria-pressed={soundEnabled} onClick={toggleSound}>SFX {soundEnabled ? "ON" : "OFF"}</button>
			</div>
			<dialog ref={dialogRef} className="collection-dialog" aria-labelledby="collection-title" onCancel={() => setOpen(false)} onClose={() => setOpen(false)}>
				<div className="crt-menu">
				<div className="collection-heading"><h2 id="collection-title">Select loadout</h2><button aria-label="Close loadout" onClick={() => setOpen(false)}>×</button></div>
				<p className="collection-intro">{progress.bestScore >= KAI_UNLOCK_SCORE ? "Kai unlocked" : `Kai unlocks at ${KAI_UNLOCK_SCORE} points`} · BEST {progress.bestScore}</p>
				<div className="character-choices" role="group" aria-label="Character">
					{characters.map(item => <button key={item.id} className={`character-choice ${draft.character === item.id ? "selected" : ""}`} disabled={progress.bestScore < item.unlockScore} aria-pressed={draft.character === item.id} onClick={() => choose("character", item.id)}>
						<img src={item.preview} alt="" /><span>{item.name}</span><small>{progress.bestScore < item.unlockScore ? `LOCKED · ${item.unlockScore}` : draft.character === item.id ? "SELECTED" : "SELECT SET"}</small>
					</button>)}
				</div>
				<label className="loadout-row">Background<select value={draft.background} onChange={event => choose("background", event.target.value)}>
					{backgrounds.map(item => <option key={item.id} value={item.id} disabled={progress.bestScore < item.unlockScore}>{item.name}{progress.bestScore < item.unlockScore ? " · 420 PTS" : ""}</option>)}
				</select></label>
				<label className="loadout-row">Ball<select value={draft.ball} onChange={event => choose("ball", event.target.value)}>
					{balls.map(item => <option key={item.id} value={item.id} disabled={progress.bestScore < item.unlockScore}>{item.name}{progress.bestScore < item.unlockScore ? " · 420 PTS" : ""}</option>)}
				</select></label>
				<label className="loadout-row">Ability<select value={draft.ability} onChange={event => choose("ability", event.target.value)}>
					{abilities.map(item => <option key={item.id} value={item.id} disabled={progress.bestScore < item.unlockScore || (item.id === "double-jump" && draft.character !== "kai")}>{item.name}{progress.bestScore < item.unlockScore ? " · 420 PTS" : item.id === "double-jump" && draft.character !== "kai" ? " · KAI ONLY" : ""}</option>)}
				</select></label>
				<p className="ability-help">{draft.ability === "double-jump" ? "Release jump, then press again in midair." : "Hold jump to soften your landing."}</p>
				<div className="collection-footer"><button onClick={() => setOpen(false)}>Cancel</button><button className="collection-button" onClick={apply}>Equip & restart</button></div>
				</div>
			</dialog>
		</ScoreKeeper>
	);
}
