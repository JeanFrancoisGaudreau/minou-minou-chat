import type { ActionCooldownState, CatActionVerb } from '../game/engine';
import { COMBO_WINDOW_SEC, formatTimer, type ChaosRulesState } from '../game/rules';

interface GameHudProps {
  rules: ChaosRulesState;
  muted: boolean;
  actions: ActionCooldownState;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onTriggerVerb: (verb: CatActionVerb) => void;
}

export function GameHud({
  rules,
  muted,
  actions,
  onPause,
  onRestart,
  onToggleMute,
  onTriggerVerb,
}: GameHudProps) {
  const comboPercent = Math.min(100, Math.max(0, (rules.comboTimer / COMBO_WINDOW_SEC) * 100));
  const isLowTime = rules.mode === 'timed' && rules.timeRemaining <= 15;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-5">
      {/* TOP PERIMETER ROW */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* TOP-LEFT: Chaos Score, Broken Counter & Live Combo */}
        <div className="flex flex-col items-start gap-1.5 shrink-0">
          <div className="bg-[#231b15]/92 border border-[#5a4738] rounded-xl px-2.5 py-2 sm:px-4 sm:py-2.5 shadow-md">
            <div className="text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold text-[#d9c7b0]">
              Chaos Score
            </div>
            <div
              data-testid="hud-score"
              className="font-mono-num text-xl sm:text-3xl font-bold leading-none text-[#faf3e6] mt-0.5"
            >
              {Math.round(rules.score).toLocaleString()}
            </div>
            <div className="mt-1 sm:mt-1.5 flex items-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-xs text-[#e0d2c0] whitespace-nowrap">
              <span data-testid="hud-broken" className="font-mono-num font-semibold text-[#f5b449]">
                {rules.brokenCount}/{rules.totalBreakables} Broken
              </span>
              <span aria-hidden="true" className="text-[#786250] hidden sm:inline">
                ·
              </span>
              <span data-testid="hud-spilled" className="font-mono-num hidden sm:inline">
                {rules.spilledCount} Spilled
              </span>
            </div>
          </div>

          {/* Active Combo Readout */}
          {rules.comboMultiplier > 1 && (
            <div className="bg-[#d95f2b] border border-[#f5c654] rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-md">
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="font-display font-extrabold text-base sm:text-lg leading-none text-[#fffaf4]">
                  x{rules.comboMultiplier}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase tracking-wider font-bold text-[#ffecd1] whitespace-nowrap">
                  Combo
                </span>
              </div>
              <div className="mt-1 h-1.5 w-20 sm:w-28 rounded-full bg-[#7c2e10] overflow-hidden">
                <div
                  className="h-full bg-[#ffe082] transition-all duration-150"
                  style={{ width: `${comboPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* TOP-CENTER: Timer + Popping Chaos Stunt Feed */}
        <div className="flex flex-col items-center gap-1.5 min-w-0">
          <div
            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border shadow-md text-center ${
              isLowTime
                ? 'bg-[#8f2419]/95 border-[#f28b79]'
                : 'bg-[#231b15]/92 border-[#5a4738]'
            }`}
          >
            {rules.mode === 'timed' ? (
              <>
                <div className="text-[9px] sm:text-[10px] uppercase tracking-wider font-semibold text-[#d9c7b0] whitespace-nowrap">
                  Time Left
                </div>
                <div
                  data-testid="hud-timer"
                  className="font-mono-num text-lg sm:text-2xl font-bold leading-none text-[#faf3e6] mt-0.5"
                >
                  {formatTimer(rules.timeRemaining)}
                </div>
              </>
            ) : (
              <>
                <div className="text-[9px] sm:text-[10px] uppercase tracking-wider font-semibold text-[#d9c7b0]">
                  Sandbox
                </div>
                <div
                  data-testid="hud-timer"
                  className="font-display text-xs sm:text-base font-bold leading-none text-[#f5b449] mt-0.5 whitespace-nowrap"
                >
                  Free Roam
                </div>
              </>
            )}
          </div>

          {/* Compact Chaos Stunt Pop Feed (Goat Simulator trick flavor!) */}
          <div className="flex flex-col items-center gap-1 min-h-[46px]" aria-live="polite">
            {rules.recentStunts.slice(0, 2).map((stunt) => (
              <div
                key={stunt.id}
                className="animate-stunt-pop flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-lg bg-[#231b15]/92 border border-[#6e5642] text-[11px] sm:text-xs font-bold tracking-wide text-[#faf3e6] whitespace-nowrap"
              >
                <span
                  className={
                    stunt.kind === 'break'
                      ? 'text-[#f5b449]'
                      : stunt.kind === 'spill'
                        ? 'text-[#7fd3e8]'
                        : 'text-[#e8dfd2]'
                  }
                >
                  {stunt.label}
                </span>
                <span className="font-mono-num text-[#ffcf6e]">+{stunt.points}</span>
              </div>
            ))}
          </div>
        </div>

        {/* TOP-RIGHT: Compact Square Utility Icon Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute (N)' : 'Mute (N)'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#231b15]/92 hover:bg-[#352920] border border-[#5a4738] text-[#faf3e6] flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fillOpacity="0.18" />
              {muted ? (
                <>
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </>
              ) : (
                <>
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6" />
                </>
              )}
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart round"
            title="Restart (R)"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#231b15]/92 hover:bg-[#352920] border border-[#5a4738] text-[#faf3e6] flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            title="Pause (Esc / P)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#231b15]/92 hover:bg-[#352920] border border-[#5a4738] text-[#faf3e6] flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1.2" />
              <rect x="14" y="5" width="4" height="14" rx="1.2" />
            </svg>
          </button>
        </div>
      </div>

      {/* BOTTOM-CENTER: Interactive Cat Action Strip (zero backdrop-filter) */}
      <div className="flex justify-center pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center justify-center gap-1 sm:gap-2 px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-2xl bg-[#231b15]/92 border border-[#5a4738] shadow-lg max-w-full">
          <ActionButton
            keyLabel="Space"
            label="Jump"
            active={false}
            ready={true}
            onClick={() => onTriggerVerb('jump')}
          />
          <ActionButton
            keyLabel="F"
            label="Swipe"
            active={actions.swipeActive}
            ready={true}
            onClick={() => onTriggerVerb('swipe')}
          />
          <ActionButton
            keyLabel="E"
            label="Dash"
            active={false}
            ready={actions.dashReady}
            onClick={() => onTriggerVerb('dash')}
          />
          <ActionButton
            keyLabel="G"
            label={actions.ragdollActive ? 'Stand' : 'Ragdoll'}
            active={actions.ragdollActive}
            ready={true}
            onClick={() => onTriggerVerb('ragdoll')}
          />
          <ActionButton
            keyLabel="M"
            label="Meow"
            active={false}
            ready={actions.meowReady}
            onClick={() => onTriggerVerb('meow')}
          />
        </div>
      </div>
    </div>
  );
}

interface ActionButtonProps {
  keyLabel: string;
  label: string;
  active: boolean;
  ready: boolean;
  onClick: () => void;
}

function ActionButton({ keyLabel, label, active, ready, onClick }: ActionButtonProps) {
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      className={`flex items-center gap-1.5 px-2.5 py-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        active
          ? 'bg-[#d95f2b] text-[#fffaf4]'
          : ready
            ? 'bg-[#352a21] hover:bg-[#47382c] text-[#faf3e6]'
            : 'bg-[#2a211a] text-[#8d7d6c]'
      }`}
    >
      <span className="hidden sm:inline font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-[#1b1510] text-[#f5b449]">
        {keyLabel}
      </span>
      <span>{label}</span>
    </button>
  );
}
