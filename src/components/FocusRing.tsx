import { motion } from 'framer-motion';
import { CALMA_EASE } from './CrystalUI';
import { formatClock, formatMinutes } from '../utils/calmaEngine';

interface FocusRingProps {
  usedMinutes: number;
  budgetMinutes: number;
  activeSessionSecondsLeft: number | null;
  durationMinutes?: number;
  activeSessionLabel?: string;
}

export function FocusRing({
  usedMinutes,
  budgetMinutes,
  activeSessionSecondsLeft,
  durationMinutes = 25,
  activeSessionLabel,
}: FocusRingProps) {
  const size = 248;
  const stroke = 10;
  const radius = (size - stroke * 2 - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const running = activeSessionSecondsLeft !== null;
  const ratio = running ? Math.min(1, activeSessionSecondsLeft / Math.max(1, durationMinutes * 60)) : Math.min(1, Math.max(0, usedMinutes / Math.max(1, budgetMinutes)));
  const isWarning = !running && ratio >= 0.85;
  const isOver = !running && usedMinutes >= budgetMinutes;
  const dashOffset = circumference * (1 - ratio);

  const ticks = Array.from({ length: 36 }, (_, i) => {
    const angle = (i / 36) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 9 === 0;
    const inner = radius - 14;
    const outer = isMajor ? radius - 4 : radius - 8;
    return {
      id: i,
      x1: size / 2 + Math.cos(angle) * inner,
      y1: size / 2 + Math.sin(angle) * inner,
      x2: size / 2 + Math.cos(angle) * outer,
      y2: size / 2 + Math.sin(angle) * outer,
      isMajor,
    };
  });

  const strokeColor = isOver
    ? '#D4A359'
    : isWarning
      ? '#C8B088'
      : '#E2ECF8';

  const remaining = Math.max(0, budgetMinutes - usedMinutes);

  return (
    <div className="relative mx-auto flex h-[248px] w-[248px] items-center justify-center select-none">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible"
        role="img"
        aria-label={running ? formatClock(activeSessionSecondsLeft) + " restantes" : `Uso diario: ${usedMinutes} de ${budgetMinutes} minutos`}
      >
        <defs>
          <linearGradient id="calmaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isOver ? '#F0C885' : '#91FFE0'} />
            <stop offset="55%" stopColor={strokeColor} />
            <stop offset="100%" stopColor={isOver ? '#A67A39' : '#8D91FF'} />
          </linearGradient>
        </defs>

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius + 10}
          fill="none"
          stroke="rgba(255,255,255,0.045)"
          strokeWidth={1}
        />

        {ticks.map((t) => (
          <line
            key={t.id}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.isMajor ? 'rgba(232,238,247,0.32)' : 'rgba(232,238,247,0.11)'}
            strokeWidth={t.isMajor ? 1.5 : 1}
            strokeLinecap="round"
          />
        ))}

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.075)"
          strokeWidth={stroke}
        />

        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#calmaRingGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.9, ease: CALMA_EASE }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ filter: 'drop-shadow(0 0 8px rgba(200,220,245,0.22))' }}
        />
      </svg>

      {activeSessionSecondsLeft !== null && (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
          className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-[#94B4D4]/25"
          aria-hidden="true"
        />
      )}

      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        {activeSessionSecondsLeft !== null ? (
          <>
            <span className="text-[11px] font-medium tracking-wide text-[#94B4D4]">
              {activeSessionLabel || 'Bloqueo activo'}
            </span>
            <span className="mt-1 font-mono text-3xl font-medium tracking-tight text-[#F3F7FD] tabular-nums">
              {formatClock(activeSessionSecondsLeft)}
            </span>
            <span className="mt-1.5 text-xs text-[#95A3B8]">
              {formatMinutes(usedMinutes)} usados hoy
            </span>
          </>
        ) : (
          <>
            <span className="text-[11px] font-medium tracking-wide text-[#95A3B8]">
              {isOver ? 'Límite superado' : 'Disponible hoy'}
            </span>
            <span className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#F3F7FD] tabular-nums">
              {isOver ? formatMinutes(usedMinutes - budgetMinutes) : formatMinutes(remaining)}
            </span>
            <span className="mt-1.5 text-xs text-[#8E9CB2] tabular-nums">
              {usedMinutes} / {budgetMinutes} min
            </span>
          </>
        )}
      </div>
    </div>
  );
}
