import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CALMA_EASE, CrystalButton } from './CrystalUI';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <CrystalButton
        variant={compact ? 'crystal' : 'primary'}
        size={compact ? 'sm' : 'md'}
        onClick={handleTrigger}
        ariaLabel="Instalar Calma en tu teléfono"
      >
        {isIOS ? <Share className="h-4 w-4" /> : <Download className="h-4 w-4" />}
        <span>{isInstallable ? 'Instalar app' : isIOS ? 'Instalar en iPhone' : 'Instalar en móvil'}</span>
      </CrystalButton>

      <AnimatePresence>
        {showGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            onClick={() => setShowGuide(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="install-guide-title"
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.28, ease: CALMA_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="crystal-surface-elevated w-full max-w-md rounded-3xl p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06]">
                    <Smartphone className="h-5 w-5 text-[#E8EEF7]" />
                  </div>
                  <div>
                    <h3 id="install-guide-title" className="text-lg font-semibold text-[#F1F5FA]">
                      Añadir Calma a tu móvil
                    </h3>
                    <p className="text-xs text-[#95A3B8]">Funciona como app nativa en iPhone y Android</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Cerrar guía de instalación"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#95A3B8] transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 space-y-4 text-sm text-[#C7D2E2]">
                <div className="border-b border-white/[0.07] pb-4">
                  <p className="font-medium text-[#E8EEF7]">iPhone (Safari)</p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[#A3B0C4]">
                    <li>Abre Calma en Safari y pulsa el botón Compartir.</li>
                    <li>Desplázate y elige Añadir a pantalla de inicio.</li>
                    <li>Confirma el nombre Calma para lanzarla a pantalla completa.</li>
                  </ol>
                </div>

                <div>
                  <p className="font-medium text-[#E8EEF7]">Android (Chrome / Edge)</p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[#A3B0C4]">
                    <li>Pulsa el menú de tres puntos en la esquina superior.</li>
                    <li>Selecciona Instalar aplicación o Añadir a pantalla de inicio.</li>
                    <li>La aplicación se guardará con acceso rápido y soporte sin conexión.</li>
                  </ol>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <CrystalButton variant="primary" size="md" onClick={() => setShowGuide(false)}>
                  Entendido
                </CrystalButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
