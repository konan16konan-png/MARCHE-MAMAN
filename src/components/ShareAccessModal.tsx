import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Globe, Share2, X } from 'lucide-react';
import QRCode from 'qrcode';

export const PUBLIC_APP_URL =
  'https://ais-pre-5oim474uv2h7ipidproxo7-351558819278.europe-west2.run.app';

export function resolvePublicAppUrl(): string {
  if (typeof window === 'undefined') return PUBLIC_APP_URL;
  const host = window.location.hostname;
  if (host.includes('ais-dev-') || host === 'localhost' || host === '127.0.0.1') {
    return PUBLIC_APP_URL;
  }
  return window.location.origin;
}

interface ShareAccessModalProps {
  open: boolean;
  onClose: () => void;
}

export function ShareAccessModal({ open, onClose }: ShareAccessModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const shareUrl = resolvePublicAppUrl();

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 440,
      margin: 2,
      color: {
        dark: '#162019',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('Erreur génération QR code :', err);
      });
    return () => {
      active = false;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const whatsappText = encodeURIComponent(
    `Faites vos courses du marché frais en ligne sur Marché Maman (légumes, fruits, vivres, poissons, épices — paiement Wave direct) : ${shareUrl}`
  );
  const whatsappUrl = `https://wa.me/?text=${whatsappText}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: 'Marché Maman — Courses du marché frais en ligne',
        text: 'Commandez vos courses du marché frais en ligne sur Marché Maman.',
        url: shareUrl,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-access-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white border border-[#e2e5dd] p-6 shadow-xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#1d5b3a] text-white flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#525c55]">Accès internet public</p>
              <h2
                id="share-access-title"
                className="font-serif text-xl font-semibold text-[#162019]"
              >
                Partager Marché Maman
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-[#525c55] hover:bg-[#f2f4ee] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-xs text-[#525c55] leading-relaxed">
          Vos clients et vos proches peuvent ouvrir Marché Maman depuis n’importe quel
          téléphone ou ordinateur via le lien ci-dessous ou en scannant ce QR code.
        </p>

        {/* QR Code */}
        <div className="mt-4 flex flex-col items-center rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] p-5">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code d'accès à Marché Maman"
              className="w-44 h-44 rounded-lg bg-white p-2 border border-[#e2e5dd]"
            />
          ) : (
            <div className="w-44 h-44 rounded-lg bg-white border border-[#e2e5dd] flex items-center justify-center text-xs text-[#525c55]">
              Génération du QR code…
            </div>
          )}
          <p className="mt-3 text-[11px] font-medium text-[#525c55] text-center">
            Scannez avec l’appareil photo du téléphone pour ouvrir le marché
          </p>
        </div>

        {/* Public URL copy bar */}
        <div className="mt-4">
          <label
            htmlFor="public-url-input"
            className="block text-xs font-medium text-[#525c55] mb-1.5"
          >
            Lien internet public
          </label>
          <div className="flex items-center gap-2">
            <input
              id="public-url-input"
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.target.select()}
              className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-[#d6dbd0] bg-[#f7f8f5] text-[#162019] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold hover:bg-[#15462c] transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copié</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copier</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold hover:bg-[#15462c] transition-colors whitespace-nowrap"
          >
            <Share2 className="w-4 h-4" />
            <span>Envoyer sur WhatsApp</span>
          </a>

          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#d6dbd0] bg-white text-[#162019] text-xs font-semibold hover:bg-[#eef0eb] transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4 text-[#1d5b3a]" />
            <span>Ouvrir le site public</span>
          </a>

          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download="qr-marche-maman.png"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#d6dbd0] bg-white text-[#162019] text-xs font-semibold hover:bg-[#eef0eb] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[#1d5b3a]" />
              <span>Télécharger le QR (PNG)</span>
            </a>
          )}

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#d6dbd0] bg-white text-[#162019] text-xs font-semibold hover:bg-[#eef0eb] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#1d5b3a]" />
              <span>Partager…</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
