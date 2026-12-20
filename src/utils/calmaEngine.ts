import type {
  AchievementDef,
  CalmaState,
  ChallengeDifficulty,
  DailyStat,
  MathProblem,
  MonitoredApp,
  WeeklyReportSummary,
} from '../types';

export function formatDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} m`;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatCurrencyEur(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} €`;
}

export function getEffectiveLimit(app: MonitoredApp): number {
  return Math.max(5, app.dailyLimitMinutes + Math.max(0, app.graceMinutesGranted));
}

export function getAppUsageRatio(app: MonitoredApp): number {
  const limit = getEffectiveLimit(app);
  return Math.min(1, Math.max(0, app.usedMinutesToday / limit));
}

export function shouldAppBeLocked(app: MonitoredApp): boolean {
  return app.isLocked || app.usedMinutesToday >= getEffectiveLimit(app);
}

export function getRemainingMinutes(app: MonitoredApp): number {
  return Math.max(0, getEffectiveLimit(app) - app.usedMinutesToday);
}

export function calculateTodayTotals(apps: MonitoredApp[], globalGoalMinutes: number) {
  const totalUsed = apps.reduce((sum, app) => sum + app.usedMinutesToday, 0);
  const totalBaseline = apps.reduce((sum, app) => sum + Math.max(app.baselineMinutes, app.dailyLimitMinutes), 0);
  const totalLimits = apps.reduce((sum, app) => sum + getEffectiveLimit(app), 0);
  const effectiveBudget = Math.max(globalGoalMinutes, 15);
  const reclaimed = Math.max(0, totalBaseline - totalUsed);
  const remaining = Math.max(0, effectiveBudget - totalUsed);
  const lockedCount = apps.filter(shouldAppBeLocked).length;
  const blockedAttempts = apps.reduce((sum, app) => sum + app.blockedAttemptsToday, 0);
  const budgetRatio = Math.min(1, Math.max(0, totalUsed / effectiveBudget));

  return {
    totalUsed,
    totalBaseline,
    totalLimits,
    effectiveBudget,
    reclaimed,
    remaining,
    lockedCount,
    blockedAttempts,
    budgetRatio,
  };
}

export interface LevelInfo {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  progress: number;
}

const LEVEL_TITLES = [
  'Observador',
  'Atento',
  'Enfocado',
  'Disciplinado',
  'Estratega',
  'Sereno',
  'Arquitecto',
];

export function computeLevel(points: number): LevelInfo {
  const safe = Math.max(0, Math.floor(points));
  const step = 300;
  const levelIndex = Math.floor(safe / step);
  const level = levelIndex + 1;
  const title = LEVEL_TITLES[Math.min(levelIndex, LEVEL_TITLES.length - 1)];
  const currentXp = safe - levelIndex * step;
  const nextLevelXp = step;
  return {
    level,
    title,
    currentXp,
    nextLevelXp,
    progress: Math.min(1, currentXp / nextLevelXp),
  };
}

