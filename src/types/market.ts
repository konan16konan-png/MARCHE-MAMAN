export type CategoryId =
  | 'all'
  | 'legumes'
  | 'fruits'
  | 'vivres'
  | 'proteines'
  | 'epices';

export type ProduceIconKey =
  | 'tomato'
  | 'okra'
  | 'onion'
  | 'pepper'
  | 'spinach'
  | 'mango'
  | 'pineapple'
  | 'papaya'
  | 'banana'
  | 'plantain'
  | 'yam'
  | 'cassava'
  | 'rice'
  | 'fish'
  | 'chicken'
  | 'ginger'
  | 'chili'
  | 'hibiscus';

export interface Product {
  id: string;
  name: string;
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  origin: string;
  unit: string;
  price: number;
  freshnessNote: string;
  description: string;
  inStock: boolean;
  iconKey: ProduceIconKey;
  image: string;
  imagePosition?: string;
}

export interface MarketBasket {
  id: string;
  title: string;
  subtitle: string;
  servings: string;
  image: string;
  imageAlt: string;
  items: { productId: string; quantity: number }[];
  discountNote: string;
}

export interface CartItem {
  productId: string;
  name: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  iconKey: ProduceIconKey;
  categoryLabel: string;
  image?: string;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

export type DeliverySlot =
  | 'Cocody : 9h - 11h'
  | 'Plateau : 9h - 11h'
  | 'Abobo : 10h - 12h'
  | 'Adjamé : 10h - 12h'
  | 'Yopougon : 11h - 13h'
  | 'Treichville : 12h - 14h'
  | 'Marcory : 13h - 15h'
  | 'Koumassi : 13h - 15h'
  | 'Port-Bouët : 14h - 16h'
  | 'Bingerville : 14h - 16h'
  | 'Matin (8h - 11h)'
  | 'Midi (11h - 14h)'
  | 'Après-midi (15h - 18h)';

export interface NeighborhoodSchedule {
  neighborhood: string;
  windowLabel: string;
  slotValue: DeliverySlot;
}

export interface FamilyNote {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAtMs: number;
}

export interface FamilyList {
  id: string;
  shareCode: string;
  ownerId: string;
  title: string;
  memberIds: string[];
  items: OrderLineItem[];
  notes: FamilyNote[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyPromo {
  id: string;
  badge: string;
  headline: string;
  marketName: string;
  description: string;
  productId: string;
  discountPercent: number;
  promoPrice: number;
}

export interface FavoritePriceEntry {
  productId: string;
  savedPrice: number;
  savedAtMs: number;
}

export interface PriceDropAlert {
  product: Product;
  previousPrice: number;
  newPrice: number;
  savings: number;
}

export type PaymentMethod =
  | 'Paiement à la livraison'
  | 'Mobile Money à la livraison'
  | 'Wave (0150383311)';

export const WAVE_MERCHANT_NUMBER = '0150383311';
export const WAVE_MERCHANT_DISPLAY = '01 50 38 33 11';

export type OrderStatus =
  | 'confirmed'
  | 'preparing'
  | 'delivering'
  | 'delivered'
  | 'cancelled';

export interface CustomerProfile {
  userId: string;
  fullName: string;
  phone: string;
  neighborhood: string;
  address: string;
  deliveryNotes: string;
  birthMonthDay?: string;
  updatedAt?: unknown;
}

export interface SavedMarketList {
  id: string;
  userId: string;
  title: string;
  items: OrderLineItem[];
  totalEstimated: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LoyaltyAccount {
  userId: string;
  points: number;
  totalOrders: number;
  freeDeliveriesRedeemed: number;
  lastOrderId: string;
  lastWheelOrderId?: string;
  lastBirthdayYear?: number;
  lastReferralClaimId?: string;
  referralsCount?: number;
  updatedAt?: unknown;
}

export interface ReferralCodeDoc {
  id: string;
  code: string;
  ownerId: string;
  ownerName: string;
  createdAt?: unknown;
}

export interface ReferralRewardDoc {
  id: string;
  inviteeId: string;
  inviteeName: string;
  referrerId: string;
  code: string;
  orderId: string;
  pointsAwarded: number;
  claimedByReferrer: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WheelPrizeKind = 'points50' | 'free_mango' | 'discount10' | 'free_delivery';

export interface WheelVoucher {
  id: string;
  orderId: string;
  kind: WheelPrizeKind;
  label: string;
  used: boolean;
  wonAtMs: number;
}

export interface MarketOrder {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  phone: string;
  neighborhood: string;
  address: string;
  deliverySlot: DeliverySlot;
  paymentMethod: PaymentMethod;
  notes: string;
  items: OrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  pointsEarned?: number;
  loyaltyFreeDeliveryUsed?: boolean;
  driverName?: string;
  driverRating?: number;
  driverComment?: string;
  wheelRewardLabel?: string;
  weeklyChallengeFreeChicken?: boolean;
  referralCodeUsed?: string;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const LIMITS = {
  TITLE_MAX: 80,
  NAME_MIN: 2,
  NAME_MAX: 100,
  PHONE_MIN: 6,
  PHONE_MAX: 25,
  NEIGHBORHOOD_MIN: 2,
  NEIGHBORHOOD_MAX: 80,
  ADDRESS_MIN: 4,
  ADDRESS_MAX: 200,
  NOTES_MAX: 300,
  LIST_ITEMS_MAX: 40,
  ORDER_ITEMS_MAX: 50,
  FREE_DELIVERY_THRESHOLD: 25000,
  DELIVERY_FEE: 1000,
  LOYALTY_POINTS_PER_ORDER: 100,
  LOYALTY_FREE_DELIVERY_COST: 1000,
  LOYALTY_REFERRAL_POINTS: 200,
  LOYALTY_BIRTHDAY_POINTS: 500,
  LOYALTY_WHEEL_POINTS: 50,
} as const;

export function formatFCFA(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}
