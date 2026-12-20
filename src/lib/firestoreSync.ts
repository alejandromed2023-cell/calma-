import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  ActivityEvent,
  CalmaState,
  CustomReward,
  DailyStat,
  MonitoredApp,
  UserPreferences,
} from '../types';

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

const sanitizeId = (raw: string) =>
  raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item_1';

function buildProfilePayload(uid: string, state: CalmaState, includeCreatedAt: boolean) {
  const base = {
    ownerId: uid,
    displayName: (state.preferences.displayName || 'Usuario').slice(0, 80),
    globalDailyGoalMinutes: clamp(state.preferences.globalDailyGoalMinutes, 15, 720),
    hourlyValueEur: clamp(state.preferences.hourlyValueEur, 1, 1000),
    defaultPenaltyEur: clamp(state.preferences.defaultPenaltyEur, 1, 500),
    defaultChallengeDifficulty: state.preferences.defaultChallengeDifficulty,
    points: clamp(Math.round(state.points), 0, 10000000),
    streakDays: clamp(Math.round(state.streakDays), 0, 36500),
    totalReclaimedMinutes: clamp(Math.round(state.totalReclaimedMinutes), 0, 10000000),
    totalSavedEur: clamp(Number(state.totalSavedEur.toFixed(2)), 0, 10000000),
    hapticsEnabled: Boolean(state.preferences.hapticsEnabled),
    remindersEnabled: Boolean(state.preferences.remindersEnabled),
    motionLevel: state.preferences.motionLevel,
    updatedAt: serverTimestamp(),
  };
  return includeCreatedAt ? { ...base, createdAt: serverTimestamp() } : base;
}