export function buildWeeklyReport(
  dailyStats: DailyStat[],
  range: 'current' | 'previous' | 'four_weeks',
  hourlyValueEur: number,
  defaultPenaltyEur: number,
): WeeklyReportSummary {
  const sorted = [...dailyStats].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  let selected: DailyStat[] = [];
  let comparison: DailyStat[] = [];
  let rangeLabel = 'Esta semana';

  if (range === 'current') {
    selected = sorted.slice(-7);
    comparison = sorted.slice(-14, -7);
    rangeLabel = 'Últimos 7 días';
  } else if (range === 'previous') {
    selected = sorted.slice(-14, -7);
    comparison = sorted.slice(-21, -14);
    rangeLabel = 'Semana anterior';
  } else {
    selected = sorted.slice(-28);
    comparison = [];
    rangeLabel = 'Últimas 4 semanas';
  }

  if (selected.length === 0) {
    return {
      rangeLabel,
      days: [],
      totalUsedMinutes: 0,
      totalLimitMinutes: 0,
      totalReclaimedMinutes: 0,
      avgDailyUsedMinutes: 0,
      previousUsedMinutes: 0,
      deltaPercent: 0,
      goalDaysMet: 0,
      totalBlockedAttempts: 0,
      totalBypassed: 0,
      disciplineRate: 100,
      valueRecoveredEur: 0,
      penaltyCostEur: 0,
      focusSessionsEquivalent: 0,
      pagesEquivalent: 0,
      netSleepBonusMinutes: 0,
      xpEarned: 0,
    };
  }

  const totalUsedMinutes = selected.reduce((s, d) => s + d.totalUsedMinutes, 0);
  const totalLimitMinutes = selected.reduce((s, d) => s + d.totalLimitMinutes, 0);
  const totalReclaimedMinutes = selected.reduce((s, d) => s + d.reclaimedMinutes, 0);
  const avgDailyUsedMinutes = Math.round(totalUsedMinutes / selected.length);
  const previousUsedMinutes = comparison.reduce((s, d) => s + d.totalUsedMinutes, 0);

  let deltaPercent = 0;
  if (previousUsedMinutes > 0) {
    deltaPercent = Math.round(((totalUsedMinutes - previousUsedMinutes) / previousUsedMinutes) * 100);
  }

  const goalDaysMet = selected.filter((d) => d.goalMet).length;
  const totalBlockedAttempts = selected.reduce((s, d) => s + d.blockedAttempts, 0);
  const totalBypassed = selected.reduce((s, d) => s + d.bypassedCount, 0);
  const xpEarned = selected.reduce((s, d) => s + d.xpEarned, 0);

  const disciplineRate =
    totalBlockedAttempts + totalBypassed === 0
      ? 100
      : Math.round((totalBlockedAttempts / (totalBlockedAttempts + totalBypassed)) * 100);

  const valueRecoveredEur = Number(((totalReclaimedMinutes / 60) * Math.max(1, hourlyValueEur)).toFixed(2));
  const penaltyCostEur = Number((totalBypassed * Math.max(1, defaultPenaltyEur)).toFixed(2));
  const focusSessionsEquivalent = Math.round((totalReclaimedMinutes / 45) * 10) / 10;
  const pagesEquivalent = Math.round((totalReclaimedMinutes / 2.2));
  const netSleepBonusMinutes = Math.round(totalReclaimedMinutes * 0.28);

  return {
    rangeLabel,
    days: selected,
    totalUsedMinutes,
    totalLimitMinutes,
    totalReclaimedMinutes,
    avgDailyUsedMinutes,
    previousUsedMinutes,
    deltaPercent,
    goalDaysMet,
    totalBlockedAttempts,
    totalBypassed,
    disciplineRate,
    valueRecoveredEur,
    penaltyCostEur,
    focusSessionsEquivalent,
    pagesEquivalent,
    netSleepBonusMinutes,
    xpEarned,
  };
}

export function generateMathChallenge(
  difficulty: ChallengeDifficulty,
  seedOffset = 0,
): MathProblem[] {
  const count = difficulty === 'maestro' ? 6 : difficulty === 'extrema' ? 5 : 4;
  const problems: MathProblem[] = [];

  for (let i = 0; i < count; i += 1) {
    const r = (seedOffset + i * 37 + Math.floor(Math.random() * 1000)) % 97;
    if (difficulty === 'alta') {
      const a = 14 + (r % 24);
      const b = 12 + ((r * 3) % 19);
      const c = 7 + ((r * 5) % 14);
      if (i % 2 === 0) {
        problems.push({ question: `${a} + ${b} - ${c}`, answer: a + b - c });
      } else {
        const m1 = 6 + (r % 7);
        const m2 = 4 + ((r * 2) % 8);
        problems.push({ question: `(${m1} × ${m2}) + ${c}`, answer: m1 * m2 + c });
      }
    } else if (difficulty === 'extrema') {
      const m1 = 7 + (r % 9);
      const m2 = 6 + ((r * 3) % 9);
      const sub = 11 + ((r * 5) % 23);
      if (i % 2 === 0) {
        problems.push({ question: `(${m1} × ${m2}) - ${sub}`, answer: m1 * m2 - sub });
      } else {
        const base = 13 + (r % 17);
        const add = 18 + ((r * 4) % 29);
        problems.push({ question: `${base * 2} + ${add} - ${m1}`, answer: base * 2 + add - m1 });
      }
    } else {
      const m1 = 9 + (r % 12);
      const m2 = 7 + ((r * 3) % 11);
      const m3 = 3 + ((r * 2) % 7);
      const add = 14 + ((r * 5) % 26);
      problems.push({
        question: `(${m1} × ${m2}) - (${m3} × 5) + ${add}`,
        answer: m1 * m2 - m3 * 5 + add,
      });
    }
  }
  return problems;
}

