import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyChaosEvent,
  calculateComboMultiplier,
  COMBO_WINDOW_SEC,
  createInitialRulesState,
  evaluatePropImpact,
  formatTimer,
  getChaosRank,
  SPILL_TILT_RAD,
  tickRulesState,
  TIMED_DURATION_SEC,
  type PropBlueprintMeta,
} from './rules';

const ceramicVase: PropBlueprintMeta = {
  id: 'vase-1',
  name: 'Ming Vase',
  room: 'living',
  category: 'ceramic',
  points: 200,
  breakSpeed: 3.0,
  canShatter: true,
  canSpill: false,
  initialElevation: 0.85,
};

const coffeeMug: PropBlueprintMeta = {
  id: 'mug-1',
  name: 'Coffee Mug',
  room: 'kitchen',
  category: 'liquid',
  points: 120,
  breakSpeed: 2.6,
  canShatter: true,
  canSpill: true,
  spillColor: 0x3b2214,
  initialElevation: 0.92,
};

test('combo multiplier scales cleanly with streak milestones', () => {
  assert.equal(calculateComboMultiplier(0), 1);
  assert.equal(calculateComboMultiplier(1), 1);
  assert.equal(calculateComboMultiplier(2), 2);
  assert.equal(calculateComboMultiplier(4), 3);
  assert.equal(calculateComboMultiplier(7), 4);
  assert.equal(calculateComboMultiplier(11), 5);
  assert.equal(calculateComboMultiplier(16), 8);
});

test('evaluatePropImpact distinguishes spill, knock, and shatter', () => {
  // Gentle tip spills coffee mug without breaking it
  const spillOutcome = evaluatePropImpact({
    meta: coffeeMug,
    status: { broken: false, spilled: false, knocked: false },
    impactSpeed: 0.9,
    tiltAngleRad: SPILL_TILT_RAD + 0.1,
    currentY: 0.92,
    isCatRagdoll: false,
    isCatDashing: false,
  });
  assert.ok(spillOutcome);
  assert.equal(spillOutcome.didSpill, true);
  assert.equal(spillOutcome.didBreak, false);
  assert.equal(spillOutcome.kind, 'spill');

  // High speed impact shatters ceramic vase and awards ragdoll bonus
  const shatterOutcome = evaluatePropImpact({
    meta: ceramicVase,
    status: { broken: false, spilled: false, knocked: false },
    impactSpeed: 4.2,
    tiltAngleRad: 0.2,
    currentY: 0.85,
    isCatRagdoll: true,
    isCatDashing: false,
  });
  assert.ok(shatterOutcome);
  assert.equal(shatterOutcome.didBreak, true);
  assert.equal(shatterOutcome.basePoints, 280);
  assert.match(shatterOutcome.stuntLabel, /RAGDOLL/);

  // Dropping from a counter breaks at lower impact threshold
  const dropOutcome = evaluatePropImpact({
    meta: ceramicVase,
    status: { broken: false, spilled: false, knocked: false },
    impactSpeed: 1.7,
    tiltAngleRad: 0.4,
    currentY: 0.12,
    isCatRagdoll: false,
    isCatDashing: false,
  });
  assert.ok(dropOutcome);
  assert.equal(dropOutcome.didBreak, true);
  assert.equal(dropOutcome.basePoints, 240);
});

test('applyChaosEvent increments score, combo, room totals, and ends timed run on 100% destruction', () => {
  let state = createInitialRulesState({ living: 1, kitchen: 1, dining: 0, study: 0 }, 'timed', 100);
  state = { ...state, phase: 'playing' };

  state = applyChaosEvent(state, 'living', {
    didBreak: true,
    didSpill: false,
    didKnock: false,
    stuntLabel: 'PORCELAIN SHATTER',
    basePoints: 200,
    kind: 'break',
  });
  assert.equal(state.score, 200);
  assert.equal(state.bestScore, 200);
  assert.equal(state.brokenCount, 1);
  assert.equal(state.roomBroken.living, 1);
  assert.equal(state.comboStreak, 1);
  assert.equal(state.comboMultiplier, 1);
  assert.equal(state.phase, 'playing');

  // Second break triggers 2x combo and completes all breakables -> victory gameover
  state = applyChaosEvent(state, 'kitchen', {
    didBreak: true,
    didSpill: true,
    didKnock: false,
    stuntLabel: 'COFFEE MUG SMASH',
    basePoints: 120,
    kind: 'break',
  });
  assert.equal(state.comboMultiplier, 2);
  assert.equal(state.score, 200 + 240);
  assert.equal(state.brokenCount, 2);
  assert.equal(state.spilledCount, 1);
  assert.equal(state.victory, true);
  assert.equal(state.phase, 'gameover');
});

test('tickRulesState decays combo window and triggers gameover at 0s in timed mode only', () => {
  let timed = createInitialRulesState({ living: 4, kitchen: 4, dining: 2, study: 2 }, 'timed');
  timed = { ...timed, phase: 'playing', comboStreak: 5, comboMultiplier: 3, comboTimer: 0.04, timeRemaining: 0.03 };

  timed = tickRulesState(timed, 0.05);
  assert.equal(timed.comboStreak, 0);
  assert.equal(timed.comboMultiplier, 1);
  assert.equal(timed.timeRemaining, 0);
  assert.equal(timed.phase, 'gameover');

  // Free roam never ends from timer
  let free = createInitialRulesState({ living: 4, kitchen: 4, dining: 2, study: 2 }, 'freeroam');
  free = { ...free, phase: 'playing', timeRemaining: TIMED_DURATION_SEC };
  free = tickRulesState(free, 0.05);
  assert.equal(free.phase, 'playing');
  assert.equal(free.timeRemaining, TIMED_DURATION_SEC);
  assert.ok(free.elapsedSec > 0);
  assert.equal(COMBO_WINDOW_SEC > 0, true);
});

test('formatTimer and getChaosRank format cleanly', () => {
  assert.equal(formatTimer(120), '2:00');
  assert.equal(formatTimer(61.2), '1:02');
  assert.equal(formatTimer(0), '0:00');

  assert.equal(getChaosRank(500, 1, 30).tier, 1);
  assert.equal(getChaosRank(6000, 14, 30).tier, 3);
  assert.equal(getChaosRank(20000, 29, 30).tier, 5);
});
