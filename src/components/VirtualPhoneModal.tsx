import React, { useEffect, useState } from 'react';
import {
  Battery,
  BookOpen,
  Calculator,
  Check,
  Clock,
  Copy,
  Delete,
  Gamepad2,
  Home,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Pause,
  Phone,
  PhoneCall,
  PhoneOff,
  Play,
  Plus,
  RotateCcw,
  Send,
  ShoppingBag,
  StickyNote,
  Trash2,
  UserPlus,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import { CATEGORIES, PRODUCTS } from '../data/marketCatalog';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  CartItem,
  CategoryId,
  formatFCFA,
  Product,
  WAVE_MERCHANT_DISPLAY,
  WAVE_MERCHANT_NUMBER,
} from '../types/market';
import { BRAND_LOGO_IMAGE } from './BrandLogo';
import { MarketCatcherGame } from './MarketCatcherGame';
import { MarketImage } from './ProduceArtwork';

interface VirtualPhoneModalProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onAddToCart: (product: Product, qty?: number) => void;
  onUpdateCartQty: (productId: string, delta: number) => void;
  onOpenCheckout: () => void;
}

type PhoneAppId =
  | 'home'
  | 'marche'
  | 'dialer'
  | 'wave'
  | 'calc'
  | 'notes'
  | 'messages'
  | 'recipes'
  | 'timer'
  | 'game';

interface PhoneContact {
  id: string;
  name: string;
  role: string;
  phone: string;
}

interface CallRecord {
  id: string;
  name: string;
  number: string;
  time: string;
}

