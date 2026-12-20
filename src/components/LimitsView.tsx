import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Lock, Pencil, Plus, Shield, Trash2, X } from 'lucide-react';
import type { AppCategory, MonitoredApp, StrictnessLevel, UnlockMethod } from '../types';
import { formatCurrencyEur, getEffectiveLimit, shouldAppBeLocked } from '../utils/calmaEngine';
import { APP_ICON_OPTIONS, AppGlyph } from './AppGlyph';
import { CALMA_EASE, CrystalButton, CrystalCard } from './CrystalUI';

interface LimitsViewProps {
  apps: MonitoredApp[];
  defaultPenaltyEur: number;
  hapticsEnabled: boolean;
  onSaveApp: (app: MonitoredApp) => void;
  onDeleteApp: (appId: string) => void;
  onRequestUnlock: (app: MonitoredApp) => void;
  onToggleManualLock: (appId: string) => void;
}

const CATEGORY_LABELS: Record<AppCategory, string> = {
  social: 'Social',
  video: 'Video corto',
  noticias: 'Noticias / Foros',
  juegos: 'Juegos',
  otro: 'Otro',
};

const STRICTNESS_LABELS: Record<StrictnessLevel, string> = {
  flexible: 'Flexible',
  estricto: 'Estricto',
  boveda: 'Bóveda',
};

const UNLOCK_LABELS: Record<UnlockMethod, string> = {
  reto: 'Solo reto difícil',
  reto_o_fianza: 'Reto o fianza',
  bloqueo_total: 'Bloqueo total hasta mañana',
};

function createEmptyApp(defaultPenaltyEur: number): MonitoredApp {
  return {
    id: `app_${Date.now().toString(36)}`,
    name: '',
    category: 'social',
    iconKey: 'instagram',
    dailyLimitMinutes: 25,
    usedMinutesToday: 0,
    baselineMinutes: 50,
    strictness: 'estricto',
    unlockMethod: 'reto_o_fianza',
    scheduleEnabled: true,
    scheduleStart: '22:00',
    scheduleEnd: '08:00',
    penaltyAmountEur: defaultPenaltyEur,
    isLocked: false,
    graceMinutesGranted: 0,
    blockedAttemptsToday: 0,
  };
}