export function generateMemorySequence(length: number, gridSize = 9): number[] {
  const sequence: number[] = [];
  let prev = -1;
  for (let i = 0; i < length; i += 1) {
    let next = Math.floor(Math.random() * gridSize);
    if (next === prev) {
      next = (next + 1 + Math.floor(Math.random() * (gridSize - 1))) % gridSize;
    }
    sequence.push(next);
    prev = next;
  }
  return sequence;
}

export const MINDFULNESS_PLEDGE =
  'Decido conscientemente interrumpir mi límite diario. Reconozco que este tiempo vale más que el desplazamiento automático y vuelvo a mi meta al terminar.';

export function evaluatePledgeProgress(input: string, target: string): {
  exactMatch: boolean;
  accuracy: number;
  correctChars: number;
  firstMismatchIndex: number;
} {
  let correctChars = 0;
  let firstMismatchIndex = -1;
  const maxLen = Math.min(input.length, target.length);

  for (let i = 0; i < maxLen; i += 1) {
    if (input[i] === target[i]) {
      correctChars += 1;
    } else if (firstMismatchIndex === -1) {
      firstMismatchIndex = i;
    }
  }

  const accuracy = input.length === 0 ? 100 : Math.round((correctChars / input.length) * 100);
  const exactMatch = input === target;
  return { exactMatch, accuracy, correctChars, firstMismatchIndex };
}

