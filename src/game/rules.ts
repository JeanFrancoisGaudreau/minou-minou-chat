export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type GameMode = 'timed' | 'freeroam';
export type RoomId = 'living' | 'kitchen' | 'dining' | 'study';
export type PropCategory = 'ceramic' | 'glass' | 'liquid' | 'electronics' | 'decor' | 'food';

export interface PropBlueprintMeta {
  id: string;
  name: string;
  room: RoomId;
  category: PropCategory;
  points: number;
  breakSpeed: number;
  canShatter: boolean;
  canSpill: boolean;
  spillColor?: number;
  initialElevation: number;
}

export interface PropRuntimeStatus {
  broken: boolean;
  spilled: boolean;
  knocked: boolean;
}

export interface ChaosStunt {
  id: number;
  label: string;
  points: number;
  multiplier: number;
  kind: 'break' | 'spill' | 'knock' | 'bonus';
}

export interface ChaosRulesState {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  bestScore: number;
  timeRemaining: number;
  elapsedSec: number;
  totalBreakables: number;
  brokenCount: number;
  spilledCount: number;
  comboStreak: number;
  comboMultiplier: number;
  comboTimer: number;
  maxCombo: number;
  nextStuntId: number;
  recentStunts: ChaosStunt[];
  roomBroken: Record<RoomId, number>;
  roomTotals: Record<RoomId, number>;
  victory: boolean;
}

export interface ChaosRank {
  title: string;
  subtitle: string;
  tier: number;
}

export const TIMED_DURATION_SEC = 120;
export const COMBO_WINDOW_SEC = 4.5;
export const SPILL_TILT_RAD = 0.92; // ~53 degrees tilt spills liquids/soil/cereal
export const HIGH_SCORE_STORAGE_KEY = 'whisker_wreck_best_score_v1';

export const ROOM_LABELS: Record<RoomId, string> = {
  living: 'Living Room',
  kitchen: 'Kitchen',
  dining: 'Dining Area',
  study: 'Home Study',
};

export function calculateComboMultiplier(streak: number): number {
  if (streak >= 16) return 8;
  if (streak >= 11) return 5;
  if (streak >= 7) return 4;
  if (streak >= 4) return 3;
  if (streak >= 2) return 2;
  return 1;
}

export function createInitialRulesState(
  roomTotals: Record<RoomId, number>,
  mode: GameMode = 'timed',
  bestScore = 0,
): ChaosRulesState {
  const totalBreakables =
    roomTotals.living + roomTotals.kitchen + roomTotals.dining + roomTotals.study;
  return {
    phase: 'title',
    mode,
    score: 0,
    bestScore: Math.max(0, Math.round(bestScore)),
    timeRemaining: TIMED_DURATION_SEC,
    elapsedSec: 0,
    totalBreakables,
    brokenCount: 0,
    spilledCount: 0,
    comboStreak: 0,
    comboMultiplier: 1,
    comboTimer: 0,
    maxCombo: 1,
    nextStuntId: 1,
    recentStunts: [],
    roomBroken: { living: 0, kitchen: 0, dining: 0, study: 0 },
    roomTotals: { ...roomTotals },
    victory: false,
  };
}

export interface ImpactCheckInput {
  meta: PropBlueprintMeta;
  status: PropRuntimeStatus;
  impactSpeed: number;
  tiltAngleRad: number;
  currentY: number;
  isCatRagdoll: boolean;
  isCatDashing: boolean;
}

export interface ImpactOutcome {
  didBreak: boolean;
  didSpill: boolean;
  didKnock: boolean;
  stuntLabel: string;
  basePoints: number;
  kind: 'break' | 'spill' | 'knock';
}

export function evaluatePropImpact(input: ImpactCheckInput): ImpactOutcome | null {
  const { meta, status, impactSpeed, tiltAngleRad, currentY, isCatRagdoll, isCatDashing } = input;
  const fellOffSurface = meta.initialElevation > 0.55 && currentY < 0.36;

  // Check shatter / major break first
  if (
    !status.broken &&
    (impactSpeed >= meta.breakSpeed || (fellOffSurface && impactSpeed >= meta.breakSpeed * 0.52))
  ) {
    let stuntLabel = `${meta.name.toUpperCase()} SMASH`;
    if (isCatRagdoll) {
      stuntLabel = `RAGDOLL ${meta.name.toUpperCase()}`;
    } else if (isCatDashing) {
      stuntLabel = `ZOOMIE ${meta.name.toUpperCase()}`;
    } else if (meta.category === 'ceramic') {
      stuntLabel = `PORCELAIN SHATTER`;
    } else if (meta.category === 'glass') {
      stuntLabel = `GLASS SHATTER`;
    } else if (meta.category === 'electronics') {
      stuntLabel = `TECH WRECK`;
    } else if (fellOffSurface) {
      stuntLabel = `COUNTER DROP`;
    }

    const bonus = isCatRagdoll ? 80 : isCatDashing ? 50 : fellOffSurface ? 40 : 0;
    return {
      didBreak: true,
      didSpill: meta.canSpill && !status.spilled,
      didKnock: false,
      stuntLabel,
      basePoints: meta.points + bonus,
      kind: 'break',
    };
  }

  // Check spill without shattering (tipping over a mug, paint can, milk carton, plant)
  if (!status.spilled && meta.canSpill && tiltAngleRad >= SPILL_TILT_RAD) {
    const label =
      meta.category === 'food'
        ? 'SNACK SCATTER'
        : meta.category === 'decor'
          ? 'SOIL SPILL'
          : `${meta.name.toUpperCase()} SPILL`;
    return {
      didBreak: false,
      didSpill: true,
      didKnock: false,
      stuntLabel: label,
      basePoints: Math.round(meta.points * 0.65),
      kind: 'spill',
    };
  }

  // Check initial knock-over / tumble off furniture for non-broken items
  if (!status.broken && !status.knocked && (fellOffSurface || (tiltAngleRad >= 1.05 && impactSpeed >= 1.4))) {
    return {
      didBreak: false,
      didSpill: false,
      didKnock: true,
      stuntLabel: fellOffSurface ? 'SHELF SWEEP' : 'PAW TOPPLE',
      basePoints: Math.max(35, Math.round(meta.points * 0.3)),
      kind: 'knock',
    };
  }

  return null;
}

