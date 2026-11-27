import { forwardRef, useEffect, useLayoutEffect, useRef } from 'react';
import { createGame, RegisterEvent, RemoveEvent } from '../game';
import "./PhaserGame.css";


export interface IRefPhaserGame {
    game: Phaser.Game | null;
    scene: Phaser.Scene | null;
}

interface IProps {
    currentActiveScene?: (scene_instance: Phaser.Scene) => void
}

export const PhaserGame = forwardRef<IRefPhaserGame, IProps>(function PhaserGame({ currentActiveScene }, ref) {
    const game = useRef<Phaser.Game | null>(null!);

    useLayoutEffect(() => {
        if (game.current === null) {

            game.current = createGame("game-container");

            if (typeof ref === 'function') {
                ref({ game: game.current, scene: null });
            } else if (ref) {
                ref.current = { game: game.current, scene: null };
            }

        }

        return () => {
            if (game.current) {
                game.current.destroy(true);
                if (game.current !== null) {
                    game.current = null;
                }
            }
        }
    }, [ref]);

    useEffect(() => {
        const handleSceneReady = (scene_instance: Phaser.Scene) => {
            const canvas = scene_instance.game.canvas;
            canvas.tabIndex = 0;
            canvas.setAttribute("aria-label", "Ballgust game. Arrow keys or A and D to move. Space, W, or up arrow to jump.");
            if (currentActiveScene && typeof currentActiveScene === 'function') {

                currentActiveScene(scene_instance);

            }

            if (typeof ref === 'function') {
                ref({ game: game.current, scene: scene_instance });
            } else if (ref) {
                ref.current = { game: game.current, scene: scene_instance };
            }

        };
        RegisterEvent("current-scene-ready", handleSceneReady);
        return () => {
            RemoveEvent("current-scene-ready", handleSceneReady);
        }
    }, [currentActiveScene, ref]);


    return (
        <div id="game-container"></div>
    );

});
