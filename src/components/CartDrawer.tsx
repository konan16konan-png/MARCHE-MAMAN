import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  COURIER_ROSTER,
  getScheduleForNeighborhood,
  NEIGHBORHOODS,
  NEIGHBORHOOD_SCHEDULES,
  PRODUCTS,
} from '../data/marketCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { enqueueCreateList, flushOutboxToFirestore } from '../lib/localListsSync';
import {
  getActiveUsableWheelVouchers,
  getPendingReferralCode,
  getWeeklyChallengeSummary,
  markWheelVoucherUsed,
  REWARDS_SYNC_EVENT,
  setPendingReferralCode,
} from '../lib/rewardsAndChallenges';
import { WaveBadgeIcon } from './WavePayModal';
import {
  CartItem,
  CustomerProfile,
  DeliverySlot,
  formatFCFA,
  LIMITS,
  LoyaltyAccount,
  MarketOrder,
  PaymentMethod,
  sanitizeText,
  WAVE_MERCHANT_DISPLAY,
  WAVE_MERCHANT_NUMBER,
  WheelVoucher,
} from '../types/market';
import { MarketImage } from './ProduceArtwork';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  user: User | null;
  profile: CustomerProfile | null;
  loyalty: LoyaltyAccount | null;
  orders?: MarketOrder[];
  onSignIn: () => Promise<void>;
  onOrderCreated: (order: MarketOrder) => void;
  onNavigateToOrders: () => void;
  onOpenWheel?: (order: MarketOrder) => void;
  waveCheckoutTrigger?: number;
}

