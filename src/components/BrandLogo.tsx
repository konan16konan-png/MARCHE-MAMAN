import React from 'react';
import { Download, X } from 'lucide-react';
import { MarketImage } from './ProduceArtwork';

export const BRAND_LOGO_IMAGE = '/src/assets/images/logo_marche_maman_1796906408234.jpg';

export function BrandLogoMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Botanical leaves */}
      <path
        d="M32 14c-4-6-12-7-14-3 3 4 9 6 14 3z"
        fill="#1D5B3A"
      />
      <path
        d="M32 14c4-7 11-9 14-5-2 5-8 8-14 5z"
        fill="#C47F17"
      />
      <path
        d="M32 24V13"
        stroke="#1D5B3A"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Basket handle arch */}
      <path
        d="M20 29c0-7 5-13 12-13s12 6 12 13"
        stroke="#1D5B3A"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Basket rim */}
      <rect
        x="10"
        y="28"
        width="44"
        height="5"
        rx="2.5"
        fill="#1D5B3A"
      />
      {/* Woven basket bowl */}
      <path
        d="M14 33c1 12 8 20 18 20s17-8 18-20"
        stroke="#1D5B3A"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M23 33v16M32 33v19M41 33v16M16 40h32M20 47h24"
        stroke="#1D5B3A"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Accent berries */}
      <circle cx="17" cy="21" r="2.2" fill="#C47F17" />
      <circle cx="47" cy="21" r="2.2" fill="#C47F17" />
    </svg>
  );
}

interface BrandLogoModalProps {
  open: boolean;
  onClose: () => void;
}

export function BrandLogoModal({ open, onClose }: BrandLogoModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-logo-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white border border-[#e2e5dd] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#525c55]">Identité visuelle</p>
            <h2
              id="brand-logo-title"
              className="mt-1 font-serif text-xl font-semibold text-[#162019]"
            >
              Logo officiel Marché Maman
            </h2>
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

        <div className="mt-5 aspect-square rounded-xl overflow-hidden border border-[#e2e5dd] bg-[#f7f8f5]">
          <MarketImage
            src={BRAND_LOGO_IMAGE}
            alt="Logo officiel Marché Maman — Panier tressé et feuilles fraîches"
            fallbackLabel="Logo Marché Maman"
            className="w-full h-full object-cover"
          />
        </div>

        <p className="mt-4 text-xs text-[#525c55] leading-relaxed">
          Palette officielle : Vert Forêt (<span className="font-mono">#1D5B3A</span>),
          Safran (<span className="font-mono">#C47F17</span>) et Lin Naturel (
          <span className="font-mono">#F7F8F5</span>).
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={BRAND_LOGO_IMAGE}
            download="logo-marche-maman.jpg"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold hover:bg-[#15462c] transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Télécharger (JPG)</span>
          </a>
          <a
            href="/icon.svg"
            download="logo-marche-maman.svg"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#d6dbd0] bg-white text-[#162019] text-xs font-semibold hover:bg-[#eef0eb] transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#1d5b3a]" />
            <span>Télécharger (SVG)</span>
          </a>
        </div>
      </div>
    </div>
  );
}
