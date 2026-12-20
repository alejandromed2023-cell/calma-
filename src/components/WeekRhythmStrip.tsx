import { useState } from 'react';
import { motion } from 'framer-motion';
import type { DailyStat } from '../types';
import { formatMinutes } from '../utils/calmaEngine';
import { CALMA_EASE, CrystalCard } from './CrystalUI';

const DAY_NAMES = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

interface WeekRhythmStripProps {
  dailyStats: DailyStat[];
  globalLimitMinutes: number;
}

export function WeekRhythmStrip({ dailyStats, globalLimitMinutes }: WeekRhythmStripProps) {
  const lastSeven = [...dailyStats].sort((a, b) => a.dateKey.localeCompare(b.dateKey)).slice(-7);
  const [selectedKey, setSelectedKey] = useState<string>(() => lastSeven[lastSeven.length - 1]?.dateKey ?? '');

  if (lastSeven.length === 0) return null;

  const maxMinutes = Math.max(
    globalLimitMinutes,
    ...lastSeven.map((d) => d.totalUsedMinutes),
    60,
  );

  const selected = lastSeven.find((d) => d.dateKey === selectedKey) ?? lastSeven[lastSeven.length - 1];
  const goalDays = lastSeven.filter((d) => d.goalMet).length;

  const formatShortDay = (dateKey: string) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return { letter: DAY_NAMES[dt.getDay()], dayNum: String(d).padStart(2, '0') };
  };

  return (
    <CrystalCard delay={0.12} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#F1F5FA]">Ritmo de los últimos 7 días</h2>
          <p className="mt-0.5 text-xs text-[#8E9CB2]">
            {goalDays} de {lastSeven.length} días cumplidos · Toca un día para ver el detalle
          </p>
        </div>

        <div className="text-right">
          <p className="font-mono text-sm font-medium text-[#F1F5FA] tabular-nums">
            {formatMinutes(selected.totalUsedMinutes)}
          </p>
          <p className={`text-xs ${selected.goalMet ? 'text-[#5FC49D]' : 'text-[#F0C885]'}`}>
            {selected.goalMet
              ? `Meta cumplida · +${selected.reclaimedMinutes} m ganados`
              : `Excedido · ${selected.totalUsedMinutes - selected.totalLimitMinutes} m sobre límite`}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-2 sm:gap-3">
        {lastSeven.map((day, idx) => {
          const { letter, dayNum } = formatShortDay(day.dateKey);
          const ratio = Math.max(0.08, Math.min(1, day.totalUsedMinutes / maxMinutes));
          const isSelected = day.dateKey === selected.dateKey;
          const isToday = idx === lastSeven.length - 1;

          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => setSelectedKey(day.dateKey)}
              aria-label={`Ver día ${dayNum}: ${day.totalUsedMinutes} minutos usados`}
              className={`group flex flex-col items-center gap-2 rounded-2xl border px-1 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94B4D4]/60 ${
                isSelected
                  ? 'border-white/[0.2] bg-white/[0.08]'
                  : 'border-transparent hover:border-white/[0.08] hover:bg-white/[0.03]'
              }`}
            >
              <div className="relative flex h-24 w-full max-w-[34px] items-end overflow-hidden rounded-xl bg-white/[0.05] p-1">
                <motion.div
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: ratio }}
                  transition={{ duration: 0.55, delay: idx * 0.045, ease: CALMA_EASE }}
                  style={{ transformOrigin: 'bottom' }}
                  className={`h-full w-full rounded-lg transition-colors ${
                    day.goalMet
                      ? isSelected
                        ? 'bg-[#E8EEF7]'
                        : 'bg-[#94B4D4]/55 group-hover:bg-[#E8EEF7]/75'
                      : 'bg-[#D4A359]/80'
                  }`}
                />
              </div>

              <div className="text-center leading-tight">
                <span
                  className={`block text-[11px] font-medium ${
                    isSelected || isToday ? 'text-[#F3F7FD]' : 'text-[#8E9CB2]'
                  }`}
                >
                  {letter}
                </span>
                <span className="font-mono text-[10px] text-[#7E8C9F] tabular-nums">{dayNum}</span>
              </div>
            </button>
          );
        })}
      </div>
    </CrystalCard>
  );
}
