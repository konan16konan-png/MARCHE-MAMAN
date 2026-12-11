import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  CloudOff,
  Copy,
  Edit3,
  Gift,
  LogIn,
  LogOut,
  MapPin,
  Minus,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  Truck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  getScheduleForNeighborhood,
  NEIGHBORHOODS,
  NEIGHBORHOOD_SCHEDULES,
  PRODUCTS,
} from '../data/marketCatalog';
import { FamilyListPanel } from './FamilyListPanel';
import { ReferralAndBonusesPanel } from './ReferralAndBonusesPanel';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { computeItemsTotal, LocalMarketList } from '../lib/localListsSync';
import { hasOrderSpunWheel } from '../lib/rewardsAndChallenges';
import {
  CustomerProfile,
  formatFCFA,
  LIMITS,
  LoyaltyAccount,
  MarketOrder,
  OrderLineItem,
  OrderStatus,
  sanitizeText,
  WAVE_MERCHANT_DISPLAY,
  WAVE_MERCHANT_NUMBER,
} from '../types/market';
import { PWAInstallButton } from './PWAInstallButton';
import { WaveBadgeIcon } from './WavePayModal';

export type MarketSpaceTab =
  | 'listes'
  | 'famille'
  | 'commandes'
  | 'fidelite'
  | 'compte';

interface MarketSpaceSectionProps {
  activeTab: MarketSpaceTab;
  onTabChange: (tab: MarketSpaceTab) => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  savedLists: LocalMarketList[];
  pendingSyncCount: number;
  syncingLists: boolean;
  onSyncNow: () => Promise<void>;
  onCreateList: (title: string, items: OrderLineItem[]) => Promise<void>;
  onUpdateList: (listId: string, title: string, items: OrderLineItem[]) => Promise<void>;
  onDeleteList: (listId: string) => Promise<void>;
  orders: MarketOrder[];
  profile: CustomerProfile | null;
  loyalty: LoyaltyAccount | null;
  loadingData: boolean;
  onLoadItemsToCart: (items: OrderLineItem[]) => void;
  onOpenWave?: () => void;
  onOpenWheel?: (order: MarketOrder) => void;
  onToast?: (msg: string) => void;
  initialFamilyCode?: string;
}

const STATUS_META: Record<
  OrderStatus,
  { label: string; tone: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  confirmed: {
    label: 'Confirmée — en attente de préparation',
    tone: 'text-[#1d5b3a]',
    Icon: Clock,
  },
  preparing: {
    label: 'Préparation au marché en cours',
    tone: 'text-[#9a6310]',
    Icon: Package,
  },
  delivering: {
    label: 'En cours de livraison',
    tone: 'text-[#1d5b3a]',
    Icon: MapPin,
  },
  delivered: {
    label: 'Livrée',
    tone: 'text-[#1d5b3a]',
    Icon: CheckCircle2,
  },
  cancelled: {
    label: 'Annulée',
    tone: 'text-[#b42318]',
    Icon: XCircle,
  },
};

