import { useEffect, useState } from "react";
import { RegisterEvent, RemoveEvent } from "../game";
import { UsernameForHighScorePopup } from "./UsernameForHighScorePopup";
import "./ScoreKeeper.css";
import { readProgress } from "../game/progression";

interface IProps {
    children?: React.ReactNode;
    controls?: React.ReactNode;
}

export const ScoreKeeper = ({ children, controls }: IProps) => {
    const [currentScore, setCurrentScore] = useState(0);
    const [multiplier, setMultiplier] = useState(1);
    const [highScore, setHighScore] = useState(() => readProgress().bestScore);


    // Animation states
    const [isShaking, setIsShaking] = useState(false);
    const [shakeImpact, setShakeImpact] = useState(0);
    const [isDrooping, setIsDrooping] = useState(false);
    const [wasHardHit, setWasHardHit] = useState(false);

    useEffect(() => {
        let dropTimer: ReturnType<typeof setTimeout> | undefined;
        const handleBallHitGround = (count: number) => {
            setIsDrooping(count !== 0);
            setCurrentScore(0);
            setMultiplier(1);
            setHighScore(previous => Math.max(previous, count));
            clearTimeout(dropTimer);
            if (count > 0) dropTimer = setTimeout(() => setIsDrooping(false), 1000);
        };

        const handleScoreUpdate = (data: {
            score: number,
            multiplier: number
        }) => {
            setCurrentScore(data.score);
            setMultiplier(data.multiplier);
            setHighScore(previous => Math.max(previous, data.score));
        };

        RegisterEvent("gameOver", handleBallHitGround);
        RegisterEvent("scored", handleScoreUpdate);
        const handleHardHit = () => setShakeImpact(value => value + 1);
        RegisterEvent("hard-hit", handleHardHit);
        const handleReset = () => { setCurrentScore(0); setMultiplier(1); };
        RegisterEvent("game-reset", handleReset);
        return () => {
            clearTimeout(dropTimer);
            RemoveEvent("gameOver", handleBallHitGround);
            RemoveEvent("scored", handleScoreUpdate);
            RemoveEvent("hard-hit", handleHardHit);
            RemoveEvent("game-reset", handleReset);
        }
    }, []);

    useEffect(() => {
        if (shakeImpact > 0) {
            setIsShaking(true);
            const timer = setTimeout(() => setIsShaking(false), 500);
            return () => clearTimeout(timer);
        }
    }, [shakeImpact]);

    useEffect(() => {
        if (multiplier > 1) {
            setWasHardHit(true);
            const timer = setTimeout(() => setWasHardHit(false), 500);
            return () => clearTimeout(timer);
        }
    }, [multiplier]);


    return (
        <UsernameForHighScorePopup >
            <div className={`score-container ${isShaking ? 'shaking' : ''}`}>
                <div className="score-hud">
                <div className={`current-score-section ${isDrooping ? 'drooping' : ''}`}>
                    <span className="score-label">Score</span><span
                        key={currentScore}
                        className={`current-score ${currentScore > 0 ? "scored" : ""}`}

                    >
                        {currentScore}
                    </span>

                </div>
                <div className="high-score-section">
                    <span className="score-label">Best</span><span className="high-score">{highScore}</span>
                </div>



                <div className={`multiplier-section ${wasHardHit ? 'hard-hit' : ''}`}>
                    <span className="multiplier"
                        style={
                            {
                                color: multiplier == 1 ? 'white' : multiplier == 2 ? 'yellow' : multiplier == 3 ? 'orange' : multiplier == 4 ? 'red' : 'purple',
                                textShadow: multiplier > 1 ? '0 0 10px gold' : 'none'
                            }}
                    > {multiplier}x</span>
                </div>
                <div className="score-actions">{controls}</div>
                </div>
                {children}

            </div >
        </UsernameForHighScorePopup>
    );
};