export function LimitsView({
  apps,
  defaultPenaltyEur,
  hapticsEnabled,
  onSaveApp,
  onDeleteApp,
  onRequestUnlock,
  onToggleManualLock,
}: LimitsViewProps) {
  const [filter, setFilter] = useState<'all' | 'locked' | 'strict'>('all');
  const [editing, setEditing] = useState<MonitoredApp | null>(null);
  const [formError, setFormError] = useState('');

  const filtered = apps.filter((app) => {
    if (filter === 'locked') return shouldAppBeLocked(app);
    if (filter === 'strict') return app.strictness !== 'flexible';
    return true;
  });

  const handleOpenNew = () => {
    setFormError('');
    setEditing(createEmptyApp(defaultPenaltyEur));
  };

  const handleOpenEdit = (app: MonitoredApp) => {
    setFormError('');
    setEditing({ ...app });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const trimmed = editing.name.trim();
    if (trimmed.length < 2) {
      setFormError('Introduce un nombre de aplicación válido (mínimo 2 caracteres).');
      return;
    }
    onSaveApp({
      ...editing,
      name: trimmed.slice(0, 48),
      dailyLimitMinutes: Math.max(5, Math.min(720, Math.round(editing.dailyLimitMinutes))),
      baselineMinutes: Math.max(5, Math.min(720, Math.round(editing.baselineMinutes))),
      penaltyAmountEur: Math.max(1, Math.min(500, Number(editing.penaltyAmountEur))),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F7FD] sm:text-3xl">
            Límites y bloqueo
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#9CA9BC]">
            Personaliza el tiempo máximo diario, horarios de silencio y la dificultad para deshacer un bloqueo.
          </p>
        </div>

        <CrystalButton variant="primary" size="md" onClick={handleOpenNew} haptics={hapticsEnabled}>
          <Plus className="h-4 w-4" />
          <span>Añadir app</span>
        </CrystalButton>
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 w-fit">
        {(
          [
            { id: 'all', label: `Todas (${apps.length})` },
            { id: 'locked', label: `Bloqueadas (${apps.filter(shouldAppBeLocked).length})` },
            { id: 'strict', label: 'Alta fricción' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`relative min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active ? 'text-[#07090D]' : 'text-[#A3B0C4] hover:text-[#F1F5FA]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="limitsFilterPill"
                  transition={{ duration: 0.24, ease: CALMA_EASE }}
                  className="absolute inset-0 rounded-lg bg-[#E8EEF7]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <CrystalCard className="p-10 text-center">
          <p className="text-sm text-[#A7B4C7]">No hay aplicaciones en este filtro.</p>
          <CrystalButton variant="crystal" size="sm" className="mt-4" onClick={() => setFilter('all')}>
            Mostrar todas
          </CrystalButton>
        </CrystalCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((app, index) => {
            const locked = shouldAppBeLocked(app);
            const effLimit = getEffectiveLimit(app);
            return (
              <CrystalCard key={app.id} delay={0.04 * index} className="flex h-full flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AppGlyph iconKey={app.iconKey} locked={locked} />
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold text-[#F1F5FA]">{app.name}</h2>
                        <p className="text-xs text-[#8E9CB2]">
                          {CATEGORY_LABELS[app.category]} · {STRICTNESS_LABELS[app.strictness]}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-xs tabular-nums ${
                        locked ? 'text-[#F0C885]' : 'text-[#95A3B8]'
                      }`}
                    >
                      {locked ? 'Bloqueada' : `${effLimit} min/día`}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-4 text-xs">
                    <div>
                      <span className="text-[#7E8C9F]">Método de salida</span>
                      <p className="mt-0.5 text-[#DCE6F5]">{UNLOCK_LABELS[app.unlockMethod]}</p>
                    </div>
                    <div>
                      <span className="text-[#7E8C9F]">Fianza opcional</span>
                      <p className="mt-0.5 font-mono text-[#DCE6F5] tabular-nums">
                        {app.unlockMethod === 'reto_o_fianza' ? formatCurrencyEur(app.penaltyAmountEur) : 'No activa'}
                      </p>
                    </div>
                    <div className="col-span-2 flex items-center gap-2 text-[#9CA9BC]">
                      <Clock className="h-3.5 w-3.5 text-[#7E8C9F]" />
                      <span>
                        {app.scheduleEnabled
                          ? `Horario protegido: ${app.scheduleStart} – ${app.scheduleEnd}`
                          : 'Sin franja nocturna activa'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
                  <div className="flex items-center gap-1">
                    <CrystalButton
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenEdit(app)}
                      ariaLabel={`Editar ${app.name}`}
                      haptics={hapticsEnabled}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </CrystalButton>
                    <CrystalButton
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteApp(app.id)}
                      ariaLabel={`Eliminar ${app.name}`}
                      haptics={hapticsEnabled}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Quitar</span>
                    </CrystalButton>
                  </div>

                  {locked ? (
                    <CrystalButton
                      variant="danger"
                      size="sm"
                      onClick={() => onRequestUnlock(app)}
                      haptics={hapticsEnabled}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Abrir reto</span>
                    </CrystalButton>
                  ) : (
                    <CrystalButton
                      variant="crystal"
                      size="sm"
                      onClick={() => onToggleManualLock(app.id)}
                      haptics={hapticsEnabled}
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>Bloquear ahora</span>
                    </CrystalButton>
                  )}
                </div>
              </CrystalCard>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
            onClick={() => setEditing(null)}
          >
            <motion.form
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-app-title"
              onSubmit={handleSubmit}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.28, ease: CALMA_EASE }}
              className="crystal-surface-elevated max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-6 sm:rounded-3xl"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
              <div className="flex items-center justify-between gap-4">
                <h2 id="edit-app-title" className="text-lg font-semibold text-[#F1F5FA]">
                  {apps.some((a) => a.id === editing.id) ? `Editar ${editing.name}` : 'Nueva aplicación'}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  aria-label="Cerrar editor"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#95A3B8] hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 space-y-5 text-sm">
                <div>
                  <label htmlFor="app-name-input" className="block text-xs font-medium text-[#A3B0C4]">
                    Nombre de la aplicación
                  </label>
                  <input
                    id="app-name-input"
                    type="text"
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    placeholder="Ej. Threads, Snapchat, Reels..."
                    className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2.5 text-sm text-[#F1F5FA] placeholder-[#6B798E] focus:border-[#94B4D4] focus:outline-none"
                    maxLength={48}
                    required
                  />
                  {formError && <p className="mt-1.5 text-xs text-[#F0C885]">{formError}</p>}
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#A3B0C4]">Símbolo</span>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {APP_ICON_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setEditing({ ...editing, iconKey: opt.key })}
                        className={`flex min-h-[42px] items-center justify-center rounded-xl border text-xs transition-colors ${
                          editing.iconKey === opt.key
                            ? 'border-[#E8EEF7] bg-[#E8EEF7]/12 text-[#F3F7FD]'
                            : 'border-white/[0.08] bg-white/[0.02] text-[#8E9CB2] hover:border-white/20'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="app-category" className="block text-xs font-medium text-[#A3B0C4]">
                      Categoría
                    </label>
                    <select
                      id="app-category"
                      value={editing.category}
                      onChange={(e) => setEditing({ ...editing, category: e.target.value as AppCategory })}
                      className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-[#0D1118] px-3 py-2.5 text-sm text-[#F1F5FA] focus:border-[#94B4D4] focus:outline-none"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="app-strictness" className="block text-xs font-medium text-[#A3B0C4]">
                      Nivel de rigor
                    </label>
                    <select
                      id="app-strictness"
                      value={editing.strictness}
                      onChange={(e) => setEditing({ ...editing, strictness: e.target.value as StrictnessLevel })}
                      className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-[#0D1118] px-3 py-2.5 text-sm text-[#F1F5FA] focus:border-[#94B4D4] focus:outline-none"
                    >
                      {Object.entries(STRICTNESS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="app-limit-range" className="text-xs font-medium text-[#A3B0C4]">
                      Límite diario
                    </label>
                    <span className="font-mono text-xs text-[#F1F5FA] tabular-nums">
                      {editing.dailyLimitMinutes} min
                    </span>
                  </div>
                  <input
                    id="app-limit-range"
                    type="range"
                    min={5}
                    max={180}
                    step={5}
                    value={editing.dailyLimitMinutes}
                    onChange={(e) => setEditing({ ...editing, dailyLimitMinutes: Number(e.target.value) })}
                    className="crystal-range mt-2.5 w-full"
                  />
                </div>

                <div>
                  <label htmlFor="app-unlock-method" className="block text-xs font-medium text-[#A3B0C4]">
                    Condición para deshacer el bloqueo
                  </label>
                  <select
                    id="app-unlock-method"
                    value={editing.unlockMethod}
                    onChange={(e) => setEditing({ ...editing, unlockMethod: e.target.value as UnlockMethod })}
                    className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-[#0D1118] px-3 py-2.5 text-sm text-[#F1F5FA] focus:border-[#94B4D4] focus:outline-none"
                  >
                    {Object.entries(UNLOCK_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                {editing.unlockMethod === 'reto_o_fianza' && (
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="app-penalty" className="text-xs font-medium text-[#A3B0C4]">
                        Fianza de compromiso (simulada)
                      </label>
                      <span className="font-mono text-xs text-[#F1F5FA] tabular-nums">
                        {formatCurrencyEur(editing.penaltyAmountEur)}
                      </span>
                    </div>
                    <input
                      id="app-penalty"
                      type="range"
                      min={1}
                      max={30}
                      step={1}
                      value={editing.penaltyAmountEur}
                      onChange={(e) => setEditing({ ...editing, penaltyAmountEur: Number(e.target.value) })}
                      className="crystal-range mt-2.5 w-full"
                    />
                  </div>
                )}

                <div className="border-t border-white/[0.08] pt-4">
                  <label className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#DCE6F5]">Horario de bloqueo automático</span>
                    <input
                      type="checkbox"
                      checked={editing.scheduleEnabled}
                      onChange={(e) => setEditing({ ...editing, scheduleEnabled: e.target.checked })}
                      className="h-4 w-4 accent-[#E8EEF7]"
                    />
                  </label>
                  {editing.scheduleEnabled && (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="sched-start" className="block text-[11px] text-[#8E9CB2]">
                          Inicio
                        </label>
                        <input
                          id="sched-start"
                          type="time"
                          value={editing.scheduleStart}
                          onChange={(e) => setEditing({ ...editing, scheduleStart: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#0D1118] px-3 py-2 font-mono text-xs text-[#F1F5FA]"
                        />
                      </div>
                      <div>
                        <label htmlFor="sched-end" className="block text-[11px] text-[#8E9CB2]">
                          Fin
                        </label>
                        <input
                          id="sched-end"
                          type="time"
                          value={editing.scheduleEnd}
                          onChange={(e) => setEditing({ ...editing, scheduleEnd: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#0D1118] px-3 py-2 font-mono text-xs text-[#F1F5FA]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3 border-t border-white/[0.08] pt-4">
                <CrystalButton variant="ghost" size="md" onClick={() => setEditing(null)}>
                  Cancelar
                </CrystalButton>
                <CrystalButton type="submit" variant="primary" size="md" haptics={hapticsEnabled}>
                  Guardar regla
                </CrystalButton>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
