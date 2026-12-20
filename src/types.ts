export type TabId = 'hoy' | 'limites' | 'recompensas' | 'informe' | 'ajustes';

export type AppCategory = 'social' | 'video' | 'noticias' | 'juegos' | 'otro';
export type StrictnessLevel = 'flexible' | 'estricto' | 'boveda';
export type UnlockMethod = 'reto' | 'reto_o_fianza' | 'bloqueo_total';
export type ChallengeDifficulty = 'alta' | 'extrema' | 'maestro';
export type MotionLevel = 'full' | 'subtle';

export type EventKind =
  | 'reward_redeemed'
  | 'achievement_claimed'
  | 'challenge_passed'
  | 'penalty_bypass'
  | 'focus_completed'
  | 'goal_completed';

export interface MonitoredApp {
  id: string;
  name: string;
  category: AppCategory;
  iconKey: string;
  dailyLimitMinutes: number;
  usedMinutesToday: number;
  baselineMinutes: number;
  strictness: StrictnessLevel;
  unlockMethod: UnlockMethod;
  scheduleEnabled: boolean;
  scheduleStart: string;
  scheduleEnd: string;
  penaltyAmountEur: number;
  isLocked: boolean;
  graceMinutesGranted: number;
  blockedAttemptsToday: number;
}

export interface DailyStat {
  dateKey: string;
  totalUsedMinutes: number;
  totalLimitMinutes: number;
  reclaimedMinutes: number;
  blockedAttempts: number;
  bypassedCount: number;
  xpEarned: number;
  goalMet: boolean;
}

export interface CustomReward {
  id: string;
  title: string;
  note: string;
  costPoints: number;
  redeemedCount: number;
}

export interface DailyGoal {
  id: string;
  title: string;
  detail: string;
  points: number;
  completed: boolean;
}

export interface ActivityEvent {
  id: string;
  kind: EventKind;
  title: string;
  appName: string;
  pointsDelta: number;
  penaltyAmountEur: number;
  durationMinutes: number;
  dateKey: string;
}

export interface UserPreferences {
  displayName: string;
  globalDailyGoalMinutes: number;
  hourlyValueEur: number;
  defaultPenaltyEur: number;
  defaultChallengeDifficulty: ChallengeDifficulty;
  hapticsEnabled: boolean;
  remindersEnabled: boolean;
  motionLevel: MotionLevel;
}

export interface FocusSession {
  active: boolean;
  startedAtMs: number;
  durationMinutes: number;
  endsAtMs: number;
  label: string;
}

export interface CalmaState {
  preferences: UserPreferences;
  apps: MonitoredApp[];
  dailyStats: DailyStat[];
  rewards: CustomReward[];
  goals: DailyGoal[];
  events: ActivityEvent[];
  claimedAchievements: string[];
  points: number;
  streakDays: number;
  totalReclaimedMinutes: number;
  totalSavedEur: number;
  focusSession: FocusSession | null;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardPoints: number;
  target: number;
  unit: string;
  getCurrent: (state: CalmaState) => number;
}

export interface WeeklyReportSummary {
  rangeLabel: string;
  days: DailyStat[];
  totalUsedMinutes: number;
  totalLimitMinutes: number;
  totalReclaimedMinutes: number;
  avgDailyUsedMinutes: number;
  previousUsedMinutes: number;
  deltaPercent: number;
  goalDaysMet: number;
  totalBlockedAttempts: number;
  totalBypassed: number;
  disciplineRate: number;
  valueRecoveredEur: number;
  penaltyCostEur: number;
  focusSessionsEquivalent: number;
  pagesEquivalent: number;
  netSleepBonusMinutes: number;
  xpEarned: number;
}

export interface MathProblem {
  question: string;
  answer: number;
}