interface PhoneNote {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

interface PhoneSms {
  id: string;
  sender: string;
  fromMe?: boolean;
  text: string;
  time: string;
}

interface PhoneRecipe {
  id: string;
  title: string;
  prepTime: string;
  servings: string;
  steps: string[];
  productIds: { productId: string; quantity: number }[];
}

const PHONE_NOTES_KEY = 'marche_maman_phone_notes_v1';

const INITIAL_NOTES: PhoneNote[] = [
  {
    id: 'note-1',
    title: 'Courses du samedi',
    body: 'Tomates 2 kg, gombo tendre, plantains mûrs, dorade écaillée et gingembre frais.',
    updatedAt: 'Aujourd’hui',
  },
];

const INITIAL_SMS: PhoneSms[] = [
  {
    id: 'sms-1',
    sender: 'Marché Maman',
    text: 'Bienvenue ! Vos paniers frais sont triés chaque matin dès 6 h. Livraison offerte dès 25 000 FCFA.',
    time: '08:15',
  },
  {
    id: 'sms-2',
    sender: 'Wave',
    text: 'Paiement direct Marché Maman disponible sur le numéro 01 50 38 33 11.',
    time: '09:30',
  },
];

const PHONE_RECIPES: PhoneRecipe[] = [
  {
    id: 'rec-gombo',
    title: 'Sauce Gombo & Dorade',
    prepTime: '35 min',
    servings: '4 pers.',
    steps: [
      'Laver et découper finement le gombo et les oignons violets.',
      'Faire revenir tomates, oignons et piment puis ajouter la dorade écaillée.',
      'Incorporer le gombo et laisser mijoter 20 minutes à feu doux.',
    ],
    productIds: [
      { productId: 'gombo-frais', quantity: 2 },
      { productId: 'dorade-fraiche', quantity: 1 },
      { productId: 'tomate-fraiche', quantity: 1 },
      { productId: 'oignon-violet', quantity: 1 },
      { productId: 'piment-frais', quantity: 1 },
    ],
  },
  {
    id: 'rec-poulet',
    title: 'Poulet Fermier & Plantain',
    prepTime: '45 min',
    servings: '4 pers.',
    steps: [
      'Mariner le poulet fermier avec gingembre frais râpé, oignon et poivron.',
      'Dorer au four ou au grill pendant 30 minutes.',
      'Couper les bananes plantain en rondelles et frire pour l’alloco.',
    ],
    productIds: [
      { productId: 'poulet-fermier', quantity: 1 },
      { productId: 'banane-plantain', quantity: 2 },
      { productId: 'gingembre-frais', quantity: 1 },
      { productId: 'poivron-vert', quantity: 1 },
    ],
  },
  {
    id: 'rec-bissap',
    title: 'Jus Bissap & Gingembre',
    prepTime: '20 min',
    servings: '2 litres',
    steps: [
      'Porter les fleurs d’hibiscus (bissap) à ébullition 10 minutes.',
      'Infuser hors du feu avec le gingembre frais écrasé.',
      'Filtrer, sucrer selon votre goût et servir bien glacé.',
    ],
    productIds: [
      { productId: 'bissap-rouge', quantity: 1 },
      { productId: 'gingembre-frais', quantity: 1 },
      { productId: 'ananas-pain', quantity: 1 },
    ],
  },
];

const INITIAL_CONTACTS: PhoneContact[] = [
  {
    id: 'c-marche',
    name: 'Marché Maman',
    role: 'Commandes & Paiement Wave',
    phone: WAVE_MERCHANT_NUMBER,
  },
  {
    id: 'c-livreur',
    name: 'Service Livraison',
    role: 'Suivi des courses du jour',
    phone: WAVE_MERCHANT_NUMBER,
  },
];

export function VirtualPhoneModal({
  open,
  onClose,
  cart,
  onAddToCart,
  onUpdateCartQty,
  onOpenCheckout,
}: VirtualPhoneModalProps) {
  const isOnline = useOnlineStatus();
  const [activeApp, setActiveApp] = useState<PhoneAppId>('home');
  const [now, setNow] = useState(() => new Date());

  // Dialer state
  const [dialerTab, setDialerTab] = useState<'keypad' | 'contacts' | 'recents'>('keypad');
  const [dialNumber, setDialNumber] = useState(WAVE_MERCHANT_NUMBER);
  const [contacts, setContacts] = useState<PhoneContact[]>(INITIAL_CONTACTS);
  const [recents, setRecents] = useState<CallRecord[]>([]);
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');

  // Active call state
  const [activeCall, setActiveCall] = useState<{ name: string; number: string } | null>(
    null
  );
  const [callSeconds, setCallSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);

  // Embedded Marché Maman mobile app state
  const [phoneCategory, setPhoneCategory] = useState<CategoryId>('all');

  // Wave quick app state
  const [copiedWave, setCopiedWave] = useState(false);

  // Calculator state
  const [calcDisplay, setCalcDisplay] = useState('0');
  const [calcPrev, setCalcPrev] = useState<number | null>(null);
  const [calcOp, setCalcOp] = useState<'+' | '-' | '×' | '÷' | null>(null);
  const [calcResetNext, setCalcResetNext] = useState(false);

  // Notes state
  const [notes, setNotes] = useState<PhoneNote[]>(() => {
    try {
      const raw = localStorage.getItem(PHONE_NOTES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PhoneNote[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return INITIAL_NOTES;
  });
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [showNewNote, setShowNewNote] = useState(false);

  // Messages state
  const [smsList, setSmsList] = useState<PhoneSms[]>(INITIAL_SMS);
  const [smsDraft, setSmsDraft] = useState('');

  // Recipes state
  const [addedRecipeId, setAddedRecipeId] = useState<string | null>(null);

  // Kitchen Timer state
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(15 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(PHONE_NOTES_KEY, JSON.stringify(notes));
    } catch {
      // Ignore quota errors
    }
  }, [notes]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!activeCall) {
      setCallSeconds(0);
      return;
    }
    const timer = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  if (!open) return null;

  const formattedTime = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const formattedDate = now.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  const startCall = (numberToCall: string, label?: string) => {
    const clean = numberToCall.trim();
    if (!clean) return;
    const matched = contacts.find((c) => c.phone === clean);
    const displayName = label || matched?.name || clean;
    setActiveCall({ name: displayName, number: clean });
    setMuted(false);
    setSpeaker(false);
    setRecents((prev) => [
      {
        id: `${Date.now()}`,
        name: displayName,
        number: clean,
        time: new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
      ...prev.slice(0, 14),
    ]);
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newContactName.trim();
    const num = newContactPhone.trim();
    if (!name || !num) return;
    setContacts((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, name, role: 'Contact personnel', phone: num },
    ]);
    setNewContactName('');
    setNewContactPhone('');
    setShowAddContact(false);
  };

  const formatCallDuration = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60)
      .toString()
      .padStart(2, '0');
    const secs = (totalSec % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  // Calculator handlers
  const handleCalcDigit = (digit: string) => {
    if (calcResetNext) {
      setCalcDisplay(digit === '.' ? '0.' : digit);
      setCalcResetNext(false);
      return;
    }
    if (digit === '.' && calcDisplay.includes('.')) return;
    setCalcDisplay(calcDisplay === '0' && digit !== '.' ? digit : calcDisplay + digit);
  };

  const computeCalc = (a: number, b: number, op: '+' | '-' | '×' | '÷'): number => {
    if (op === '+') return a + b;
    if (op === '-') return a - b;
    if (op === '×') return a * b;
    return b === 0 ? 0 : a / b;
  };

  const handleCalcOp = (nextOp: '+' | '-' | '×' | '÷') => {
    const currentVal = parseFloat(calcDisplay) || 0;
    if (calcPrev !== null && calcOp && !calcResetNext) {
      const res = computeCalc(calcPrev, currentVal, calcOp);
      setCalcPrev(res);
      setCalcDisplay(String(Math.round(res * 100) / 100));
    } else {
      setCalcPrev(currentVal);
    }
    setCalcOp(nextOp);
    setCalcResetNext(true);
  };

  const handleCalcEquals = () => {
    if (calcPrev === null || !calcOp) return;
    const currentVal = parseFloat(calcDisplay) || 0;
    const res = computeCalc(calcPrev, currentVal, calcOp);
    setCalcDisplay(String(Math.round(res * 100) / 100));
    setCalcPrev(null);
    setCalcOp(null);
    setCalcResetNext(true);
  };

  const handleCalcClear = () => {
    setCalcDisplay('0');
    setCalcPrev(null);
    setCalcOp(null);
    setCalcResetNext(false);
  };

  const visibleProducts = PRODUCTS.filter(
    (p) => phoneCategory === 'all' || p.category === phoneCategory
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Téléphone Marché Maman"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[380px] h-[min(760px,92vh)] rounded-[42px] bg-[#141a16] p-2.5 shadow-2xl border border-[#2d3630] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close phone overlay */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le téléphone"
          className="absolute -top-3 -right-3 z-30 w-9 h-9 rounded-full bg-white text-[#162019] border border-[#e2e5dd] shadow-md flex items-center justify-center hover:bg-[#f2f4ee] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Inner Phone Screen */}
        <div className="flex-1 rounded-[34px] overflow-hidden bg-[#f7f8f5] flex flex-col relative">
          {/* Status Bar */}
          <div
            className={`px-6 pt-3 pb-2 flex items-center justify-between text-[11px] font-semibold shrink-0 ${
              activeApp === 'home' || activeCall
                ? 'bg-[#163d28] text-white'
                : 'bg-white text-[#162019] border-b border-[#e2e5dd]'
            }`}
          >
            <span className="font-mono tabular-nums">{formattedTime}</span>
            <div className="w-20 h-4 rounded-full bg-[#141a16]" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span>{isOnline ? '4G' : 'Hors ligne'}</span>
              <Battery className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>

          {/* ACTIVE CALL SCREEN */}
          {activeCall ? (
            <div className="flex-1 bg-gradient-to-b from-[#163d28] to-[#0f2418] text-white flex flex-col items-center justify-between py-10 px-6">
              <div className="text-center">
                <p className="text-xs text-white/75">Appel en cours</p>
                <h3 className="mt-2 font-serif text-2xl font-semibold">
                  {activeCall.name}
                </h3>
                <p className="mt-1 font-mono text-sm text-white/80 tabular-nums">
                  {activeCall.number}
                </p>
                <p className="mt-4 font-mono text-base tabular-nums">
                  {formatCallDuration(callSeconds)}
                </p>
              </div>

              <div className="w-full space-y-6">
                <div className="grid grid-cols-3 gap-4 max-w-[240px] mx-auto">
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className={`h-14 rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] cursor-pointer ${
                      muted ? 'bg-white text-[#162019]' : 'bg-white/15 text-white'
                    }`}
                  >
                    {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    <span>Micro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeaker((s) => !s)}
                    className={`h-14 rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] cursor-pointer ${
                      speaker ? 'bg-white text-[#162019]' : 'bg-white/15 text-white'
                    }`}
                  >
                    <Volume2 className="w-5 h-5" />
                    <span>Haut-parleur</span>
                  </button>
                  <a
                    href={`tel:${activeCall.number}`}
                    className="h-14 rounded-2xl bg-white/15 text-white flex flex-col items-center justify-center gap-1 text-[11px]"
                  >
                    <PhoneCall className="w-5 h-5" />
                    <span>Réseau</span>
                  </a>
                </div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setActiveCall(null)}
                    aria-label="Raccrocher"
                    className="w-16 h-16 rounded-full bg-[#d93b2b] text-white flex items-center justify-center shadow-lg hover:bg-[#b82d20] cursor-pointer"
                  >
                    <PhoneOff className="w-6 h-6" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto flex flex-col">
              {/* HOME SCREEN */}
              {activeApp === 'home' && (
                <div className="flex-1 bg-gradient-to-b from-[#163d28] via-[#1d5b3a] to-[#123322] text-white p-6 flex flex-col justify-between">
                  <div className="pt-4">
                    <p className="text-xs capitalize text-white/75">{formattedDate}</p>
                    <p className="mt-1 font-mono text-4xl font-semibold tracking-tight tabular-nums">
                      {formattedTime}
                    </p>

                    {/* Quick market widget */}
                    <button
                      type="button"
                      onClick={() => setActiveApp('marche')}
                      className="mt-6 w-full text-left p-4 rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 hover:bg-white/18 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">Marché Maman</span>
                        <span className="font-mono text-xs tabular-nums">
                          {cartCount} article{cartCount > 1 ? 's' : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium">
                        {cartCount > 0
                          ? `Panier en cours · ${formatFCFA(cartSubtotal)}`
                          : 'Ouvrir les rayons frais du jour'}
                      </p>
                    </button>
                  </div>

                  {/* App Grid (3 × 3 balanced grid = 9 built-in apps) */}
                  <div>
                    <div className="grid grid-cols-3 gap-x-3 gap-y-3.5 mb-2">
                      <button
                        type="button"
                        onClick={() => setActiveApp('marche')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <img
                          src={BRAND_LOGO_IMAGE}
                          alt="Marché Maman"
                          referrerPolicy="no-referrer"
                          className="w-13 h-13 rounded-2xl object-cover shadow-md transition-transform group-hover:scale-105 bg-[#f7f8f5]"
                        />
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Marché
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveApp('dialer')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <div className="w-13 h-13 rounded-2xl bg-[#27934c] flex items-center justify-center shadow-md transition-transform group-hover:scale-105">
                          <Phone className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Téléphone
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveApp('wave')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <div className="w-13 h-13 rounded-2xl bg-[#1894d8] flex items-center justify-center shadow-md transition-transform group-hover:scale-105">
                          <Wallet className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Wave
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveApp('messages')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <div className="w-13 h-13 rounded-2xl bg-[#197652] flex items-center justify-center shadow-md transition-transform group-hover:scale-105">
                          <MessageSquare className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Messages
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveApp('recipes')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <div className="w-13 h-13 rounded-2xl bg-[#c47f17] flex items-center justify-center shadow-md transition-transform group-hover:scale-105">
                          <BookOpen className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Recettes
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveApp('notes')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <div className="w-13 h-13 rounded-2xl bg-[#d69e2e] flex items-center justify-center shadow-md transition-transform group-hover:scale-105">
                          <StickyNote className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Notes
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveApp('timer')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <div className="w-13 h-13 rounded-2xl bg-[#4f6156] flex items-center justify-center shadow-md transition-transform group-hover:scale-105">
                          <Clock className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Minuteur
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveApp('calc')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <div className="w-13 h-13 rounded-2xl bg-[#344038] flex items-center justify-center shadow-md transition-transform group-hover:scale-105">
                          <Calculator className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Calcul
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveApp('game')}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                      >
                        <div className="w-13 h-13 rounded-2xl bg-[#b45309] flex items-center justify-center shadow-md transition-transform group-hover:scale-105">
                          <Gamepad2 className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-white truncate max-w-full">
                          Jeu
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* EMBEDDED MARCHÉ MAMAN MOBILE APP */}
              {activeApp === 'marche' && (
                <div className="flex-1 flex flex-col bg-[#f7f8f5]">
                  <div className="px-4 py-3 bg-white border-b border-[#e2e5dd] flex items-center justify-between sticky top-0 z-10">
                    <span className="font-serif text-base font-semibold text-[#162019]">
                      Marché Maman
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCheckout();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{cartCount}</span>
                    </button>
                  </div>

                  <div className="px-3 py-2.5 flex items-center gap-1.5 overflow-x-auto bg-white border-b border-[#e2e5dd]">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPhoneCategory(cat.id)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                          phoneCategory === cat.id
                            ? 'bg-[#1d5b3a] text-white'
                            : 'bg-[#eef0eb] text-[#525c55]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
                    {visibleProducts.map((product) => {
                      const inCart = cart.find((i) => i.productId === product.id);
                      return (
                        <div
                          key={product.id}
                          className="p-2.5 rounded-xl bg-white border border-[#e2e5dd] flex items-center gap-3"
                        >
                          <div className="w-16 h-14 rounded-lg overflow-hidden bg-[#f2f4ee] shrink-0">
                            <MarketImage
                              src={product.image}
                              alt={product.name}
                              className={`w-full h-full object-cover ${product.imagePosition ?? 'object-center'}`}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#162019] truncate">
                              {product.name}
                            </p>
                            <p className="text-[11px] text-[#525c55] truncate">
                              {product.unit}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-[#1d5b3a] tabular-nums">
                              {formatFCFA(product.price)}
                            </p>
                          </div>
                          {inCart ? (
                            <div className="inline-flex items-center border border-[#1d5b3a] rounded-lg bg-[#f2f6f3] shrink-0">
                              <button
                                type="button"
                                onClick={() => onUpdateCartQty(product.id, -1)}
                                aria-label="Retirer"
                                className="p-1.5 text-[#1d5b3a] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-5 text-center text-xs font-semibold tabular-nums">
                                {inCart.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateCartQty(product.id, 1)}
                                aria-label="Ajouter"
                                className="p-1.5 text-[#1d5b3a] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onAddToCart(product, 1)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1d5b3a] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                            >
                              + Ajouter
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {cartCount > 0 && (
                    <div className="p-3 bg-white border-t border-[#e2e5dd]">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCheckout();
                        }}
                        className="w-full py-2.5 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold cursor-pointer"
                      >
                        Voir mon panier · {formatFCFA(cartSubtotal)}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* PHONE DIALER & CONTACTS APP */}
              {activeApp === 'dialer' && (
                <div className="flex-1 flex flex-col bg-white">
                  <div className="px-4 py-3 border-b border-[#e2e5dd] flex items-center justify-between">
                    <span className="font-serif text-base font-semibold text-[#162019]">
                      Téléphone
                    </span>
                    <div className="flex items-center gap-1 p-0.5 bg-[#eef0eb] rounded-lg text-[11px] font-semibold">
                      {(['keypad', 'contacts', 'recents'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setDialerTab(t)}
                          className={`px-2.5 py-1 rounded-md cursor-pointer ${
                            dialerTab === t
                              ? 'bg-white text-[#162019] shadow-sm'
                              : 'text-[#525c55]'
                          }`}
                        >
                          {t === 'keypad'
                            ? 'Clavier'
                            : t === 'contacts'
                            ? 'Contacts'
                            : 'Récents'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {dialerTab === 'keypad' && (
                    <div className="flex-1 p-5 flex flex-col justify-between">
                      <div className="pt-4 pb-3 text-center border-b border-[#eef0eb] flex items-center justify-between gap-2">
                        <span className="font-mono text-2xl font-semibold text-[#162019] tracking-wider tabular-nums flex-1 truncate">
                          {dialNumber || ' '}
                        </span>
                        {dialNumber && (
                          <button
                            type="button"
                            onClick={() => setDialNumber((n) => n.slice(0, -1))}
                            aria-label="Effacer un chiffre"
                            className="p-2 text-[#525c55] hover:text-[#162019] cursor-pointer"
                          >
                            <Delete className="w-5 h-5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-3 max-w-[260px] mx-auto my-auto">
                        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map(
                          (key) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() =>
                                setDialNumber((prev) =>
                                  prev.length < 18 ? prev + key : prev
                                )
                              }
                              className="w-16 h-14 rounded-2xl bg-[#f3f5f0] hover:bg-[#e7ebe2] text-xl font-semibold text-[#162019] font-mono tabular-nums flex items-center justify-center cursor-pointer"
                            >
                              {key}
                            </button>
                          )
                        )}
                      </div>

                      <div className="flex items-center justify-center gap-4 pt-2">
                        <button
                          type="button"
                          onClick={() => startCall(dialNumber)}
                          disabled={!dialNumber.trim()}
                          className="w-16 h-14 rounded-full bg-[#1d5b3a] text-white flex items-center justify-center shadow-md hover:bg-[#15462c] disabled:opacity-40 cursor-pointer"
                          aria-label="Lancer l'appel"
                        >
                          <Phone className="w-6 h-6" />
                        </button>
                      </div>
                    </div>
                  )}

                  {dialerTab === 'contacts' && (
                    <div className="flex-1 p-4 space-y-3 overflow-y-auto">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#525c55]">
                          {contacts.length} contacts
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAddContact((v) => !v)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d5b3a] cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Nouveau</span>
                        </button>
                      </div>

                      {showAddContact && (
                        <form
                          onSubmit={handleAddContact}
                          className="p-3 rounded-xl bg-[#f7f8f5] border border-[#e2e5dd] space-y-2"
                        >
                          <input
                            type="text"
                            required
                            placeholder="Nom du contact"
                            value={newContactName}
                            onChange={(e) => setNewContactName(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-white"
                          />
                          <input
                            type="tel"
                            required
                            placeholder="Numéro de téléphone"
                            value={newContactPhone}
                            onChange={(e) => setNewContactPhone(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-white"
                          />
                          <button
                            type="submit"
                            className="w-full py-1.5 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold cursor-pointer"
                          >
                            Enregistrer le contact
                          </button>
                        </form>
                      )}

                      <ul className="divide-y divide-[#eef0eb]">
                        {contacts.map((c) => (
                          <li
                            key={c.id}
                            className="py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#162019] truncate">
                                {c.name}
                              </p>
                              <p className="text-xs text-[#525c55] truncate">
                                {c.role} ·{' '}
                                <span className="font-mono">{c.phone}</span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => startCall(c.phone, c.name)}
                              aria-label={`Appeler ${c.name}`}
                              className="p-2.5 rounded-full bg-[#eef5f0] text-[#1d5b3a] hover:bg-[#dcebe1] cursor-pointer shrink-0"
                            >
                              <Phone className="w-4 h-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {dialerTab === 'recents' && (
                    <div className="flex-1 p-4 overflow-y-auto">
                      {recents.length === 0 ? (
                        <p className="py-12 text-center text-xs text-[#525c55]">
                          Aucun appel récent pour le moment.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[#eef0eb]">
                          {recents.map((r) => (
                            <li
                              key={r.id}
                              className="py-3 flex items-center justify-between gap-3"
                            >
                              <div>
                                <p className="text-sm font-semibold text-[#162019]">
                                  {r.name}
                                </p>
                                <p className="text-xs text-[#525c55] font-mono">
                                  {r.number} · {r.time}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => startCall(r.number, r.name)}
                                className="p-2 rounded-full bg-[#eef5f0] text-[#1d5b3a] cursor-pointer"
                              >
                                <Phone className="w-4 h-4" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* WAVE QUICK APP */}
              {activeApp === 'wave' && (
                <div className="flex-1 p-5 bg-[#f1f8fc] flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#0b4f75]">
                      Wave Direct — Marché Maman
                    </p>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-[#162019]">
                      Régler vos courses par Wave
                    </h3>
                    <div className="mt-5 p-4 rounded-2xl bg-white border border-[#cfe7f5] space-y-3">
                      <div>
                        <p className="text-xs text-[#525c55]">Numéro Wave bénéficiaire</p>
                        <p className="mt-1 font-mono text-xl font-semibold text-[#0b4f75] tabular-nums">
                          {WAVE_MERCHANT_DISPLAY}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-[#e7f1f7] flex items-center justify-between">
                        <span className="text-xs text-[#525c55]">Panier actuel</span>
                        <span className="text-sm font-semibold text-[#162019] tabular-nums">
                          {formatFCFA(cartSubtotal)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(WAVE_MERCHANT_NUMBER);
                        setCopiedWave(true);
                        setTimeout(() => setCopiedWave(false), 1800);
                      }}
                      className="mt-4 w-full py-2.5 rounded-xl bg-[#0b6ea6] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {copiedWave ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Numéro Wave copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copier {WAVE_MERCHANT_DISPLAY}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCheckout();
                    }}
                    className="w-full py-3 rounded-xl bg-[#1d5b3a] text-white text-xs font-semibold cursor-pointer"
                  >
                    Finaliser ma commande dans le panier
                  </button>
                </div>
              )}

              {/* CALCULATOR APP */}
              {activeApp === 'calc' && (
                <div className="flex-1 bg-[#162019] text-white p-5 flex flex-col justify-between">
                  <div className="pt-8 pb-4 text-right">
                    <p className="text-xs text-white/60 h-4 font-mono">
                      {calcPrev !== null && calcOp ? `${calcPrev} ${calcOp}` : ''}
                    </p>
                    <p className="mt-1 font-mono text-4xl font-semibold tabular-nums truncate">
                      {calcDisplay}
                    </p>
                  </div>

                  <div className="grid grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      onClick={handleCalcClear}
                      className="col-span-2 h-14 rounded-2xl bg-[#38443c] text-sm font-semibold cursor-pointer"
                    >
                      Effacer
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCalcOp('÷')}
                      className="h-14 rounded-2xl bg-[#1d5b3a] text-lg font-semibold cursor-pointer"
                    >
                      ÷
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCalcOp('×')}
                      className="h-14 rounded-2xl bg-[#1d5b3a] text-lg font-semibold cursor-pointer"
                    >
                      ×
                    </button>

                    {['7', '8', '9'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleCalcDigit(d)}
                        className="h-14 rounded-2xl bg-[#253028] text-lg font-semibold font-mono cursor-pointer"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleCalcOp('-')}
                      className="h-14 rounded-2xl bg-[#1d5b3a] text-lg font-semibold cursor-pointer"
                    >
                      -
                    </button>

                    {['4', '5', '6'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleCalcDigit(d)}
                        className="h-14 rounded-2xl bg-[#253028] text-lg font-semibold font-mono cursor-pointer"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleCalcOp('+')}
                      className="h-14 rounded-2xl bg-[#1d5b3a] text-lg font-semibold cursor-pointer"
                    >
                      +
                    </button>

                    {['1', '2', '3'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleCalcDigit(d)}
                        className="h-14 rounded-2xl bg-[#253028] text-lg font-semibold font-mono cursor-pointer"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleCalcEquals}
                      className="row-span-2 rounded-2xl bg-[#c47f17] text-xl font-semibold cursor-pointer"
                    >
                      =
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCalcDigit('0')}
                      className="col-span-2 h-14 rounded-2xl bg-[#253028] text-lg font-semibold font-mono cursor-pointer"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCalcDigit('.')}
                      className="h-14 rounded-2xl bg-[#253028] text-lg font-semibold font-mono cursor-pointer"
                    >
                      .
                    </button>
                  </div>
                </div>
              )}

              {/* MESSAGES APP */}
              {activeApp === 'messages' && (
                <div className="flex-1 flex flex-col bg-[#f7f8f5]">
                  <div className="px-4 py-3 bg-white border-b border-[#e2e5dd] flex items-center justify-between">
                    <div>
                      <span className="font-serif text-base font-semibold text-[#162019]">
                        Messages
                      </span>
                      <p className="text-[11px] text-[#525c55]">
                        Marché Maman · {WAVE_MERCHANT_DISPLAY}
                      </p>
                    </div>
                    <a
                      href={`https://wa.me/225${WAVE_MERCHANT_NUMBER}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-[#1d5b3a] text-white text-[11px] font-semibold"
                    >
                      WhatsApp
                    </a>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                    {smsList.map((sms) => (
                      <div
                        key={sms.id}
                        className={`flex flex-col ${
                          sms.fromMe ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                            sms.fromMe
                              ? 'bg-[#1d5b3a] text-white rounded-br-sm'
                              : 'bg-white border border-[#e2e5dd] text-[#162019] rounded-bl-sm'
                          }`}
                        >
                          <p className="font-semibold text-[10px] opacity-75 mb-0.5">
                            {sms.sender} · {sms.time}
                          </p>
                          <p>{sms.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const txt = smsDraft.trim();
                      if (!txt) return;
                      const nowStr = new Date().toLocaleTimeString('fr-FR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      setSmsList((prev) => [
                        ...prev,
                        {
                          id: `sms-${Date.now()}`,
                          sender: 'Moi',
                          fromMe: true,
                          text: txt,
                          time: nowStr,
                        },
                      ]);
                      setSmsDraft('');
                    }}
                    className="p-2.5 bg-white border-t border-[#e2e5dd] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={smsDraft}
                      onChange={(e) => setSmsDraft(e.target.value)}
                      placeholder="Écrire un message..."
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#d6dbd0] bg-[#f7f8f5] focus:outline-none focus:border-[#1d5b3a]"
                    />
                    <button
                      type="submit"
                      aria-label="Envoyer le message"
                      className="w-8 h-8 rounded-xl bg-[#1d5b3a] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}

              {/* RECIPES APP */}
              {activeApp === 'recipes' && (
                <div className="flex-1 flex flex-col bg-[#f7f8f5]">
                  <div className="px-4 py-3 bg-white border-b border-[#e2e5dd]">
                    <span className="font-serif text-base font-semibold text-[#162019]">
                      Recettes du marché
                    </span>
                    <p className="text-[11px] text-[#525c55]">
                      Ajoutez les ingrédients au panier en un clic
                    </p>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3 space-y-3">
                    {PHONE_RECIPES.map((recipe) => {
                      const recipeTotal = recipe.productIds.reduce((sum, entry) => {
                        const prod = PRODUCTS.find((p) => p.id === entry.productId);
                        return sum + (prod ? prod.price * entry.quantity : 0);
                      }, 0);
                      const isAdded = addedRecipeId === recipe.id;

                      return (
                        <div
                          key={recipe.id}
                          className="p-3.5 rounded-xl bg-white border border-[#e2e5dd] space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-serif text-sm font-semibold text-[#162019]">
                                {recipe.title}
                              </h4>
                              <p className="text-[11px] text-[#525c55]">
                                {recipe.prepTime} · {recipe.servings}
                              </p>
                            </div>
                            <span className="text-xs font-semibold text-[#1d5b3a] tabular-nums shrink-0">
                              {formatFCFA(recipeTotal)}
                            </span>
                          </div>

                          <ol className="list-decimal pl-4 space-y-1 text-[11px] text-[#525c55] leading-relaxed">
                            {recipe.steps.map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ol>

                          <button
                            type="button"
                            onClick={() => {
                              recipe.productIds.forEach(({ productId, quantity }) => {
                                const prod = PRODUCTS.find((p) => p.id === productId);
                                if (prod) onAddToCart(prod, quantity);
                              });
                              setAddedRecipeId(recipe.id);
                              setTimeout(() => setAddedRecipeId(null), 1500);
                            }}
                            className="w-full py-2 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Ingrédients ajoutés au panier</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                <span>Ajouter les ingrédients au panier</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* NOTES APP */}
              {activeApp === 'notes' && (
                <div className="flex-1 flex flex-col bg-[#f7f8f5]">
                  <div className="px-4 py-3 bg-white border-b border-[#e2e5dd] flex items-center justify-between">
                    <span className="font-serif text-base font-semibold text-[#162019]">
                      Bloc-notes
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNewNote((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1d5b3a] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Nouvelle note</span>
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                    {showNewNote && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const t = noteTitle.trim();
                          const b = noteBody.trim();
                          if (!t && !b) return;
                          setNotes((prev) => [
                            {
                              id: `note-${Date.now()}`,
                              title: t || 'Mémo marché',
                              body: b,
                              updatedAt: new Date().toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              }),
                            },
                            ...prev,
                          ]);
                          setNoteTitle('');
                          setNoteBody('');
                          setShowNewNote(false);
                        }}
                        className="p-3 rounded-xl bg-white border border-[#d6dbd0] space-y-2"
                      >
                        <input
                          type="text"
                          value={noteTitle}
                          onChange={(e) => setNoteTitle(e.target.value)}
                          placeholder="Titre (ex. Liste de courses)"
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-[#f7f8f5]"
                        />
                        <textarea
                          rows={2}
                          value={noteBody}
                          onChange={(e) => setNoteBody(e.target.value)}
                          placeholder="Écrivez votre note ici..."
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-[#f7f8f5]"
                        />
                        <button
                          type="submit"
                          className="w-full py-1.5 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold cursor-pointer"
                        >
                          Enregistrer
                        </button>
                      </form>
                    )}

                    {notes.length === 0 ? (
                      <p className="py-12 text-center text-xs text-[#525c55]">
                        Aucune note enregistrée.
                      </p>
                    ) : (
                      notes.map((n) => (
                        <div
                          key={n.id}
                          className="p-3 rounded-xl bg-white border border-[#e2e5dd] space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#162019]">
                              {n.title}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setNotes((prev) => prev.filter((item) => item.id !== n.id))
                              }
                              aria-label="Supprimer la note"
                              className="text-[#525c55] hover:text-[#b42318] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {n.body && (
                            <p className="text-xs text-[#525c55] leading-relaxed whitespace-pre-line">
                              {n.body}
                            </p>
                          )}
                          <p className="text-[10px] text-[#707a73]">{n.updatedAt}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* KITCHEN TIMER APP */}
              {activeApp === 'timer' && (
                <div className="flex-1 flex flex-col justify-between p-5 bg-[#f7f8f5]">
                  <div>
                    <p className="text-xs font-semibold text-[#525c55]">
                      Minuteur de cuisine
                    </p>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-[#162019]">
                      Cuisson & préparations
                    </h3>
                  </div>

                  <div className="py-6 text-center rounded-2xl bg-white border border-[#e2e5dd]">
                    <p className="font-mono text-5xl font-semibold text-[#162019] tabular-nums">
                      {String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0')}:
                      {String(timerSecondsLeft % 60).padStart(2, '0')}
                    </p>
                    <p className="mt-2 text-xs text-[#525c55]">
                      {timerSecondsLeft === 0
                        ? 'C’est prêt !'
                        : timerRunning
                        ? 'Décompte en cours...'
                        : 'En pause'}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-4 gap-2">
                      {[5, 10, 15, 30].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            setTimerRunning(false);
                            setTimerSecondsLeft(mins * 60);
                          }}
                          className="py-2 rounded-lg bg-white border border-[#d6dbd0] text-xs font-semibold text-[#162019] hover:bg-[#eef0eb] cursor-pointer"
                        >
                          {mins} min
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (timerSecondsLeft === 0) setTimerSecondsLeft(15 * 60);
                          setTimerRunning((r) => !r);
                        }}
                        className="py-3 rounded-xl bg-[#1d5b3a] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {timerRunning ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Démarrer</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          setTimerSecondsLeft(15 * 60);
                        }}
                        className="py-3 rounded-xl border border-[#d6dbd0] bg-white text-[#162019] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Réinitialiser</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* GAME APP */}
              {activeApp === 'game' && <MarketCatcherGame />}
            </div>
          )}

          {/* Bottom Phone Home Bar */}
          <div
            className={`py-2.5 px-6 flex items-center justify-center shrink-0 ${
              activeApp === 'home' || activeApp === 'calc' || activeCall
                ? 'bg-[#0f2418]'
                : 'bg-white border-t border-[#e2e5dd]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setActiveCall(null);
                setActiveApp('home');
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                activeApp === 'home' || activeApp === 'calc' || activeCall
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-[#eef0eb] text-[#162019] hover:bg-[#e0e4da]'
              }`}
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Écran d’accueil</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
