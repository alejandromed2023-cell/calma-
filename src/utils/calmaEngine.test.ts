import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeeklyCsv,
  buildWeeklyReport,
  calculateTodayTotals,
  computeLevel,
  createSeedState,
  evaluatePledgeProgress,
  formatClock,
  formatMinutes,
  generateMathChallenge,
  generateMemorySequence,
  getEffectiveLimit,
  shouldAppBeLocked,
} from './calmaEngine';

test('formatMinutes and formatClock display clean Spanish durations', () => {
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(60), '1 h');
  assert.equal(formatMinutes(125), '2 h 5 m');
  assert.equal(formatClock(95), '01:35');
  assert.equal(formatClock(3665), '01:01:05');
});

test('shouldAppBeLocked triggers when used minutes reach effective limit including grace', () => {
  const seed = createSeedState();
  const insta = { ...seed.apps[0], usedMinutesToday: 30, dailyLimitMinutes: 30, isLocked: false, graceMinutesGranted: 0 };
  assert.equal(shouldAppBeLocked(insta), true);

  const graced = { ...insta, graceMinutesGranted: 10 };
  assert.equal(getEffectiveLimit(graced), 40);
  assert.equal(shouldAppBeLocked(graced), false);
});

test('calculateTodayTotals accurately sums usage, remaining budget, and locked count', () => {
  const seed = createSeedState();
  const totals = calculateTodayTotals(seed.apps, 120);
  assert.equal(totals.totalUsed, 58);
  assert.equal(totals.remaining, 62);
  assert.equal(totals.lockedCount, 1);
  assert.equal(totals.reclaimed > 0, true);
});

test('computeLevel computes level progression deterministically', () => {
  const lvl = computeLevel(465);
  assert.equal(lvl.level, 2);
  assert.equal(lvl.title, 'Atento');
  assert.equal(lvl.currentXp, 165);
  assert.equal(lvl.nextLevelXp, 300);
});

test('buildWeeklyReport computes delta, discipline rate, and financial benefit', () => {
  const seed = createSeedState();
  const report = buildWeeklyReport(seed.dailyStats, 'current', 18, 5);
  assert.equal(report.days.length, 7);
  assert.equal(report.deltaPercent < 0, true);
  assert.equal(report.disciplineRate, 100);
  assert.equal(report.valueRecoveredEur > 0, true);

  const csv = buildWeeklyCsv(report);
  assert.equal(csv.startsWith('Fecha,Uso (min),Limite (min)'), true);
  assert.equal(csv.split('\n').length, 8);
});

test('generateMathChallenge creates exact solvable expressions for every difficulty', () => {
  for (const difficulty of ['alta', 'extrema', 'maestro'] as const) {
    const problems = generateMathChallenge(difficulty, 11);
    assert.equal(problems.length >= 4, true);
    for (const p of problems) {
      assert.equal(typeof p.question, 'string');
      assert.equal(Number.isFinite(p.answer), true);
    }
  }
});

test('generateMemorySequence avoids consecutive duplicate tiles', () => {
  const seq = generateMemorySequence(8, 9);
  assert.equal(seq.length, 8);
  for (let i = 1; i < seq.length; i += 1) {
    assert.notEqual(seq[i], seq[i - 1]);
  }
});

test('evaluatePledgeProgress detects exact matches and mismatches', () => {
  const target = 'Mantengo el foco';
  assert.deepEqual(evaluatePledgeProgress(target, target), {
    exactMatch: true,
    accuracy: 100,
    correctChars: target.length,
    firstMismatchIndex: -1,
  });
  const bad = evaluatePledgeProgress('Mantengo el fXco', target);
  assert.equal(bad.exactMatch, false);
  assert.equal(bad.firstMismatchIndex, 13);
});
