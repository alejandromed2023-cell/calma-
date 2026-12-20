import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Brain,
  Calculator,
  CheckCircle2,
  Coins,
  Keyboard,
  Lock,
  RotateCcw,
  ShieldAlert,
  Wind,
  X,
} from 'lucide-react';
import type { ChallengeDifficulty, MonitoredApp } from '../types';
import {
  evaluatePledgeProgress,
  formatCurrencyEur,
  generateMathChallenge,
  generateMemorySequence,
  MINDFULNESS_PLEDGE,
} from '../utils/calmaEngine';
import { CALMA_EASE, CrystalButton, triggerHaptic } from './CrystalUI';

type GateMode = 'math' | 'memory' | 'pledge' | 'breathe' | 'penalty';

interface UnlockGateModalProps {
  target:
    | { kind: 'app'; app: MonitoredApp }
    | { kind: 'focus'; label: string; penaltyAmountEur: number }
    | null;
  difficulty: ChallengeDifficulty;
  hapticsEnabled: boolean;
  onClose: () => void;
  onStayDisciplined: () => void;
  onUnlockByChallenge: (methodLabel: string) => void;
  onUnlockByPenalty: (amountEur: number) => void;
}

export function UnlockGateModal({
  target,
  difficulty,
  hapticsEnabled,
  onClose,
  onStayDisciplined,
  onUnlockByChallenge,
  onUnlockByPenalty,
}: UnlockGateModalProps) {
  const isTotalLock = target?.kind === 'app' && target.app.unlockMethod === 'bloqueo_total';
  const allowPenalty =
    target?.kind === 'focus' || (target?.kind === 'app' && target.app.unlockMethod === 'reto_o_fianza');
  const penaltyEur =
    target?.kind === 'app' ? target.app.penaltyAmountEur : target?.penaltyAmountEur ?? 5;

  const [mode, setMode] = useState<GateMode>('math');
  const [shakeKey, setShakeKey] = useState(0);

  // Math challenge state
  const [mathSeed, setMathSeed] = useState(1);
  const mathProblems = useMemo(
    () => generateMathChallenge(difficulty, mathSeed),
    [difficulty, mathSeed],
  );
  const [mathIndex, setMathIndex] = useState(0);
  const [mathInput, setMathInput] = useState('');
  const [mathError, setMathError] = useState('');
  const [mathTimeLeft, setMathTimeLeft] = useState(25);

  // Memory sequence state
  const seqLength = difficulty === 'maestro' ? 7 : difficulty === 'extrema' ? 6 : 5;
  const [memorySeq, setMemorySeq] = useState<number[]>(() => generateMemorySequence(seqLength, 9));
  const [memoryPhase, setMemoryPhase] = useState<'idle' | 'showing' | 'input'>('idle');
  const [litTile, setLitTile] = useState<number | null>(null);
  const [userSeq, setUserSeq] = useState<number[]>([]);
  const [memoryError, setMemoryError] = useState('');
  const timersRef = useRef<number[]>([]);

  // Pledge transcription state
  const [pledgeInput, setPledgeInput] = useState('');
  const pledgeEval = evaluatePledgeProgress(pledgeInput, MINDFULNESS_PLEDGE);

  // Penalty cooling-off state
  const [coolingSeconds, setCoolingSeconds] = useState(10);
  const [penaltyArmed, setPenaltyArmed] = useState(false);

  // Breathing 4-4-4 state
  const [breatheRunning, setBreatheRunning] = useState(false);
  const [breatheTick, setBreatheTick] = useState(0);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (!target) return;
    setMode('math');
    setMathSeed((s) => s + 13);
    setMathIndex(0);
    setMathInput('');
    setMathError('');
    setMathTimeLeft(25);
    setMemorySeq(generateMemorySequence(seqLength, 9));
    setMemoryPhase('idle');
    setLitTile(null);
    setUserSeq([]);
    setMemoryError('');
    setPledgeInput('');
    setCoolingSeconds(10);
    setPenaltyArmed(false);
    setBreatheRunning(false);
    setBreatheTick(0);
    return clearTimers;
  }, [target, seqLength]);

  useEffect(() => {
    if (!target || mode !== 'math' || isTotalLock) return;
    const interval = window.setInterval(() => {
      setMathTimeLeft((prev) => {
        if (prev <= 1) {
          setMathIndex(0);
          setMathInput('');
          setMathError('Tiempo agotado. La serie vuelve al paso 1.');
          setShakeKey((k) => k + 1);
          triggerHaptic(hapticsEnabled, [30, 40, 30]);
          return 25;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [target, mode, isTotalLock, hapticsEnabled]);

  useEffect(() => {
    if (!target || mode !== 'penalty' || !penaltyArmed || coolingSeconds <= 0) return;
    const t = window.setTimeout(() => setCoolingSeconds((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [target, mode, penaltyArmed, coolingSeconds]);

  useEffect(() => {
    if (!target || mode !== 'breathe' || !breatheRunning) return;
    const t = window.setInterval(() => setBreatheTick((v) => v + 1), 1000);
    return () => window.clearInterval(t);
  }, [target, mode, breatheRunning]);

  const breatheCycle = breatheTick % 12;
  const breathePhaseLabel =
    breatheCycle < 4 ? 'Inhala despacio' : breatheCycle < 8 ? 'Mantén el aire' : 'Exhala con calma';
  const breatheScale = breatheCycle < 4 ? 1.24 : breatheCycle < 8 ? 1.24 : 0.88;
  const breatheCyclesDone = Math.floor(breatheTick / 12);

  const handleMathSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const current = mathProblems[mathIndex];
    const parsed = Number(mathInput.trim());
    if (!Number.isFinite(parsed) || parsed !== current.answer) {
      setMathError('Resultado incorrecto. Reiniciando desde el primer cálculo.');
      setMathIndex(0);
      setMathInput('');
      setMathTimeLeft(25);
      setShakeKey((k) => k + 1);
      triggerHaptic(hapticsEnabled, [40, 35, 40]);
      return;
    }
    setMathError('');
    setMathInput('');
    if (mathIndex + 1 >= mathProblems.length) {
      onUnlockByChallenge('Cálculo mental encadenado');
      return;
    }
    setMathIndex((i) => i + 1);
    setMathTimeLeft(25);
    triggerHaptic(hapticsEnabled, 14);
  };

  const playMemorySequence = () => {
    clearTimers();
    const nextSeq = generateMemorySequence(seqLength, 9);
    setMemorySeq(nextSeq);
    setMemoryError('');
    setUserSeq([]);
    setMemoryPhase('showing');

    nextSeq.forEach((tile, idx) => {
      const showAt = window.setTimeout(() => setLitTile(tile), 350 + idx * 620);
      const hideAt = window.setTimeout(() => setLitTile(null), 350 + idx * 620 + 360);
      timersRef.current.push(showAt, hideAt);
    });

    const readyAt = window.setTimeout(() => {
      setLitTile(null);
      setMemoryPhase('input');
    }, 350 + nextSeq.length * 620 + 120);
    timersRef.current.push(readyAt);
  };

  const handleTilePress = (tileIdx: number) => {
    if (memoryPhase !== 'input') return;
    triggerHaptic(hapticsEnabled, 10);
    const expected = memorySeq[userSeq.length];
    if (tileIdx !== expected) {
      setMemoryError('Secuencia incorrecta. Observa una nueva combinación.');
      setMemoryPhase('idle');
      setUserSeq([]);
      setShakeKey((k) => k + 1);
      triggerHaptic(hapticsEnabled, [40, 40, 40]);
      return;
    }
    const next = [...userSeq, tileIdx];
    setUserSeq(next);
    if (next.length === memorySeq.length) {
      onUnlockByChallenge('Memoria espacial');
    }
  };

  if (!target) return null;

  const titleName = target.kind === 'app' ? target.app.name : target.label;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-[#04060A]/92 p-4 backdrop-blur-xl"
      >
        <img
          src="/src/assets/images/lock_obsidian_vault_1797721795326.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#04060A] via-[#04060A]/75 to-[#04060A]/85"
        />

        <motion.div
          key={shakeKey}
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-gate-title"
          initial={{ opacity: 0, scale: 0.95, y: 18 }}
          animate={
            shakeKey > 0
              ? { opacity: 1, scale: 1, y: 0, x: [0, -10, 10, -7, 7, 0] }
              : { opacity: 1, scale: 1, y: 0 }
          }
          transition={{ duration: shakeKey > 0 ? 0.36 : 0.3, ease: CALMA_EASE }}
          className="crystal-surface-elevated relative z-10 max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-3xl p-6 sm:p-7"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#D4A359]/35 bg-[#D4A359]/10 text-[#F0C885]">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[#F0C885]">Fricción activa · {titleName}</p>
                <h2 id="unlock-gate-title" className="mt-0.5 text-xl font-semibold text-[#F3F7FD]">
                  {isTotalLock ? 'Bloqueo total activo' : '¿Seguro que quieres romper el límite?'}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ventana de bloqueo"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#95A3B8] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {isTotalLock ? (
            <div className="mt-6 space-y-5">
              <p className="text-sm leading-relaxed text-[#BAC6D8]">
                Configuraste <strong className="text-white">{titleName}</strong> en modo{' '}
                <strong className="text-[#F0C885]">Bloqueo total</strong>. No admite retos ni fianza hasta que termine el día.
              </p>
              <div className="flex flex-wrap justify-end gap-3">
                <CrystalButton variant="primary" size="md" onClick={onStayDisciplined} haptics={hapticsEnabled}>
                  Volver a mis metas (+25 XP)
                </CrystalButton>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-5 flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
                {(
                  [
                    { id: 'math', label: 'Cálculo', icon: Calculator },
                    { id: 'memory', label: 'Memoria', icon: Brain },
                    { id: 'pledge', label: 'Reflexión', icon: Keyboard },
                    { id: 'breathe', label: 'Pausa', icon: Wind },
                    ...(allowPenalty ? [{ id: 'penalty', label: 'Fianza', icon: Coins }] : []),
                  ] as { id: GateMode; label: string; icon: typeof Calculator }[]
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMode(tab.id)}
                      className={`relative flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        active ? 'text-[#07090D]' : 'text-[#A3B0C4] hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="gateModeTab"
                          transition={{ duration: 0.22, ease: CALMA_EASE }}
                          className="absolute inset-0 rounded-lg bg-[#E8EEF7]"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6">
                {mode === 'math' && (
                  <form onSubmit={handleMathSubmit} className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-[#95A3B8]">
                      <span>
                        Paso {mathIndex + 1} de {mathProblems.length} · Dificultad {difficulty}
                      </span>
                      <span className="font-mono text-[#F0C885] tabular-nums">{mathTimeLeft}s</span>
                    </div>

                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <motion.div
                        animate={{ scaleX: mathIndex / mathProblems.length }}
                        transition={{ duration: 0.35, ease: CALMA_EASE }}
                        style={{ transformOrigin: 'left' }}
                        className="h-full w-full bg-[#E8EEF7]"
                      />
                    </div>

                    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] px-5 py-7 text-center">
                      <p className="font-mono text-3xl font-medium tracking-tight text-[#F3F7FD] tabular-nums">
                        {mathProblems[mathIndex].question} = ?
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <label htmlFor="math-answer-input" className="sr-only">
                        Respuesta numérica
                      </label>
                      <input
                        id="math-answer-input"
                        type="number"
                        inputMode="numeric"
                        value={mathInput}
                        onChange={(e) => setMathInput(e.target.value)}
                        placeholder="Escribe el resultado"
                        autoFocus
                        className="flex-1 rounded-xl border border-white/[0.14] bg-white/[0.04] px-4 py-3 font-mono text-base text-[#F1F5FA] placeholder-[#6B798E] focus:border-[#94B4D4] focus:outline-none"
                      />
                      <CrystalButton type="submit" variant="primary" size="lg" haptics={hapticsEnabled}>
                        Verificar
                      </CrystalButton>
                    </div>

                    {mathError && (
                      <p className="flex items-center gap-2 text-xs text-[#F0C885]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{mathError}</span>
                      </p>
                    )}
                  </form>
                )}

                {mode === 'memory' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-[#95A3B8]">
                      <span>
                        Memoriza y repite {seqLength} casillas sin fallos
                      </span>
                      <span className="font-mono text-[#E8EEF7] tabular-nums">
                        {userSeq.length}/{memorySeq.length}
                      </span>
                    </div>

                    <div className="mx-auto grid max-w-[264px] grid-cols-3 gap-2.5">
                      {Array.from({ length: 9 }, (_, i) => {
                        const isLit = litTile === i;
                        const wasSelected = userSeq.includes(i) && memoryPhase === 'input';
                        return (
                          <motion.button
                            key={i}
                            type="button"
                            disabled={memoryPhase !== 'input'}
                            whileTap={{ scale: 0.92 }}
                            aria-label={`Casilla ${i + 1}`}
                            onClick={() => handleTilePress(i)}
                            animate={{
                              scale: isLit ? 1.05 : 1,
                              backgroundColor: isLit
                                ? 'rgba(232, 238, 247, 0.92)'
                                : wasSelected
                                  ? 'rgba(148, 180, 212, 0.25)'
                                  : 'rgba(255, 255, 255, 0.045)',
                            }}
                            transition={{ duration: 0.16 }}
                            className="aspect-square rounded-2xl border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] disabled:cursor-default"
                          />
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-center">
                      {memoryPhase === 'idle' ? (
                        <CrystalButton variant="primary" size="md" onClick={playMemorySequence} haptics={hapticsEnabled}>
                          <RotateCcw className="h-4 w-4" />
                          <span>Mostrar secuencia</span>
                        </CrystalButton>
                      ) : memoryPhase === 'showing' ? (
                        <p className="text-xs text-[#94B4D4]">Observa atentamente el orden…</p>
                      ) : (
                        <p className="text-xs text-[#DCE6F5]">Tu turno: repite el orden exacto.</p>
                      )}
                    </div>

                    {memoryError && (
                      <p className="text-center text-xs text-[#F0C885]">{memoryError}</p>
                    )}
                  </div>
                )}

                {mode === 'pledge' && (
                  <div className="space-y-4">
                    <p className="text-xs text-[#95A3B8]">
                      Transcribe el compromiso exacto letra por letra (pegar está deshabilitado).
                    </p>
                    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-4 font-mono text-xs leading-relaxed text-[#C7D2E2] select-none">
                      {MINDFULNESS_PLEDGE.split('').map((ch, idx) => {
                        const typed = pledgeInput[idx];
                        let cls = 'text-[#7E8C9F]';
                        if (typed !== undefined) {
                          cls = typed === ch ? 'text-[#5FC49D]' : 'bg-[#D4A359]/30 text-[#F0C885]';
                        }
                        return (
                          <span key={idx} className={cls}>
                            {ch}
                          </span>
                        );
                      })}
                    </div>

                    <label htmlFor="pledge-textarea" className="sr-only">
                      Transcripción del compromiso
                    </label>
                    <textarea
                      id="pledge-textarea"
                      rows={3}
                      value={pledgeInput}
                      onChange={(e) => setPledgeInput(e.target.value)}
                      onPaste={(e) => e.preventDefault()}
                      placeholder="Comienza a escribir exactamente el texto superior..."
                      className="w-full rounded-xl border border-white/[0.14] bg-white/[0.04] p-3.5 text-sm text-[#F1F5FA] placeholder-[#6B798E] focus:border-[#94B4D4] focus:outline-none"
                    />

                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[#95A3B8] tabular-nums">
                        {pledgeEval.correctChars}/{MINDFULNESS_PLEDGE.length} · Precisión {pledgeEval.accuracy}%
                      </span>
                      <CrystalButton
                        variant="primary"
                        size="md"
                        disabled={!pledgeEval.exactMatch}
                        onClick={() => onUnlockByChallenge('Transcripción consciente')}
                        haptics={hapticsEnabled}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Desbloquear +10 min</span>
                      </CrystalButton>
                    </div>
                  </div>
                )}

                {mode === 'breathe' && (
                  <div className="flex flex-col items-center space-y-5 py-3 text-center">
                    <div className="relative flex h-44 w-44 items-center justify-center">
                      <motion.div
                        animate={{ scale: breatheRunning ? breatheScale : 1, opacity: breatheRunning ? 0.45 : 0.2 }}
                        transition={{ duration: 3.4, ease: 'easeInOut' }}
                        className="absolute inset-4 rounded-full bg-gradient-to-br from-[#E8EEF7]/35 to-[#94B4D4]/15 blur-xl"
                      />
                      <motion.div
                        animate={{ scale: breatheRunning ? breatheScale : 1 }}
                        transition={{ duration: 3.4, ease: 'easeInOut' }}
                        className="flex h-28 w-28 items-center justify-center rounded-full border border-white/25 bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-xl"
                      >
                        <span className="font-mono text-xl font-medium text-[#F3F7FD] tabular-nums">
                          {breatheRunning ? `${(breatheCycle % 4) + 1}` : '4-4-4'}
                        </span>
                      </motion.div>
                    </div>
                    <div>
                      <p className="text-base font-medium text-[#F1F5FA]">
                        {breatheRunning ? breathePhaseLabel : 'Pausa antes de abrir'}
                      </p>
                      <p className="mt-1 text-xs text-[#95A3B8]">
                        {breatheRunning
                          ? `Ciclos completados: ${breatheCyclesDone} · Deja pasar el impulso de scrolling`
                          : 'Tres respiraciones profundas suelen bastar para recuperar el control.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-3">
                      <CrystalButton
                        variant={breatheRunning ? 'crystal' : 'primary'}
                        size="md"
                        onClick={() => setBreatheRunning((v) => !v)}
                        haptics={hapticsEnabled}
                      >
                        {breatheRunning ? 'Pausar ritmo' : 'Comenzar pausa'}
                      </CrystalButton>
                    </div>
                  </div>
                )}

                {mode === 'penalty' && allowPenalty && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#D4A359]/25 bg-[#D4A359]/[0.07] p-4">
                      <div className="flex items-center gap-2 text-sm font-medium text-[#F0C885]">
                        <ShieldAlert className="h-4 w-4" />
                        <span>Compromiso económico: {formatCurrencyEur(penaltyEur)}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#D8C5A5]">
                        Simulación sin cargo bancario real. Si confirmas la fianza, el importe se anotará como coste en tu informe semanal y perderás el bono de racha de hoy.
                      </p>
                    </div>

                    {!penaltyArmed ? (
                      <CrystalButton
                        variant="danger"
                        size="lg"
                        className="w-full"
                        onClick={() => {
                          setCoolingSeconds(10);
                          setPenaltyArmed(true);
                        }}
                        haptics={hapticsEnabled}
                      >
                        Iniciar espera obligatoria de 10 s
                      </CrystalButton>
                    ) : (
                      <div className="space-y-3 text-center">
                        <p className="font-mono text-2xl font-medium text-[#F3F7FD] tabular-nums">
                          {coolingSeconds > 0 ? `${coolingSeconds} s` : 'Disponible'}
                        </p>
                        <p className="text-xs text-[#95A3B8]">
                          {coolingSeconds > 0
                            ? 'Respira hondo. La decisión estará habilitada al finalizar la cuenta atrás.'
                            : 'Puedes confirmar ahora el salto con penalización registrada.'}
                        </p>
                        <CrystalButton
                          variant="danger"
                          size="lg"
                          className="w-full"
                          disabled={coolingSeconds > 0}
                          onClick={() => onUnlockByPenalty(penaltyEur)}
                          haptics={hapticsEnabled}
                        >
                          Registrar fianza ({formatCurrencyEur(penaltyEur)}) y conceder +10 min
                        </CrystalButton>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={onStayDisciplined}
                  className="text-xs font-medium text-[#5FC49D] transition-colors hover:text-[#86DAB8]"
                >
                  Cierro esto y sigo enfocado (+25 XP)
                </button>
                <span className="text-[11px] text-[#7E8C9F]">
                  {target.kind === 'app' ? 'Desbloqueo temporal de 10 min' : 'Finaliza la sesión activa'}
                </span>
              </div>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
