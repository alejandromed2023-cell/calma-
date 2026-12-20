import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { User } from 'firebase/auth';
import { ChevronDown, Cloud, LogIn, LogOut, RotateCcw, Smartphone } from 'lucide-react';
import type { ChallengeDifficulty, MotionLevel, UserPreferences } from '../types';
import { formatCurrencyEur } from '../utils/calmaEngine';
import { CALMA_EASE, CrystalButton, CrystalCard } from './CrystalUI';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  preferences: UserPreferences;
  user: User | null;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onResetDemo: () => void;
}

export function SettingsView({
  preferences,
  user,
  syncStatus,
  onUpdatePreferences,
  onSignIn,
  onSignOut,
  onResetDemo,
}: SettingsViewProps) {
  const [openGuide, setOpenGuide] = useState<'ios' | 'android' | null>(null);
  const statusText =
    syncStatus === 'syncing'
      ? 'Sincronizando…'
      : syncStatus === 'synced'
        ? 'Sincronizado en la nube'
        : syncStatus === 'error'
          ? 'Error al sincronizar'
          : 'Guardado en este dispositivo';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F3F7FD] sm:text-3xl">
          Ajustes y sincronización
        </h1>
        <p className="mt-1.5 max-w-xl text-sm text-[#9CA9BC]">
          Configura tus metas, la valoración de tu tiempo, el nivel de reto y la sincronización entre iPhone y Android.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CrystalCard elevated className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06]">
                <Cloud className="h-5 w-5 text-[#E8EEF7]" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#F1F5FA]">Cuenta y nube</h2>
                <p className="text-xs text-[#95A3B8]">{statusText}</p>
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#A7B4C7]">
            {user
              ? `Sesión iniciada como ${user.displayName || user.email}. Tus límites, rachas e informes se mantienen sincronizados en tiempo real entre todos tus dispositivos.`
              : 'Conecta tu cuenta de Google para sincronizar límites, recompensas e informes semanales entre tu iPhone, Android y ordenador.'}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            {user ? (
              <CrystalButton variant="crystal" size="md" onClick={onSignOut}>
                <LogOut className="h-4 w-4" />
                <span>Cerrar sesión</span>
              </CrystalButton>
            ) : (
              <CrystalButton variant="primary" size="md" onClick={onSignIn}>
                <LogIn className="h-4 w-4" />
                <span>Sincronizar con Google</span>
              </CrystalButton>
            )}
          </div>
        </CrystalCard>

        <CrystalCard className="p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06]">
              <Smartphone className="h-5 w-5 text-[#E8EEF7]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#F1F5FA]">Uso en iPhone y Android</h2>
              <p className="text-xs text-[#95A3B8]">Aplicación web instalable (PWA)</p>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#A7B4C7]">
            Instálala en tu pantalla de inicio para usarla a pantalla completa y sin conexión. En navegadores móviles puedes combinarla con{' '}
            <strong className="text-[#E8EEF7]">Atajos de iOS</strong> o{' '}
            <strong className="text-[#E8EEF7]">Bienestar Digital en Android</strong> para abrir Calma automáticamente al tocar Instagram o TikTok.
          </p>

          <div className="mt-5">
            <PWAInstallButton />
          </div>

          <div className="mt-5 divide-y divide-white/[0.07] border-t border-white/[0.07] pt-2">
            {(
              [
                {
                  id: 'ios',
                  title: 'Automatización en iPhone (Atajos)',
                  steps: [
                    'Abre la app Atajos → Automatización → + Nueva automatización.',
                    'Elige "App" → selecciona Instagram o TikTok → marca "Al abrir".',
                    'Añade la acción "Abrir URL" con la dirección de Calma instalada.',
                    'Activa "Ejecutar inmediatamente" para recibir la pantalla de fricción antes de hacer scroll.',
                  ],
                },
                {
                  id: 'android',
                  title: 'Automatización en Android (Rutinas / Bienestar)',
                  steps: [
                    'Instala Calma desde Chrome en tu pantalla de inicio.',
                    'En Ajustes → Bienestar Digital, fija los mismos límites diarios que en Calma.',
                    'Opcional: en Samsung Modes & Routines o Tasker, abre Calma al iniciar Instagram o TikTok.',
                    'Activa la vibración táctil abajo para mejorar la sensación de fricción.',
                  ],
                },
              ] as const
            ).map((guide) => {
              const expanded = openGuide === guide.id;
              return (
                <div key={guide.id} className="py-2">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpenGuide(expanded ? null : guide.id)}
                    className="flex w-full items-center justify-between gap-2 py-2 text-left text-xs font-medium text-[#DCE6F5] hover:text-white"
                  >
                    <span>{guide.title}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#8E9CB2] transition-transform duration-200 ${
                        expanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.ol
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.24, ease: CALMA_EASE }}
                        className="list-decimal space-y-1.5 overflow-hidden pb-2 pl-5 text-xs leading-relaxed text-[#9CA9BC]"
                      >
                        {guide.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </motion.ol>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </CrystalCard>
      </div>

      <CrystalCard className="p-6">
        <h2 className="text-base font-semibold text-[#F1F5FA]">Personalización del sistema</h2>
        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-name" className="block text-xs font-medium text-[#A3B0C4]">
              Tu nombre
            </label>
            <input
              id="pref-name"
              type="text"
              value={preferences.displayName}
              maxLength={80}
              onChange={(e) => onUpdatePreferences({ displayName: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2.5 text-sm text-[#F1F5FA] focus:border-[#94B4D4] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pref-diff" className="block text-xs font-medium text-[#A3B0C4]">
              Dificultad de retos de desbloqueo
            </label>
            <select
              id="pref-diff"
              value={preferences.defaultChallengeDifficulty}
              onChange={(e) =>
                onUpdatePreferences({ defaultChallengeDifficulty: e.target.value as ChallengeDifficulty })
              }
              className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-[#0D1118] px-3.5 py-2.5 text-sm text-[#F1F5FA] focus:border-[#94B4D4] focus:outline-none"
            >
              <option value="alta">Alta (4 cálculos / 5 casillas)</option>
              <option value="extrema">Extrema (5 cálculos / 6 casillas)</option>
              <option value="maestro">Maestro (6 cálculos / 7 casillas)</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="pref-goal" className="text-[#A3B0C4]">
                Presupuesto diario global
              </label>
              <span className="font-mono text-[#F1F5FA] tabular-nums">
                {preferences.globalDailyGoalMinutes} min
              </span>
            </div>
            <input
              id="pref-goal"
              type="range"
              min={30}
              max={240}
              step={10}
              value={preferences.globalDailyGoalMinutes}
              onChange={(e) => onUpdatePreferences({ globalDailyGoalMinutes: Number(e.target.value) })}
              className="crystal-range mt-2.5 w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="pref-hourly" className="text-[#A3B0C4]">
                Valor de 1 hora de tu tiempo
              </label>
              <span className="font-mono text-[#F1F5FA] tabular-nums">
                {preferences.hourlyValueEur} €/h
              </span>
            </div>
            <input
              id="pref-hourly"
              type="range"
              min={5}
              max={100}
              step={1}
              value={preferences.hourlyValueEur}
              onChange={(e) => onUpdatePreferences({ hourlyValueEur: Number(e.target.value) })}
              className="crystal-range mt-2.5 w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="pref-penalty" className="text-[#A3B0C4]">
                Fianza por defecto (simulada)
              </label>
              <span className="font-mono text-[#F1F5FA] tabular-nums">
                {formatCurrencyEur(preferences.defaultPenaltyEur)}
              </span>
            </div>
            <input
              id="pref-penalty"
              type="range"
              min={1}
              max={30}
              step={1}
              value={preferences.defaultPenaltyEur}
              onChange={(e) => onUpdatePreferences({ defaultPenaltyEur: Number(e.target.value) })}
              className="crystal-range mt-2.5 w-full"
            />
          </div>

          <div>
            <label htmlFor="pref-motion" className="block text-xs font-medium text-[#A3B0C4]">
              Intensidad de animaciones
            </label>
            <select
              id="pref-motion"
              value={preferences.motionLevel}
              onChange={(e) => onUpdatePreferences({ motionLevel: e.target.value as MotionLevel })}
              className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-[#0D1118] px-3.5 py-2.5 text-sm text-[#F1F5FA] focus:border-[#94B4D4] focus:outline-none"
            >
              <option value="full">Completa (cristal vivo y partículas)</option>
              <option value="subtle">Sutil (transiciones ligeras)</option>
            </select>
          </div>
        </div>

        <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5 text-sm">
          <label className="flex items-center justify-between gap-4">
            <div>
              <span className="block font-medium text-[#E8EEF7]">Vibración táctil</span>
              <span className="text-xs text-[#8E9CB2]">Respuesta física al pulsar botones en móviles compatibles</span>
            </div>
            <input
              type="checkbox"
              checked={preferences.hapticsEnabled}
              onChange={(e) => onUpdatePreferences({ hapticsEnabled: e.target.checked })}
              className="h-4.5 w-4.5 accent-[#E8EEF7]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 pt-2">
            <div>
              <span className="block font-medium text-[#E8EEF7]">Recordatorios serenos</span>
              <span className="text-xs text-[#8E9CB2]">Avisos suaves al acercarte al límite o completar una sesión</span>
            </div>
            <input
              type="checkbox"
              checked={preferences.remindersEnabled}
              onChange={(e) => onUpdatePreferences({ remindersEnabled: e.target.checked })}
              className="h-4.5 w-4.5 accent-[#E8EEF7]"
            />
          </label>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
          <span className="text-xs text-[#7E8C9F]">Restaura los datos iniciales de demostración si quieres empezar de cero.</span>
          <CrystalButton variant="ghost" size="sm" onClick={onResetDemo}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restablecer datos</span>
          </CrystalButton>
        </div>
      </CrystalCard>
    </div>
  );
}
