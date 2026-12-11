import { DAILY_PROMO, PRODUCTS } from '../data/marketCatalog';
import {
  FavoritePriceEntry,
  PriceDropAlert,
  Product,
} from '../types/market';

const FAVORITES_KEY = 'marche_maman_favorites_v1';
const PRICE_DROPS_KEY = 'marche_maman_price_drops_v1';
export const FAVORITES_SYNC_EVENT = 'marche-maman-favorites-sync';

function notifyFavoritesChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FAVORITES_SYNC_EVENT));
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getFavorites(): FavoritePriceEntry[] {
  const list = readJson<FavoritePriceEntry[]>(FAVORITES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function getPriceDropOverrides(): Record<string, number> {
  const map = readJson<Record<string, number>>(PRICE_DROPS_KEY, {});
  return map && typeof map === 'object' ? map : {};
}

export function getEffectiveProductPrice(product: Product): {
  effectivePrice: number;
  originalPrice: number;
  badgeLabel?: string;
} {
  const drops = getPriceDropOverrides();
  const dropped = drops[product.id];
  if (typeof dropped === 'number' && dropped > 0 && dropped < product.price) {
    const pct = Math.round(((product.price - dropped) / product.price) * 100);
    return {
      effectivePrice: dropped,
      originalPrice: product.price,
      badgeLabel: `-${pct}% Baisse de prix`,
    };
  }

  if (product.id === DAILY_PROMO.productId) {
    return {
      effectivePrice: DAILY_PROMO.promoPrice,
      originalPrice: product.price,
      badgeLabel: `-${DAILY_PROMO.discountPercent}% Promo du jour`,
    };
  }

  return {
    effectivePrice: product.price,
    originalPrice: product.price,
  };
}

export function isProductFavorite(productId: string): boolean {
  return getFavorites().some((entry) => entry.productId === productId);
}

export function toggleFavoriteProduct(product: Product): boolean {
  const current = getFavorites();
  const exists = current.some((entry) => entry.productId === product.id);

  if (exists) {
    const next = current.filter((entry) => entry.productId !== product.id);
    writeJson(FAVORITES_KEY, next);
    notifyFavoritesChange();
    return false;
  }

  const { effectivePrice } = getEffectiveProductPrice(product);
  const next: FavoritePriceEntry[] = [
    {
      productId: product.id,
      savedPrice: effectivePrice,
      savedAtMs: Date.now(),
    },
    ...current,
  ];
  writeJson(FAVORITES_KEY, next);
  notifyFavoritesChange();
  return true;
}

/**
 * Triggers a market price drop so customers with favorites receive a price-drop alert.
 * Defaults to dropping tomatoes from 800 FCFA to 600 FCFA, plus any other favorited item.
 */
export function triggerMarketPriceDrop(targetProductId?: string): void {
  const currentDrops = { ...getPriceDropOverrides() };
  const favorites = getFavorites();

  const applyDropFor = (prodId: string) => {
    const prod = PRODUCTS.find((p) => p.id === prodId);
    if (!prod) return;
    if (prod.id === 'tomate-fraiche') {
      currentDrops[prod.id] = 600;
    } else {
      const reduced = Math.max(
        Math.round(prod.price * 0.72 / 50) * 50,
        Math.round(prod.price * 0.75 / 50) * 50
      );
      currentDrops[prod.id] = Math.min(prod.price - 100, reduced);
    }
  };

  if (targetProductId) {
    applyDropFor(targetProductId);
  } else if (favorites.length > 0) {
    favorites.forEach((fav) => applyDropFor(fav.productId));
  } else {
    applyDropFor('tomate-fraiche');
  }

  // Ensure tomato favorite exists if user had none yet when demoing price drop
  if (!targetProductId && favorites.length === 0) {
    writeJson(FAVORITES_KEY, [
      {
        productId: 'tomate-fraiche',
        savedPrice: 800,
        savedAtMs: Date.now() - 60000,
      },
    ]);
  }

  writeJson(PRICE_DROPS_KEY, currentDrops);
  notifyFavoritesChange();
}

export function resetPriceDrops(): void {
  writeJson(PRICE_DROPS_KEY, {});
  notifyFavoritesChange();
}

export function getActivePriceDropAlerts(): PriceDropAlert[] {
  const favorites = getFavorites();
  const alerts: PriceDropAlert[] = [];

  for (const fav of favorites) {
    const prod = PRODUCTS.find((p) => p.id === fav.productId);
    if (!prod) continue;
    const { effectivePrice } = getEffectiveProductPrice(prod);
    if (effectivePrice < fav.savedPrice) {
      alerts.push({
        product: prod,
        previousPrice: fav.savedPrice,
        newPrice: effectivePrice,
        savings: fav.savedPrice - effectivePrice,
      });
    }
  }

  return alerts;
}
