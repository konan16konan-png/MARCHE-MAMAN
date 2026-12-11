import { MarketOrder, WheelPrizeKind, WheelVoucher } from '../types/market';

const WHEEL_VOUCHERS_KEY = 'marche_maman_wheel_vouchers_v1';
const PENDING_REFERRAL_KEY = 'marche_maman_pending_referral_v1';
const LOCAL_BIRTHDAY_KEY = 'marche_maman_birthday_mmdd_v1';
export const REWARDS_SYNC_EVENT = 'marche-maman-rewards-sync';

function notifyRewardsChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REWARDS_SYNC_EVENT));
  }
}

export function getWheelVouchers(): WheelVoucher[] {
  try {
    const raw = localStorage.getItem(WHEEL_VOUCHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addWheelVoucher(voucher: WheelVoucher): void {
  const current = getWheelVouchers().filter((v) => v.orderId !== voucher.orderId);
  try {
    localStorage.setItem(
      WHEEL_VOUCHERS_KEY,
      JSON.stringify([voucher, ...current].slice(0, 30))
    );
    notifyRewardsChange();
  } catch {
    // Ignore storage errors
  }
}

export function markWheelVoucherUsed(voucherId: string): void {
  const next = getWheelVouchers().map((v) =>
    v.id === voucherId ? { ...v, used: true } : v
  );
  try {
    localStorage.setItem(WHEEL_VOUCHERS_KEY, JSON.stringify(next));
    notifyRewardsChange();
  } catch {
    // Ignore storage errors
  }
}

export function hasOrderSpunWheel(orderId: string): boolean {
  return getWheelVouchers().some((v) => v.orderId === orderId);
}

export function getActiveUsableWheelVouchers(): WheelVoucher[] {
  return getWheelVouchers().filter(
    (v) => !v.used && v.kind !== 'points50'
  );
}

export function getWheelPrizeMeta(kind: WheelPrizeKind): {
  kind: WheelPrizeKind;
  label: string;
  shortLabel: string;
  color: string;
  textColor: string;
} {
  switch (kind) {
    case 'points50':
      return {
        kind,
        label: '+50 points fidélité',
        shortLabel: '+50 pts',
        color: '#f9f6ec',
        textColor: '#9a6310',
      };
    case 'free_mango':
      return {
        kind,
        label: '1 mangue Kent gratuite',
        shortLabel: '1 mangue',
        color: '#eef5f0',
        textColor: '#1d5b3a',
      };
    case 'discount10':
      return {
        kind,
        label: '-10% sur la prochaine commande',
        shortLabel: '-10%',
        color: '#f1f8fc',
        textColor: '#0b4f75',
      };
    case 'free_delivery':
      return {
        kind,
        label: 'Livraison gratuite offerte',
        shortLabel: 'Livraison 0F',
        color: '#fef3f2',
        textColor: '#b42318',
      };
  }
}

export function getStartOfWeekMs(now = new Date()): number {
  const d = new Date(now);
  const day = d.getDay(); // 0 = Sunday, 1 = Monday...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function getOrderTimestampMs(order: MarketOrder): number {
  const ts = order.createdAt as
    | Date
    | { toMillis?: () => number; toDate?: () => Date }
    | undefined;
  if (!ts) return Date.now();
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  return Date.now();
}

export interface WeeklyChallengeSummary {
  ordersThisWeek: number;
  claimedChickensThisWeek: number;
  availableFreeChicken: boolean;
  progressSlots: [boolean, boolean, boolean];
  remainingOrders: number;
}

/**
 * Weekly Challenge: "Commande 3 fois cette semaine = Tu gagnes un poulet gratuit"
 */
export function getWeeklyChallengeSummary(
  orders: MarketOrder[]
): WeeklyChallengeSummary {
  const weekStartMs = getStartOfWeekMs();
  const validWeekOrders = orders.filter(
    (o) => o.status !== 'cancelled' && getOrderTimestampMs(o) >= weekStartMs
  );
  const ordersThisWeek = validWeekOrders.length;
  const claimedChickensThisWeek = validWeekOrders.filter(
    (o) => Boolean(o.weeklyChallengeFreeChicken)
  ).length;

  // Every 3 orders in the week unlocks 1 free chicken; if not yet claimed, unlock it
  const earnedChickens = Math.floor(ordersThisWeek / 3);
  const availableFreeChicken = earnedChickens > claimedChickensThisWeek;
  const cycleCount = availableFreeChicken ? 3 : ordersThisWeek % 3;

  return {
    ordersThisWeek,
    claimedChickensThisWeek,
    availableFreeChicken,
    progressSlots: [cycleCount >= 1, cycleCount >= 2, cycleCount >= 3],
    remainingOrders: availableFreeChicken ? 0 : Math.max(0, 3 - cycleCount),
  };
}

export function getTodayMonthDay(now = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${m}-${d}`;
}

export function getSavedLocalBirthday(): string {
  try {
    return localStorage.getItem(LOCAL_BIRTHDAY_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLocalBirthday(mmdd: string): void {
  try {
    if (mmdd) {
      localStorage.setItem(LOCAL_BIRTHDAY_KEY, mmdd);
    } else {
      localStorage.removeItem(LOCAL_BIRTHDAY_KEY);
    }
    notifyRewardsChange();
  } catch {
    // Ignore storage errors
  }
}

export function getPendingReferralCode(): string {
  try {
    return localStorage.getItem(PENDING_REFERRAL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setPendingReferralCode(code: string): void {
  try {
    const clean = code.trim().toUpperCase();
    if (clean) {
      localStorage.setItem(PENDING_REFERRAL_KEY, clean);
    } else {
      localStorage.removeItem(PENDING_REFERRAL_KEY);
    }
    notifyRewardsChange();
  } catch {
    // Ignore storage errors
  }
}

export function buildDeterministicReferralCode(uid: string): string {
  const cleaned = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = (cleaned.slice(0, 6) || 'MAMAN1').padEnd(6, 'X');
  return `PAR-${suffix}`;
}