const NEIGHBORHOOD_SLOT_OPTIONS = NEIGHBORHOOD_SCHEDULES;

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'Wave (0150383311)', label: 'Wave — Paiement direct (01 50 38 33 11)' },
  { value: 'Paiement à la livraison', label: 'Paiement en espèces à la livraison' },
  { value: 'Mobile Money à la livraison', label: 'Mobile Money à la livraison' },
];

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  user,
  profile,
  loyalty,
  orders = [],
  onSignIn,
  onOrderCreated,
  onNavigateToOrders,
  onOpenWheel,
  waveCheckoutTrigger = 0,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [savingList, setSavingList] = useState(false);
  const [showSaveListForm, setShowSaveListForm] = useState(false);
  const [listTitle, setListTitle] = useState('');
  const [listSavedMsg, setListSavedMsg] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [neighborhood, setNeighborhood] = useState(NEIGHBORHOODS[0]);
  const [address, setAddress] = useState('');
  const [deliverySlot, setDeliverySlot] = useState<DeliverySlot>(
    getScheduleForNeighborhood(NEIGHBORHOODS[0]).slotValue
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    'Wave (0150383311)'
  );
  const [waveSenderPhone, setWaveSenderPhone] = useState('');
  const [copiedWave, setCopiedWave] = useState(false);
  const [notes, setNotes] = useState('');
  const [referralCodeInput, setReferralCodeInput] = useState(() =>
    getPendingReferralCode()
  );
  const [wheelVouchers, setWheelVouchers] = useState<WheelVoucher[]>(() =>
    getActiveUsableWheelVouchers()
  );
  const [selectedVoucherId, setSelectedVoucherId] = useState<string>('');
  const [saveProfile, setSaveProfile] = useState(true);
  const [useLoyaltyReward, setUseLoyaltyReward] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<MarketOrder | null>(null);
  const [confirmedPointsBalance, setConfirmedPointsBalance] = useState<number | null>(null);

  useEffect(() => {
    const syncRewards = () => {
      const list = getActiveUsableWheelVouchers();
      setWheelVouchers(list);
      const pendingRef = getPendingReferralCode();
      if (pendingRef) setReferralCodeInput((prev) => prev || pendingRef);
    };
    syncRewards();
    window.addEventListener(REWARDS_SYNC_EVENT, syncRewards);
    return () => window.removeEventListener(REWARDS_SYNC_EVENT, syncRewards);
  }, [open]);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.fullName);
      setPhone((prev) => prev || profile.phone);
      if (profile.neighborhood) {
        setNeighborhood(profile.neighborhood);
        setDeliverySlot(getScheduleForNeighborhood(profile.neighborhood).slotValue);
      }
      setAddress((prev) => prev || profile.address);
      setNotes((prev) => prev || profile.deliveryNotes);
    } else if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
  }, [profile, user]);

  useEffect(() => {
    if (!open && step === 'confirmed') {
      setStep('cart');
    }
  }, [open, step]);

  useEffect(() => {
    if (waveCheckoutTrigger > 0 && items.length > 0) {
      setPaymentMethod('Wave (0150383311)');
      setStep('checkout');
    }
  }, [waveCheckoutTrigger, items.length]);

  if (!open) return null;

  const selectedVoucher =
    wheelVouchers.find((v) => v.id === selectedVoucherId) ?? null;
  const weeklyChallenge = getWeeklyChallengeSummary(orders);
  const hasWeeklyFreeChicken = weeklyChallenge.availableFreeChicken;

  const rawSubtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const discountedSubtotal =
    selectedVoucher?.kind === 'discount10'
      ? items.reduce(
          (sum, item) => sum + Math.round(item.unitPrice * 0.9) * item.quantity,
          0
        )
      : rawSubtotal;
  const subtotal = discountedSubtotal;
  const loyaltyPoints = loyalty?.points ?? 0;
  const canRedeemLoyalty =
    Boolean(user) &&
    loyaltyPoints >= LIMITS.LOYALTY_FREE_DELIVERY_COST &&
    subtotal < LIMITS.FREE_DELIVERY_THRESHOLD &&
    selectedVoucher?.kind !== 'free_delivery' &&
    items.length > 0;
  const applyLoyaltyReward = useLoyaltyReward && canRedeemLoyalty;

  const deliveryFee =
    items.length === 0
      ? 0
      : subtotal >= LIMITS.FREE_DELIVERY_THRESHOLD ||
        applyLoyaltyReward ||
        selectedVoucher?.kind === 'free_delivery'
      ? 0
      : LIMITS.DELIVERY_FEE;
  const total = subtotal + deliveryFee;
  const remainingForFree = Math.max(0, LIMITS.FREE_DELIVERY_THRESHOLD - subtotal);

  const handleSaveAsList = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizeText(listTitle, LIMITS.TITLE_MAX);
    if (!cleanTitle || items.length === 0) return;
    setSavingList(true);
    setListSavedMsg('');
    try {
      const boundedItems = items.slice(0, LIMITS.LIST_ITEMS_MAX).map((item) => ({
        productId: sanitizeText(item.productId, 64),
        name: sanitizeText(item.name, 100),
        quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
        unit: sanitizeText(item.unit, 30),
        unitPrice: Math.max(0, item.unitPrice),
      }));
      enqueueCreateList({
        userId: user?.uid ?? null,
        title: cleanTitle,
        items: boundedItems,
      });

      const isOnline = typeof navigator === 'undefined' || navigator.onLine;
      if (user && isOnline) {
        const result = await flushOutboxToFirestore(user);
        setListSavedMsg(
          result.failedCount === 0
            ? `Liste « ${cleanTitle} » enregistrée et synchronisée.`
            : `Liste « ${cleanTitle} » enregistrée localement (synchronisation en attente).`
        );
      } else {
        setListSavedMsg(
          `Liste « ${cleanTitle} » enregistrée hors ligne sur cet appareil.`
        );
      }

      setListTitle('');
      setShowSaveListForm(false);
    } finally {
      setSavingList(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!user) {
      setFormError('Veuillez vous connecter avec Google pour valider la commande.');
      return;
    }

    const cleanName = sanitizeText(customerName, LIMITS.NAME_MAX);
    const cleanPhone = sanitizeText(phone, LIMITS.PHONE_MAX);
    const cleanNeighborhood = sanitizeText(neighborhood, LIMITS.NEIGHBORHOOD_MAX);
    const cleanAddress = sanitizeText(address, LIMITS.ADDRESS_MAX);
    const cleanWaveSender = sanitizeText(waveSenderPhone, 30);
    const rawUserNotes = sanitizeText(notes, LIMITS.NOTES_MAX);
    const bonusPrefixes: string[] = [];
    if (paymentMethod === 'Wave (0150383311)' && cleanWaveSender) {
      bonusPrefixes.push(`Wave émetteur : ${cleanWaveSender}`);
    }
    if (selectedVoucher?.kind === 'free_mango') {
      bonusPrefixes.push('Cadeau Roue : 1 mangue Kent gratuite');
    } else if (selectedVoucher?.kind === 'discount10') {
      bonusPrefixes.push('Cadeau Roue : -10% appliqué');
    } else if (selectedVoucher?.kind === 'free_delivery') {
      bonusPrefixes.push('Cadeau Roue : livraison gratuite');
    }
    if (hasWeeklyFreeChicken) {
      bonusPrefixes.push('Défi 3/3 : 1 poulet fermier gratuit');
    }
    if (rawUserNotes) {
      bonusPrefixes.push(rawUserNotes);
    }
    const cleanNotes = sanitizeText(bonusPrefixes.join(' · '), LIMITS.NOTES_MAX);
    const cleanRefCode = referralCodeInput.trim().toUpperCase();

    if (cleanName.length < LIMITS.NAME_MIN) {
      setFormError('Veuillez saisir votre nom complet (minimum 2 caractères).');
      return;
    }
    if (cleanPhone.length < LIMITS.PHONE_MIN) {
      setFormError('Veuillez saisir un numéro de téléphone valide.');
      return;
    }
    if (cleanAddress.length < LIMITS.ADDRESS_MIN) {
      setFormError('Veuillez préciser votre adresse ou un repère de livraison.');
      return;
    }
    if (items.length === 0) {
      setFormError('Votre panier est vide.');
      return;
    }

    setSubmitting(true);
    try {
      const randomDigits = Math.floor(100000 + Math.random() * 900000);
      const orderNumber = `MM-${randomDigits}`;
      let orderItems = items.slice(0, LIMITS.ORDER_ITEMS_MAX).map((item) => ({
        productId: sanitizeText(item.productId, 64),
        name: sanitizeText(item.name, 100),
        quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
        unit: sanitizeText(item.unit, 30),
        unitPrice:
          selectedVoucher?.kind === 'discount10'
            ? Math.round(Math.max(0, item.unitPrice) * 0.9)
            : Math.max(0, item.unitPrice),
      }));
      let verifiedSubtotal = subtotal;

      // Authoritative server-side price & delivery fee calculation when online
      try {
        const quoteResp = await fetch('/api/orders/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: orderItems.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
            })),
          }),
        });
        if (quoteResp.ok) {
          const quoteData = (await quoteResp.json()) as {
            items: typeof orderItems;
            subtotal: number;
          };
          if (Array.isArray(quoteData.items) && quoteData.items.length > 0) {
            orderItems = quoteData.items.map((i) => ({
              productId: sanitizeText(i.productId, 64),
              name: sanitizeText(i.name, 100),
              quantity: Math.min(99, Math.max(1, Math.round(i.quantity))),
              unit: sanitizeText(i.unit, 30),
              unitPrice: Math.max(0, i.unitPrice),
            }));
            verifiedSubtotal = quoteData.subtotal;
          }
        }
      } catch {
        // Offline PWA fallback uses client-side catalog calculation
      }

      const loyaltyRef = doc(db, 'users', user.uid, 'private', 'loyalty');
      const loyaltySnap = await getDoc(loyaltyRef);
      const currentPoints = loyaltySnap.exists()
        ? Number(loyaltySnap.data()?.points ?? 0)
        : 0;
      const currentTotalOrders = loyaltySnap.exists()
        ? Number(loyaltySnap.data()?.totalOrders ?? 0)
        : 0;
      const currentRedeemed = loyaltySnap.exists()
        ? Number(loyaltySnap.data()?.freeDeliveriesRedeemed ?? 0)
        : 0;

      const actuallyRedeem =
        Boolean(useLoyaltyReward) &&
        loyaltySnap.exists() &&
        currentPoints >= LIMITS.LOYALTY_FREE_DELIVERY_COST &&
        verifiedSubtotal < LIMITS.FREE_DELIVERY_THRESHOLD &&
        selectedVoucher?.kind !== 'free_delivery';

      const finalDeliveryFee =
        verifiedSubtotal >= LIMITS.FREE_DELIVERY_THRESHOLD ||
        actuallyRedeem ||
        selectedVoucher?.kind === 'free_delivery'
          ? 0
          : LIMITS.DELIVERY_FEE;
      const finalTotal = verifiedSubtotal + finalDeliveryFee;
      const nextPoints = actuallyRedeem
        ? currentPoints -
          LIMITS.LOYALTY_FREE_DELIVERY_COST +
          LIMITS.LOYALTY_POINTS_PER_ORDER
        : currentPoints + LIMITS.LOYALTY_POINTS_PER_ORDER;

      // Validate neighbor referral code if provided
      let validReferrerId = '';
      if (/^PAR-[A-Z0-9]{4,10}$/.test(cleanRefCode)) {
        try {
          const refSnap = await getDoc(doc(db, 'referralCodes', cleanRefCode));
          if (refSnap.exists()) {
            const ownerId = String(refSnap.data()?.ownerId ?? '');
            if (ownerId && ownerId !== user.uid) {
              const existingClaimSnap = await getDoc(
                doc(db, 'referralRewards', user.uid)
              );
              if (!existingClaimSnap.exists()) {
                validReferrerId = ownerId;
              }
            }
          }
        } catch {
          // Ignore invalid or unreachable referral code lookup
        }
      }

      const assignedDriver =
        COURIER_ROSTER[Math.floor(Math.random() * COURIER_ROSTER.length)] ??
        'Kouassi Yao';

      const orderRef = doc(collection(db, 'orders'));
      const orderPayload = {
        orderNumber,
        userId: user.uid,
        customerName: cleanName,
        phone: cleanPhone,
        neighborhood: cleanNeighborhood,
        address: cleanAddress,
        deliverySlot,
        paymentMethod,
        notes: cleanNotes,
        items: orderItems,
        subtotal: verifiedSubtotal,
        deliveryFee: finalDeliveryFee,
        total: finalTotal,
        pointsEarned: LIMITS.LOYALTY_POINTS_PER_ORDER,
        loyaltyFreeDeliveryUsed: actuallyRedeem,
        driverName: assignedDriver,
        weeklyChallengeFreeChicken: hasWeeklyFreeChicken,
        ...(validReferrerId ? { referralCodeUsed: cleanRefCode } : {}),
        status: 'confirmed' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.set(orderRef, orderPayload);

      if (validReferrerId) {
        batch.set(doc(db, 'referralRewards', user.uid), {
          inviteeId: user.uid,
          inviteeName: cleanName.slice(0, 60) || 'Voisine',
          referrerId: validReferrerId,
          code: cleanRefCode,
          orderId: orderRef.id,
          pointsAwarded: LIMITS.LOYALTY_REFERRAL_POINTS,
          claimedByReferrer: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (loyaltySnap.exists()) {
        batch.update(loyaltyRef, {
          points: nextPoints,
          totalOrders: currentTotalOrders + 1,
          freeDeliveriesRedeemed: currentRedeemed + (actuallyRedeem ? 1 : 0),
          lastOrderId: orderRef.id,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(loyaltyRef, {
          userId: user.uid,
          points: LIMITS.LOYALTY_POINTS_PER_ORDER,
          totalOrders: 1,
          freeDeliveriesRedeemed: 0,
          lastOrderId: orderRef.id,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (selectedVoucher) {
        markWheelVoucherUsed(selectedVoucher.id);
        setSelectedVoucherId('');
      }
      if (validReferrerId) {
        setPendingReferralCode('');
        setReferralCodeInput('');
      }

      // Notify backend server dispatch queue (best-effort)
      void fetch('/api/orders/notify-wave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber,
          customerName: cleanName,
          deliverySlot,
          paymentMethod,
          total: finalTotal,
        }),
      }).catch(() => undefined);

      if (saveProfile) {
        try {
          await setDoc(doc(db, 'users', user.uid, 'private', 'profile'), {
            userId: user.uid,
            fullName: cleanName,
            phone: cleanPhone,
            neighborhood: cleanNeighborhood,
            address: cleanAddress,
            deliveryNotes: rawUserNotes,
            ...(profile?.birthMonthDay
              ? { birthMonthDay: profile.birthMonthDay }
              : {}),
            updatedAt: serverTimestamp(),
          });
        } catch (profileErr) {
          handleFirestoreError(
            profileErr,
            OperationType.WRITE,
            `users/${user.uid}/private/profile`
          );
        }
      }

      const createdOrder: MarketOrder = {
        id: orderRef.id,
        ...orderPayload,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      setConfirmedOrder(createdOrder);
      setConfirmedPointsBalance(nextPoints);
      setUseLoyaltyReward(false);
      onOrderCreated(createdOrder);
      onClearCart();
      setStep('confirmed');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'orders');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="Panier et commande"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full flex flex-col shadow-2xl border-l border-[#e2e5dd]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#e2e5dd] flex items-center justify-between">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                aria-label="Retour au panier"
                className="p-1.5 rounded-lg text-[#525c55] hover:text-[#162019] hover:bg-[#f2f4ee] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-serif text-xl font-semibold text-[#162019]">
              {step === 'cart' && 'Mon panier du marché'}
              {step === 'checkout' && 'Livraison & règlement'}
              {step === 'confirmed' && 'Commande confirmée'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panier"
            className="p-2 rounded-lg text-[#525c55] hover:text-[#162019] hover:bg-[#f2f4ee] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="py-16 text-center">
                  <div className="w-14 h-14 mx-auto rounded-full bg-[#f2f4ee] flex items-center justify-center text-[#1d5b3a] mb-4">
                    <ShoppingBag className="w-6 h-6" strokeWidth={1.6} />
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-[#162019]">
                    Votre panier est encore vide
                  </h3>
                  <p className="mt-2 text-sm text-[#525c55] max-w-xs mx-auto">
                    Parcourez les rayons frais ou choisissez un panier prêt à cuisiner pour
                    commencer vos courses.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Free delivery progress */}
                  <div className="p-3.5 rounded-lg bg-[#f3f5f0] border border-[#e2e5dd]">
                    <div className="flex items-center justify-between text-xs font-medium text-[#162019]">
                      <span>
                        {remainingForFree === 0
                          ? 'Livraison offerte débloquée'
                          : `Plus que ${formatFCFA(remainingForFree)} pour la livraison offerte`}
                      </span>
                      <span className="tabular-nums text-[#525c55]">
                        {Math.min(
                          100,
                          Math.round((subtotal / LIMITS.FREE_DELIVERY_THRESHOLD) * 100)
                        )}
                        %
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[#dce1d6] overflow-hidden">
                      <div
                        className="h-full bg-[#1d5b3a] transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            (subtotal / LIMITS.FREE_DELIVERY_THRESHOLD) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Loyalty points earn preview */}
                  <div className="px-3.5 py-2.5 rounded-lg bg-[#f9f6ec] border border-[#eadfb9] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles className="w-4 h-4 text-[#9a6310] shrink-0" />
                      <p className="text-xs text-[#4b3810] leading-snug">
                        <strong className="font-semibold">+{LIMITS.LOYALTY_POINTS_PER_ORDER} pts fidélité</strong>{' '}
                        offerts à la commande
                        {canRedeemLoyalty
                          ? ' · Livraison gratuite (1 000 pts) disponible !'
                          : ''}
                      </p>
                    </div>
                    {user && (
                      <span className="text-[11px] font-semibold tabular-nums text-[#7c4d08] whitespace-nowrap shrink-0">
                        {loyaltyPoints.toLocaleString('fr-FR')} pts
                      </span>
                    )}
                  </div>

                  {/* Items list */}
                  <ul className="divide-y divide-[#e2e5dd]">
                    {items.map((item) => {
                      const imgSrc =
                        item.image ||
                        PRODUCTS.find((p) => p.id === item.productId)?.image ||
                        '/src/assets/images/panier_legumes_frais_1796890635530.jpg';
                      return (
                      <li key={item.productId} className="py-4 flex items-center gap-4">
                        <div className="w-16 h-14 rounded-lg bg-[#f2f4ee] overflow-hidden shrink-0 border border-[#e2e5dd]">
                          <MarketImage
                            src={imgSrc}
                            alt={item.name}
                            fallbackLabel={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#162019] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#525c55] mt-0.5 tabular-nums">
                            {item.unit} · {formatFCFA(item.unitPrice)}
                          </p>
                          <div className="mt-2 flex items-center gap-3">
                            <div className="inline-flex items-center border border-[#d6dbd0] rounded-md">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.productId, -1)}
                                aria-label={`Retirer une unité de ${item.name}`}
                                className="p-1.5 text-[#162019] hover:bg-[#f2f4ee] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-7 text-center text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.productId, 1)}
                                aria-label={`Ajouter une unité de ${item.name}`}
                                className="p-1.5 text-[#162019] hover:bg-[#f2f4ee] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.productId)}
                              aria-label={`Supprimer ${item.name}`}
                              className="text-xs text-[#525c55] hover:text-[#b42318] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Retirer</span>
                            </button>
                          </div>
                        </div>
                        <div className="text-sm font-semibold text-[#162019] tabular-nums shrink-0">
                          {formatFCFA(item.unitPrice * item.quantity)}
                        </div>
                      </li>
                      );
                    })}
                  </ul>

                  {/* Save as recurring market list */}
                  <div className="pt-2">
                    {!showSaveListForm ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowSaveListForm(true);
                          setListSavedMsg('');
                        }}
                        className="inline-flex items-center gap-2 text-xs font-semibold text-[#1d5b3a] hover:underline cursor-pointer"
                      >
                        <BookmarkPlus className="w-4 h-4" />
                        <span>Enregistrer comme liste de marché récurrente</span>
                      </button>
                    ) : (
                      <form
                        onSubmit={handleSaveAsList}
                        className="p-3.5 rounded-lg border border-[#d6dbd0] bg-[#f7f8f5] space-y-2.5"
                      >
                        <label
                          htmlFor="save-list-title"
                          className="block text-xs font-semibold text-[#162019]"
                        >
                          Nom de la liste (ex. Courses du samedi)
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="save-list-title"
                            type="text"
                            maxLength={LIMITS.TITLE_MAX}
                            required
                            value={listTitle}
                            onChange={(e) => setListTitle(e.target.value)}
                            placeholder="Courses du week-end"
                            className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                          />
                          <button
                            type="submit"
                            disabled={savingList}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                          >
                            {savingList ? 'Sauvegarde...' : 'Enregistrer'}
                          </button>
                        </div>
                      </form>
                    )}
                    {listSavedMsg && (
                      <p className="mt-2 text-xs font-medium text-[#1d5b3a]">
                        {listSavedMsg}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              {!user && (
                <div className="p-4 rounded-lg border border-[#d6dbd0] bg-[#f3f5f0] space-y-3">
                  <p className="text-sm font-medium text-[#162019]">
                    Connectez-vous pour enregistrer votre commande et suivre la livraison.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer"
                  >
                    Continuer avec Google
                  </button>
                </div>
              )}

              <div>
                <label
                  htmlFor="co-name"
                  className="block text-xs font-semibold text-[#162019] mb-1.5"
                >
                  Nom complet du destinataire
                </label>
                <input
                  id="co-name"
                  type="text"
                  required
                  maxLength={LIMITS.NAME_MAX}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ex. Aminata Koné"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="co-phone"
                    className="block text-xs font-semibold text-[#162019] mb-1.5"
                  >
                    Téléphone
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    required
                    maxLength={LIMITS.PHONE_MAX}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="07 08 09 10 11"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="co-neighborhood"
                    className="block text-xs font-semibold text-[#162019] mb-1.5"
                  >
                    Commune / Quartier
                  </label>
                  <select
                    id="co-neighborhood"
                    value={neighborhood}
                    onChange={(e) => {
                      const nextN = e.target.value;
                      setNeighborhood(nextN);
                      setDeliverySlot(getScheduleForNeighborhood(nextN).slotValue);
                    }}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                  >
                    {NEIGHBORHOOD_SCHEDULES.map((sched) => (
                      <option key={sched.neighborhood} value={sched.neighborhood}>
                        {sched.neighborhood} ({sched.windowLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="co-address"
                  className="block text-xs font-semibold text-[#162019] mb-1.5"
                >
                  Adresse précise ou repère
                </label>
                <input
                  id="co-address"
                  type="text"
                  required
                  maxLength={LIMITS.ADDRESS_MAX}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rue, résidence, porte ou carrefour repère"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="block text-xs font-semibold text-[#162019]">
                    Créneau par quartier & heure d’arrivée
                  </span>
                  <span className="text-[11px] font-semibold text-[#1d5b3a]">
                    {getScheduleForNeighborhood(neighborhood).slotValue}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-0.5">
                  {NEIGHBORHOOD_SLOT_OPTIONS.map((sched) => (
                    <label
                      key={sched.slotValue}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                        deliverySlot === sched.slotValue
                          ? 'border-[#1d5b3a] bg-[#f2f6f3] font-semibold text-[#162019]'
                          : 'border-[#e2e5dd] bg-white text-[#525c55]'
                      }`}
                    >
                      <span className="truncate">{sched.slotValue}</span>
                      <input
                        type="radio"
                        name="deliverySlot"
                        value={sched.slotValue}
                        checked={deliverySlot === sched.slotValue}
                        onChange={() => {
                          setNeighborhood(sched.neighborhood);
                          setDeliverySlot(sched.slotValue);
                        }}
                        className="accent-[#1d5b3a] shrink-0"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#162019] mb-1.5">
                  Mode de règlement
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <label
                      key={method.value}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                        paymentMethod === method.value
                          ? 'border-[#1d5b3a] bg-[#f2f6f3] font-medium text-[#162019]'
                          : 'border-[#e2e5dd] bg-white text-[#525c55]'
                      }`}
                    >
                      <span>{method.label}</span>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={method.value}
                        checked={paymentMethod === method.value}
                        onChange={() => setPaymentMethod(method.value)}
                        className="accent-[#1d5b3a]"
                      />
                    </label>
                  ))}
                </div>

                {paymentMethod === 'Wave (0150383311)' && (
                  <div className="mt-3 p-4 rounded-xl border border-[#b6ddf2] bg-[#f1f8fc] space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#0b4f75]">
                          Transfert direct Wave
                        </p>
                        <p className="mt-1 text-xs text-[#31556b] leading-relaxed">
                          Ouvrez votre application Wave et envoyez{' '}
                          <strong className="tabular-nums text-[#0b4f75]">
                            {formatFCFA(total)}
                          </strong>{' '}
                          directement sur le numéro ci-dessous :
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white border border-[#cfe7f5]">
                      <span className="font-mono text-base font-semibold text-[#0b4f75] tracking-wide tabular-nums">
                        {WAVE_MERCHANT_DISPLAY}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(WAVE_MERCHANT_NUMBER);
                          setCopiedWave(true);
                          setTimeout(() => setCopiedWave(false), 1800);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#0b6ea6] text-white hover:bg-[#095985] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copiedWave ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copié</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copier le numéro</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="wave-sender-phone"
                        className="block text-xs font-medium text-[#0b4f75] mb-1"
                      >
                        Numéro Wave utilisé pour le paiement (optionnel)
                      </label>
                      <input
                        id="wave-sender-phone"
                        type="tel"
                        maxLength={25}
                        value={waveSenderPhone}
                        onChange={(e) => setWaveSenderPhone(e.target.value)}
                        placeholder="Ex. 07 08 09 10 11"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#cfe7f5] bg-white focus:outline-none focus:border-[#0b6ea6]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Loyalty Points Redemption & Reward Summary */}
              <div className="p-3.5 rounded-xl border border-[#eadfb9] bg-[#f9f6ec] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#9a6310] shrink-0" />
                    <span className="text-xs font-semibold text-[#4b3810]">
                      Points fidélité Marché Maman
                    </span>
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-[#7c4d08]">
                    {user
                      ? `${loyaltyPoints.toLocaleString('fr-FR')} pts`
                      : '+100 pts / commande'}
                  </span>
                </div>

                {user && loyaltyPoints >= LIMITS.LOYALTY_FREE_DELIVERY_COST ? (
                  subtotal >= LIMITS.FREE_DELIVERY_THRESHOLD ? (
                    <p className="text-xs text-[#5f4716] leading-relaxed">
                      Livraison déjà offerte dès 25 000 FCFA : gardez vos{' '}
                      <strong>1 000 pts</strong> pour une prochaine course (+100 pts ajoutés).
                    </p>
                  ) : (
                    <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-[#e3d39f] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useLoyaltyReward}
                        onChange={(e) => setUseLoyaltyReward(e.target.checked)}
                        className="mt-0.5 accent-[#1d5b3a]"
                      />
                      <span className="text-xs text-[#162019] leading-snug">
                        <strong className="font-semibold text-[#1d5b3a]">
                          Utiliser 1 000 points pour 1 livraison gratuite
                        </strong>{' '}
                        <span className="text-[#525c55]">
                          (économie de {formatFCFA(LIMITS.DELIVERY_FEE)} + 100 pts gagnés sur cette commande)
                        </span>
                      </span>
                    </label>
                  )
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#5f4716]">
                      {user
                        ? `Vous gagnerez +100 pts · Encore ${Math.max(
                            0,
                            LIMITS.LOYALTY_FREE_DELIVERY_COST - loyaltyPoints
                          )} pts pour débloquer 1 livraison gratuite.`
                        : 'Gagnez 100 points à chaque commande (1 000 points = 1 livraison gratuite).'}
                    </p>
                    {user && (
                      <div className="h-1.5 w-full rounded-full bg-[#e9dfbf] overflow-hidden">
                        <div
                          className="h-full bg-[#9a6310] transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              (loyaltyPoints / LIMITS.LOYALTY_FREE_DELIVERY_COST) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Weekly Challenge & Wheel Bonuses */}
              {(hasWeeklyFreeChicken || wheelVouchers.length > 0) && (
                <div className="p-3.5 rounded-xl border border-[#cce3d3] bg-[#eef5f0] space-y-2.5">
                  {hasWeeklyFreeChicken && (
                    <div className="flex items-start gap-2 text-xs text-[#1d5b3a]">
                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        <strong className="font-semibold">
                          Défi de la Semaine 3/3 réussi !
                        </strong>{' '}
                        1 poulet fermier gratuit est offert avec cette commande.
                      </span>
                    </div>
                  )}
                  {wheelVouchers.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#162019]">
                        Utiliser un cadeau gagné à la Roue :
                      </p>
                      <div className="space-y-1.5">
                        {wheelVouchers.map((voucher) => {
                          const checked = selectedVoucherId === voucher.id;
                          return (
                            <label
                              key={voucher.id}
                              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-[#cce3d3] text-xs cursor-pointer"
                            >
                              <span className="font-medium text-[#162019]">
                                {voucher.label}
                              </span>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedVoucherId(
                                    e.target.checked ? voucher.id : ''
                                  )
                                }
                                className="accent-[#1d5b3a]"
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="co-referral"
                  className="block text-xs font-semibold text-[#162019] mb-1.5"
                >
                  Code parrainage d’une voisine (optionnel)
                </label>
                <input
                  id="co-referral"
                  type="text"
                  maxLength={20}
                  value={referralCodeInput}
                  onChange={(e) =>
                    setReferralCodeInput(e.target.value.toUpperCase())
                  }
                  placeholder="Ex. PAR-XXXXXX (+200 pts pour votre voisine)"
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                />
              </div>

              <div>
                <label
                  htmlFor="co-notes"
                  className="block text-xs font-semibold text-[#162019] mb-1.5"
                >
                  Précisions de préparation (optionnel)
                </label>
                <textarea
                  id="co-notes"
                  rows={2}
                  maxLength={LIMITS.NOTES_MAX}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex. Plantains bien mûrs pour alloco, couper le poulet en 8 morceaux..."
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                />
              </div>

              {user && (
                <label className="flex items-center gap-2.5 text-xs text-[#525c55] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveProfile}
                    onChange={(e) => setSaveProfile(e.target.checked)}
                    className="accent-[#1d5b3a]"
                  />
                  <span>Mémoriser cette adresse pour mes prochaines commandes</span>
                </label>
              )}

              {formError && (
                <p className="text-xs font-medium text-[#b42318] bg-[#fef3f2] border border-[#fecdca] rounded-lg p-3">
                  {formError}
                </p>
              )}
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="py-6 space-y-6">
              <div className="flex items-start gap-3.5">
                <CheckCircle2 className="w-7 h-7 text-[#1d5b3a] shrink-0 mt-0.5" />
                <div>
                  <p className="font-mono text-xs font-medium text-[#1d5b3a]">
                    Commande {confirmedOrder.orderNumber} confirmée
                  </p>
                  <h3 className="font-serif text-2xl font-semibold text-[#162019] mt-1">
                    Merci, votre marché est en préparation
                  </h3>
                  <p className="text-sm text-[#525c55] mt-2 leading-relaxed">
                    Nos préparateurs sélectionnent vos produits frais dès maintenant pour le
                    créneau <strong>{confirmedOrder.deliverySlot}</strong>.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#525c55]">Livraison à</span>
                  <span className="font-medium text-[#162019] text-right">
                    {confirmedOrder.neighborhood} · {confirmedOrder.address}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525c55]">Règlement</span>
                  <span className="font-medium text-[#162019]">
                    {confirmedOrder.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#e2e5dd]">
                  <span className="font-semibold text-[#162019]">Total à régler</span>
                  <span className="font-semibold text-[#162019] tabular-nums">
                    {formatFCFA(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[#eadfb9] bg-[#f9f6ec] flex items-start gap-3">
                <Gift className="w-5 h-5 text-[#9a6310] shrink-0 mt-0.5" />
                <div className="text-xs text-[#4b3810] space-y-1">
                  <p className="font-semibold">
                    +{confirmedOrder.pointsEarned ?? LIMITS.LOYALTY_POINTS_PER_ORDER} points fidélité crédités !
                  </p>
                  {confirmedOrder.loyaltyFreeDeliveryUsed && (
                    <p>
                      Livraison gratuite appliquée grâce à vos 1 000 points fidélité.
                    </p>
                  )}
                  {confirmedPointsBalance !== null && (
                    <p className="tabular-nums">
                      Nouveau solde :{' '}
                      <strong>{confirmedPointsBalance.toLocaleString('fr-FR')} points</strong>{' '}
                      {confirmedPointsBalance >= LIMITS.LOYALTY_FREE_DELIVERY_COST
                        ? '(livraison gratuite disponible !)'
                        : `(objectif 1 000 pts pour 1 livraison gratuite)`}
                    </p>
                  )}
                </div>
              </div>

              {confirmedOrder.paymentMethod === 'Wave (0150383311)' && (
                <div className="p-4 rounded-xl border border-[#b6ddf2] bg-[#f1f8fc] space-y-2.5 text-xs">
                  <p className="font-semibold text-[#0b4f75]">
                    Rappel du paiement Wave
                  </p>
                  <p className="text-[#31556b] leading-relaxed">
                    Si ce n&apos;est pas encore fait, envoyez{' '}
                    <strong className="tabular-nums text-[#0b4f75]">
                      {formatFCFA(confirmedOrder.total)}
                    </strong>{' '}
                    au numéro Wave{' '}
                    <strong className="font-mono text-[#0b4f75]">
                      {WAVE_MERCHANT_DISPLAY}
                    </strong>{' '}
                    en précisant la référence{' '}
                    <strong className="font-mono">{confirmedOrder.orderNumber}</strong>.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(WAVE_MERCHANT_NUMBER);
                        setCopiedWave(true);
                        setTimeout(() => setCopiedWave(false), 1800);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold rounded-md bg-[#0b6ea6] text-white hover:bg-[#095985] cursor-pointer"
                    >
                      {copiedWave ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Numéro copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copier {WAVE_MERCHANT_DISPLAY}</span>
                        </>
                      )}
                    </button>

                    <a
                      href={`https://wa.me/225${WAVE_MERCHANT_NUMBER}?text=${encodeURIComponent(
                        `Bonjour Marché Maman, je viens d'envoyer ${formatFCFA(
                          confirmedOrder.total
                        )} par Wave pour ma commande ${confirmedOrder.orderNumber}.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold rounded-md border border-[#cfe7f5] bg-white text-[#0b4f75] hover:bg-[#e5f3fb]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Confirmer sur WhatsApp</span>
                    </a>
                  </div>
                </div>
              )}

              {/* #16 Le Jeu de la Roue trigger after order */}
              {onOpenWheel && (
                <div className="p-4 rounded-xl border border-[#cce3d3] bg-[#eef5f0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1d5b3a]">
                      Cadeau après commande · Le Jeu de la Roue
                    </p>
                    <p className="text-xs text-[#3f5747] mt-0.5">
                      Tournez la roue pour gagner +50 pts, 1 mangue gratuite, -10% ou la
                      livraison gratuite !
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenWheel(confirmedOrder)}
                    className="px-4 py-2.5 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Tourner la Roue 🎡
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToOrders();
                }}
                className="w-full py-3 px-5 rounded-lg bg-[#1d5b3a] text-white text-sm font-semibold hover:bg-[#15462c] transition-colors cursor-pointer"
              >
                Suivre ma commande
              </button>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'confirmed' && items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#e2e5dd] bg-[#f7f8f5] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#525c55]">
                <span>
                  Sous-total articles
                  {selectedVoucher?.kind === 'discount10' ? ' (-10% Roue)' : ''}
                </span>
                <span className="tabular-nums">{formatFCFA(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#525c55]">
                <span>Livraison</span>
                <span className="tabular-nums">
                  {deliveryFee === 0
                    ? applyLoyaltyReward
                      ? 'Offerte (1 000 pts fidélité)'
                      : selectedVoucher?.kind === 'free_delivery'
                      ? 'Offerte (Roue de Maman)'
                      : 'Offerte'
                    : formatFCFA(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#162019] pt-2 border-t border-[#e2e5dd]">
                <span>Total</span>
                <span className="tabular-nums">{formatFCFA(total)}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('Wave (0150383311)');
                    setStep('checkout');
                  }}
                  className="w-full py-3 px-5 rounded-lg bg-[#0b6ea6] text-white text-sm font-semibold hover:bg-[#095985] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <WaveBadgeIcon className="w-4 h-4 shrink-0" />
                  <span>Payer avec Wave · {formatFCFA(total)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full py-2.5 px-5 rounded-lg bg-[#1d5b3a] text-white text-sm font-semibold hover:bg-[#15462c] transition-colors cursor-pointer"
                >
                  Passer la commande (autres paiements)
                </button>
              </div>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting || !user}
                className="w-full py-3 px-5 rounded-lg bg-[#1d5b3a] text-white text-sm font-semibold hover:bg-[#15462c] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Enregistrement en cours...'
                  : `Confirmer la commande · ${formatFCFA(total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
