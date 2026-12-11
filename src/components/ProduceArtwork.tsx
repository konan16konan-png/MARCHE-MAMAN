import React, { useState } from 'react';
import { ShoppingBasket } from 'lucide-react';
import { ProduceIconKey } from '../types/market';

interface MarketImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function MarketImage({ src, alt, className = '', fallbackLabel }: MarketImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#eef1ea] to-[#e2e7dc] text-[#1d5b3a] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <ShoppingBasket className="w-8 h-8 mb-2 opacity-70" strokeWidth={1.5} />
        <span className="text-xs font-medium text-[#525c55] max-w-[18ch]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface ProduceIllustrationProps {
  iconKey: ProduceIconKey;
  className?: string;
}

export function ProduceIllustration({ iconKey, className = 'w-28 h-28' }: ProduceIllustrationProps) {
  switch (iconKey) {
    case 'tomato':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <circle cx="52" cy="64" r="24" fill="#D93B2B" />
          <circle cx="74" cy="68" r="20" fill="#E64B38" />
          <path d="M44 52c3-5 10-7 15-4" stroke="#F69B8E" strokeWidth="3" strokeLinecap="round" />
          <path d="M52 40l-4-9m4 9l6-8m-6 8l-9-3m9 3l8-2" stroke="#1D5B3A" strokeWidth="3" strokeLinecap="round" />
          <path d="M74 48l-3-7m3 7l5-6m-5 6l-7-2" stroke="#1D5B3A" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'okra':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <path d="M36 82c10-20 22-36 38-46 3-2 7 1 5 5-8 18-20 35-35 45-4 3-10-1-8-4z" fill="#3B8246" />
          <path d="M50 86c10-18 22-32 38-41 3-2 6 1 4 5-8 16-19 31-34 40-4 2-10-1-8-4z" fill="#4B9A56" />
          <path d="M42 78l24-30M56 81l24-27" stroke="#285E31" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'onion':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="32" ry="7" fill="#DCE1D6" />
          <path d="M60 30c-3 8-22 18-22 38 0 13 10 22 22 22s22-9 22-22c0-20-19-30-22-38z" fill="#8C3B5E" />
          <path d="M60 32c-2 10-11 21-11 36 0 11 5 20 11 22" stroke="#B66586" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M60 32c2 10 11 21 11 36 0 11-5 20-11 22" stroke="#6E2847" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M56 30l4-9 4 9" stroke="#6C7D5B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'pepper':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="32" ry="7" fill="#DCE1D6" />
          <path d="M40 48c0-7 8-10 14-7 4-3 8-3 12 0 6-3 14 0 14 7 2 18-2 36-11 40-4 2-7 1-9-1-2 2-5 3-9 1-9-4-13-22-11-40z" fill="#2E7D46" />
          <path d="M51 44c-2 14-1 28 3 39M69 44c2 14 1 28-3 39" stroke="#1E5B30" strokeWidth="2" strokeLinecap="round" />
          <path d="M60 41v-10c0-3 3-5 6-5" stroke="#1D5B3A" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'spinach':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <path d="M60 88c-22-6-30-26-20-44 6-11 20-16 20-16s14 5 20 16c10 18 2 38-20 44z" fill="#2A6F43" />
          <path d="M48 84c-16-8-22-22-14-36 5-8 14-12 14-12s12 8 14 22c2 13-5 22-14 26z" fill="#3A8E58" />
          <path d="M60 89V40M60 66l-10-9M60 56l11-9" stroke="#A6D9B2" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'mango':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="32" ry="7" fill="#DCE1D6" />
          <path d="M44 40c14-10 34-4 38 14 4 17-7 34-24 35-14 1-24-9-24-22 0-12 3-22 10-27z" fill="#E89E24" />
          <path d="M44 42c7-6 18-6 25 0 6 5 7 14 3 21" stroke="#F4BE52" strokeWidth="4" strokeLinecap="round" />
          <path d="M62 34c4-7 12-9 18-6-3 7-10 10-18 6z" fill="#2F7A47" />
        </svg>
      );
    case 'pineapple':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="98" rx="30" ry="6" fill="#DCE1D6" />
          <path d="M60 22l-8 18-12-8 10 16H70l10-16-12 8-8-18z" fill="#2E7D46" />
          <rect x="40" y="46" width="40" height="46" rx="18" fill="#DDA024" />
          <path d="M45 58l30 22M45 78l30-22M60 48v42" stroke="#B67A11" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'papaya':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <ellipse cx="60" cy="62" rx="22" ry="29" fill="#E58B2E" />
          <ellipse cx="60" cy="63" rx="13" ry="21" fill="#F2B15B" />
          <circle cx="57" cy="56" r="2.2" fill="#2B2118" />
          <circle cx="63" cy="60" r="2.2" fill="#2B2118" />
          <circle cx="58" cy="66" r="2.2" fill="#2B2118" />
          <circle cx="62" cy="72" r="2.2" fill="#2B2118" />
          <circle cx="56" cy="76" r="2.2" fill="#2B2118" />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <path d="M36 74c14 14 38 11 50-16 3-7 1-14-3-16-4 14-18 26-38 24-6 0-11 4-9 8z" fill="#E8C233" />
          <path d="M32 62c14 12 36 8 46-16 2-6 0-12-4-14-4 13-16 24-35 22-5 0-9 4-7 8z" fill="#F2D24B" />
          <path d="M77 33l6-5" stroke="#6E5722" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'plantain':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="36" ry="7" fill="#DCE1D6" />
          <path d="M28 76c16 14 44 10 58-22 3-7 0-14-4-15-5 15-21 29-45 27-7 0-11 6-9 10z" fill="#DFAA28" />
          <path d="M36 62c14 11 36 7 48-19 2-5 0-10-3-12-4 13-18 24-37 22-6 0-10 5-8 9z" fill="#ECC03F" />
          <path d="M84 31l5-5" stroke="#5A4519" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'yam':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="36" ry="7" fill="#DCE1D6" />
          <path d="M30 66c0-14 15-22 33-20 17 2 29 10 28 24-1 14-16 20-34 18-17-2-27-9-27-22z" fill="#7D583B" />
          <path d="M44 58l8 3M63 54l10 2M52 72l11-2" stroke="#5E4028" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'cassava':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <path d="M28 72c6-16 26-26 48-24 11 1 16 10 12 20-6 15-26 22-46 19-10-2-17-7-14-15z" fill="#EFE4C7" stroke="#CBB991" strokeWidth="2.5" />
          <circle cx="48" cy="68" r="2.5" fill="#CBB991" />
          <circle cx="62" cy="64" r="2.5" fill="#CBB991" />
          <circle cx="72" cy="72" r="2.5" fill="#CBB991" />
          <circle cx="56" cy="77" r="2.5" fill="#CBB991" />
        </svg>
      );
    case 'rice':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <path d="M36 44h48l6 44H30l6-44z" fill="#DED7C8" />
          <path d="M40 44c6-8 34-8 40 0" fill="#F8F6F0" />
          <rect x="44" y="57" width="32" height="16" rx="4" fill="#1D5B3A" opacity="0.16" />
          <path d="M40 44h40" stroke="#A69B84" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'fish':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="36" ry="7" fill="#DCE1D6" />
          <path d="M26 62c14-16 38-20 56-6l14-10-4 16 4 16-14-10c-18 14-42 10-56-6z" fill="#6F8FA4" />
          <path d="M34 62c12-10 29-12 43-2" stroke="#B7CDD9" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="38" cy="59" r="2.5" fill="#162019" />
          <path d="M48 53c3 5 3 13 0 18" stroke="#4D6C80" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'chicken':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <path d="M38 66c0-15 12-26 26-26 12 0 21 9 21 21 0 13-11 23-24 23-14 0-23-7-23-18z" fill="#E3B389" />
          <path d="M80 68l13 10" stroke="#F4EFE4" strokeWidth="7" strokeLinecap="round" />
          <circle cx="94" cy="80" r="4" fill="#F4EFE4" />
          <path d="M50 53c5-5 13-6 19-3" stroke="#F2D2B4" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'ginger':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="34" ry="7" fill="#DCE1D6" />
          <path d="M34 68c0-9 8-14 16-12 2-10 10-16 18-13 6 2 8 9 6 15 9-2 16 4 14 12-2 9-12 13-22 10-7 6-20 7-26 1-5-4-6-9-6-13z" fill="#C9A25B" />
          <path d="M46 66l12-4M63 60l6-7" stroke="#A6803E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'chili':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="32" ry="7" fill="#DCE1D6" />
          <path d="M44 48c10-6 25 2 29 17 3 12-1 22-8 24-5 1-8-6-12-16-4-10-15-19-9-25z" fill="#D13127" />
          <path d="M44 48l-6-9" stroke="#1D5B3A" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M62 56c4 6 5 14 4 21" stroke="#EE7A6F" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'hibiscus':
    default:
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
          <ellipse cx="60" cy="96" rx="32" ry="7" fill="#DCE1D6" />
          <path d="M60 36c9 0 15 9 12 19 9 1 15 10 11 19-4 8-14 11-23 6-9 5-19 2-23-6-4-9 2-18 11-19-3-10 3-19 12-19z" fill="#8C1D3F" />
          <circle cx="60" cy="61" r="6" fill="#D99B26" />
        </svg>
      );
  }
}
