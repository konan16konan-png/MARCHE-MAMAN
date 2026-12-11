import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'compact';
}

export function PWAInstallButton({ variant = 'hero' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (isInstalled) {
    return null;
  }

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          variant === 'hero'
            ? 'inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold rounded-lg border border-[#d6dbd0] bg-white text-[#162019] hover:bg-[#eef0eb] transition-colors cursor-pointer whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#d6dbd0] bg-white text-[#162019] hover:bg-[#eef0eb] transition-colors cursor-pointer whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 text-[#1d5b3a] shrink-0" aria-hidden="true" />
        <span>Installer l’application</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white border border-[#e2e5dd] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#1d5b3a] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h3
                  id="pwa-guide-title"
                  className="font-serif text-xl font-semibold text-[#162019]"
                >
                  Installer Marché Maman
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer les instructions"
                className="p-1.5 rounded-lg text-[#525c55] hover:bg-[#f2f4ee] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && (
              <div className="mt-4 p-3.5 rounded-lg border border-[#e2e5dd] bg-[#f7f8f5] space-y-2.5">
                <p className="text-xs text-[#525c55] leading-relaxed">
                  L’installation directe est bloquée à l’intérieur d’une fenêtre d’aperçu.
                  Ouvrez l’application dans un onglet dédié pour lancer l’installation sur
                  votre appareil :
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Ouvrir l’application</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(appUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#d6dbd0] bg-white text-[#162019] hover:bg-[#eef0eb] cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#1d5b3a]" />
                        <span>Lien copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copier le lien</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {isIOS ? (
              <div className="mt-4 space-y-2.5 text-sm text-[#525c55] leading-relaxed">
                <p>Sur iPhone ou iPad (Safari) :</p>
                <ol className="list-decimal pl-5 space-y-1.5 text-[#162019]">
                  <li>
                    Appuyez sur le bouton <strong>Partager</strong> dans la barre Safari.
                  </li>
                  <li>
                    Choisissez <strong>Sur l’écran d’accueil</strong> puis{' '}
                    <strong>Ajouter</strong>.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-sm text-[#525c55] leading-relaxed">
                <p>Sur Android, Windows ou Mac (Chrome / Edge) :</p>
                <ol className="list-decimal pl-5 space-y-1.5 text-[#162019]">
                  <li>
                    Une fois dans l’onglet dédié, cliquez sur{' '}
                    <strong>Installer l’application</strong> ou sur l’icône d’installation
                    dans la barre d’adresse.
                  </li>
                  <li>
                    Sur mobile, vous pouvez aussi passer par le menu <strong>⋮</strong>{' '}
                    puis <strong>Installer l’application</strong>.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full py-2.5 rounded-lg bg-[#1d5b3a] text-white text-sm font-semibold hover:bg-[#15462c] transition-colors cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
}
