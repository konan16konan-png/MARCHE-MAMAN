import React from 'react';
import { Bookmark, Package, ShoppingBasket, Store } from 'lucide-react';

interface MobileBottomNavProps {
  activeSection: string;
  onNavigate: (target: string) => void;
}

export function MobileBottomNav({ activeSection, onNavigate }: MobileBottomNavProps) {
  const items = [
    { id: 'rayons', label: 'Rayons', Icon: Store },
    { id: 'paniers', label: 'Paniers', Icon: ShoppingBasket },
    { id: 'listes', label: 'Listes', Icon: Bookmark },
    { id: 'commandes', label: 'Commandes', Icon: Package },
  ];

  return (
    <nav
      aria-label="Navigation mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-[#e2e5dd] grid grid-cols-4 items-center"
    >
      {items.map(({ id, label, Icon }) => {
        const isActive = activeSection === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onNavigate(id)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              isActive ? 'text-[#1d5b3a] font-semibold' : 'text-[#525c55]'
            }`}
          >
            <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.7} aria-hidden="true" />
            <span className="text-[11px] leading-none whitespace-nowrap">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
