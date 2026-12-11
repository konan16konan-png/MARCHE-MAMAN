import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Award,
  BellRing,
  Cake,
  Check,
  ChefHat,
  Clock,
  Crown,
  Heart,
  MapPin,
  Mic,
  Minus,
  Plus,
  Search,
  Share2,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { BrandLogoMark, BrandLogoModal } from './components/BrandLogo';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Header';
import { LuckyWheelModal } from './components/LuckyWheelModal';
import { MarketAssistantModal } from './components/MarketAssistantModal';
import { MarketSpaceSection, MarketSpaceTab } from './components/MarketSpaceSection';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MarketImage } from './components/ProduceArtwork';
import { ProductDetailModal } from './components/ProductDetailModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShareAccessModal } from './components/ShareAccessModal';
import { VirtualPhoneModal } from './components/VirtualPhoneModal';
import { VoiceMamanModal } from './components/VoiceMamanModal';
import { WaveBadgeIcon, WavePayModal } from './components/WavePayModal';
import {
  BEFORE_AFTER_SHOWCASE,
  CATEGORIES,
  DAILY_PROMO,
  HERO_IMAGE,
  MARKET_BASKETS,
  NEIGHBORHOOD_SCHEDULES,
  PRODUCTS,
  TOP_MAMAN_VIP,
  WEEKLY_SACK_PROMO,
} from './data/marketCatalog';
import {
  FAVORITES_SYNC_EVENT,
  getActivePriceDropAlerts,
  getEffectiveProductPrice,
  getFavorites,
  getPriceDropOverrides,
  resetPriceDrops,
  toggleFavoriteProduct,
  triggerMarketPriceDrop,
} from './lib/priceAlerts';
import {
  getSavedLocalBirthday,
  getTodayMonthDay,
  getWeeklyChallengeSummary,
  REWARDS_SYNC_EVENT,
  setPendingReferralCode,
} from './lib/rewardsAndChallenges';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  enqueueCreateList,
  enqueueDeleteList,
  enqueueUpdateList,
  flushOutboxToFirestore,
  getMergedLists,
  getPendingOutboxCount,
  LISTS_SYNC_EVENT,
  LocalMarketList,
  saveRemoteListsCache,
} from './lib/localListsSync';
import {
  CartItem,
  CategoryId,
  CustomerProfile,
  formatFCFA,
  LoyaltyAccount,
  MarketBasket,
  MarketOrder,
  OrderLineItem,
  Product,
  SavedMarketList,
} from './types/market';

