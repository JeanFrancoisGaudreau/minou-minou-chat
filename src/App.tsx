import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import { TitleOverlay } from './components/TitleOverlay';
import {
  mountCatChaosEngine,
  type CatActionVerb,
  type CatChaosEngine,
  type HudStateSnapshot,
} from './game/engine';
import { createInitialRulesState, loadBestScore, type GameMode } from './game/rules';

const INITIAL_SNAPSHOT: HudStateSnapshot = {
  rules: createInitialRulesState({ living: 10, kitchen: 12, dining: 8, study: 8 }, 'timed', 0),
  muted: false,
  actions: {
    dashReady: true,
    ragdollActive: false,
    swipeActive: false,
    meowReady: true,
  },
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CatChaosEngine | null>(null);

  const [hud, setHud] = useState<HudStateSnapshot>(() => ({
    ...INITIAL_SNAPSHOT,
    rules: {
      ...INITIAL_SNAPSHOT.rules,
      bestScore: typeof window !== 'undefined' ? loadBestScore() : 0,
    },
  }));

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = mountCatChaosEngine(
      mountEl,
      (snapshot) => {
        setHud(snapshot);
      },
      autostart,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectMode = (mode: GameMode) => {
    engineRef.current?.setMode(mode);
  };

  const handleStart = () => {
    engineRef.current?.startGame(hud.rules.mode);
  };

  const handlePause = () => {
    engineRef.current?.pauseGame();
  };

  const handleResume = () => {
    engineRef.current?.resumeGame();
  };

  const handleRestart = () => {
    engineRef.current?.restartGame();
  };

  const handleTitle = () => {
    engineRef.current?.returnToTitle();
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handleTriggerVerb = (verb: CatActionVerb) => {
    engineRef.current?.triggerVerb(verb);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#1b1612]">
      {/* Dedicated isolated WebGL canvas container — never torn down on HUD updates */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {hud.rules.phase === 'title' && (
        <TitleOverlay
          mode={hud.rules.mode}
          bestScore={hud.rules.bestScore}
          totalBreakables={hud.rules.totalBreakables}
          onSelectMode={handleSelectMode}
          onStart={handleStart}
        />
      )}

      {hud.rules.phase === 'playing' && (
        <GameHud
          rules={hud.rules}
          muted={hud.muted}
          actions={hud.actions}
          onPause={handlePause}
          onRestart={handleRestart}
          onToggleMute={handleToggleMute}
          onTriggerVerb={handleTriggerVerb}
        />
      )}

      {hud.rules.phase === 'paused' && (
        <PauseModal
          rules={hud.rules}
          onResume={handleResume}
          onRestart={handleRestart}
          onTitle={handleTitle}
        />
      )}

      {hud.rules.phase === 'gameover' && (
        <GameOverModal rules={hud.rules} onRestart={handleRestart} onTitle={handleTitle} />
      )}
    </div>
  );
}