export function applyChaosEvent(
  state: ChaosRulesState,
  room: RoomId,
  outcome: ImpactOutcome,
): ChaosRulesState {
  if (state.phase !== 'playing') return state;

  const nextStreak = state.comboStreak + 1;
  const nextMultiplier = calculateComboMultiplier(nextStreak);
  const awardedPoints = Math.round(outcome.basePoints * nextMultiplier);
  const nextScore = state.score + awardedPoints;
  const nextBest = Math.max(state.bestScore, nextScore);

  const nextBrokenCount = state.brokenCount + (outcome.didBreak ? 1 : 0);
  const nextSpilledCount = state.spilledCount + (outcome.didSpill ? 1 : 0);
  const nextRoomBroken = {
    ...state.roomBroken,
    [room]: state.roomBroken[room] + (outcome.didBreak ? 1 : 0),
  };

  const stunt: ChaosStunt = {
    id: state.nextStuntId,
    label: outcome.stuntLabel,
    points: awardedPoints,
    multiplier: nextMultiplier,
    kind: outcome.kind,
  };

  const recentStunts = [stunt, ...state.recentStunts].slice(0, 4);
  const allBroken = state.totalBreakables > 0 && nextBrokenCount >= state.totalBreakables;

  return {
    ...state,
    score: nextScore,
    bestScore: nextBest,
    brokenCount: nextBrokenCount,
    spilledCount: nextSpilledCount,
    comboStreak: nextStreak,
    comboMultiplier: nextMultiplier,
    comboTimer: COMBO_WINDOW_SEC,
    maxCombo: Math.max(state.maxCombo, nextMultiplier),
    nextStuntId: state.nextStuntId + 1,
    recentStunts,
    roomBroken: nextRoomBroken,
    victory: allBroken,
    phase: allBroken && state.mode === 'timed' ? 'gameover' : state.phase,
  };
}

export function tickRulesState(state: ChaosRulesState, dt: number): ChaosRulesState {
  if (state.phase !== 'playing' || dt <= 0) return state;

  const clampedDt = Math.min(dt, 0.05);
  const nextElapsed = state.elapsedSec + clampedDt;

  let nextComboTimer = state.comboTimer - clampedDt;
  let nextComboStreak = state.comboStreak;
  let nextComboMultiplier = state.comboMultiplier;
  if (nextComboTimer <= 0) {
    nextComboTimer = 0;
    nextComboStreak = 0;
    nextComboMultiplier = 1;
  }

  let nextTimeRemaining = state.timeRemaining;
  let nextPhase: GamePhase = state.phase;
  if (state.mode === 'timed') {
    nextTimeRemaining = Math.max(0, state.timeRemaining - clampedDt);
    if (nextTimeRemaining <= 0) {
      nextPhase = 'gameover';
    }
  }

  return {
    ...state,
    elapsedSec: nextElapsed,
    timeRemaining: nextTimeRemaining,
    comboTimer: nextComboTimer,
    comboStreak: nextComboStreak,
    comboMultiplier: nextComboMultiplier,
    phase: nextPhase,
  };
}

export function getChaosRank(score: number, brokenCount: number, totalBreakables: number): ChaosRank {
  const ratio = totalBreakables > 0 ? brokenCount / totalBreakables : 0;
  if (ratio >= 0.92 || score >= 18000) {
    return {
      title: 'Supreme Catastrophe',
      subtitle: 'Not a single mug survived your reign of fluffy terror.',
      tier: 5,
    };
  }
  if (ratio >= 0.7 || score >= 11000) {
    return {
      title: 'Apex House Gremlin',
      subtitle: 'The security deposit is officially gone.',
      tier: 4,
    };
  }
  if (ratio >= 0.45 || score >= 5500) {
    return {
      title: 'Porcelain Menace',
      subtitle: 'Every countertop now fears the sound of tiny paws.',
      tier: 3,
    };
  }
  if (ratio >= 0.2 || score >= 2000) {
    return {
      title: 'Counter Bandit',
      subtitle: 'A respectable trail of shards and spilled coffee.',
      tier: 2,
    };
  }
  return {
    title: 'Suspiciously Polite Cat',
    subtitle: 'Too much napping, not enough shattered ceramics.',
    tier: 1,
  };
}

export function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): void {
  try {
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.max(0, Math.round(score))));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}
