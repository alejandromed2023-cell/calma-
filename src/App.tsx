import { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Award, BarChart3, Clock, Settings, Shield } from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  deleteAppFromCloud,
  deleteRewardFromCloud,
  loadCloudWorkspace,
  logEventToCloud,
  pushInitialWorkspaceToCloud,
  syncAppToCloud,
  syncDailyStatToCloud,
  syncProfileToCloud,
  syncRewardToCloud,
} from './lib/firestoreSync';
import type { ActivityEvent, CalmaState, CustomReward, MonitoredApp, TabId, UserPreferences } from './types';
import { calculateTodayTotals, createSeedState, formatDateKey, getEffectiveLimit } from './utils/calmaEngine';
import {
  AmbientCrystalBackdrop,
  CALMA_EASE,
  CelebrationBurst,
  CrystalButton,
  triggerHaptic,
} from './components/CrystalUI';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LimitsView } from './components/LimitsView';
import { RewardsView } from './components/RewardsView';
import { SettingsView } from './components/SettingsView';
import { TodayView } from './components/TodayView';
import { UnlockGateModal } from './components/UnlockGateModal';
import { WeeklyReportView } from './components/WeeklyReportView';

const STORAGE_KEY = 'calma_workspace_v1';

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Clock }[] = [
  { id: 'hoy', label: 'Hoy', icon: Clock },
  { id: 'limites', label: 'Límites', icon: Shield },
  { id: 'recompensas', label: 'Recompensas', icon: Award },
  { id: 'informe', label: 'Informe', icon: BarChart3 },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

function loadInitialState(): CalmaState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as CalmaState;
    if (!parsed || !Array.isArray(parsed.apps) || !parsed.preferences) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

export default function App() {
  const [state, setState] = useState<CalmaState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<TabId>('hoy');
  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [unlockTarget, setUnlockTarget] = useState<
    | { kind: 'app'; app: MonitoredApp }
    | { kind: 'focus'; label: string; penaltyAmountEur: number }
    | null
  >(null);
  const [toast, setToast] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const pulseCelebrate = () => {
    setCelebrate(true);
    window.setTimeout(() => setCelebrate(false), 780);
  };

  // Persist locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  // Connectivity indicator
  useEffect(() => {
    const up = () => setIsOnline(true);
    const down = () => setIsOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  // Test Firestore connection on boot and listen to Auth state
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setSyncStatus('local');
        return;
      }
      setSyncStatus('syncing');
      try {
        const cloud = await loadCloudWorkspace(nextUser.uid);
        if (cloud) {
          setState((prev) => ({
            ...prev,
            ...cloud,
            apps: cloud.apps ?? prev.apps,
            dailyStats: cloud.dailyStats ?? prev.dailyStats,
            rewards: cloud.rewards ?? prev.rewards,
            events: cloud.events ?? prev.events,
            preferences: cloud.preferences ?? prev.preferences,
          }));
        } else {
          await pushInitialWorkspaceToCloud(nextUser.uid, state);
        }
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Active focus session ticking timer
  useEffect(() => {
    if (!state.focusSession?.active) return;
    const interval = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      if (state.focusSession && currentNow >= state.focusSession.endsAtMs) {
        const duration = state.focusSession.durationMinutes;
        const event: ActivityEvent = {
          id: `ev_${Date.now().toString(36)}`,
          kind: 'focus_completed',
          title: `Sesión de enfoque completada (${duration} min)`,
          appName: 'Global',
          pointsDelta: duration,
          penaltyAmountEur: 0,
          durationMinutes: duration,
          dateKey: formatDateKey(),
        };
        setState((prev) => {
          const next: CalmaState = {
            ...prev,
            focusSession: null,
            points: prev.points + duration,
            totalReclaimedMinutes: prev.totalReclaimedMinutes + duration,
            events: [event, ...prev.events].slice(0, 40),
          };
          if (user) {
            syncProfileToCloud(user.uid, next).catch(() => setSyncStatus('error'));
            logEventToCloud(user.uid, event).catch(() => setSyncStatus('error'));
          }
          return next;
        });
        pulseCelebrate();
        showToast(`Sesión completada. Has ganado +${duration} pts.`);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [state.focusSession, user]);

  const activeSessionSecondsLeft = state.focusSession?.active
    ? Math.max(0, Math.ceil((state.focusSession.endsAtMs - nowMs) / 1000))
    : null;

  const updateTodayStat = (next: CalmaState, blockedDelta = 0, bypassDelta = 0, xpDelta = 0) => {
    const todayKey = formatDateKey();
    const totals = calculateTodayTotals(next.apps, next.preferences.globalDailyGoalMinutes);
    const updatedStats = next.dailyStats.some((d) => d.dateKey === todayKey)
      ? next.dailyStats.map((d) =>
          d.dateKey === todayKey
            ? {
                ...d,
                totalUsedMinutes: totals.totalUsed,
                totalLimitMinutes: totals.effectiveBudget,
                reclaimedMinutes: totals.reclaimed,
                blockedAttempts: d.blockedAttempts + blockedDelta,
                bypassedCount: d.bypassedCount + bypassDelta,
                xpEarned: d.xpEarned + xpDelta,
                goalMet: totals.totalUsed <= totals.effectiveBudget,
              }
            : d,
        )
      : [
          ...next.dailyStats,
          {
            dateKey: todayKey,
            totalUsedMinutes: totals.totalUsed,
            totalLimitMinutes: totals.effectiveBudget,
            reclaimedMinutes: totals.reclaimed,
            blockedAttempts: blockedDelta,
            bypassedCount: bypassDelta,
            xpEarned: xpDelta,
            goalMet: totals.totalUsed <= totals.effectiveBudget,
          },
        ];

    const todayDoc = updatedStats.find((d) => d.dateKey === todayKey);
    if (user && todayDoc) {
      syncDailyStatToCloud(user.uid, todayDoc).catch(() => setSyncStatus('error'));
    }
    return updatedStats;
  };

  const handleStartFocus = (minutes: number, label: string) => {
    const start = Date.now();
    setNowMs(start);
    setState((prev) => ({
      ...prev,
      focusSession: {
        active: true,
        startedAtMs: start,
        durationMinutes: minutes,
        endsAtMs: start + minutes * 60 * 1000,
        label,
      },
    }));
    triggerHaptic(state.preferences.hapticsEnabled, [14, 24, 14]);
    showToast(`${label} iniciado. Tus apps quedan protegidas.`);
  };

  const handleRequestStopFocus = () => {
    if (!state.focusSession) return;
    setUnlockTarget({
      kind: 'focus',
      label: state.focusSession.label,
      penaltyAmountEur: state.preferences.defaultPenaltyEur,
    });
  };

  const handleLogMinutes = (appId: string, minutes: number) => {
    let triggeredApp: MonitoredApp | null = null;
    setState((prev) => {
      const apps = prev.apps.map((app) => {
        if (app.id !== appId) return app;
        const used = Math.max(0, app.usedMinutesToday + minutes);
        const hitLimit = minutes > 0 && used >= getEffectiveLimit(app);
        const updated: MonitoredApp = {
          ...app,
          usedMinutesToday: used,
          isLocked: hitLimit ? true : minutes < 0 && used < getEffectiveLimit(app) ? false : app.isLocked,
          blockedAttemptsToday: hitLimit ? app.blockedAttemptsToday + 1 : app.blockedAttemptsToday,
        };
        if (hitLimit) triggeredApp = updated;
        if (user) {
          syncAppToCloud(user.uid, updated).catch(() => setSyncStatus('error'));
        }
        return updated;
      });
      const draft: CalmaState = { ...prev, apps };
      return {
        ...draft,
        dailyStats: updateTodayStat(draft, triggeredApp ? 1 : 0, 0, 0),
      };
    });

    if (triggeredApp) {
      triggerHaptic(state.preferences.hapticsEnabled, [35, 30, 35]);
      setUnlockTarget({ kind: 'app', app: triggeredApp });
    } else if (minutes < 0) {
      showToast(`Ajustados ${minutes} min.`);
    } else {
      showToast(`Registrados +${minutes} min.`);
    }
  };

  const handleToggleManualLock = (appId: string) => {
    let targetName = '';
    setState((prev) => {
      const apps = prev.apps.map((app) => {
        if (app.id !== appId) return app;
        targetName = app.name;
        const updated = { ...app, isLocked: true };
        if (user) {
          syncAppToCloud(user.uid, updated).catch(() => setSyncStatus('error'));
        }
        return updated;
      });
      return { ...prev, apps };
    });
    showToast(`${targetName} bloqueada manualmente.`);
  };

  const handleSaveApp = (saved: MonitoredApp) => {
    setState((prev) => {
      const exists = prev.apps.some((a) => a.id === saved.id);
      const apps = exists
        ? prev.apps.map((a) => (a.id === saved.id ? saved : a))
        : [...prev.apps, saved];
      if (user) {
        syncAppToCloud(user.uid, saved).catch(() => setSyncStatus('error'));
      }
      return { ...prev, apps };
    });
    showToast(`Regla guardada para ${saved.name}.`);
  };

  const handleDeleteApp = (appId: string) => {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.filter((a) => a.id !== appId),
    }));
    if (user) {
      deleteAppFromCloud(user.uid, appId).catch(() => setSyncStatus('error'));
    }
    showToast('Aplicación retirada de la lista.');
  };

  const handleToggleGoal = (goalId: string) => {
    let gained = 0;
    setState((prev) => {
      const goals = prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextCompleted = !g.completed;
        gained = nextCompleted ? g.points : -g.points;
        return { ...g, completed: nextCompleted };
      });
      const nextPoints = Math.max(0, prev.points + gained);
      const next: CalmaState = { ...prev, goals, points: nextPoints };
      if (gained > 0) {
        const goalObj = goals.find((g) => g.id === goalId);
        const event: ActivityEvent = {
          id: `ev_${Date.now().toString(36)}`,
          kind: 'goal_completed',
          title: goalObj?.title || 'Meta diaria cumplida',
          appName: '',
          pointsDelta: gained,
          penaltyAmountEur: 0,
          durationMinutes: 0,
          dateKey: formatDateKey(),
        };
        next.events = [event, ...prev.events].slice(0, 40);
        next.dailyStats = updateTodayStat(next, 0, 0, gained);
        if (user) {
          syncProfileToCloud(user.uid, next).catch(() => setSyncStatus('error'));
          logEventToCloud(user.uid, event).catch(() => setSyncStatus('error'));
        }
      }
      return next;
    });
    if (gained > 0) {
      pulseCelebrate();
      showToast(`Meta completada · +${gained} pts.`);
    }
  };

  const handleStayDisciplined = () => {
    const bonus = 25;
    const targetName =
      unlockTarget?.kind === 'app' ? unlockTarget.app.name : unlockTarget?.label || 'Enfoque';
    const event: ActivityEvent = {
      id: `ev_${Date.now().toString(36)}`,
      kind: 'challenge_passed',
      title: `Mantuviste el bloqueo en ${targetName}`,
      appName: targetName.slice(0, 48),
      pointsDelta: bonus,
      penaltyAmountEur: 0,
      durationMinutes: 0,
      dateKey: formatDateKey(),
    };
    setState((prev) => {
      const next: CalmaState = {
        ...prev,
        points: prev.points + bonus,
        totalSavedEur: prev.totalSavedEur + prev.preferences.defaultPenaltyEur,
        events: [event, ...prev.events].slice(0, 40),
      };
      next.dailyStats = updateTodayStat(next, 1, 0, bonus);
      if (user) {
        syncProfileToCloud(user.uid, next).catch(() => setSyncStatus('error'));
        logEventToCloud(user.uid, event).catch(() => setSyncStatus('error'));
      }
      return next;
    });
    setUnlockTarget(null);
    pulseCelebrate();
    showToast(`Decisión sólida. +${bonus} pts y fianza conservada.`);
  };

  const handleUnlockByChallenge = (methodLabel: string) => {
    if (!unlockTarget) return;
    if (unlockTarget.kind === 'focus') {
      const event: ActivityEvent = {
        id: `ev_${Date.now().toString(36)}`,
        kind: 'challenge_passed',
        title: `Sesión finalizada tras ${methodLabel}`,
        appName: 'Global',
        pointsDelta: 0,
        penaltyAmountEur: 0,
        durationMinutes: 0,
        dateKey: formatDateKey(),
      };
      setState((prev) => ({
        ...prev,
        focusSession: null,
        events: [event, ...prev.events].slice(0, 40),
      }));
      setUnlockTarget(null);
      showToast('Sesión cerrada tras completar el reto.');
      return;
    }

    const targetId = unlockTarget.app.id;
    const targetName = unlockTarget.app.name;
    const event: ActivityEvent = {
      id: `ev_${Date.now().toString(36)}`,
      kind: 'challenge_passed',
      title: `Prórroga de 10 min (${methodLabel})`,
      appName: targetName,
      pointsDelta: 0,
      penaltyAmountEur: 0,
      durationMinutes: 10,
      dateKey: formatDateKey(),
    };
    setState((prev) => {
      const apps = prev.apps.map((app) => {
        if (app.id !== targetId) return app;
        const updated: MonitoredApp = {
          ...app,
          isLocked: false,
          graceMinutesGranted: app.graceMinutesGranted + 10,
        };
        if (user) syncAppToCloud(user.uid, updated).catch(() => setSyncStatus('error'));
        return updated;
      });
      const next: CalmaState = {
        ...prev,
        apps,
        events: [event, ...prev.events].slice(0, 40),
      };
      if (user) logEventToCloud(user.uid, event).catch(() => setSyncStatus('error'));
      return next;
    });
    setUnlockTarget(null);
    showToast(`${targetName} desbloqueada por 10 min adicionales.`);
  };

  const handleUnlockByPenalty = (amountEur: number) => {
    if (!unlockTarget) return;
    const targetName = unlockTarget.kind === 'app' ? unlockTarget.app.name : unlockTarget.label;
    const event: ActivityEvent = {
      id: `ev_${Date.now().toString(36)}`,
      kind: 'penalty_bypass',
      title: `Fianza simulada registrada en ${targetName}`,
      appName: targetName.slice(0, 48),
      pointsDelta: -20,
      penaltyAmountEur: amountEur,
      durationMinutes: 10,
      dateKey: formatDateKey(),
    };
    setState((prev) => {
      const apps =
        unlockTarget.kind === 'app'
          ? prev.apps.map((app) => {
              if (app.id !== unlockTarget.app.id) return app;
              const updated: MonitoredApp = {
                ...app,
                isLocked: false,
                graceMinutesGranted: app.graceMinutesGranted + 10,
              };
              if (user) syncAppToCloud(user.uid, updated).catch(() => setSyncStatus('error'));
              return updated;
            })
          : prev.apps;

      const next: CalmaState = {
        ...prev,
        apps,
        focusSession: unlockTarget.kind === 'focus' ? null : prev.focusSession,
        points: Math.max(0, prev.points - 20),
        events: [event, ...prev.events].slice(0, 40),
      };
      next.dailyStats = updateTodayStat(next, 0, 1, 0);
      if (user) {
        syncProfileToCloud(user.uid, next).catch(() => setSyncStatus('error'));
        logEventToCloud(user.uid, event).catch(() => setSyncStatus('error'));
      }
      return next;
    });
    setUnlockTarget(null);
    showToast(`Fianza registrada en tu informe semanal (-20 pts).`);
  };

  const handleClaimAchievement = (id: string, rewardPoints: number, title: string) => {
    const event: ActivityEvent = {
      id: `ev_${Date.now().toString(36)}`,
      kind: 'achievement_claimed',
      title: `Logro reclamado: ${title}`,
      appName: '',
      pointsDelta: rewardPoints,
      penaltyAmountEur: 0,
      durationMinutes: 0,
      dateKey: formatDateKey(),
    };
    setState((prev) => {
      if (prev.claimedAchievements.includes(id)) return prev;
      const next: CalmaState = {
        ...prev,
        points: prev.points + rewardPoints,
        claimedAchievements: [...prev.claimedAchievements, id],
        events: [event, ...prev.events].slice(0, 40),
      };
      if (user) {
        syncProfileToCloud(user.uid, next).catch(() => setSyncStatus('error'));
        logEventToCloud(user.uid, event).catch(() => setSyncStatus('error'));
      }
      return next;
    });
    pulseCelebrate();
    showToast(`Logro reclamado · +${rewardPoints} pts.`);
  };

  const handleRedeemReward = (reward: CustomReward) => {
    if (state.points < reward.costPoints) return;
    const event: ActivityEvent = {
      id: `ev_${Date.now().toString(36)}`,
      kind: 'reward_redeemed',
      title: `Canjeado: ${reward.title}`,
      appName: '',
      pointsDelta: -reward.costPoints,
      penaltyAmountEur: 0,
      durationMinutes: 0,
      dateKey: formatDateKey(),
    };
    setState((prev) => {
      const rewards = prev.rewards.map((r) => {
        if (r.id !== reward.id) return r;
        const updated = { ...r, redeemedCount: r.redeemedCount + 1 };
        if (user) syncRewardToCloud(user.uid, updated).catch(() => setSyncStatus('error'));
        return updated;
      });
      const next: CalmaState = {
        ...prev,
        rewards,
        points: prev.points - reward.costPoints,
        events: [event, ...prev.events].slice(0, 40),
      };
      if (user) {
        syncProfileToCloud(user.uid, next).catch(() => setSyncStatus('error'));
        logEventToCloud(user.uid, event).catch(() => setSyncStatus('error'));
      }
      return next;
    });
    pulseCelebrate();
    showToast(`Disfruta tu recompensa: ${reward.title}.`);
  };

  const handleAddReward = (title: string, note: string, costPoints: number) => {
    const reward: CustomReward = {
      id: `rw_${Date.now().toString(36)}`,
      title,
      note,
      costPoints,
      redeemedCount: 0,
    };
    setState((prev) => ({
      ...prev,
      rewards: [reward, ...prev.rewards],
    }));
    if (user) {
      syncRewardToCloud(user.uid, reward).catch(() => setSyncStatus('error'));
    }
    showToast(`Recompensa añadida: ${title}.`);
  };

  const handleDeleteReward = (rewardId: string) => {
    setState((prev) => ({
      ...prev,
      rewards: prev.rewards.filter((r) => r.id !== rewardId),
    }));
    if (user) {
      deleteRewardFromCloud(user.uid, rewardId).catch(() => setSyncStatus('error'));
    }
    showToast('Recompensa eliminada.');
  };

  const handleUpdatePreferences = (patch: Partial<UserPreferences>) => {
    setState((prev) => {
      const next: CalmaState = {
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      };
      if (user) {
        syncProfileToCloud(user.uid, next).catch(() => setSyncStatus('error'));
      }
      return next;
    });
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Cuenta conectada. Sincronización activa.');
    } catch {
      showToast('No se pudo iniciar sesión con Google.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showToast('Sesión cerrada. Sigues usando guardado local.');
    } catch {
      showToast('No se pudo cerrar sesión.');
    }
  };

  const handleResetDemo = () => {
    const fresh = createSeedState();
    setState(fresh);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('Datos restablecidos.');
  };

  const handleNavClick = (tab: TabId) => {
    triggerHaptic(state.preferences.hapticsEnabled, 8);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion={state.preferences.motionLevel === 'subtle' ? 'always' : 'user'}>
        <div className="relative min-h-dvh text-[#E8EEF7]">
          <AmbientCrystalBackdrop subtle={state.preferences.motionLevel === 'subtle'} />
          <CelebrationBurst active={celebrate} />

          {/* Clean 3-zone Desktop Top Bar / Compact Mobile Header */}
          <header className="no-print sticky top-0 z-40 border-b border-white/[0.06] bg-[#07090D]/72 backdrop-blur-2xl pt-safe">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:h-16">
              {/* Zone 1: Brand wordmark */}
              <button
                type="button"
                onClick={() => handleNavClick('hoy')}
                className="font-display text-lg font-semibold tracking-tight text-[#F3F7FD] whitespace-nowrap shrink-0"
              >
                Calma
              </button>

              {/* Zone 2: 5 Single-line navigation links */}
              <nav aria-label="Navegación principal" className="hidden items-center gap-6 md:flex">
                {NAV_ITEMS.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                        active ? 'text-[#F3F7FD]' : 'text-[#95A3B8] hover:text-[#DCE6F5]'
                      }`}
                    >
                      {item.label}
                      {active && (
                        <motion.span
                          layoutId="desktopNavUnderline"
                          transition={{ duration: 0.24, ease: CALMA_EASE }}
                          className="absolute right-0 bottom-0 left-0 h-[1.5px] rounded-full bg-[#E8EEF7]"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Zone 3: 1 primary action */}
              <div className="flex items-center shrink-0">
                <CrystalButton
                  variant={state.focusSession?.active ? 'danger' : 'primary'}
                  size="sm"
                  onClick={() =>
                    state.focusSession?.active
                      ? handleRequestStopFocus()
                      : handleStartFocus(30, 'Enfoque 30 m')
                  }
                  haptics={state.preferences.hapticsEnabled}
                >
                  {state.focusSession?.active ? 'Bloqueo activo' : 'Iniciar enfoque'}
                </CrystalButton>
              </div>
            </div>
          </header>

          {/* Main View Canvas */}
          <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:pb-14">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -8, filter: 'blur(3px)' }}
                transition={{ duration: 0.24, ease: CALMA_EASE }}
              >
                {activeTab === 'hoy' && (
                  <TodayView
                    state={state}
                    activeSessionSecondsLeft={activeSessionSecondsLeft}
                    onStartFocus={handleStartFocus}
                    onStopFocus={handleRequestStopFocus}
                    onLogMinutes={handleLogMinutes}
                    onRequestUnlock={(app) => setUnlockTarget({ kind: 'app', app })}
                    onToggleManualLock={handleToggleManualLock}
                    onToggleGoal={handleToggleGoal}
                    onNavigate={handleNavClick}
                  />
                )}
                {activeTab === 'limites' && (
                  <LimitsView
                    apps={state.apps}
                    defaultPenaltyEur={state.preferences.defaultPenaltyEur}
                    hapticsEnabled={state.preferences.hapticsEnabled}
                    onSaveApp={handleSaveApp}
                    onDeleteApp={handleDeleteApp}
                    onRequestUnlock={(app) => setUnlockTarget({ kind: 'app', app })}
                    onToggleManualLock={handleToggleManualLock}
                  />
                )}
                {activeTab === 'recompensas' && (
                  <RewardsView
                    state={state}
                    onClaimAchievement={handleClaimAchievement}
                    onRedeemReward={handleRedeemReward}
                    onAddReward={handleAddReward}
                    onDeleteReward={handleDeleteReward}
                  />
                )}
                {activeTab === 'informe' && <WeeklyReportView state={state} />}
                {activeTab === 'ajustes' && (
                  <SettingsView
                    preferences={state.preferences}
                    user={user}
                    syncStatus={syncStatus}
                    onUpdatePreferences={handleUpdatePreferences}
                    onSignIn={handleSignIn}
                    onSignOut={handleSignOut}
                    onResetDemo={handleResetDemo}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          {/* Compact Thumb-Zone Bottom Tab Bar on Mobile */}
          <nav
            aria-label="Navegación móvil"
            className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-white/[0.08] bg-[#07090D]/86 backdrop-blur-2xl pb-safe md:hidden"
          >
            <div className="grid h-16 grid-cols-5 items-center px-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                      active ? 'text-[#F3F7FD]' : 'text-[#7E8C9F]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mobileNavIndicator"
                        transition={{ duration: 0.24, ease: CALMA_EASE }}
                        className="absolute top-0 h-[2px] w-8 rounded-full bg-[#E8EEF7]"
                      />
                    )}
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.1 : 1.7} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Offline Notice */}
          <AnimatePresence>
            {!isOnline && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                className="fixed bottom-20 left-4 z-50 rounded-xl border border-[#D4A359]/35 bg-[#12100A]/90 px-3.5 py-2 text-xs text-[#F0C885] backdrop-blur-xl md:bottom-6"
              >
                Sin conexión · Datos guardados localmente
              </motion.div>
            )}
          </AnimatePresence>

          {/* Feedback Toast */}
          <AnimatePresence>
            {toast && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                transition={{ duration: 0.22, ease: CALMA_EASE }}
                className="crystal-surface-elevated fixed bottom-20 left-1/2 z-[110] -translate-x-1/2 rounded-2xl px-4 py-2.5 text-xs font-medium text-[#F3F7FD] whitespace-nowrap md:bottom-6"
              >
                {toast}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Unlock Challenge / Friction Gate Modal */}
          <UnlockGateModal
            target={unlockTarget}
            difficulty={state.preferences.defaultChallengeDifficulty}
            hapticsEnabled={state.preferences.hapticsEnabled}
            onClose={() => setUnlockTarget(null)}
            onStayDisciplined={handleStayDisciplined}
            onUnlockByChallenge={handleUnlockByChallenge}
            onUnlockByPenalty={handleUnlockByPenalty}
          />
        </div>
      </MotionConfig>
    </ErrorBoundary>
  );
}
