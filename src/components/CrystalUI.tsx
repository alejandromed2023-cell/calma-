import { useEffect, useState, type ReactNode } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';

export const CALMA_EASE = [0.16, 1, 0.3, 1] as const;

export function triggerHaptic(enabled: boolean, pattern: number | number[] = 12): void {
  if (!enabled || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Haptic API unavailable or blocked
  }
}

export function AmbientCrystalBackdrop({ subtle = false }: { subtle?: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#07090D]" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(148, 180, 212, 0.13), transparent 65%), radial-gradient(ellipse 55% 45% at 88% 82%, rgba(95, 196, 157, 0.055), transparent 60%), radial-gradient(ellipse 55% 45% at 8% 72%, rgba(180, 200, 224, 0.065), transparent 60%)',
        }}
      />
      {!subtle && (
        <>
          <motion.div
            animate={{
              x: [0, 38, -18, 0],
              y: [0, -28, 22, 0],
              scale: [1, 1.08, 0.96, 1],
            }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-40 left-1/4 h-[520px] w-[520px] rounded-full opacity-25 blur-[110px]"
            style={{ background: 'radial-gradient(circle, rgba(164, 194, 224, 0.42), transparent 68%)' }}
          />
          <motion.div
            animate={{
              x: [0, -44, 26, 0],
              y: [0, 32, -20, 0],
              scale: [1, 0.92, 1.06, 1],
            }}
            transition={{ duration: 28, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute bottom-[-160px] right-[8%] h-[460px] w-[460px] rounded-full opacity-20 blur-[120px]"
            style={{ background: 'radial-gradient(circle, rgba(114, 168, 156, 0.34), transparent 70%)' }}
          />
          <motion.div
            animate={{
              x: [0, 24, -30, 0],
              y: [0, 18, -26, 0],
            }}
            transition={{ duration: 34, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-[38%] left-[-140px] h-[380px] w-[380px] rounded-full opacity-15 blur-[100px]"
            style={{ background: 'radial-gradient(circle, rgba(226, 236, 248, 0.28), transparent 70%)' }}
          />
        </>
      )}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.45) 1px, transparent 1px)',
          backgroundSize: '84px 84px',
        }}
      />
    </div>
  );
}

interface CrystalButtonProps {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'crystal' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  haptics?: boolean;
}

export function CrystalButton({
  children,
  onClick,
  type = 'button',
  variant = 'crystal',
  size = 'md',
  disabled = false,
  className = '',
  ariaLabel,
  haptics = true,
}: CrystalButtonProps) {
  const sizes = {
    sm: 'min-h-[38px] px-3.5 py-2 text-xs',
    md: 'min-h-[44px] px-5 py-2.5 text-sm',
    lg: 'min-h-[48px] px-6 py-3 text-sm',
  }[size];

  const variants = {
    primary:
      'bg-[#E8EEF7] text-[#07090D] hover:bg-white border border-white/60 shadow-[0_12px_30px_-14px_rgba(232,238,247,0.45),inset_0_1px_0_rgba(255,255,255,0.9)]',
    crystal:
      'bg-white/[0.06] text-[#E8EEF7] hover:bg-white/[0.11] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-xl',
    ghost: 'bg-transparent text-[#A8B4C6] hover:text-[#E8EEF7] hover:bg-white/[0.05] border border-transparent',
    danger:
      'bg-[#D4A359]/12 text-[#F0C885] hover:bg-[#D4A359]/20 border border-[#D4A359]/30 shadow-[inset_0_1px_0_rgba(240,200,133,0.16)]',
  }[variant];

  return (
    <motion.button
      type={type}
      aria-label={ariaLabel}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.965, y: 0 }}
      transition={{ duration: 0.16, ease: CALMA_EASE }}
      onClick={() => {
        if (disabled) return;
        triggerHaptic(haptics, 10);
        onClick?.();
      }}
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94B4D4]/70 disabled:opacity-45 disabled:cursor-not-allowed ${sizes} ${variants} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
      />
      <span
        className={`relative z-10 inline-flex w-full items-center gap-2 ${
          className.includes('justify-between') ? 'justify-between' : 'justify-center'
        }`}
      >
        {children}
      </span>
    </motion.button>
  );
}

export function AnimatedNumber({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
  className = '',
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}) {
  const spring = useSpring(value, { stiffness: 90, damping: 20, mass: 0.7 });
  const display = useTransform(spring, (current) => {
    const fixed = decimals > 0 ? current.toFixed(decimals).replace('.', ',') : String(Math.round(current));
    return `${prefix}${fixed}${suffix}`;
  });
  const [text, setText] = useState(() => {
    const fixed = decimals > 0 ? value.toFixed(decimals).replace('.', ',') : String(Math.round(value));
    return `${prefix}${fixed}${suffix}`;
  });

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useEffect(() => {
    const unsub = display.on('change', (latest) => setText(latest));
    return unsub;
  }, [display]);

  return <span className={`font-mono tabular-nums ${className}`}>{text}</span>;
}

export function CrystalCard({
  children,
  className = '',
  elevated = false,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  elevated?: boolean;
  delay?: number;
}) {
  const [sheen, setSheen] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    setSheen({ x, y, active: true });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.42, delay, ease: CALMA_EASE }}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setSheen((prev) => ({ ...prev, active: false }))}
      className={`${elevated ? 'crystal-surface-elevated' : 'crystal-surface'} relative rounded-2xl ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: sheen.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${sheen.x}% ${sheen.y}%, rgba(232, 238, 247, 0.075), transparent 60%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

export function CelebrationBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const particles = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    const distance = 42 + (i % 3) * 18;
    return {
      id: i,
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
    };
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-[120] flex items-center justify-center" aria-hidden="true">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 0.95, x: 0, y: 0, scale: 1 }}
          animate={{ opacity: 0, x: p.x * 2.2, y: p.y * 2.2, scale: 0.2 }}
          transition={{ duration: 0.72, ease: CALMA_EASE }}
          className="absolute h-2 w-2 rounded-full bg-[#E8EEF7] shadow-[0_0_12px_rgba(232,238,247,0.8)]"
        />
      ))}
    </div>
  );
}
