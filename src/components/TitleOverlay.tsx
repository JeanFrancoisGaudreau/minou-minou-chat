import type { GameMode } from '../game/rules';

interface TitleOverlayProps {
  mode: GameMode;
  bestScore: number;
  totalBreakables: number;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
}

export function TitleOverlay({
  mode,
  bestScore,
  totalBreakables,
  onSelectMode,
  onStart,
}: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8 lg:p-12">
      {/* Subtle warm editorial scrim on left third only, leaving 65%+ of the live 3D house open */}
      <div
        aria-hidden="true"
        className="fixed inset-y-0 left-0 w-full sm:w-[480px] lg:w-[560px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(24, 18, 14, 0.88) 0%, rgba(24, 18, 14, 0.68) 68%, rgba(24, 18, 14, 0) 100%)',
        }}
      />

      {/* Top Spacer */}
      <div className="relative z-10" />

      {/* Left-Third Asymmetric Title Lockup & Start CTA */}
      <main className="relative z-10 max-w-[400px] pointer-events-auto">
        {/* Custom inline SVG Whisker Wreck emblem lockup */}
        <div className="mb-5">
          <svg
            viewBox="0 0 360 112"
            className="w-full max-w-[340px] h-auto overflow-visible"
            role="img"
            aria-label="Whisker Wreck"
          >
            {/* Playful leaping cat + cracking vase emblem crest */}
            <g transform="translate(2, 10)">
              <rect
                x="0"
                y="4"
                width="76"
                height="76"
                rx="18"
                fill="#d95f2b"
                stroke="#faf3e6"
                strokeWidth="3"
              />
              {/* Cat silhouette perched mid-pounce */}
              <path
                d="M18 57 C19 42, 26 35, 36 35 C42 35, 45 31, 47 24 L50 16 L55 23 C58 22, 62 22, 64 25 L67 17 L68 27 C70 31, 69 38, 63 42 C60 44, 57 44, 55 46 L59 60 L52 60 L48 49 L35 50 L31 60 L24 60 L27 49 C22 50, 18 53, 18 57 Z"
                fill="#faf3e6"
              />
              {/* Swishing tail */}
              <path
                d="M21 44 C12 41, 10 29, 17 22"
                fill="none"
                stroke="#faf3e6"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              {/* Cracked vase shard sparks */}
              <polygon points="56,64 67,58 65,69" fill="#f5c654" />
              <polygon points="41,66 50,62 47,71" fill="#f5c654" />
            </g>

            {/* Stacked display wordmark */}
            <text
              x="92"
              y="48"
              fill="#faf3e6"
              fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
              fontWeight="800"
              fontSize="44"
              letterSpacing="-1.2"
            >
              WHISKER
            </text>
            <text
              x="92"
              y="91"
              fill="#f5b449"
              fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
              fontWeight="800"
              fontSize="44"
              letterSpacing="-1.2"
            >
              WRECK
            </text>
          </svg>
        </div>

        <p className="text-[15px] leading-relaxed text-[#e8dfd2] mb-6 max-w-[36ch]">
          Leap across countertops, swipe porcelain vases, spill coffee on the rug, and wreck all{' '}
          <span className="font-mono-num font-bold text-[#faf3e6]">{totalBreakables}</span>{' '}
          household objects before the humans get home.
        </p>

        {/* Clean Mode Selector */}
        <div
          role="group"
          aria-label="Game Mode"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#27201a] border border-[#4a3d33] mb-5"
        >
          <button
            type="button"
            onClick={() => onSelectMode('timed')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'timed'
                ? 'bg-[#faf3e6] text-[#1e1712]'
                : 'text-[#d4c8b8] hover:text-[#faf3e6]'
            }`}
          >
            2-Min Rampage
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('freeroam')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'freeroam'
                ? 'bg-[#faf3e6] text-[#1e1712]'
                : 'text-[#d4c8b8] hover:text-[#faf3e6]'
            }`}
          >
            Free Roam
          </button>
        </div>

        {/* Primary Start Action */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-7 py-3.5 rounded-xl bg-[#d95f2b] hover:bg-[#e56d38] active:scale-[0.98] text-[#fffaf4] font-display text-lg font-bold tracking-tight shadow-lg transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5b449] whitespace-nowrap"
          >
            Start Chaos
          </button>

          {bestScore > 0 && (
            <div className="text-left">
              <div className="text-[11px] uppercase tracking-wider text-[#bcae9c] font-semibold">
                Best Score
              </div>
              <div className="font-mono-num text-xl font-bold text-[#f5b449]">
                {bestScore.toLocaleString()}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Single flat borderless inline control hint in bottom safe margin */}
      <footer className="relative z-10 text-xs sm:text-[13px] font-medium text-[#faf3e6] hud-stroke-sm flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>WASD Move</span>
        <span aria-hidden="true">·</span>
        <span>Space Jump</span>
        <span aria-hidden="true">·</span>
        <span>F / Click Paw Swipe</span>
        <span aria-hidden="true">·</span>
        <span>E / Right-Click Dash</span>
        <span aria-hidden="true">·</span>
        <span>G Ragdoll</span>
        <span aria-hidden="true">·</span>
        <span>Drag / Q·C Look</span>
      </footer>
    </div>
  );
}