const CART_STORAGE_KEY = 'marche_maman_cart_v1';

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [logoOpen, setLogoOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [waveOpen, setWaveOpen] = useState(false);
  const [waveCheckoutTrigger, setWaveCheckoutTrigger] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'favoris'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [addedBasketId, setAddedBasketId] = useState<string | null>(null);

  const [spaceTab, setSpaceTab] = useState<MarketSpaceTab>('listes');
  const [initialFamilyCode, setInitialFamilyCode] = useState('');
  const [activeMobileNav, setActiveMobileNav] = useState('rayons');
  const [savedLists, setSavedLists] = useState<LocalMarketList[]>(() =>
    getMergedLists(null)
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() =>
    getPendingOutboxCount()
  );
  const [syncingLists, setSyncingLists] = useState(false);
  const [orders, setOrders] = useState<MarketOrder[]>([]);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loyalty, setLoyalty] = useState<LoyaltyAccount | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [wheelOrderTarget, setWheelOrderTarget] = useState<MarketOrder | null>(null);
  const [localBirthday, setLocalBirthday] = useState(() => getSavedLocalBirthday());
  const [favorites, setFavorites] = useState(() => getFavorites());
  const [priceDrops, setPriceDrops] = useState(() => getPriceDropOverrides());
  const [priceDropAlerts, setPriceDropAlerts] = useState(() =>
    getActivePriceDropAlerts()
  );

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Support deep links ?famille=FAM-XXXXXX and ?parrain=PAR-XXXXXX
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fam = params.get('famille')?.trim().toUpperCase() ?? '';
      if (/^FAM-[A-Z0-9]{4,12}$/.test(fam)) {
        setInitialFamilyCode(fam);
        setSpaceTab('famille');
        setTimeout(() => {
          document.getElementById('espace-marche')?.scrollIntoView({ behavior: 'smooth' });
        }, 250);
      }
      const ref = params.get('parrain')?.trim().toUpperCase() ?? '';
      if (/^PAR-[A-Z0-9]{4,10}$/.test(ref)) {
        setPendingReferralCode(ref);
        setToastMessage(`Code parrainage ${ref} activé pour votre commande !`);
      }
    } catch {
      // Ignore URL parse errors
    }
  }, []);

  // Sync favorites, price-drop alerts, and rewards/birthday across views
  useEffect(() => {
    const refreshFavorites = () => {
      setFavorites(getFavorites());
      setPriceDrops(getPriceDropOverrides());
      setPriceDropAlerts(getActivePriceDropAlerts());
      setLocalBirthday(getSavedLocalBirthday());
    };
    refreshFavorites();
    window.addEventListener(FAVORITES_SYNC_EVENT, refreshFavorites);
    window.addEventListener(REWARDS_SYNC_EVENT, refreshFavorites);
    window.addEventListener('storage', refreshFavorites);
    return () => {
      window.removeEventListener(FAVORITES_SYNC_EVENT, refreshFavorites);
      window.removeEventListener(REWARDS_SYNC_EVENT, refreshFavorites);
      window.removeEventListener('storage', refreshFavorites);
    };
  }, []);

  // Keep local cached + outbox lists synced across CartDrawer, tabs, and offline actions
  useEffect(() => {
    const refreshLists = () => {
      setSavedLists(getMergedLists(user?.uid ?? null));
      setPendingSyncCount(getPendingOutboxCount());
    };
    refreshLists();
    window.addEventListener(LISTS_SYNC_EVENT, refreshLists);
    window.addEventListener('storage', refreshLists);
    return () => {
      window.removeEventListener(LISTS_SYNC_EVENT, refreshLists);
      window.removeEventListener('storage', refreshLists);
    };
  }, [user?.uid]);

  // Automatically flush queued offline list changes whenever online and signed in
  useEffect(() => {
    if (!authReady || !user) return;

    const tryAutoFlush = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (getPendingOutboxCount() === 0) return;
      setSyncingLists(true);
      void flushOutboxToFirestore(user)
        .then(() => {
          setSavedLists(getMergedLists(user.uid));
          setPendingSyncCount(getPendingOutboxCount());
        })
        .finally(() => {
          setSyncingLists(false);
        });
    };

    tryAutoFlush();
    window.addEventListener('online', tryAutoFlush);
    return () => {
      window.removeEventListener('online', tryAutoFlush);
    };
  }, [authReady, user]);

  // Load private profile, saved lists, and orders once authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setSavedLists(getMergedLists(null));
      setPendingSyncCount(getPendingOutboxCount());
      setOrders([]);
      setProfile(null);
      setLoyalty(null);
      setLoadingData(false);
      return;
    }

    let cancelled = false;
    setLoadingData(true);

    const profilePath = `users/${user.uid}/private/profile`;
    getDoc(doc(db, 'users', user.uid, 'private', 'profile'))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          setProfile(snap.data() as CustomerProfile);
        } else {
          setProfile(null);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          handleFirestoreError(error, OperationType.GET, profilePath);
        }
      });

    const listsPath = 'marketLists';
    const listsQuery = query(
      collection(db, listsPath),
      where('userId', '==', user.uid),
      limit(30)
    );

    const unsubLists = onSnapshot(
      listsQuery,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SavedMarketList, 'id'>),
        }));
        docs.sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        });
        saveRemoteListsCache(user.uid, docs);
        setSavedLists(getMergedLists(user.uid));
        setPendingSyncCount(getPendingOutboxCount());
        setLoadingData(false);
      },
      (error) => {
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, listsPath);
      }
    );

    const ordersPath = 'orders';
    const ordersQuery = query(
      collection(db, ordersPath),
      where('userId', '==', user.uid),
      limit(30)
    );

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MarketOrder, 'id'>),
        }));
        docs.sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setOrders(docs);
        setLoadingData(false);
      },
      (error) => {
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, ordersPath);
      }
    );

    const loyaltyPath = `users/${user.uid}/private/loyalty`;
    const unsubLoyalty = onSnapshot(
      doc(db, 'users', user.uid, 'private', 'loyalty'),
      (snap) => {
        if (snap.exists()) {
          setLoyalty(snap.data() as LoyaltyAccount);
        } else {
          setLoyalty(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, loyaltyPath);
      }
    );

    return () => {
      cancelled = true;
      unsubLists();
      unsubOrders();
      unsubLoyalty();
    };
  }, [authReady, user]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Erreur de connexion Google :', error);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Erreur de déconnexion :', error);
    }
  };

  const syncListsNow = async () => {
    if (!user) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast('Hors ligne — synchronisation automatique dès le retour du réseau.');
      return;
    }
    setSyncingLists(true);
    try {
      const { syncedCount, failedCount } = await flushOutboxToFirestore(user);
      setSavedLists(getMergedLists(user.uid));
      setPendingSyncCount(getPendingOutboxCount());
      if (syncedCount > 0 && failedCount === 0) {
        showToast(
          syncedCount > 1
            ? `${syncedCount} listes synchronisées`
            : 'Liste synchronisée avec votre compte'
        );
      } else if (failedCount > 0) {
        showToast('Synchronisation partielle — en attente de réseau.');
      }
    } finally {
      setSyncingLists(false);
    }
  };

  const handleCreateList = async (title: string, items: OrderLineItem[]) => {
    const created = enqueueCreateList({
      userId: user?.uid ?? null,
      title,
      items,
    });
    setSavedLists(getMergedLists(user?.uid ?? null));
    setPendingSyncCount(getPendingOutboxCount());

    if (user && (typeof navigator === 'undefined' || navigator.onLine)) {
      setSyncingLists(true);
      try {
        await flushOutboxToFirestore(user);
        setSavedLists(getMergedLists(user.uid));
        setPendingSyncCount(getPendingOutboxCount());
        showToast(`Liste « ${created.title} » enregistrée et synchronisée`);
      } finally {
        setSyncingLists(false);
      }
    } else {
      showToast(`Liste « ${created.title} » préparée hors ligne`);
    }
  };

  const handleUpdateList = async (
    listId: string,
    title: string,
    items: OrderLineItem[]
  ) => {
    enqueueUpdateList({ listId, title, items });
    setSavedLists(getMergedLists(user?.uid ?? null));
    setPendingSyncCount(getPendingOutboxCount());

    if (user && (typeof navigator === 'undefined' || navigator.onLine)) {
      setSyncingLists(true);
      try {
        await flushOutboxToFirestore(user);
        setSavedLists(getMergedLists(user.uid));
        setPendingSyncCount(getPendingOutboxCount());
        showToast(`Liste « ${title} » mise à jour`);
      } finally {
        setSyncingLists(false);
      }
    } else {
      showToast('Modifications enregistrées hors ligne');
    }
  };

  const handleDeleteList = async (listId: string) => {
    enqueueDeleteList(listId);
    setSavedLists(getMergedLists(user?.uid ?? null));
    setPendingSyncCount(getPendingOutboxCount());

    if (user && (typeof navigator === 'undefined' || navigator.onLine)) {
      setSyncingLists(true);
      try {
        await flushOutboxToFirestore(user);
        setSavedLists(getMergedLists(user.uid));
        setPendingSyncCount(getPendingOutboxCount());
      } finally {
        setSyncingLists(false);
      }
    }
    showToast('Liste supprimée');
  };

  const handleToggleFavorite = (product: Product) => {
    const added = toggleFavoriteProduct(product);
    showToast(
      added
        ? `${product.name} ajouté aux favoris ❤️ — alerte si le prix baisse`
        : `${product.name} retiré des favoris`
    );
  };

  const addToCart = (product: Product, qty = 1) => {
    const { effectivePrice } = getEffectiveProductPrice(product);
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, unitPrice: effectivePrice, quantity: Math.min(99, i.quantity + qty) }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unit: product.unit,
          unitPrice: effectivePrice,
          quantity: qty,
          iconKey: product.iconKey,
          categoryLabel: product.categoryLabel,
          image: product.image,
        },
      ];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const clearCart = () => setCart([]);

  const addBasketToCart = (basket: MarketBasket) => {
    basket.items.forEach(({ productId, quantity }) => {
      const product = PRODUCTS.find((p) => p.id === productId);
      if (product) addToCart(product, quantity);
    });
    setAddedBasketId(basket.id);
    showToast(`${basket.title} ajouté au panier`);
    setTimeout(() => setAddedBasketId(null), 1200);
  };

  const loadLineItemsToCart = (lineItems: OrderLineItem[]) => {
    lineItems.forEach((line) => {
      const matched = PRODUCTS.find((p) => p.id === line.productId);
      if (matched) {
        addToCart(matched, line.quantity);
      } else {
        setCart((prev) => {
          const existing = prev.find((i) => i.productId === line.productId);
          if (existing) {
            return prev.map((i) =>
              i.productId === line.productId
                ? { ...i, quantity: Math.min(99, i.quantity + line.quantity) }
                : i
            );
          }
          return [
            ...prev,
            {
              productId: line.productId,
              name: line.name,
              unit: line.unit,
              unitPrice: line.unitPrice,
              quantity: line.quantity,
              iconKey: 'tomato',
              categoryLabel: 'Marché',
            },
          ];
        });
      }
    });
    setCartOpen(true);
  };

  const scrollToSection = (target: string) => {
    setActiveMobileNav(target);
    if (
      target === 'listes' ||
      target === 'famille' ||
      target === 'commandes' ||
      target === 'fidelite' ||
      target === 'compte'
    ) {
      setSpaceTab(target);
      document.getElementById('espace-marche')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' });
  };

  const favoriteIds = useMemo(
    () => new Set(favorites.map((f) => f.productId)),
    [favorites]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = PRODUCTS.filter((p) => {
      const matchesCat =
        selectedCategory === 'all'
          ? true
          : selectedCategory === 'favoris'
          ? favoriteIds.has(p.id)
          : p.category === selectedCategory;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.origin.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort(
        (a, b) =>
          getEffectiveProductPrice(a).effectivePrice -
          getEffectiveProductPrice(b).effectivePrice
      );
    }
    if (sortBy === 'price-desc') {
      return [...list].sort(
        (a, b) =>
          getEffectiveProductPrice(b).effectivePrice -
          getEffectiveProductPrice(a).effectivePrice
      );
    }
    return list;
  }, [selectedCategory, searchQuery, sortBy, favoriteIds, priceDrops]);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce(
    (sum, i) => sum + i.unitPrice * i.quantity,
    0
  );

  const getBasketTotal = (basket: MarketBasket): number => {
    return basket.items.reduce((sum, entry) => {
      const p = PRODUCTS.find((prod) => prod.id === entry.productId);
      return sum + (p ? getEffectiveProductPrice(p).effectivePrice * entry.quantity : 0);
    }, 0);
  };

  const dailyPromoProduct = useMemo(
    () => PRODUCTS.find((p) => p.id === DAILY_PROMO.productId) ?? null,
    []
  );

  const weeklySackProduct = useMemo(
    () => PRODUCTS.find((p) => p.id === WEEKLY_SACK_PROMO.productId) ?? null,
    []
  );

  const weeklyChallenge = useMemo(
    () => getWeeklyChallengeSummary(orders),
    [orders]
  );

  const effectiveBirthday = profile?.birthMonthDay || localBirthday;
  const isBirthdayToday =
    Boolean(effectiveBirthday) && effectiveBirthday === getTodayMonthDay();
  const customerFirstName =
    (profile?.fullName || user?.displayName || 'Awa').trim().split(/\s+/)[0] ||
    'Awa';
  const currentMonthOrdersCount = orders.filter((o) => {
    if (o.status === 'cancelled') return false;
    const now = new Date();
    const ts = o.createdAt as
      | Date
      | { toDate?: () => Date }
      | undefined;
    const d =
      ts instanceof Date
        ? ts
        : typeof ts?.toDate === 'function'
        ? ts.toDate()
        : now;
    return (
      d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    );
  }).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8f5] text-[#162019] pb-16 md:pb-0">
      <Header
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenWave={() => setWaveOpen(true)}
        onNavigate={scrollToSection}
      />

      <main className="flex-1">
        {/* #20 TOP MAMAN DU MOIS VIP BANNER + #18 BIRTHDAY BANNER */}
        <section className="pt-5">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-3">
            <div className="p-3.5 sm:px-5 rounded-2xl border border-[#eadfb9] bg-[#f9f6ec] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-[#c77d0a] shrink-0 bg-white">
                  <MarketImage
                    src={TOP_MAMAN_VIP.portrait}
                    alt={TOP_MAMAN_VIP.name}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9a6310]">
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Top Maman VIP du Mois ({TOP_MAMAN_VIP.monthLabel})
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#162019] truncate">
                    {TOP_MAMAN_VIP.name} ({TOP_MAMAN_VIP.neighborhood}) ·{' '}
                    <span className="font-normal text-[#5f4716]">
                      {TOP_MAMAN_VIP.ordersCount} commandes · Livraison prioritaire &
                      cadeau du mois
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-medium text-[#5f4716] tabular-nums">
                  Votre mois : {currentMonthOrdersCount}/{TOP_MAMAN_VIP.ordersCount}
                </span>
                <button
                  type="button"
                  onClick={() => scrollToSection('fidelite')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#9a6310] text-white text-xs font-semibold hover:bg-[#7c4d08] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Devenir VIP 👑
                </button>
              </div>
            </div>

            {isBirthdayToday && (
              <div className="p-4 rounded-2xl border border-[#e0b861] bg-[#fdf5e2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#9a6310] text-white flex items-center justify-center shrink-0">
                    <Cake className="w-4 h-4" />
                  </div>
                  <p className="text-sm font-semibold text-[#162019]">
                    Joyeux Anniversaire Maman {customerFirstName} ! Voici 500 points
                    cadeau 🎂
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToSection('fidelite')}
                  className="px-4 py-2 rounded-lg bg-[#9a6310] text-white text-xs font-semibold hover:bg-[#7c4d08] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Récupérer mes 500 pts
                </button>
              </div>
            )}
          </div>
        </section>

        {/* SECTION 1: HERO */}
        <section id="accueil" className="pt-8 pb-12 sm:pt-12 sm:pb-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center py-2">
                <p className="text-xs font-medium text-[#525c55]">
                  Marché frais en ligne · Récolte et criée du matin
                </p>
                <h1 className="mt-4 font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-[#162019] leading-[1.12]">
                  Les courses du marché frais, livrées à la porte.
                </h1>
                <p className="mt-5 text-base text-[#525c55] leading-relaxed max-w-xl">
                  Tomates mûries au soleil, gombos tendres, plantains, ignames, poissons
                  écaillés et épices triées : commandez votre panier du jour sans quitter
                  la maison.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection('rayons')}
                    className="px-6 py-3 text-sm font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Explorer les rayons
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#162019] text-white hover:bg-[#2a382f] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Voix de Maman</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('paniers')}
                    className="px-5 py-3 text-sm font-semibold rounded-lg border border-[#d6dbd0] bg-white text-[#162019] hover:bg-[#eef0eb] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Voir les paniers prêts
                  </button>
                  <PWAInstallButton variant="hero" />
                  <button
                    type="button"
                    onClick={() => setWaveOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold rounded-lg bg-[#0b6ea6] text-white hover:bg-[#095985] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <WaveBadgeIcon className="w-4 h-4 shrink-0" />
                    <span>Payer par Wave</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhoneOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold rounded-lg border border-[#d6dbd0] bg-white text-[#162019] hover:bg-[#eef0eb] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Smartphone className="w-4 h-4 text-[#1d5b3a] shrink-0" aria-hidden="true" />
                    <span>Ouvrir le téléphone</span>
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => scrollToSection('famille')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b3a] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Liste de courses partagée en famille</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525c55] hover:text-[#162019] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Partager le lien & QR code</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[280px] rounded-xl overflow-hidden border border-[#e2e5dd] bg-[#eef0eb]">
                  <MarketImage
                    src={HERO_IMAGE}
                    alt="Étal ensoleillé de légumes, plantains, mangues et herbes fraîches du Marché Maman"
                    className="w-full h-full object-cover"
                    fallbackLabel="Marché Maman — Étal frais du matin"
                  />
                </div>
              </div>
            </div>

            {/* Active Price-Drop Alert Banner ("Alerte Prix qui baisse") */}
            {priceDropAlerts.length > 0 && (
              <div className="mt-8 p-4 sm:p-5 rounded-2xl border border-[#f3b6b2] bg-[#fef3f2] space-y-3">
                {priceDropAlerts.map((alert) => (
                  <div
                    key={alert.product.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#b42318] text-white flex items-center justify-center shrink-0 mt-0.5">
                        <BellRing className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#b42318]">
                          Alerte Prix qui baisse ❤️ · Économisez {formatFCFA(alert.savings)}
                        </p>
                        <p className="text-sm font-semibold text-[#162019] mt-0.5">
                          {alert.product.id === 'tomate-fraiche'
                            ? `La tomate est passée de ${formatFCFA(
                                alert.previousPrice
                              )} à ${formatFCFA(alert.newPrice)} — voulez-vous commander ?`
                            : `${alert.product.name} est passé de ${formatFCFA(
                                alert.previousPrice
                              )} à ${formatFCFA(alert.newPrice)} — voulez-vous commander ?`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(alert.product, 1);
                          setCartOpen(true);
                        }}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#b42318] text-white hover:bg-[#911d14] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Commander à {formatFCFA(alert.newPrice)}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetPriceDrops();
                          showToast('Prix habituels rétablis');
                        }}
                        className="px-3 py-2 text-xs font-medium rounded-lg border border-[#f3b6b2] bg-white text-[#7a271a] hover:bg-[#fee4e2] cursor-pointer whitespace-nowrap"
                      >
                        Fermer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Full-width 4-column commitment strip below hero */}
            <div className="mt-10 pt-6 border-t border-[#e2e5dd] grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-sm font-semibold text-[#162019]">Triés dès 6 h</p>
                <p className="mt-1 text-xs text-[#525c55]">
                  Sélection matinale auprès de nos maraîchers partenaires
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#162019]">
                  Livraison par quartier & heure
                </p>
                <p className="mt-1 text-xs text-[#525c55]">
                  Cocody 9h–11h · Yopougon 11h–13h · Marcory 13h–15h
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#162019]">Paiement Wave ou espèces</p>
                <p className="mt-1 text-xs text-[#525c55]">
                  Direct sur Wave 01 50 38 33 11 ou règlement à la livraison
                </p>
                <button
                  type="button"
                  onClick={() => setWaveOpen(true)}
                  className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b6ea6] hover:underline cursor-pointer"
                >
                  <WaveBadgeIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>Ouvrir le bouton Wave</span>
                </button>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#162019]">
                  Points fidélité & livraison offerte
                </p>
                <p className="mt-1 text-xs text-[#525c55]">
                  +100 pts par commande · 1 000 pts = 1 livraison gratuite (ou offerte dès 25 000 FCFA)
                </p>
                <button
                  type="button"
                  onClick={() => scrollToSection('fidelite')}
                  className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b3a] hover:underline cursor-pointer"
                >
                  <span>
                    {user
                      ? `Mon solde : ${(loyalty?.points ?? 0).toLocaleString('fr-FR')} pts`
                      : 'Découvrir les points fidélité'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 1B: PANIER DU JOUR + HORAIRES PAR QUARTIER */}
        <section className="pb-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Panier du Jour (Promo du matin) */}
            {dailyPromoProduct && (
              <div className="lg:col-span-7 rounded-2xl border border-[#eadfb9] bg-[#f9f6ec] p-6 flex flex-col sm:flex-row gap-5 items-center">
                <div className="w-full sm:w-44 aspect-[4/3] sm:aspect-square rounded-xl overflow-hidden bg-white border border-[#e3d39f] shrink-0">
                  <MarketImage
                    src={dailyPromoProduct.image}
                    alt={dailyPromoProduct.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9a6310]">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{DAILY_PROMO.badge} · {DAILY_PROMO.marketName}</span>
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#162019] leading-snug">
                    {DAILY_PROMO.headline}
                  </h2>
                  <p className="text-xs text-[#5f4716] leading-relaxed">
                    {DAILY_PROMO.description}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="text-lg font-semibold text-[#b42318]">
                        {formatFCFA(DAILY_PROMO.promoPrice)}
                      </span>
                      <span className="text-xs text-[#78827a] line-through">
                        {formatFCFA(dailyPromoProduct.price)}
                      </span>
                      <span className="text-[11px] font-medium text-[#5f4716]">
                        · {dailyPromoProduct.unit}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(dailyPromoProduct, 1);
                        showToast('Mangue Kent (-20% Panier du Jour) ajoutée au panier');
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Profiter de -20% · Ajouter
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Horaires de livraison par quartier */}
            <div className="lg:col-span-5 rounded-2xl border border-[#e2e5dd] bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b3a]">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Livraison par quartier + heure</span>
                </div>
                <h2 className="mt-1 font-serif text-xl font-semibold text-[#162019]">
                  Quand arrive votre livreur ?
                </h2>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {NEIGHBORHOOD_SCHEDULES.slice(0, 6).map((sched) => (
                    <div
                      key={sched.neighborhood}
                      className="px-3 py-2 rounded-lg border border-[#e2e5dd] bg-[#f7f8f5] flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-[#162019] truncate inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#1d5b3a] shrink-0" />
                        {sched.neighborhood}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#1d5b3a] shrink-0">
                        {sched.windowLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-[11px] text-[#525c55]">
                Créneau attribué automatiquement selon votre commune lors de la commande.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 1C: LE SAC DE LA SEMAINE (15 000 FCFA) + DEFI DE LA SEMAINE */}
        <section className="pb-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* #14 Le Sac de la Semaine */}
            {weeklySackProduct && (
              <div className="lg:col-span-7 rounded-2xl border border-[#cce3d3] bg-white p-6 flex flex-col sm:flex-row gap-5 items-center">
                <div className="w-full sm:w-44 aspect-[4/3] sm:aspect-square rounded-xl overflow-hidden bg-[#f2f4ee] border border-[#e2e5dd] shrink-0">
                  <MarketImage
                    src={WEEKLY_SACK_PROMO.image}
                    alt={WEEKLY_SACK_PROMO.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b3a]">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Sac prêt tout-en-un · Sans chercher</span>
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#162019]">
                    {WEEKLY_SACK_PROMO.title} — {formatFCFA(WEEKLY_SACK_PROMO.price)}
                  </h2>
                  <p className="text-xs text-[#525c55] leading-relaxed">
                    {WEEKLY_SACK_PROMO.tagline}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKLY_SACK_PROMO.contents.map((itemLabel) => (
                      <span
                        key={itemLabel}
                        className="px-2 py-0.5 rounded-md bg-[#f2f4ee] text-[11px] font-medium text-[#162019]"
                      >
                        {itemLabel}
                      </span>
                    ))}
                  </div>
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-lg font-semibold text-[#1d5b3a] tabular-nums">
                      {formatFCFA(weeklySackProduct.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(weeklySackProduct, 1);
                        showToast('Sac de la Semaine (15 000 FCFA) ajouté au panier');
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Prendre le sac · 15 000 FCFA
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* #17 Défi de la Semaine */}
            <div className="lg:col-span-5 rounded-2xl border border-[#cce3d3] bg-[#eef5f0] p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b3a]">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>Défi de la Semaine</span>
                </div>
                <h2 className="mt-1 font-serif text-xl font-semibold text-[#162019]">
                  3 commandes cette semaine = 1 poulet gratuit
                </h2>
                <p className="mt-1.5 text-xs text-[#3f5747] leading-relaxed">
                  {weeklyChallenge.availableFreeChicken
                    ? 'Bravo ! Votre poulet fermier gratuit est débloqué pour votre prochaine commande.'
                    : `Progression : ${weeklyChallenge.ordersThisWeek} / 3 commandes cette semaine (+100 pts par commande et la Roue après chaque achat).`}
                </p>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {weeklyChallenge.progressSlots.map((filled, idx) => (
                    <div
                      key={`hero-slot-${idx}`}
                      className={`h-9 rounded-lg border flex items-center justify-center text-xs font-semibold ${
                        filled
                          ? 'bg-[#1d5b3a] border-[#1d5b3a] text-white'
                          : 'bg-white border-[#cce3d3] text-[#525c55]'
                      }`}
                    >
                      {filled ? `✓ #${idx + 1}` : `#${idx + 1}`}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => scrollToSection('fidelite')}
                  className="text-xs font-semibold text-[#1d5b3a] hover:underline cursor-pointer"
                >
                  Voir défi, parrainage (+200 pts) & anniversaire →
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: PANIERS PRETS DE LA SEMAINE */}
        <section id="paniers" className="py-14 sm:py-18 bg-white border-y border-[#e2e5dd]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#525c55]">
                  Sélection prête en un clic
                </p>
                <h2 className="mt-1 font-serif text-3xl font-semibold text-[#162019]">
                  Les paniers de Maman
                </h2>
              </div>
              <p className="text-sm text-[#525c55] max-w-md">
                Des assortiments équilibrés prêts à cuisiner, modifiables librement une
                fois ajoutés dans votre panier.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
              {MARKET_BASKETS.map((basket) => {
                const total = getBasketTotal(basket);
                const isAdded = addedBasketId === basket.id;
                return (
                  <article
                    key={basket.id}
                    className="rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div className="aspect-[4/3] bg-[#eef0eb] overflow-hidden">
                      <MarketImage
                        src={basket.image}
                        alt={basket.imageAlt}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-medium text-[#525c55]">
                          {basket.servings} · {basket.discountNote}
                        </p>
                        <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#162019]">
                          {basket.title}
                        </h3>
                        <p className="mt-2 text-sm text-[#525c55] leading-relaxed">
                          {basket.subtitle}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#e2e5dd] flex items-center justify-between gap-3">
                        <span className="text-base font-semibold text-[#162019] tabular-nums">
                          {formatFCFA(total)}
                        </span>
                        <button
                          type="button"
                          onClick={() => addBasketToCart(basket)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Ajouté</span>
                            </>
                          ) : (
                            <span>Ajouter le panier</span>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 2B: #19 PHOTO AVANT / APRES — FRAIS, PROPRE, VRAI */}
        <section className="py-12 border-b border-[#e2e5dd] bg-[#f7f8f5]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-medium text-[#1d5b3a]">
                  Transparence du marché · {BEFORE_AFTER_SHOWCASE.vendorName}
                </p>
                <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#162019]">
                  Photo Avant / Après : du marché à votre sac prêt
                </h2>
              </div>
              <p className="text-xs text-[#525c55] max-w-sm">
                Vous voyez les produits récoltés dès l’aube puis lavés, triés et
                emballés proprement avant le départ du livreur.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[#e2e5dd] bg-white overflow-hidden">
                <div className="aspect-[16/10] bg-[#eef0eb] overflow-hidden relative">
                  <MarketImage
                    src={BEFORE_AFTER_SHOWCASE.beforeImage}
                    alt={BEFORE_AFTER_SHOWCASE.beforeTime}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-md bg-[#162019]/85 text-white text-xs font-semibold">
                    {BEFORE_AFTER_SHOWCASE.beforeTime}
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-sm font-semibold text-[#162019]">
                    Sélection matinale directe
                  </p>
                  <p className="mt-1 text-xs text-[#525c55]">
                    {BEFORE_AFTER_SHOWCASE.beforeCaption}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#cce3d3] bg-white overflow-hidden">
                <div className="aspect-[16/10] bg-[#eef0eb] overflow-hidden relative">
                  <MarketImage
                    src={BEFORE_AFTER_SHOWCASE.afterImage}
                    alt={BEFORE_AFTER_SHOWCASE.afterTime}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-md bg-[#1d5b3a] text-white text-xs font-semibold">
                    {BEFORE_AFTER_SHOWCASE.afterTime}
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-sm font-semibold text-[#162019]">
                    Sac lavé, pesé et scellé
                  </p>
                  <p className="mt-1 text-xs text-[#525c55]">
                    {BEFORE_AFTER_SHOWCASE.afterCaption}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: RAYONS & CATALOGUE FRAIS */}
        <section id="rayons" className="py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <p className="text-xs font-medium text-[#525c55]">
                  {PRODUCTS.length} produits essentiels du marché
                </p>
                <h2 className="mt-1 font-serif text-3xl font-semibold text-[#162019]">
                  Les rayons du jour
                </h2>
              </div>

              {/* Search, Voice & Sort Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#525c55] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher tomate, igname..."
                    aria-label="Rechercher un produit du marché"
                    className="w-full sm:w-56 pl-9 pr-3.5 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setVoiceOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-[#1d5b3a] bg-[#eef5f0] text-[#1d5b3a] hover:bg-[#dcebe1] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Mic className="w-4 h-4 shrink-0" />
                  <span>Micro</span>
                </button>

                <select
                  aria-label="Trier les produits"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')
                  }
                  className="px-3.5 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white text-[#162019] focus:outline-none focus:border-[#1d5b3a]"
                >
                  <option value="featured">Sélection du jour</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                </select>
              </div>
            </div>

            {/* Visual 5-aisle photo strip */}
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setSelectedCategory(isSelected ? 'all' : cat.id)
                    }
                    className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#1d5b3a] ring-1 ring-[#1d5b3a] bg-white'
                        : 'border-[#e2e5dd] bg-white hover:border-[#b9c1b0]'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-[#eef0eb] overflow-hidden">
                      {cat.image && (
                        <MarketImage
                          src={cat.image}
                          alt={cat.label}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-semibold text-[#162019] truncate">
                        {cat.label}
                      </p>
                      <p className="text-xs text-[#525c55] truncate mt-0.5">
                        {cat.shortDesc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Category filter bar + Favorites & Price-drop demo trigger */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#eef0eb] rounded-lg w-fit max-w-full overflow-x-auto">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selectedCategory === cat.id
                        ? 'bg-white text-[#162019] shadow-sm'
                        : 'text-[#525c55] hover:text-[#162019]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedCategory('favoris')}
                  className={`inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedCategory === 'favoris'
                      ? 'bg-white text-[#b42318] shadow-sm'
                      : 'text-[#525c55] hover:text-[#b42318]'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5 fill-[#b42318] text-[#b42318]" />
                  <span>Favoris ({favorites.length})</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (Object.keys(priceDrops).length > 0) {
                    resetPriceDrops();
                    showToast('Prix habituels rétablis');
                  } else {
                    triggerMarketPriceDrop();
                    showToast('Alerte activée : la tomate baisse de 800 à 600 FCFA !');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#f3b6b2] bg-[#fef3f2] text-[#b42318] hover:bg-[#fee4e2] transition-colors cursor-pointer whitespace-nowrap"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>
                  {Object.keys(priceDrops).length > 0
                    ? 'Rétablir les prix normaux'
                    : 'Simuler baisse de prix (Tomate 800 → 600 FCFA)'}
                </span>
              </button>
            </div>

            {/* 3-Column Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className="mt-10 p-12 rounded-xl border border-[#e2e5dd] bg-white text-center">
                <p className="font-serif text-lg font-semibold text-[#162019]">
                  {selectedCategory === 'favoris'
                    ? 'Aucun produit dans vos favoris ❤️ pour le moment'
                    : `Aucun produit trouvé pour « ${searchQuery} »`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                  }}
                  className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white cursor-pointer"
                >
                  Afficher tous les rayons
                </button>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => {
                  const inCart = cart.find((i) => i.productId === product.id);
                  const isFav = favoriteIds.has(product.id);
                  const { effectivePrice, originalPrice, badgeLabel } =
                    getEffectiveProductPrice(product);
                  const hasDiscount = effectivePrice < originalPrice;

                  return (
                    <article
                      key={product.id}
                      className="rounded-xl border border-[#e2e5dd] bg-white overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <div className="relative w-full aspect-[4/3] bg-[#f2f4ee] overflow-hidden group">
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="w-full h-full block cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1d5b3a]"
                        >
                          <MarketImage
                            src={product.image}
                            alt={product.name}
                            fallbackLabel={product.name}
                            className={`w-full h-full object-cover ${product.imagePosition ?? 'object-center'} transition-transform duration-300 group-hover:scale-[1.03]`}
                          />
                          <span className="sr-only">{product.freshnessNote}</span>
                        </button>

                        {badgeLabel && (
                          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#b42318] text-white text-[11px] font-semibold shadow-sm pointer-events-none">
                            {badgeLabel}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(product)}
                          aria-label={
                            isFav
                              ? `Retirer ${product.name} des favoris`
                              : `Mettre ${product.name} en favori pour suivre le prix`
                          }
                          className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center border shadow-sm transition-colors cursor-pointer ${
                            isFav
                              ? 'bg-[#fef3f2] border-[#f3b6b2] text-[#b42318]'
                              : 'bg-white/90 border-[#e2e5dd] text-[#525c55] hover:text-[#b42318]'
                          }`}
                        >
                          <Heart
                            className={`w-4 h-4 ${isFav ? 'fill-[#b42318] text-[#b42318]' : ''}`}
                          />
                        </button>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-xs font-medium text-[#525c55]">
                            {product.categoryLabel} · {product.origin}
                          </p>
                          <h3 className="mt-1 text-base font-semibold text-[#162019] leading-snug">
                            <button
                              type="button"
                              onClick={() => setSelectedProduct(product)}
                              className="text-left hover:text-[#1d5b3a] transition-colors cursor-pointer"
                            >
                              {product.name}
                            </button>
                          </h3>
                          <p className="mt-1 text-xs text-[#525c55]">
                            {product.unit} · {product.freshnessNote}
                          </p>
                        </div>

                        <div className="mt-5 pt-4 border-t border-[#eef0eb] flex items-center justify-between gap-3">
                          <div className="flex items-baseline gap-2 tabular-nums">
                            <span
                              className={`text-[15px] font-semibold ${
                                hasDiscount ? 'text-[#b42318]' : 'text-[#162019]'
                              }`}
                            >
                              {formatFCFA(effectivePrice)}
                            </span>
                            {hasDiscount && (
                              <span className="text-xs text-[#78827a] line-through">
                                {formatFCFA(originalPrice)}
                              </span>
                            )}
                          </div>

                          {inCart ? (
                            <div className="inline-flex items-center border border-[#1d5b3a] rounded-lg bg-[#f2f6f3]">
                              <button
                                type="button"
                                onClick={() => updateCartQty(product.id, -1)}
                                aria-label={`Retirer ${product.name}`}
                                className="p-2 text-[#1d5b3a] hover:bg-white rounded-l-lg cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center text-xs font-semibold text-[#162019] tabular-nums">
                                {inCart.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(product.id, 1)}
                                aria-label={`Ajouter ${product.name}`}
                                className="p-2 text-[#1d5b3a] hover:bg-white rounded-r-lg cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                addToCart(product, 1);
                                showToast(`${product.name} ajouté au panier`);
                              }}
                              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              + Ajouter
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 4: ESPACE CLIENT (LISTES, FAMILLE, COMMANDES, FIDELITE, ADRESSE) */}
        <MarketSpaceSection
          activeTab={spaceTab}
          onTabChange={setSpaceTab}
          user={user}
          authReady={authReady}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          savedLists={savedLists}
          pendingSyncCount={pendingSyncCount}
          syncingLists={syncingLists}
          onSyncNow={syncListsNow}
          onCreateList={handleCreateList}
          onUpdateList={handleUpdateList}
          onDeleteList={handleDeleteList}
          orders={orders}
          profile={profile}
          loyalty={loyalty}
          loadingData={loadingData}
          onLoadItemsToCart={loadLineItemsToCart}
          onOpenWave={() => setWaveOpen(true)}
          onOpenWheel={(ord) => setWheelOrderTarget(ord)}
          onToast={showToast}
          initialFamilyCode={initialFamilyCode}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#e2e5dd] bg-[#f7f8f5] py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <BrandLogoMark className="w-6 h-6 shrink-0" />
              <p className="font-serif text-lg font-semibold text-[#162019]">
                Marché Maman
              </p>
            </div>
            <p className="mt-1 text-xs text-[#525c55]">
              Livraisons du lundi au samedi, de 8 h à 18 h · Produits frais triés chaque matin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#525c55]">
            <a
              href="#rayons"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('rayons');
              }}
              className="hover:text-[#162019]"
            >
              Rayons
            </a>
            <a
              href="#paniers"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('paniers');
              }}
              className="hover:text-[#162019]"
            >
              Paniers
            </a>
            <a
              href="#espace-marche"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('commandes');
              }}
              className="hover:text-[#162019]"
            >
              Suivi de commande
            </a>
            <button
              type="button"
              onClick={() => scrollToSection('famille')}
              className="hover:text-[#162019] cursor-pointer"
            >
              Liste famille
            </button>
            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              className="hover:text-[#162019] cursor-pointer"
            >
              Voix de Maman
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('fidelite')}
              className="hover:text-[#162019] cursor-pointer"
            >
              Points fidélité
            </button>
            <button
              type="button"
              onClick={() => setWaveOpen(true)}
              className="hover:text-[#0b6ea6] cursor-pointer"
            >
              Paiement Wave
            </button>
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="hover:text-[#162019] cursor-pointer"
            >
              Conseillère IA
            </button>
            <button
              type="button"
              onClick={() => setPhoneOpen(true)}
              className="hover:text-[#162019] cursor-pointer"
            >
              Mode téléphone
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="hover:text-[#162019] cursor-pointer"
            >
              Partager le lien
            </button>
            <button
              type="button"
              onClick={() => setLogoOpen(true)}
              className="hover:text-[#162019] cursor-pointer"
            >
              Logo officiel
            </button>
            <span>© {new Date().getFullYear()} Marché Maman</span>
          </div>
        </div>
      </footer>

      {/* Subtle Toast Confirmation */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-18 md:bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-lg bg-[#162019] text-white text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}

      <OfflineIndicator />

      <MobileBottomNav
        activeSection={activeMobileNav}
        onNavigate={scrollToSection}
      />

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        isFavorite={selectedProduct ? favoriteIds.has(selectedProduct.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
      />

      <VoiceMamanModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onAddParsedItems={(entries) => {
          entries.forEach(({ product, quantity }) => addToCart(product, quantity));
          showToast(
            `${entries.length} produit${entries.length > 1 ? 's' : ''} ajouté${
              entries.length > 1 ? 's' : ''
            } par la voix !`
          );
        }}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeFromCart}
        onClearCart={clearCart}
        user={user}
        profile={profile}
        loyalty={loyalty}
        orders={orders}
        onSignIn={handleSignIn}
        onOrderCreated={(order) => {
          setSpaceTab('commandes');
          showToast(
            order.loyaltyFreeDeliveryUsed
              ? 'Commande confirmée · Livraison fidélité offerte & +100 pts !'
              : 'Commande confirmée · +100 points fidélité ajoutés !'
          );
        }}
        onNavigateToOrders={() => {
          setSpaceTab('commandes');
          document.getElementById('espace-marche')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onOpenWheel={(ord) => {
          setCartOpen(false);
          setWheelOrderTarget(ord);
        }}
        waveCheckoutTrigger={waveCheckoutTrigger}
      />

      <LuckyWheelModal
        open={Boolean(wheelOrderTarget)}
        onClose={() => setWheelOrderTarget(null)}
        orderId={wheelOrderTarget?.id ?? null}
        orderNumber={wheelOrderTarget?.orderNumber}
        user={user}
        loyalty={loyalty}
        onPrizeWon={(label) => {
          showToast(`Roue de Maman : ${label} !`);
        }}
      />

      <VirtualPhoneModal
        open={phoneOpen}
        onClose={() => setPhoneOpen(false)}
        cart={cart}
        onAddToCart={(product, qty = 1) => {
          addToCart(product, qty);
          showToast(`${product.name} ajouté au panier`);
        }}
        onUpdateCartQty={updateCartQty}
        onOpenCheckout={() => setCartOpen(true)}
      />

      {/* Floating Market Assistant Launcher */}
      <button
        type="button"
        onClick={() => setAssistantOpen(true)}
        aria-label="Ouvrir la conseillère IA Marché Maman"
        className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#1d5b3a] text-white text-xs font-semibold shadow-lg hover:bg-[#15462c] transition-colors cursor-pointer"
      >
        <ChefHat className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Conseillère IA</span>
      </button>

      <BrandLogoModal open={logoOpen} onClose={() => setLogoOpen(false)} />
      <ShareAccessModal open={shareOpen} onClose={() => setShareOpen(false)} />
      <WavePayModal
        open={waveOpen}
        onClose={() => setWaveOpen(false)}
        cartSubtotal={cartSubtotal}
        cartCount={cartCount}
        onOpenWaveCheckout={() => {
          setWaveCheckoutTrigger((n) => n + 1);
          setCartOpen(true);
        }}
        onOpenCatalog={() => scrollToSection('rayons')}
      />
      <MarketAssistantModal
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        cart={cart}
        onAddToCart={(product, qty = 1) => {
          addToCart(product, qty);
          showToast(`${product.name} ajouté au panier`);
        }}
        onOpenCart={() => setCartOpen(true)}
      />
    </div>
  );
}
