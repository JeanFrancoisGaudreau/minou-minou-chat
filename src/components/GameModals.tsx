import {
  getChaosRank,
  ROOM_LABELS,
  type ChaosRulesState,
  type RoomId,
} from '../game/rules';

interface PauseModalProps {
  rules: ChaosRulesState;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ rules, onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#140f0b]/75"
    >
      <div className="w-full max-w-[400px] rounded-2xl bg-[#241c16] border border-[#5f4c3c] p-6 sm:p-7 shadow-2xl">
        <h2
          id="pause-heading"
          className="font-display text-3xl font-extrabold text-[#faf3e6] tracking-tight"
        >
          Catnap Break
        </h2>
        <p className="text-sm text-[#cfc1b0] mt-1">
          Take a breather before knocking over the next vase.
        </p>

        <div className="grid grid-cols-2 gap-3 my-5">
          <div className="rounded-xl bg-[#1b1510] border border-[#45372b] p-3">
            <div className="text-[11px] uppercase tracking-wider text-[#bcae9c]">Score</div>
            <div className="font-mono-num text-xl font-bold text-[#faf3e6] mt-0.5">
              {Math.round(rules.score).toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl bg-[#1b1510] border border-[#45372b] p-3">
            <div className="text-[11px] uppercase tracking-wider text-[#bcae9c]">Broken</div>
            <div className="font-mono-num text-xl font-bold text-[#f5b449] mt-0.5">
              {rules.brokenCount}/{rules.totalBreakables}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-[#d95f2b] hover:bg-[#e56d38] text-[#fffaf4] font-display text-base font-bold transition-colors cursor-pointer"
          >
            Resume Chaos
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="py-2.5 rounded-xl bg-[#342920] hover:bg-[#46372b] text-[#faf3e6] text-sm font-semibold transition-colors cursor-pointer"
            >
              Restart House
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="py-2.5 rounded-xl bg-[#342920] hover:bg-[#46372b] text-[#faf3e6] text-sm font-semibold transition-colors cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  rules: ChaosRulesState;
  onRestart: () => void;
  onTitle: () => void;
}

export function GameOverModal({ rules, onRestart, onTitle }: GameOverModalProps) {
  const rank = getChaosRank(rules.score, rules.brokenCount, rules.totalBreakables);
  const rooms: RoomId[] = ['living', 'kitchen', 'dining', 'study'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-heading"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#140f0b]/80"
    >
      <div className="w-full max-w-[460px] rounded-2xl bg-[#241c16] border border-[#6a5442] p-6 sm:p-7 shadow-2xl">
        <div className="text-xs uppercase tracking-widest font-bold text-[#f5b449]">
          {rules.victory ? 'Total House Annihilation' : 'The Humans Are Home'}
        </div>
        <h2
          id="gameover-heading"
          className="font-display text-3xl sm:text-4xl font-extrabold text-[#faf3e6] tracking-tight mt-1"
        >
          {rank.title}
        </h2>
        <p className="text-sm text-[#d6c8b8] mt-1">{rank.subtitle}</p>

        {/* Primary Mastery Stats */}
        <div className="grid grid-cols-3 gap-2.5 my-5">
          <div className="rounded-xl bg-[#1b1510] border border-[#45372b] p-3">
            <div className="text-[11px] uppercase tracking-wider text-[#bcae9c]">Score</div>
            <div className="font-mono-num text-xl font-bold text-[#faf3e6] mt-0.5">
              {Math.round(rules.score).toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl bg-[#1b1510] border border-[#45372b] p-3">
            <div className="text-[11px] uppercase tracking-wider text-[#bcae9c]">Broken</div>
            <div className="font-mono-num text-xl font-bold text-[#f5b449] mt-0.5">
              {rules.brokenCount}/{rules.totalBreakables}
            </div>
          </div>
          <div className="rounded-xl bg-[#1b1510] border border-[#45372b] p-3">
            <div className="text-[11px] uppercase tracking-wider text-[#bcae9c]">Best</div>
            <div className="font-mono-num text-xl font-bold text-[#7fd3e8] mt-0.5">
              {Math.round(rules.bestScore).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Room-by-room Damage Report */}
        <div className="rounded-xl bg-[#1b1510] border border-[#45372b] p-3.5 mb-5">
          <div className="flex items-center justify-between text-xs text-[#bcae9c] mb-2">
            <span className="font-semibold uppercase tracking-wider">Damage Report</span>
            <span className="font-mono-num">
              {rules.spilledCount} Spills · Max x{rules.maxCombo} Combo
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {rooms.map((roomId) => (
              <div key={roomId} className="flex items-center justify-between text-[#e5d9ca]">
                <span>{ROOM_LABELS[roomId]}</span>
                <span className="font-mono-num font-bold text-[#f5b449]">
                  {rules.roomBroken[roomId]}/{rules.roomTotals[roomId]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 py-3 rounded-xl bg-[#d95f2b] hover:bg-[#e56d38] text-[#fffaf4] font-display text-base font-bold transition-colors cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="px-5 py-3 rounded-xl bg-[#342920] hover:bg-[#46372b] text-[#faf3e6] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
