import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { BrandLogoMark } from './BrandLogo';
import { WaveBadgeIcon } from './WavePayModal';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  onOpenWave: () => void;
  onNavigate: (sectionId: string) => void;
}

export function Header({
  cartCount,
  onOpenCart,
  onOpenWave,
  onNavigate,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#f7f8f5]/95 backdrop-blur-sm border-b border-[#e2e5dd]">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single brand element */}
        <a
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('accueil');
          }}
          className="inline-flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight text-[#162019] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1d5b3a]"
        >
          <BrandLogoMark className="w-7 h-7 shrink-0" />
          <span>Marché Maman</span>
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#525c55]"
        >
          <a
            href="#rayons"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('rayons');
            }}
            className="hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Rayons
          </a>
          <a
            href="#paniers"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('paniers');
            }}
            className="hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Paniers
          </a>
          <a
            href="#espace-marche"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('listes');
            }}
            className="hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Listes
          </a>
          <a
            href="#espace-marche"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('commandes');
            }}
            className="hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Commandes
          </a>
          <a
            href="#espace-marche"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('compte');
            }}
            className="hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Compte
          </a>
        </nav>

        {/* Zone 3: Quick Wave & Cart actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenWave}
            aria-label="Payer avec Wave"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-[#b6ddf2] bg-[#f1f8fc] text-[#0b4f75] hover:bg-[#e1f1fa] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b6ea6]"
          >
            <WaveBadgeIcon className="w-4 h-4 shrink-0" />
            <span>Wave</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b3a]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Panier</span>
            <span className="tabular-nums font-mono text-xs bg-white/15 px-1.5 py-0.5 rounded">
              {cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
