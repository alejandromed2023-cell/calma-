import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Lock, Plus, Shield, Timer, Unlock } from 'lucide-react';
import type { CalmaState, MonitoredApp, TabId } from '../types';
import {
  calculateTodayTotals,
  formatCurrencyEur,
  formatMinutes,
  getAppUsageRatio,
  getEffectiveLimit,
  shouldAppBeLocked,
} from '../utils/calmaEngine';
import { AppGlyph } from './AppGlyph';
import { AnimatedNumber, CALMA_EASE, CrystalButton, CrystalCard } from './CrystalUI';
import { FocusRing } from './FocusRing';
import { PWAInstallButton } from './PWAInstallButton';
import { WeekRhythmStrip } from './WeekRhythmStrip';

interface TodayViewProps {
  state: CalmaState;
  activeSessionSecondsLeft: number | null;
  onStartFocus: (minutes: number, label: string) => void;
  onStopFocus: () => void;
  onLogMinutes: (appId: string, minutes: number) => void;
  onRequestUnlock: (app: MonitoredApp) => void;
  onToggleManualLock: (appId: string) => void;
  onToggleGoal: (goalId: string) => void;
  onNavigate: (tab: TabId) => void;
}

export function TodayView({
  state,
  activeSessionSecondsLeft,
  onStartFocus,
  onStopFocus,
  onLogMinutes,
  onRequestUnlock,
  onToggleManualLock,
  onToggleGoal,
  onNavigate,
}: TodayViewProps) {
  const [duration, setDuration] = useState(25);
  const totals = calculateTodayTotals(state.apps, state.preferences.globalDailyGoalMinutes);
  const completedGoals = state.goals.filter((g) => g.completed).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <CrystalCard elevated className="calma-hero relative overflow-hidden p-4 sm:p-8 lg:col-span-7">
          <div className="relative z-10 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold tracking-widest text-teal-200">HOY · REGISTRO MANUAL</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
                  {activeSessionSecondsLeft === null ? 'Tu tiempo, a tu ritmo' : 'Una cosa a la vez'}
                </h1>
                <p className="mt-2 text-sm text-slate-300">
                  {formatMinutes(totals.totalUsed)} registrados de {formatMinutes(totals.effectiveBudget)} hoy.
                </p>
              </div>
              <div className="shrink-0">
                <PWAInstallButton compact />
              </div>
            </div>

            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
              <FocusRing
                usedMinutes={totals.totalUsed}
                budgetMinutes={totals.effectiveBudget}
                activeSessionSecondsLeft={activeSessionSecondsLeft}
                durationMinutes={state.focusSession?.durationMinutes}
                activeSessionLabel={state.focusSession?.label}
              />

              <div className="flex w-full flex-col gap-3 sm:max-w-[230px]">
                <p className="text-xs font-medium text-[#A3B1C5]">
                  {activeSessionSecondsLeft !== null ? 'Sesión en curso' : 'Duración en minutos'}
                </p>
                {activeSessionSecondsLeft !== null ? (
                  <div className="space-y-3">
                    <p className="text-xs leading-relaxed text-[#8E9CB2]">
                      Fin previsto a las {new Date(state.focusSession!.endsAtMs).toLocaleTimeString('es-ES', {hour:'2-digit', minute:'2-digit'})}.
                    </p>
                    <CrystalButton
                      variant="danger"
                      size="md"
                      className="w-full"
                      onClick={onStopFocus}
                    >
                      <Unlock className="h-4 w-4" />
                      <span>Solicitar salida</span>
                    </CrystalButton>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-4 gap-1">
                      {[15,25,45,90].map(value => (
                        <button key={value} aria-pressed={duration === value} aria-label={value + ' minutos'}
                          onClick={() => setDuration(value)}
                          className="min-h-11 rounded-full bg-white/10 font-medium aria-pressed:bg-teal-200 aria-pressed:text-slate-950">
                          {value}
                        </button>
                      ))}
                    </div>
                    <input type="range" min="15" max="180" step="5" aria-label="Minutos de enfoque"
                      className="w-full accent-teal-200" value={duration} onChange={e => setDuration(Number(e.target.value))} />
                    <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-teal-200 font-semibold text-slate-950 transition-transform active:scale-95"
                      onClick={() => onStartFocus(duration, 'Enfoque · ' + duration + ' min')}>
                      <Timer size={18}/> Empezar · {duration} min
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-300">El temporizador web no bloquea otras apps. Para bloquearlas en iPhone necesitas la app nativa de Calma.</p>
        </CrystalCard>

        <CrystalCard delay={0.08} className="flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F1F5FA]">Metas de hoy</h2>
              <span className="font-mono text-xs text-[#95A3B8] tabular-nums">
                {completedGoals}/{state.goals.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#8E9CB2]">
              Completa tus compromisos para sumar puntos de recompensa.
            </p>

            <div className="mt-5 divide-y divide-white/[0.06]">
              {state.goals.map((goal) => (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => onToggleGoal(goal.id)}
                  className="group flex min-h-[58px] w-full items-center gap-3.5 py-3 text-left transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94B4D4]/60 rounded-lg"
                >
                  <motion.span
                    animate={{
                      scale: goal.completed ? [1, 1.18, 1] : 1,
                      backgroundColor: goal.completed ? '#5FC49D' : 'rgba(255,255,255,0.04)',
                    }}
                    transition={{ duration: 0.28, ease: CALMA_EASE }}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                      goal.completed
                        ? 'border-[#5FC49D] text-[#07090D]'
                        : 'border-white/20 text-transparent group-hover:border-white/40'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                  </motion.span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-medium transition-colors ${
                        goal.completed ? 'text-[#8E9CB2] line-through' : 'text-[#E8EEF7]'
                      }`}
                    >
                      {goal.title}
                    </p>
                    <p className="truncate text-xs text-[#7E8C9F]">{goal.detail}</p>
                  </div>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      goal.completed ? 'text-[#5FC49D]' : 'text-[#95A3B8]'
                    }`}
                  >
                    +{goal.points}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/[0.07] pt-4 text-xs">
            <span className="text-[#8E9CB2]">Saldo disponible</span>
            <button
              type="button"
              onClick={() => onNavigate('recompensas')}
              className="font-mono text-sm font-medium text-[#E8EEF7] transition-colors hover:text-[#94B4D4] tabular-nums"
            >
              <AnimatedNumber value={state.points} suffix=" pts" />
            </button>
          </div>
        </CrystalCard>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <CrystalCard delay={0.1} className="p-5">
          <p className="text-xs text-[#8E9CB2]">Tiempo recuperado</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#F1F5FA] tabular-nums">
            <AnimatedNumber value={totals.reclaimed} suffix=" min" />
          </p>
          <p className="mt-1 text-xs text-[#5FC49D]">Hoy frente a tu base</p>
        </CrystalCard>

        <CrystalCard delay={0.14} className="p-5">
          <p className="text-xs text-[#8E9CB2]">Racha disciplinada</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#F1F5FA] tabular-nums">
            <AnimatedNumber value={state.streakDays} suffix=" días" />
          </p>
          <p className="mt-1 text-xs text-[#8E9CB2]">Meta bajo {state.preferences.globalDailyGoalMinutes} min</p>
        </CrystalCard>

        <CrystalCard delay={0.18} className="p-5">
          <p className="text-xs text-[#8E9CB2]">Intentos frenados</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#F1F5FA] tabular-nums">
            <AnimatedNumber value={totals.blockedAttempts} />
          </p>
          <p className="mt-1 text-xs text-[#8E9CB2]">Fricción aplicada hoy</p>
        </CrystalCard>

        <CrystalCard delay={0.22} className="p-5">
          <p className="text-xs text-[#8E9CB2]">Fianza ahorrada</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#F1F5FA] tabular-nums">
            {formatCurrencyEur(state.totalSavedEur)}
          </p>
          <p className="mt-1 text-xs text-[#8E9CB2]">Evitando saltos rápidos</p>
        </CrystalCard>
      </div>

      <WeekRhythmStrip
        dailyStats={state.dailyStats}
        globalLimitMinutes={state.preferences.globalDailyGoalMinutes}
      />

      <CrystalCard delay={0.24} className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F1F5FA]">Apps protegidas hoy</h2>
            <p className="mt-0.5 text-xs text-[#8E9CB2]">
              Registra minutos para probar el bloqueo automático o abre el reto de desbloqueo.
            </p>
          </div>
          <CrystalButton variant="crystal" size="sm" onClick={() => onNavigate('limites')}>
            <Plus className="h-3.5 w-3.5" />
            <span>Gestionar límites</span>
          </CrystalButton>
        </div>

        {state.apps.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-[#A7B4C7]">Aún no has añadido aplicaciones.</p>
            <CrystalButton variant="primary" size="md" className="mt-4" onClick={() => onNavigate('limites')}>
              Añadir primera app
            </CrystalButton>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {state.apps.map((app, index) => {
              const limit = getEffectiveLimit(app);
              const ratio = getAppUsageRatio(app);
              const locked = shouldAppBeLocked(app);
              const strictLabel =
                app.strictness === 'boveda'
                  ? 'Bóveda'
                  : app.strictness === 'estricto'
                    ? 'Estricto'
                    : 'Flexible';

              return (
                <motion.div
                  key={app.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.04 * index, ease: CALMA_EASE }}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <AppGlyph iconKey={app.iconKey} locked={locked} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="truncate text-sm font-medium text-[#F1F5FA]">{app.name}</span>
                        <span className="text-xs text-[#7E8C9F]">·</span>
                        <span className={`text-xs ${locked ? 'text-[#F0C885]' : 'text-[#8E9CB2]'}`}>
                          {locked ? 'Bloqueada' : strictLabel}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center gap-3">
                        <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: ratio }}
                            transition={{ duration: 0.55, ease: CALMA_EASE }}
                            style={{ transformOrigin: 'left' }}
                            className={`h-full w-full rounded-full ${
                              locked ? 'bg-[#D4A359]' : ratio >= 0.75 ? 'bg-[#C8B088]' : 'bg-[#94B4D4]'
                            }`}
                          />
                        </div>
                        <span className="w-20 shrink-0 text-right font-mono text-xs text-[#B6C2D4] tabular-nums">
                          {app.usedMinutesToday}/{limit} m
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 shrink-0 sm:w-[260px]">
                    {locked ? (
                      <CrystalButton
                        variant="danger"
                        size="sm"
                        onClick={() => onRequestUnlock(app)}
                        ariaLabel={`Desbloquear ${app.name}`}
                        haptics={state.preferences.hapticsEnabled}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Desbloquear</span>
                      </CrystalButton>
                    ) : (
                      <>
                        {app.usedMinutesToday >= 5 && (
                          <CrystalButton
                            variant="ghost"
                            size="sm"
                            onClick={() => onLogMinutes(app.id, -5)}
                            ariaLabel={`Restar 5 minutos en ${app.name}`}
                            haptics={state.preferences.hapticsEnabled}
                          >
                            <span>-5 m</span>
                          </CrystalButton>
                        )}
                        <CrystalButton
                          variant="crystal"
                          size="sm"
                          onClick={() => onLogMinutes(app.id, 10)}
                          ariaLabel={`Registrar 10 minutos en ${app.name}`}
                          haptics={state.preferences.hapticsEnabled}
                        >
                          <span>+10 min</span>
                        </CrystalButton>
                        <CrystalButton
                          variant="ghost"
                          size="sm"
                          onClick={() => onToggleManualLock(app.id)}
                          ariaLabel={`Bloquear ${app.name} ahora`}
                          haptics={state.preferences.hapticsEnabled}
                        >
                          <Shield className="h-3.5 w-3.5" />
                          <span>Bloquear</span>
                        </CrystalButton>
                      </>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </CrystalCard>
    </div>
  );
}