export function buildWeeklyCsv(report: WeeklyReportSummary): string {
  const headers = [
    'Fecha',
    'Uso (min)',
    'Limite (min)',
    'Recuperado (min)',
    'Intentos bloqueados',
    'Saltos',
    'XP ganada',
    'Meta cumplida',
  ];
  const rows = report.days.map((d) => [
    d.dateKey,
    String(d.totalUsedMinutes),
    String(d.totalLimitMinutes),
    String(d.reclaimedMinutes),
    String(d.blockedAttempts),
    String(d.bypassedCount),
    String(d.xpEarned),
    d.goalMet ? 'Si' : 'No',
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'streak_3',
    title: 'Primer ritmo',
    description: 'Mantén una racha de 3 días cumpliendo tu presupuesto.',
    rewardPoints: 120,
    target: 3,
    unit: 'días',
    getCurrent: (s) => s.streakDays,
  },
  {
    id: 'streak_7',
    title: 'Semana en calma',
    description: 'Encadena 7 días seguidos bajo el límite global.',
    rewardPoints: 300,
    target: 7,
    unit: 'días',
    getCurrent: (s) => s.streakDays,
  },
  {
    id: 'reclaim_10h',
    title: 'Diez horas libres',
    description: 'Recupera 600 minutos frente a tu línea base habitual.',
    rewardPoints: 260,
    target: 600,
    unit: 'min',
    getCurrent: (s) => s.totalReclaimedMinutes,
  },
  {
    id: 'reclaim_25h',
    title: 'Día entero ganado',
    description: 'Recupera más de 25 horas de atención plena.',
    rewardPoints: 600,
    target: 1500,
    unit: 'min',
    getCurrent: (s) => s.totalReclaimedMinutes,
  },
  {
    id: 'save_50',
    title: 'Fianza intacta',
    description: 'Ahorra 50 € evitando desbloqueos impulsivos.',
    rewardPoints: 200,
    target: 50,
    unit: '€',
    getCurrent: (s) => Math.floor(s.totalSavedEur),
  },
  {
    id: 'apps_5',
    title: 'Perímetro completo',
    description: 'Protege al menos 5 aplicaciones de scrolling.',
    rewardPoints: 150,
    target: 5,
    unit: 'apps',
    getCurrent: (s) => s.apps.length,
  },
  {
    id: 'strict_3',
    title: 'Modo serio',
    description: 'Configura 3 apps en nivel Estricto o Bóveda.',
    rewardPoints: 220,
    target: 3,
    unit: 'apps',
    getCurrent: (s) => s.apps.filter((a) => a.strictness !== 'flexible').length,
  },
  {
    id: 'goals_all',
    title: 'Cierre impecable',
    description: 'Completa las 4 metas diarias de atención.',
    rewardPoints: 180,
    target: 4,
    unit: 'metas',
    getCurrent: (s) => s.goals.filter((g) => g.completed).length,
  },
];

export function createSeedState(): CalmaState {
  const today = new Date();
  const seedStats: DailyStat[] = [];
  const usedPattern = [
    148, 134, 126, 139, 118, 112, 122,
    116, 108, 129, 98, 104, 96, 111,
    92, 101, 88, 95, 84, 79, 91,
    82, 76, 86, 72, 68, 74, 58,
  ];
  const blockedPattern = [
    1, 2, 1, 2, 3, 2, 1,
    2, 3, 2, 4, 2, 3, 2,
    3, 4, 3, 5, 4, 3, 4,
    5, 4, 3, 4, 5, 3, 2,
  ];
  const bypassPattern = [
    1, 1, 0, 1, 0, 0, 1,
    0, 0, 1, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0,
  ];

  for (let i = 27; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const idx = 27 - i;
    const totalUsed = usedPattern[idx];
    const totalLimit = 120;
    const reclaimed = Math.max(0, 165 - totalUsed);
    const blocked = blockedPattern[idx];
    const bypassed = bypassPattern[idx];
    const goalMet = totalUsed <= totalLimit;
    seedStats.push({
      dateKey: formatDateKey(d),
      totalUsedMinutes: totalUsed,
      totalLimitMinutes: totalLimit,
      reclaimedMinutes: reclaimed,
      blockedAttempts: blocked,
      bypassedCount: bypassed,
      xpEarned: (goalMet ? 85 : 30) + blocked * 15,
      goalMet,
    });
  }

  const todayKey = formatDateKey(today);

  return {
    preferences: {
      displayName: 'Alejandro',
      globalDailyGoalMinutes: 120,
      hourlyValueEur: 18,
      defaultPenaltyEur: 5,
      defaultChallengeDifficulty: 'extrema',
      hapticsEnabled: true,
      remindersEnabled: true,
      motionLevel: 'full',
    },
    apps: [
      {
        id: 'instagram',
        name: 'Instagram',
        category: 'social',
        iconKey: 'instagram',
        dailyLimitMinutes: 30,
        usedMinutesToday: 22,
        baselineMinutes: 65,
        strictness: 'estricto',
        unlockMethod: 'reto_o_fianza',
        scheduleEnabled: true,
        scheduleStart: '22:30',
        scheduleEnd: '08:00',
        penaltyAmountEur: 5,
        isLocked: false,
        graceMinutesGranted: 0,
        blockedAttemptsToday: 2,
      },
      {
        id: 'tiktok',
        name: 'TikTok',
        category: 'video',
        iconKey: 'tiktok',
        dailyLimitMinutes: 20,
        usedMinutesToday: 20,
        baselineMinutes: 58,
        strictness: 'boveda',
        unlockMethod: 'reto_o_fianza',
        scheduleEnabled: true,
        scheduleStart: '21:30',
        scheduleEnd: '09:00',
        penaltyAmountEur: 8,
        isLocked: true,
        graceMinutesGranted: 0,
        blockedAttemptsToday: 3,
      },
      {
        id: 'youtube_shorts',
        name: 'YouTube Shorts',
        category: 'video',
        iconKey: 'youtube',
        dailyLimitMinutes: 25,
        usedMinutesToday: 9,
        baselineMinutes: 40,
        strictness: 'estricto',
        unlockMethod: 'reto',
        scheduleEnabled: true,
        scheduleStart: '23:00',
        scheduleEnd: '07:30',
        penaltyAmountEur: 4,
        isLocked: false,
        graceMinutesGranted: 0,
        blockedAttemptsToday: 1,
      },
      {
        id: 'x_twitter',
        name: 'X',
        category: 'noticias',
        iconKey: 'x',
        dailyLimitMinutes: 20,
        usedMinutesToday: 7,
        baselineMinutes: 30,
        strictness: 'flexible',
        unlockMethod: 'reto_o_fianza',
        scheduleEnabled: false,
        scheduleStart: '22:00',
        scheduleEnd: '07:00',
        penaltyAmountEur: 3,
        isLocked: false,
        graceMinutesGranted: 0,
        blockedAttemptsToday: 0,
      },
      {
        id: 'reddit',
        name: 'Reddit',
        category: 'noticias',
        iconKey: 'reddit',
        dailyLimitMinutes: 25,
        usedMinutesToday: 0,
        baselineMinutes: 25,
        strictness: 'estricto',
        unlockMethod: 'reto',
        scheduleEnabled: true,
        scheduleStart: '22:00',
        scheduleEnd: '08:00',
        penaltyAmountEur: 5,
        isLocked: false,
        graceMinutesGranted: 0,
        blockedAttemptsToday: 0,
      },
    ],
    dailyStats: seedStats,
    rewards: [
      {
        id: 'coffee_specialty',
        title: 'Café de especialidad',
        note: 'Una pausa sin pantallas por la tarde.',
        costPoints: 180,
        redeemedCount: 2,
      },
      {
        id: 'free_hour',
        title: '1 hora de ocio libre',
        note: 'Película, serie o lectura elegida sin culpa.',
        costPoints: 320,
        redeemedCount: 1,
      },
      {
        id: 'new_book',
        title: 'Libro o vinilo nuevo',
        note: 'Recompensa tangible por cerrar una semana impecable.',
        costPoints: 650,
        redeemedCount: 0,
      },
    ],
    goals: [
      {
        id: 'goal_morning',
        title: 'Sin scrolling la primera hora del día',
        detail: 'Desayuno y arranque con mente clara',
        points: 45,
        completed: true,
      },
      {
        id: 'goal_focus',
        title: 'Completar una sesión de bloqueo de 45 min',
        detail: 'Trabajo profundo o estudio continuo',
        points: 60,
        completed: false,
      },
      {
        id: 'goal_limits',
        title: 'Terminar por debajo de 120 min totales',
        detail: 'Presupuesto diario combinado',
        points: 80,
        completed: false,
      },
      {
        id: 'goal_night',
        title: 'Activar silencio digital a las 22:30',
        detail: 'Proteger el descanso y la recuperación',
        points: 50,
        completed: false,
      },
    ],
    events: [
      {
        id: 'ev_1',
        kind: 'goal_completed',
        title: 'Primera hora del día sin scrolling',
        appName: '',
        pointsDelta: 45,
        penaltyAmountEur: 0,
        durationMinutes: 60,
        dateKey: todayKey,
      },
      {
        id: 'ev_2',
        kind: 'challenge_passed',
        title: 'Tentación evitada en TikTok',
        appName: 'TikTok',
        pointsDelta: 30,
        penaltyAmountEur: 0,
        durationMinutes: 20,
        dateKey: todayKey,
      },
      {
        id: 'ev_3',
        kind: 'focus_completed',
        title: 'Bloqueo de enfoque completado',
        appName: 'Global',
        pointsDelta: 65,
        penaltyAmountEur: 0,
        durationMinutes: 45,
        dateKey: formatDateKey(new Date(Date.now() - 86400000)),
      },
    ],
    claimedAchievements: ['streak_3', 'apps_5'],
    points: 465,
    streakDays: 9,
    totalReclaimedMinutes: 1940,
    totalSavedEur: 62,
    focusSession: null,
  };
}
