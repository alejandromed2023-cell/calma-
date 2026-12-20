import { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Check, Gift, Plus, Trash2 } from 'lucide-react';
import type { CalmaState, CustomReward } from '../types';
import { ACHIEVEMENTS, computeLevel, formatMinutes } from '../utils/calmaEngine';
import { AnimatedNumber, CALMA_EASE, CrystalButton, CrystalCard } from './CrystalUI';

interface RewardsViewProps {
  state: CalmaState;
  onClaimAchievement: (achievementId: string, rewardPoints: number, title: string) => void;
  onRedeemReward: (reward: CustomReward) => void;
  onAddReward: (title: string, note: string, costPoints: number) => void;
  onDeleteReward: (rewardId: string) => void;
}

export function RewardsView({
  state,
  onClaimAchievement,
  onRedeemReward,
  onAddReward,
  onDeleteReward,
}: RewardsViewProps) {
  const level = computeLevel(state.points);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [cost, setCost] = useState(250);
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError('Escribe un nombre para tu recompensa.');
      return;
    }
    onAddReward(cleanTitle.slice(0, 80), note.trim().slice(0, 160), Math.max(20, Math.min(10000, cost)));
    setTitle('');
    setNote('');
    setCost(250);
    setError('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F3F7FD] sm:text-3xl">
          Recompensas y logros
        </h1>
        <p className="mt-1.5 max-w-xl text-sm text-[#9CA9BC]">
          Convierte cada minuto recuperado en progreso visible y canjea puntos por premios reales que te motiven.
        </p>
      </div>

      <CrystalCard elevated className="p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs text-[#95A3B8]">
              Nivel {level.level} · {level.title} · {formatMinutes(state.totalReclaimedMinutes)} ganados
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <AnimatedNumber value={state.points} className="text-4xl font-semibold text-[#F3F7FD]" />
              <span className="text-sm text-[#95A3B8]">puntos disponibles</span>
            </div>
          </div>

          <div className="w-full sm:max-w-xs">
            <div className="flex justify-between text-xs text-[#95A3B8]">
              <span>Próximo nivel</span>
              <span className="font-mono tabular-nums">
                {level.currentXp} / {level.nextLevelXp} XP
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.08]">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: level.progress }}
                transition={{ duration: 0.75, ease: CALMA_EASE }}
                style={{ transformOrigin: 'left' }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#94B4D4] to-[#E8EEF7]"
              />
            </div>
          </div>
        </div>
      </CrystalCard>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#F1F5FA]">Tus recompensas personales</h2>
            <p className="text-xs text-[#8E9CB2]">Define premios reales y canjéalos cuando alcances el objetivo.</p>
          </div>
          <CrystalButton variant="crystal" size="sm" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="h-3.5 w-3.5" />
            <span>{showAdd ? 'Cerrar' : 'Crear recompensa'}</span>
          </CrystalButton>
        </div>

        {showAdd && (
          <CrystalCard className="p-5">
            <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label htmlFor="reward-title" className="block text-xs text-[#A3B0C4]">
                  Nombre del premio
                </label>
                <input
                  id="reward-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Cena japonesa, tarde de cine..."
                  className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2.5 text-sm text-[#F1F5FA] placeholder-[#6B798E] focus:border-[#94B4D4] focus:outline-none"
                  maxLength={80}
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="reward-note" className="block text-xs text-[#A3B0C4]">
                  Nota opcional
                </label>
                <input
                  id="reward-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Sin pantallas ni prisa"
                  className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2.5 text-sm text-[#F1F5FA] placeholder-[#6B798E] focus:border-[#94B4D4] focus:outline-none"
                  maxLength={160}
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="reward-cost" className="block text-xs text-[#A3B0C4]">
                  Coste (pts)
                </label>
                <input
                  id="reward-cost"
                  type="number"
                  min={20}
                  max={10000}
                  step={10}
                  value={cost}
                  onChange={(e) => setCost(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2.5 font-mono text-sm text-[#F1F5FA] focus:border-[#94B4D4] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between sm:col-span-12">
                <span className="text-xs text-[#F0C885]">{error}</span>
                <CrystalButton type="submit" variant="primary" size="md">
                  Guardar premio
                </CrystalButton>
              </div>
            </form>
          </CrystalCard>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {state.rewards.map((reward, idx) => {
            const affordable = state.points >= reward.costPoints;
            return (
              <CrystalCard key={reward.id} delay={0.05 * idx} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-[#DCE6F5]">
                      <Gift className="h-4.5 w-4.5" strokeWidth={1.7} />
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteReward(reward.id)}
                      aria-label={`Eliminar recompensa ${reward.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7E8C9F] hover:bg-white/[0.06] hover:text-[#E8EEF7]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#F1F5FA]">{reward.title}</h3>
                  {reward.note && <p className="mt-1 text-xs leading-relaxed text-[#95A3B8]">{reward.note}</p>}
                  <p className="mt-3 text-xs text-[#7E8C9F]">
                    Canjeado {reward.redeemedCount} {reward.redeemedCount === 1 ? 'vez' : 'veces'}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
                  <span className="font-mono text-sm font-medium text-[#E8EEF7] tabular-nums">
                    {reward.costPoints} pts
                  </span>
                  <CrystalButton
                    variant={affordable ? 'primary' : 'crystal'}
                    size="sm"
                    disabled={!affordable}
                    onClick={() => onRedeemReward(reward)}
                  >
                    {affordable ? 'Canjear' : `Faltan ${reward.costPoints - state.points}`}
                  </CrystalButton>
                </div>
              </CrystalCard>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F1F5FA]">Logros desbloqueables</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ACHIEVEMENTS.map((ach, idx) => {
            const current = ach.getCurrent(state);
            const ratio = Math.min(1, current / Math.max(1, ach.target));
            const completed = current >= ach.target;
            const claimed = state.claimedAchievements.includes(ach.id);

            return (
              <CrystalCard key={ach.id} delay={0.03 * idx} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        claimed
                          ? 'border-[#5FC49D]/40 bg-[#5FC49D]/12 text-[#5FC49D]'
                          : completed
                            ? 'border-[#E8EEF7]/40 bg-[#E8EEF7]/12 text-[#F3F7FD]'
                            : 'border-white/[0.09] bg-white/[0.04] text-[#8E9CB2]'
                      }`}
                    >
                      {claimed ? <Check className="h-4.5 w-4.5" /> : <Award className="h-4.5 w-4.5" />}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#F1F5FA]">{ach.title}</h3>
                      <p className="mt-0.5 text-xs text-[#95A3B8]">{ach.description}</p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-[#94B4D4] tabular-nums">
                    +{ach.rewardPoints}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: ratio }}
                      transition={{ duration: 0.65, ease: CALMA_EASE }}
                      style={{ transformOrigin: 'left' }}
                      className={`h-full w-full rounded-full ${claimed ? 'bg-[#5FC49D]' : 'bg-[#E8EEF7]'}`}
                    />
                  </div>
                  <span className="font-mono text-xs text-[#95A3B8] tabular-nums">
                    {Math.min(current, ach.target)}/{ach.target} {ach.unit}
                  </span>
                </div>

                {completed && !claimed && (
                  <div className="mt-4 flex justify-end">
                    <CrystalButton
                      variant="primary"
                      size="sm"
                      onClick={() => onClaimAchievement(ach.id, ach.rewardPoints, ach.title)}
                    >
                      Reclamar +{ach.rewardPoints} pts
                    </CrystalButton>
                  </div>
                )}
              </CrystalCard>
            );
          })}
        </div>
      </section>

      {state.events.length > 0 && (
        <CrystalCard className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[#F1F5FA]">Historial reciente</h2>
          <div className="mt-4 divide-y divide-white/[0.06]">
            {state.events.slice(0, 8).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#E8EEF7]">{ev.title}</p>
                  <p className="text-xs text-[#7E8C9F]">
                    {ev.dateKey}
                    {ev.appName ? ` · ${ev.appName}` : ''}
                  </p>
                </div>
                <span
                  className={`shrink-0 font-mono text-xs tabular-nums ${
                    ev.pointsDelta < 0
                      ? 'text-[#F0C885]'
                      : ev.pointsDelta > 0
                        ? 'text-[#5FC49D]'
                        : 'text-[#8E9CB2]'
                  }`}
                >
                  {ev.pointsDelta > 0 ? `+${ev.pointsDelta}` : ev.pointsDelta} pts
                </span>
              </div>
            ))}
          </div>
        </CrystalCard>
      )}
    </div>
  );
}