export async function loadCloudWorkspace(uid: string): Promise<Partial<CalmaState> | null> {
  const userPath = `users/${uid}`;
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (!profileSnap.exists()) {
      return null;
    }
    const profile = profileSnap.data();

    const [appsSnap, statsSnap, rewardsSnap, eventsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', uid, 'apps'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'users', uid, 'dailyStats'), where('ownerId', '==', uid), limit(35))),
      getDocs(query(collection(db, 'users', uid, 'rewards'), where('ownerId', '==', uid), limit(40))),
      getDocs(query(collection(db, 'users', uid, 'events'), where('ownerId', '==', uid), limit(40))),
    ]);

    const apps: MonitoredApp[] = appsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name),
        category: data.category,
        iconKey: String(data.iconKey),
        dailyLimitMinutes: Number(data.dailyLimitMinutes),
        usedMinutesToday: Number(data.usedMinutesToday),
        baselineMinutes: Number(data.baselineMinutes),
        strictness: data.strictness,
        unlockMethod: data.unlockMethod,
        scheduleEnabled: Boolean(data.scheduleEnabled),
        scheduleStart: String(data.scheduleStart),
        scheduleEnd: String(data.scheduleEnd),
        penaltyAmountEur: Number(data.penaltyAmountEur),
        isLocked: Boolean(data.isLocked),
        graceMinutesGranted: Number(data.graceMinutesGranted),
        blockedAttemptsToday: Number(data.blockedAttemptsToday),
      };
    });

    const dailyStats: DailyStat[] = statsSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          dateKey: String(data.dateKey),
          totalUsedMinutes: Number(data.totalUsedMinutes),
          totalLimitMinutes: Number(data.totalLimitMinutes),
          reclaimedMinutes: Number(data.reclaimedMinutes),
          blockedAttempts: Number(data.blockedAttempts),
          bypassedCount: Number(data.bypassedCount),
          xpEarned: Number(data.xpEarned),
          goalMet: Boolean(data.goalMet),
        };
      })
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

    const rewards: CustomReward[] = rewardsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title),
        note: String(data.note ?? ''),
        costPoints: Number(data.costPoints),
        redeemedCount: Number(data.redeemedCount ?? 0),
      };
    });

    const events: ActivityEvent[] = eventsSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          kind: data.kind,
          title: String(data.title),
          appName: String(data.appName ?? ''),
          pointsDelta: Number(data.pointsDelta ?? 0),
          penaltyAmountEur: Number(data.penaltyAmountEur ?? 0),
          durationMinutes: Number(data.durationMinutes ?? 0),
          dateKey: String(data.dateKey),
        };
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

    const preferences: UserPreferences = {
      displayName: String(profile.displayName || 'Usuario'),
      globalDailyGoalMinutes: Number(profile.globalDailyGoalMinutes || 120),
      hourlyValueEur: Number(profile.hourlyValueEur || 18),
      defaultPenaltyEur: Number(profile.defaultPenaltyEur || 5),
      defaultChallengeDifficulty: profile.defaultChallengeDifficulty || 'alta',
      hapticsEnabled: Boolean(profile.hapticsEnabled ?? true),
      remindersEnabled: Boolean(profile.remindersEnabled ?? true),
      motionLevel: profile.motionLevel === 'subtle' ? 'subtle' : 'full',
    };

    return {
      preferences,
      points: Number(profile.points ?? 0),
      streakDays: Number(profile.streakDays ?? 0),
      totalReclaimedMinutes: Number(profile.totalReclaimedMinutes ?? 0),
      totalSavedEur: Number(profile.totalSavedEur ?? 0),
      apps: apps.length > 0 ? apps : undefined,
      dailyStats: dailyStats.length > 0 ? dailyStats : undefined,
      rewards: rewards.length > 0 ? rewards : undefined,
      events: events.length > 0 ? events : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function syncProfileToCloud(uid: string, state: CalmaState): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, buildProfilePayload(uid, state, true));
    } else {
      await updateDoc(ref, buildProfilePayload(uid, state, false));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAppToCloud(uid: string, app: MonitoredApp): Promise<void> {
  const safeId = sanitizeId(app.id);
  const path = `users/${uid}/apps/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'apps', safeId);
    const snap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      name: app.name.slice(0, 48),
      category: app.category,
      iconKey: sanitizeId(app.iconKey).slice(0, 32),
      dailyLimitMinutes: clamp(Math.round(app.dailyLimitMinutes), 5, 720),
      usedMinutesToday: clamp(Math.round(app.usedMinutesToday), 0, 1440),
      baselineMinutes: clamp(Math.round(app.baselineMinutes), 5, 720),
      strictness: app.strictness,
      unlockMethod: app.unlockMethod,
      scheduleEnabled: Boolean(app.scheduleEnabled),
      scheduleStart: /^\d{2}:\d{2}$/.test(app.scheduleStart) ? app.scheduleStart : '22:00',
      scheduleEnd: /^\d{2}:\d{2}$/.test(app.scheduleEnd) ? app.scheduleEnd : '07:00',
      penaltyAmountEur: clamp(Number(app.penaltyAmountEur.toFixed(2)), 1, 500),
      isLocked: Boolean(app.isLocked),
      graceMinutesGranted: clamp(Math.round(app.graceMinutesGranted), 0, 240),
      blockedAttemptsToday: clamp(Math.round(app.blockedAttemptsToday), 0, 1000),
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAppFromCloud(uid: string, appId: string): Promise<void> {
  const safeId = sanitizeId(appId);
  const path = `users/${uid}/apps/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'apps', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncDailyStatToCloud(uid: string, stat: DailyStat): Promise<void> {
  const safeDate = stat.dateKey;
  const path = `users/${uid}/dailyStats/${safeDate}`;
  try {
    const ref = doc(db, 'users', uid, 'dailyStats', safeDate);
    await setDoc(ref, {
      ownerId: uid,
      dateKey: safeDate,
      totalUsedMinutes: clamp(Math.round(stat.totalUsedMinutes), 0, 1440),
      totalLimitMinutes: clamp(Math.round(stat.totalLimitMinutes), 5, 1440),
      reclaimedMinutes: clamp(Math.round(stat.reclaimedMinutes), 0, 1440),
      blockedAttempts: clamp(Math.round(stat.blockedAttempts), 0, 1000),
      bypassedCount: clamp(Math.round(stat.bypassedCount), 0, 1000),
      xpEarned: clamp(Math.round(stat.xpEarned), 0, 100000),
      goalMet: Boolean(stat.goalMet),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncRewardToCloud(uid: string, reward: CustomReward): Promise<void> {
  const safeId = sanitizeId(reward.id);
  const path = `users/${uid}/rewards/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'rewards', safeId);
    const snap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      title: reward.title.slice(0, 80),
      note: (reward.note || '').slice(0, 160),
      costPoints: clamp(Math.round(reward.costPoints), 10, 100000),
      redeemedCount: clamp(Math.round(reward.redeemedCount), 0, 10000),
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRewardFromCloud(uid: string, rewardId: string): Promise<void> {
  const safeId = sanitizeId(rewardId);
  const path = `users/${uid}/rewards/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'rewards', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logEventToCloud(uid: string, event: ActivityEvent): Promise<void> {
  const safeId = sanitizeId(event.id);
  const path = `users/${uid}/events/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'events', safeId), {
      ownerId: uid,
      kind: event.kind,
      title: event.title.slice(0, 120),
      appName: (event.appName || '').slice(0, 48),
      pointsDelta: clamp(Math.round(event.pointsDelta), -100000, 100000),
      penaltyAmountEur: clamp(Number(event.penaltyAmountEur.toFixed(2)), 0, 500),
      durationMinutes: clamp(Math.round(event.durationMinutes), 0, 1440),
      dateKey: event.dateKey,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function pushInitialWorkspaceToCloud(uid: string, state: CalmaState): Promise<void> {
  await syncProfileToCloud(uid, state);
  await Promise.all([
    ...state.apps.slice(0, 20).map((app) => syncAppToCloud(uid, app)),
    ...state.dailyStats.slice(-28).map((stat) => syncDailyStatToCloud(uid, stat)),
    ...state.rewards.slice(0, 15).map((reward) => syncRewardToCloud(uid, reward)),
  ]);
}