export function MarketSpaceSection({
  activeTab,
  onTabChange,
  user,
  authReady,
  onSignIn,
  onSignOut,
  savedLists,
  pendingSyncCount,
  syncingLists,
  onSyncNow,
  onCreateList,
  onUpdateList,
  onDeleteList,
  orders,
  profile,
  loyalty,
  loadingData,
  onLoadItemsToCart,
  onOpenWave,
  onOpenWheel,
  onToast,
  initialFamilyCode = '',
}: MarketSpaceSectionProps) {
  const isOnline = useOnlineStatus();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [neighborhood, setNeighborhood] = useState(NEIGHBORHOODS[0]);
  const [address, setAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [birthMonthDay, setBirthMonthDay] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [ratingDrafts, setRatingDrafts] = useState<
    Record<string, { stars: number; comment: string }>
  >({});
  const [submittingRatingId, setSubmittingRatingId] = useState<string | null>(null);

  // Offline-ready list composer / editor state
  const [showListEditor, setShowListEditor] = useState(false);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftItems, setDraftItems] = useState<OrderLineItem[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [editorError, setEditorError] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone);
      setNeighborhood(profile.neighborhood || NEIGHBORHOODS[0]);
      setAddress(profile.address);
      setDeliveryNotes(profile.deliveryNotes);
      setBirthMonthDay(profile.birthMonthDay ?? '');
    } else if (user?.displayName) {
      setFullName(user.displayName);
    }
  }, [profile, user]);

  const openNewListEditor = () => {
    setEditingListId(null);
    setDraftTitle('');
    setDraftItems([]);
    setProductSearch('');
    setEditorError('');
    setShowListEditor(true);
  };

  const openEditListEditor = (list: LocalMarketList) => {
    setEditingListId(list.id);
    setDraftTitle(list.title);
    setDraftItems(list.items.map((item) => ({ ...item })));
    setProductSearch('');
    setEditorError('');
    setShowListEditor(true);
  };

  const adjustDraftProduct = (productId: string, delta: number) => {
    const prod = PRODUCTS.find((p) => p.id === productId);
    if (!prod) return;
    setDraftItems((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        const nextQty = existing.quantity + delta;
        if (nextQty <= 0) {
          return prev.filter((i) => i.productId !== productId);
        }
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: Math.min(99, nextQty) } : i
        );
      }
      if (delta <= 0) return prev;
      if (prev.length >= LIMITS.LIST_ITEMS_MAX) return prev;
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          quantity: 1,
          unit: prod.unit,
          unitPrice: prod.price,
        },
      ];
    });
  };

  const handleSaveListEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError('');
    const cleanTitle = sanitizeText(draftTitle, LIMITS.TITLE_MAX);
    if (!cleanTitle) {
      setEditorError('Veuillez donner un nom à votre liste.');
      return;
    }
    if (draftItems.length === 0) {
      setEditorError('Ajoutez au moins un produit du marché à votre liste.');
      return;
    }

    if (editingListId) {
      await onUpdateList(editingListId, cleanTitle, draftItems);
    } else {
      await onCreateList(cleanTitle, draftItems);
    }
    setShowListEditor(false);
    setEditingListId(null);
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    nextStatus: 'delivered' | 'cancelled'
  ) => {
    setBusyOrderId(orderId);
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSubmitDriverRating = async (order: MarketOrder) => {
    const draft = ratingDrafts[order.id] ?? { stars: 5, comment: '' };
    const cleanStars = Math.min(5, Math.max(1, Math.round(draft.stars || 5)));
    const firstCourierName =
      (order.driverName || 'Kouassi').trim().split(/\s+/)[0] || 'Kouassi';
    const cleanComment = sanitizeText(
      draft.comment || `Merci ${firstCourierName}, rapide et poli`,
      200
    );

    setSubmittingRatingId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        driverRating: cleanStars,
        driverComment: cleanComment,
        updatedAt: serverTimestamp(),
      });
      onToast?.(`Merci ! Note ${cleanStars}/5 envoyée pour ${firstCourierName}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setSubmittingRatingId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setProfileFeedback('');

    const cleanName = sanitizeText(fullName, LIMITS.NAME_MAX);
    const cleanPhone = sanitizeText(phone, LIMITS.PHONE_MAX);
    const cleanNeighborhood = sanitizeText(neighborhood, LIMITS.NEIGHBORHOOD_MAX);
    const cleanAddress = sanitizeText(address, LIMITS.ADDRESS_MAX);
    const cleanNotes = sanitizeText(deliveryNotes, LIMITS.NOTES_MAX);
    const cleanBirthday = birthMonthDay.trim();
    const validBirthday = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(
      cleanBirthday
    )
      ? cleanBirthday
      : '';

    if (
      cleanName.length < LIMITS.NAME_MIN ||
      cleanPhone.length < LIMITS.PHONE_MIN ||
      cleanAddress.length < LIMITS.ADDRESS_MIN
    ) {
      setProfileFeedback('Veuillez renseigner votre nom, téléphone et adresse complète.');
      return;
    }

    setSavingProfile(true);
    try {
      await setDoc(doc(db, 'users', user.uid, 'private', 'profile'), {
        userId: user.uid,
        fullName: cleanName,
        phone: cleanPhone,
        neighborhood: cleanNeighborhood,
        address: cleanAddress,
        deliveryNotes: cleanNotes,
        ...(validBirthday ? { birthMonthDay: validBirthday } : {}),
        updatedAt: serverTimestamp(),
      });
      setProfileFeedback('Adresse de livraison enregistrée.');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${user.uid}/private/profile`
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const formatDate = (ts: unknown): string => {
    if (!ts) return 'À l’instant';
    if (ts instanceof Date) {
      return ts.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    const maybeTs = ts as { toDate?: () => Date };
    if (typeof maybeTs.toDate === 'function') {
      return maybeTs.toDate().toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return 'Aujourd’hui';
  };

  const filteredCatalog = PRODUCTS.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) || p.categoryLabel.toLowerCase().includes(q)
    );
  });

  const renderAuthGate = (message: string) => (
    <div className="mt-8 p-8 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
      <div className="max-w-xl">
        <h3 className="font-serif text-xl font-semibold text-[#162019]">
          Connectez-vous pour accéder à cet espace
        </h3>
        <p className="mt-2 text-sm text-[#525c55] leading-relaxed">{message}</p>
      </div>
      <button
        type="button"
        onClick={() => void onSignIn()}
        className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <LogIn className="w-4 h-4" />
        <span>Se connecter avec Google</span>
      </button>
    </div>
  );

  return (
    <section
      id="espace-marche"
      className="py-16 sm:py-20 border-t border-[#e2e5dd] bg-white"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#e2e5dd]">
          <div>
            <p className="text-xs font-medium text-[#525c55]">
              Espace personnel · Préparation hors ligne & synchronisation automatique
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-[#162019]">
              Listes, commandes & livraison
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Segmented control tabs */}
            <div
              role="tablist"
              aria-label="Sections espace client"
              className="inline-flex items-center gap-1 p-1 bg-[#eef0eb] rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'listes'}
                onClick={() => onTabChange('listes')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'listes'
                    ? 'bg-white text-[#162019] shadow-sm'
                    : 'text-[#525c55] hover:text-[#162019]'
                }`}
              >
                Mes listes ({savedLists.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'famille'}
                onClick={() => onTabChange('famille')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'famille'
                    ? 'bg-white text-[#162019] shadow-sm'
                    : 'text-[#525c55] hover:text-[#162019]'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-[#1d5b3a]" />
                <span>Liste famille</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'commandes'}
                onClick={() => onTabChange('commandes')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'commandes'
                    ? 'bg-white text-[#162019] shadow-sm'
                    : 'text-[#525c55] hover:text-[#162019]'
                }`}
              >
                Commandes ({orders.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'fidelite'}
                onClick={() => onTabChange('fidelite')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'fidelite'
                    ? 'bg-white text-[#162019] shadow-sm'
                    : 'text-[#525c55] hover:text-[#162019]'
                }`}
              >
                Fidélité{user ? ` (${(loyalty?.points ?? 0).toLocaleString('fr-FR')} pts)` : ''}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'compte'}
                onClick={() => onTabChange('compte')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'compte'
                    ? 'bg-white text-[#162019] shadow-sm'
                    : 'text-[#525c55] hover:text-[#162019]'
                }`}
              >
                Mon adresse
              </button>
            </div>

            <PWAInstallButton variant="compact" />

            {authReady && user && (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#525c55] hover:text-[#162019] border border-[#e2e5dd] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Déconnexion</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-8">
          {/* TAB 1: SAVED MARKET LISTS (Works offline & even without sign-in!) */}
          {activeTab === 'listes' && (
            <div className="space-y-6">
              {/* Top action bar for offline-ready list creation & sync */}
              <div className="p-4 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#162019]">
                    Préparez vos courses à tout moment
                  </p>
                  <p className="text-xs text-[#525c55]">
                    {!isOnline
                      ? 'Mode hors ligne actif : vos listes sont sauvegardées sur cet appareil et se synchroniseront automatiquement au retour de la connexion.'
                      : user
                      ? pendingSyncCount > 0
                        ? `${pendingSyncCount} modification(s) locale(s) prête(s) à être synchronisée(s).`
                        : 'Toutes vos listes sont sauvegardées localement et synchronisées avec votre compte.'
                      : 'Vos listes sont enregistrées sur cet appareil. Connectez-vous avec Google pour les synchroniser sur tous vos appareils.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {user && isOnline && pendingSyncCount > 0 && (
                    <button
                      type="button"
                      disabled={syncingLists}
                      onClick={() => void onSyncNow()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#1d5b3a] bg-white text-[#1d5b3a] hover:bg-[#eef5f0] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${syncingLists ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {syncingLists
                          ? 'Synchronisation...'
                          : `Synchroniser (${pendingSyncCount})`}
                      </span>
                    </button>
                  )}

                  {!user && authReady && isOnline && (
                    <button
                      type="button"
                      onClick={() => void onSignIn()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#d6dbd0] bg-white text-[#162019] hover:bg-[#eef0eb] cursor-pointer whitespace-nowrap"
                    >
                      <LogIn className="w-3.5 h-3.5 text-[#1d5b3a]" />
                      <span>Synchroniser avec Google</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={openNewListEditor}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Préparer une liste</span>
                  </button>
                </div>
              </div>

              {/* Inline Offline List Composer / Editor */}
              {showListEditor && (
                <form
                  onSubmit={handleSaveListEditor}
                  className="p-5 sm:p-6 rounded-xl border border-[#1d5b3a]/40 bg-[#f7f8f5] space-y-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-serif text-lg font-semibold text-[#162019]">
                      {editingListId ? 'Modifier la liste de courses' : 'Nouvelle liste de courses'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowListEditor(false)}
                      aria-label="Fermer l’éditeur"
                      className="p-1.5 rounded-lg text-[#525c55] hover:bg-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="offline-list-title"
                        className="block text-xs font-semibold text-[#162019] mb-1"
                      >
                        Nom de la liste
                      </label>
                      <input
                        id="offline-list-title"
                        type="text"
                        required
                        maxLength={LIMITS.TITLE_MAX}
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        placeholder="Ex. Courses du dimanche, Sauce graine..."
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="offline-list-search"
                        className="block text-xs font-semibold text-[#162019] mb-1"
                      >
                        Rechercher un produit du catalogue
                      </label>
                      <input
                        id="offline-list-search"
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Tomate, gombo, dorade, riz..."
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto p-1">
                    {filteredCatalog.map((prod) => {
                      const inDraft = draftItems.find((i) => i.productId === prod.id);
                      return (
                        <div
                          key={prod.id}
                          className={`p-3 rounded-lg border flex items-center justify-between gap-2 bg-white ${
                            inDraft ? 'border-[#1d5b3a]' : 'border-[#e2e5dd]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#162019] truncate">
                              {prod.name}
                            </p>
                            <p className="text-[11px] text-[#525c55] tabular-nums">
                              {prod.unit} · {formatFCFA(prod.price)}
                            </p>
                          </div>
                          {inDraft ? (
                            <div className="inline-flex items-center border border-[#1d5b3a] rounded-md bg-[#f2f6f3] shrink-0">
                              <button
                                type="button"
                                onClick={() => adjustDraftProduct(prod.id, -1)}
                                aria-label={`Retirer ${prod.name}`}
                                className="p-1 text-[#1d5b3a] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 text-center text-xs font-semibold tabular-nums">
                                {inDraft.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustDraftProduct(prod.id, 1)}
                                aria-label={`Ajouter ${prod.name}`}
                                className="p-1 text-[#1d5b3a] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => adjustDraftProduct(prod.id, 1)}
                              className="px-2.5 py-1 rounded-md bg-[#eef5f0] text-[#1d5b3a] text-[11px] font-semibold hover:bg-[#dcebe1] cursor-pointer shrink-0"
                            >
                              + Ajouter
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {editorError && (
                    <p className="text-xs font-medium text-[#b42318]">{editorError}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#e2e5dd]">
                    <p className="text-xs text-[#525c55] tabular-nums">
                      <strong className="text-[#162019]">{draftItems.length}</strong> article
                      {draftItems.length > 1 ? 's' : ''} · Total estimé :{' '}
                      <strong className="text-[#1d5b3a]">
                        {formatFCFA(computeItemsTotal(draftItems))}
                      </strong>
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowListEditor(false)}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#d6dbd0] bg-white text-[#525c55] hover:text-[#162019] cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] cursor-pointer"
                      >
                        {editingListId ? 'Mettre à jour la liste' : 'Enregistrer la liste'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {loadingData && user && savedLists.length === 0 ? (
                <div className="py-12 text-sm text-[#525c55]">
                  Chargement de vos listes...
                </div>
              ) : savedLists.length === 0 ? (
                <div className="py-12 px-6 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] text-center">
                  <Bookmark className="w-7 h-7 mx-auto text-[#1d5b3a] mb-3" strokeWidth={1.6} />
                  <h3 className="font-serif text-lg font-semibold text-[#162019]">
                    Aucune liste enregistrée pour le moment
                  </h3>
                  <p className="mt-1.5 text-sm text-[#525c55] max-w-md mx-auto">
                    Préparez une liste ci-dessus ou enregistrez votre panier pour préparer vos
                    courses même sans connexion internet.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {savedLists.map((list) => (
                    <div
                      key={list.id}
                      className="p-6 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] flex flex-col justify-between gap-5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#525c55] tabular-nums">
                              <span>
                                {list.items.length} article{list.items.length > 1 ? 's' : ''} ·{' '}
                                {formatDate(list.updatedAt ?? list.createdAt)}
                              </span>
                              {list.syncState !== 'synced' && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9a6310]">
                                  <CloudOff className="w-3 h-3" />
                                  <span>
                                    {list.syncState === 'local-only'
                                      ? 'Locale'
                                      : 'En attente de synchro'}
                                  </span>
                                </span>
                              )}
                            </div>
                            <h3 className="mt-1 font-serif text-xl font-semibold text-[#162019]">
                              {list.title}
                            </h3>
                          </div>
                          <span className="text-sm font-semibold text-[#162019] tabular-nums whitespace-nowrap">
                            {formatFCFA(list.totalEstimated)}
                          </span>
                        </div>

                        <ul className="mt-4 space-y-1.5 text-xs text-[#525c55]">
                          {list.items.slice(0, 5).map((item, idx) => (
                            <li
                              key={`${list.id}-${item.productId}-${idx}`}
                              className="flex justify-between gap-4"
                            >
                              <span className="truncate">
                                {item.quantity} × {item.name}
                              </span>
                              <span className="tabular-nums shrink-0">
                                {formatFCFA(item.unitPrice * item.quantity)}
                              </span>
                            </li>
                          ))}
                          {list.items.length > 5 && (
                            <li className="text-[#1d5b3a] font-medium">
                              + {list.items.length - 5} autre(s) article(s)
                            </li>
                          )}
                        </ul>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#e2e5dd]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openEditListEditor(list)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#525c55] hover:text-[#162019] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Modifier</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteList(list.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#525c55] hover:text-[#b42318] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Supprimer</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onLoadItemsToCart(list.items)}
                          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Charger dans le panier
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 1B: SHARED FAMILY LIST */}
          {activeTab === 'famille' && (
            <FamilyListPanel
              user={user}
              authReady={authReady}
              onSignIn={onSignIn}
              onLoadItemsToCart={onLoadItemsToCart}
              initialFamilyCode={initialFamilyCode}
            />
          )}

          {/* TAB 2: ORDERS */}
          {activeTab === 'commandes' && (
            <div>
              {!authReady ? (
                <div className="py-12 text-sm text-[#525c55]">
                  Vérification de votre session...
                </div>
              ) : !user ? (
                renderAuthGate(
                  'Connectez-vous avec votre compte Google pour consulter vos commandes et suivre vos livraisons en temps réel.'
                )
              ) : loadingData ? (
                <div className="py-12 text-sm text-[#525c55]">
                  Chargement de vos commandes...
                </div>
              ) : orders.length === 0 ? (
                <div className="py-12 px-6 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] text-center">
                  <Package className="w-7 h-7 mx-auto text-[#1d5b3a] mb-3" strokeWidth={1.6} />
                  <h3 className="font-serif text-lg font-semibold text-[#162019]">
                    Aucune commande passée pour l’instant
                  </h3>
                  <p className="mt-1.5 text-sm text-[#525c55] max-w-md mx-auto">
                    Vos prochaines commandes apparaîtront ici avec le détail des articles et
                    le suivi de livraison.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const statusMeta = STATUS_META[order.status];
                    const StatusIcon = statusMeta.Icon;
                    const isTerminal =
                      order.status === 'delivered' || order.status === 'cancelled';

                    return (
                      <div
                        key={order.id}
                        className="p-6 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e2e5dd]">
                          <div>
                            <div className="flex items-center gap-2.5 text-xs text-[#525c55]">
                              <span className="font-mono font-medium text-[#162019]">
                                {order.orderNumber}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{formatDate(order.createdAt)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{order.deliverySlot}</span>
                            </div>
                            <div
                              className={`mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold ${statusMeta.tone}`}
                            >
                              <StatusIcon className="w-4 h-4 shrink-0" />
                              <span>{statusMeta.label}</span>
                            </div>
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="text-xs text-[#525c55]">{order.paymentMethod}</p>
                            <p className="text-lg font-semibold text-[#162019] tabular-nums">
                              {formatFCFA(order.total)}
                            </p>
                            {(order.pointsEarned || order.loyaltyFreeDeliveryUsed) && (
                              <p className="mt-0.5 text-[11px] font-medium text-[#9a6310] tabular-nums">
                                {order.pointsEarned ? `+${order.pointsEarned} pts fidélité` : ''}
                                {order.pointsEarned && order.loyaltyFreeDeliveryUsed ? ' · ' : ''}
                                {order.loyaltyFreeDeliveryUsed ? 'Livraison fidélité offerte' : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#525c55]">
                          <div>
                            <p className="font-semibold text-[#162019] mb-1">
                              Articles ({order.items.length})
                            </p>
                            <ul className="space-y-1">
                              {order.items.map((item, idx) => (
                                <li
                                  key={`${order.id}-${item.productId}-${idx}`}
                                  className="flex justify-between gap-4"
                                >
                                  <span>
                                    {item.quantity} × {item.name}
                                  </span>
                                  <span className="tabular-nums">
                                    {formatFCFA(item.unitPrice * item.quantity)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <p className="font-semibold text-[#162019] mb-1">
                              Coordonnées de livraison
                            </p>
                            <p>
                              {order.customerName} · {order.phone}
                            </p>
                            <p className="mt-0.5">
                              {order.neighborhood} — {order.address}
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1.5 text-[#1d5b3a] font-medium">
                              <Truck className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Livreur assigné :{' '}
                                <strong className="font-semibold">
                                  {order.driverName ?? 'Kouassi Yao'}
                                </strong>
                              </span>
                            </p>
                            {(order.wheelRewardLabel ||
                              order.weeklyChallengeFreeChicken) && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {order.wheelRewardLabel && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#f9f6ec] border border-[#eadfb9] text-[#7c4d08] font-medium">
                                    🎡 {order.wheelRewardLabel}
                                  </span>
                                )}
                                {order.weeklyChallengeFreeChicken && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#eef5f0] border border-[#cce3d3] text-[#1d5b3a] font-medium">
                                    Poulet fermier gratuit (Défi 3/3)
                                  </span>
                                )}
                              </div>
                            )}
                            {order.notes && (
                              <p className="mt-1 italic">Note : {order.notes}</p>
                            )}
                            {order.paymentMethod === 'Wave (0150383311)' && !isTerminal && (
                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-[#f1f8fc] border border-[#cfe7f5] text-[#0b4f75]">
                                  <span>
                                    Wave direct :{' '}
                                    <strong className="font-mono">{WAVE_MERCHANT_DISPLAY}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard?.writeText(WAVE_MERCHANT_NUMBER);
                                      setCopiedOrderId(order.id);
                                      setTimeout(() => setCopiedOrderId(null), 1600);
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                                  >
                                    {copiedOrderId === order.id ? (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>Copié</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        <span>Copier</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                                {onOpenWave && (
                                  <button
                                    type="button"
                                    onClick={onOpenWave}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b6ea6] text-white text-xs font-semibold hover:bg-[#095985] cursor-pointer"
                                  >
                                    <WaveBadgeIcon className="w-3.5 h-3.5" />
                                    <span>Payer avec Wave</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* #15 Noter le Livreur after delivery */}
                        {order.status === 'delivered' && (
                          <div className="p-4 rounded-xl border border-[#e2e5dd] bg-white space-y-2.5">
                            {order.driverRating ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-[#162019]">
                                    Votre note pour {order.driverName ?? 'Kouassi Yao'} :
                                  </span>
                                  <div className="inline-flex items-center gap-0.5 text-[#c77d0a]">
                                    {[1, 2, 3, 4, 5].map((n) => (
                                      <Star
                                        key={n}
                                        className={`w-3.5 h-3.5 ${
                                          n <= (order.driverRating ?? 5)
                                            ? 'fill-[#c77d0a] text-[#c77d0a]'
                                            : 'text-[#d6dbd0]'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </div>
                                {order.driverComment && (
                                  <p className="text-[#525c55] italic">
                                    « {order.driverComment} »
                                  </p>
                                )}
                              </div>
                            ) : (
                              (() => {
                                const courierName = order.driverName ?? 'Kouassi Yao';
                                const firstCourier =
                                  courierName.trim().split(/\s+/)[0] || 'Kouassi';
                                const currentDraft = ratingDrafts[order.id] ?? {
                                  stars: 5,
                                  comment: '',
                                };
                                return (
                                  <div className="space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <p className="text-xs font-semibold text-[#162019]">
                                        Noter votre livreur ({courierName})
                                      </p>
                                      <div className="inline-flex items-center gap-1">
                                        {[1, 2, 3, 4, 5].map((n) => (
                                          <button
                                            key={n}
                                            type="button"
                                            aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
                                            onClick={() =>
                                              setRatingDrafts((prev) => ({
                                                ...prev,
                                                [order.id]: {
                                                  ...currentDraft,
                                                  stars: n,
                                                },
                                              }))
                                            }
                                            className="p-0.5 cursor-pointer"
                                          >
                                            <Star
                                              className={`w-4 h-4 ${
                                                n <= currentDraft.stars
                                                  ? 'fill-[#c77d0a] text-[#c77d0a]'
                                                  : 'text-[#d6dbd0]'
                                              }`}
                                            />
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                      <input
                                        type="text"
                                        maxLength={200}
                                        value={currentDraft.comment}
                                        onChange={(e) =>
                                          setRatingDrafts((prev) => ({
                                            ...prev,
                                            [order.id]: {
                                              ...currentDraft,
                                              comment: e.target.value,
                                            },
                                          }))
                                        }
                                        placeholder={`Ex. Merci ${firstCourier}, rapide et poli`}
                                        className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-[#f7f8f5] focus:outline-none focus:border-[#1d5b3a]"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRatingDrafts((prev) => ({
                                            ...prev,
                                            [order.id]: {
                                              ...currentDraft,
                                              comment: `Merci ${firstCourier}, rapide et poli`,
                                            },
                                          }))
                                        }
                                        className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[#e2e5dd] bg-[#f7f8f5] text-[#525c55] hover:text-[#162019] cursor-pointer whitespace-nowrap"
                                      >
                                        « Merci {firstCourier}, rapide et poli »
                                      </button>
                                      <button
                                        type="button"
                                        disabled={submittingRatingId === order.id}
                                        onClick={() => void handleSubmitDriverRating(order)}
                                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                      >
                                        {submittingRatingId === order.id
                                          ? 'Envoi...'
                                          : 'Envoyer la note'}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })()
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#e2e5dd]">
                          {onOpenWheel &&
                            !order.wheelRewardLabel &&
                            !hasOrderSpunWheel(order.id) &&
                            order.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => onOpenWheel(order)}
                                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#f9f6ec] border border-[#eadfb9] text-[#7c4d08] hover:bg-[#f3ebd3] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Tourner la roue 🎡
                              </button>
                            )}
                          {order.status === 'confirmed' && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() =>
                                void handleUpdateOrderStatus(order.id, 'cancelled')
                              }
                              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#d6dbd0] text-[#b42318] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Annuler la commande
                            </button>
                          )}
                          {!isTerminal && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() =>
                                void handleUpdateOrderStatus(order.id, 'delivered')
                              }
                              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#1d5b3a] text-[#1d5b3a] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Confirmer la réception
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onLoadItemsToCart(order.items)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Commander à nouveau</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2B: LOYALTY POINTS PROGRAM */}
          {activeTab === 'fidelite' && (
            <div className="space-y-6">
              {(() => {
                const points = loyalty?.points ?? 0;
                const freeDeliveriesAvailable = Math.floor(
                  points / LIMITS.LOYALTY_FREE_DELIVERY_COST
                );
                const progressPoints =
                  points >= LIMITS.LOYALTY_FREE_DELIVERY_COST
                    ? LIMITS.LOYALTY_FREE_DELIVERY_COST
                    : points;
                const progressPct = Math.min(
                  100,
                  Math.round(
                    (progressPoints / LIMITS.LOYALTY_FREE_DELIVERY_COST) * 100
                  )
                );
                const pointsRemaining = Math.max(
                  0,
                  LIMITS.LOYALTY_FREE_DELIVERY_COST - points
                );
                const ordersWithPoints = orders.filter(
                  (o) => o.pointsEarned || o.loyaltyFreeDeliveryUsed
                );

                return (
                  <>
                    {/* Hero Loyalty Card */}
                    <div className="p-6 sm:p-8 rounded-2xl border border-[#eadfb9] bg-[#f9f6ec] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                      <div className="lg:col-span-7 space-y-3">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#7c4d08]">
                          <Gift className="w-4 h-4 shrink-0" />
                          <span>Programme Fidélité Marché Maman</span>
                        </div>
                        <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#162019]">
                          {user
                            ? `${points.toLocaleString('fr-FR')} points disponibles`
                            : '100 points offerts à chaque commande'}
                        </h3>
                        <p className="text-sm text-[#5f4716] leading-relaxed max-w-xl">
                          {user
                            ? freeDeliveriesAvailable > 0
                              ? `Bravo ! Vous avez débloqué ${freeDeliveriesAvailable} livraison${
                                  freeDeliveriesAvailable > 1 ? 's' : ''
                                } gratuite${
                                  freeDeliveriesAvailable > 1 ? 's' : ''
                                }. Activez-la directement lors de votre prochaine commande dans le panier.`
                              : `Encore ${pointsRemaining.toLocaleString(
                                  'fr-FR'
                                )} points (soit ${Math.ceil(
                                  pointsRemaining / LIMITS.LOYALTY_POINTS_PER_ORDER
                                )} commande${
                                  Math.ceil(
                                    pointsRemaining / LIMITS.LOYALTY_POINTS_PER_ORDER
                                  ) > 1
                                    ? 's'
                                    : ''
                                }) pour obtenir 1 livraison gratuite.`
                            : 'Commandez vos produits frais régulièrement : à chaque commande validée vous gagnez 100 points, et dès 1 000 points votre livraison est gratuite.'}
                        </p>

                        {user ? (
                          <div className="pt-1 space-y-1.5 max-w-lg">
                            <div className="flex justify-between text-xs font-semibold text-[#4b3810] tabular-nums">
                              <span>
                                Progression vers 1 livraison gratuite
                              </span>
                              <span>
                                {progressPoints.toLocaleString('fr-FR')} / 1 000 pts
                              </span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-[#e9dfbf] overflow-hidden">
                              <div
                                className="h-full bg-[#1d5b3a] transition-all duration-300"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          authReady && (
                            <div className="pt-2">
                              <button
                                type="button"
                                onClick={() => void onSignIn()}
                                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer"
                              >
                                <LogIn className="w-4 h-4" />
                                <span>Se connecter pour cumuler mes points</span>
                              </button>
                            </div>
                          )
                        )}
                      </div>

                      <div className="lg:col-span-5 grid grid-cols-3 gap-3">
                        <div className="p-4 rounded-xl bg-white border border-[#e9dfbf]">
                          <p className="text-[11px] font-medium text-[#525c55]">
                            Par commande
                          </p>
                          <p className="mt-1 text-lg font-semibold text-[#1d5b3a] tabular-nums">
                            +100 pts
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-white border border-[#e9dfbf]">
                          <p className="text-[11px] font-medium text-[#525c55]">
                            Objectif
                          </p>
                          <p className="mt-1 text-lg font-semibold text-[#162019] tabular-nums">
                            1 000 pts
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-white border border-[#e9dfbf]">
                          <p className="text-[11px] font-medium text-[#525c55]">
                            Récompense
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[#9a6310]">
                            1 livraison offerte
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* 3 Simple Steps Explanation */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-5 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5]">
                        <p className="font-mono text-xs font-semibold text-[#1d5b3a]">
                          Étape 1
                        </p>
                        <h4 className="mt-1.5 font-serif text-lg font-semibold text-[#162019]">
                          +100 points à chaque commande
                        </h4>
                        <p className="mt-1.5 text-xs text-[#525c55] leading-relaxed">
                          Dès que vous confirmez votre panier, 100 points fidélité sont
                          automatiquement ajoutés à votre compte.
                        </p>
                      </div>

                      <div className="p-5 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5]">
                        <p className="font-mono text-xs font-semibold text-[#1d5b3a]">
                          Étape 2
                        </p>
                        <h4 className="mt-1.5 font-serif text-lg font-semibold text-[#162019]">
                          1 000 points = 1 livraison gratuite
                        </h4>
                        <p className="mt-1.5 text-xs text-[#525c55] leading-relaxed">
                          Au bout de 10 commandes, vous économisez automatiquement les 1 000
                          FCFA de frais de livraison sur votre course.
                        </p>
                      </div>

                      <div className="p-5 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5]">
                        <p className="font-mono text-xs font-semibold text-[#1d5b3a]">
                          Étape 3
                        </p>
                        <h4 className="mt-1.5 font-serif text-lg font-semibold text-[#162019]">
                          Cumul permanent
                        </h4>
                        <p className="mt-1.5 text-xs text-[#525c55] leading-relaxed">
                          {user
                            ? `Vous avez déjà cumulé ${
                                loyalty?.totalOrders ?? 0
                              } commande(s) et utilisé ${
                                loyalty?.freeDeliveriesRedeemed ?? 0
                              } livraison(s) gratuite(s).`
                            : 'Vos points ne périment pas et restent sauvegardés sur votre compte Marché Maman.'}
                        </p>
                      </div>
                    </div>

                    {/* Défi de la semaine, Cadeau d'Anniversaire & Parrainage */}
                    <ReferralAndBonusesPanel
                      user={user}
                      authReady={authReady}
                      onSignIn={onSignIn}
                      loyalty={loyalty}
                      profile={profile}
                      orders={orders}
                      onToast={onToast}
                    />

                    {/* Points Activity Ledger */}
                    {user && ordersWithPoints.length > 0 && (
                      <div className="p-5 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] space-y-3">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#9a6310]" />
                          <h4 className="text-sm font-semibold text-[#162019]">
                            Historique de vos points fidélité
                          </h4>
                        </div>
                        <ul className="divide-y divide-[#e2e5dd] text-xs">
                          {ordersWithPoints.slice(0, 10).map((ord) => (
                            <li
                              key={`loyalty-${ord.id}`}
                              className="py-2.5 flex items-center justify-between gap-4"
                            >
                              <div className="text-[#525c55]">
                                <span className="font-mono font-medium text-[#162019]">
                                  {ord.orderNumber}
                                </span>{' '}
                                · {formatDate(ord.createdAt)}
                                {ord.loyaltyFreeDeliveryUsed
                                  ? ' · Livraison gratuite utilisée'
                                  : ''}
                              </div>
                              <div className="flex items-center gap-2 tabular-nums font-semibold shrink-0">
                                {ord.loyaltyFreeDeliveryUsed && (
                                  <span className="text-[#b42318]">-1 000 pts</span>
                                )}
                                <span className="text-[#1d5b3a]">
                                  +{ord.pointsEarned ?? LIMITS.LOYALTY_POINTS_PER_ORDER} pts
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* TAB 3: PRIVATE PROFILE / ADDRESS */}
          {activeTab === 'compte' && (
            <div>
              {!authReady ? (
                <div className="py-12 text-sm text-[#525c55]">
                  Vérification de votre session...
                </div>
              ) : !user ? (
                renderAuthGate(
                  'Connectez-vous avec votre compte Google pour mémoriser votre adresse de livraison habituelle.'
                )
              ) : (
                <div className="max-w-2xl">
                  <div className="mb-5">
                    <p className="text-xs text-[#525c55]">
                      Connecté en tant que <strong>{user.email}</strong>
                    </p>
                  </div>

                  <form
                    onSubmit={handleSaveProfile}
                    className="p-6 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="prof-name"
                          className="block text-xs font-semibold text-[#162019] mb-1.5"
                        >
                          Nom complet
                        </label>
                        <input
                          id="prof-name"
                          type="text"
                          required
                          maxLength={LIMITS.NAME_MAX}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="prof-phone"
                          className="block text-xs font-semibold text-[#162019] mb-1.5"
                        >
                          Téléphone
                        </label>
                        <input
                          id="prof-phone"
                          type="tel"
                          required
                          maxLength={LIMITS.PHONE_MAX}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="07 08 09 10 11"
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="prof-neighborhood"
                          className="block text-xs font-semibold text-[#162019] mb-1.5"
                        >
                          Commune / Quartier
                        </label>
                        <select
                          id="prof-neighborhood"
                          value={neighborhood}
                          onChange={(e) => setNeighborhood(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                        >
                          {NEIGHBORHOOD_SCHEDULES.map((sched) => (
                            <option key={sched.neighborhood} value={sched.neighborhood}>
                              {sched.neighborhood} ({sched.windowLabel})
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[11px] font-medium text-[#1d5b3a]">
                          Créneau habituel : {getScheduleForNeighborhood(neighborhood).slotValue}
                        </p>
                      </div>
                      <div>
                        <label
                          htmlFor="prof-address"
                          className="block text-xs font-semibold text-[#162019] mb-1.5"
                        >
                          Adresse / Repère
                        </label>
                        <input
                          id="prof-address"
                          type="text"
                          required
                          maxLength={LIMITS.ADDRESS_MAX}
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Rue, résidence, porte..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="prof-notes"
                        className="block text-xs font-semibold text-[#162019] mb-1.5"
                      >
                        Instructions habituelles pour le livreur
                      </label>
                      <textarea
                        id="prof-notes"
                        rows={2}
                        maxLength={LIMITS.NOTES_MAX}
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                        placeholder="Ex. Appeler à l'arrivée au portail..."
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prof-birthday"
                        className="block text-xs font-semibold text-[#162019] mb-1.5"
                      >
                        Jour & mois d’anniversaire (MM-JJ, pour recevoir +500 points cadeau 🎂)
                      </label>
                      <input
                        id="prof-birthday"
                        type="text"
                        maxLength={5}
                        value={birthMonthDay}
                        onChange={(e) => setBirthMonthDay(e.target.value)}
                        placeholder="Ex. 12-11"
                        className="w-full sm:w-48 px-3.5 py-2 text-sm font-mono rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-xs font-medium text-[#1d5b3a]">
                        {profileFeedback}
                      </span>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {savingProfile ? 'Enregistrement...' : 'Enregistrer l’adresse'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
