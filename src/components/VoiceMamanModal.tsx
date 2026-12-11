import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Mic,
  MicOff,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { PRODUCTS } from '../data/marketCatalog';
import { getEffectiveProductPrice } from '../lib/priceAlerts';
import { formatFCFA, Product } from '../types/market';
import { MarketImage } from './ProduceArtwork';

interface VoiceMamanModalProps {
  open: boolean;
  onClose: () => void;
  onAddParsedItems: (entries: { product: Product; quantity: number }[]) => void;
}

interface ParsedVoiceEntry {
  product: Product;
  quantity: number;
}

const FRENCH_NUMBERS: Record<string, number> = {
  un: 1,
  une: 1,
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
  six: 6,
  sept: 7,
  huit: 8,
  neuf: 9,
  dix: 10,
};

const PRODUCT_KEYWORDS: { productId: string; keywords: string[] }[] = [
  { productId: 'tomate-fraiche', keywords: ['tomate', 'tomates'] },
  { productId: 'gombo-frais', keywords: ['gombo', 'gombos'] },
  { productId: 'oignon-violet', keywords: ['oignon', 'oignons'] },
  { productId: 'poivron-vert', keywords: ['poivron', 'poivrons'] },
  { productId: 'feuilles-epinard', keywords: ['epinard', 'epinards', 'gboma', 'feuille', 'feuilles'] },
  { productId: 'mangue-kent', keywords: ['mangue', 'mangues'] },
  { productId: 'ananas-pain-sucre', keywords: ['ananas'] },
  { productId: 'papaye-solo', keywords: ['papaye', 'papayes'] },
  { productId: 'banane-plantain', keywords: ['plantain', 'plantains', 'alloco', 'foutou'] },
  { productId: 'banane-douce', keywords: ['banane douce', 'bananes douces', 'banane', 'bananes'] },
  { productId: 'igname-kponan', keywords: ['igname', 'ignames', 'kponan'] },
  { productId: 'niebe-patates', keywords: ['haricot', 'haricots', 'niebe', 'patate', 'patates'] },
  { productId: 'sac-semaine', keywords: ['sac de la semaine', 'sac semaine'] },
  { productId: 'riz-local-parfume', keywords: ['riz'] },
  { productId: 'dorade-fraiche', keywords: ['poisson', 'poissons', 'dorade', 'dorades'] },
  { productId: 'poulet-fermier', keywords: ['poulet', 'poulets', 'volaille'] },
  { productId: 'gingembre-frais', keywords: ['gingembre', 'gnamakoudji'] },
  { productId: 'piment-frais', keywords: ['piment', 'piments', 'ail'] },
  { productId: 'fleurs-bissap', keywords: ['bissap', 'hibiscus'] },
];

const QUICK_PHRASES = [
  'Je veux 2 kilos de riz et du poisson',
  'Mets 3 tomates, du gombo et des oignons',
  'Donne moi un poulet, 2 plantains et du gingembre',
  'Je veux 2 mangues et du bissap',
];

function normalizeSpeech(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ');
}

function extractQuantityBeforeKeyword(clause: string, keywordIndex: number): number {
  const prefix = clause.slice(0, keywordIndex).trim();
  const tokens = prefix.split(/\s+/).filter(Boolean);
  // Look back up to 4 words before the product keyword ("2 kilos de riz" -> "2")
  const windowTokens = tokens.slice(-4);
  for (let i = windowTokens.length - 1; i >= 0; i--) {
    const raw = windowTokens[i].replace(/[^a-z0-9]/g, '');
    if (!raw) continue;
    const asInt = parseInt(raw, 10);
    if (!Number.isNaN(asInt) && asInt >= 1 && asInt <= 25) {
      return asInt;
    }
    if (FRENCH_NUMBERS[raw]) {
      return FRENCH_NUMBERS[raw];
    }
  }
  return 1;
}

export function parseFrenchMarketSpeech(rawText: string): ParsedVoiceEntry[] {
  const normalized = normalizeSpeech(rawText);
  if (!normalized.trim()) return [];

  // Split into clauses so quantities stay scoped to each item
  const clauses = normalized.split(/(?:,|;|\bet\b|\bpuis\b|\bavec\b)/i);
  const foundMap = new Map<string, ParsedVoiceEntry>();

  for (const clause of clauses) {
    const trimmed = clause.trim();
    if (!trimmed) continue;

    // Track matched ranges in clause so "banane plantain" isn't double-matched as "banane"
    const matchedKeywordsInClause: string[] = [];

    for (const mapping of PRODUCT_KEYWORDS) {
      let matchedKeyword: string | null = null;
      let matchedIdx = -1;

      for (const kw of mapping.keywords) {
        if (matchedKeywordsInClause.some((prev) => prev.includes(kw))) {
          continue;
        }
        const regex = new RegExp(`\\b${kw}\\b`, 'i');
        const m = regex.exec(trimmed);
        if (m) {
          matchedKeyword = kw;
          matchedIdx = m.index;
          break;
        }
      }

      if (!matchedKeyword || matchedIdx < 0) continue;
      matchedKeywordsInClause.push(matchedKeyword);

      const product = PRODUCTS.find((p) => p.id === mapping.productId);
      if (!product) continue;

      let qty = extractQuantityBeforeKeyword(trimmed, matchedIdx);
      // Note: riz-local-parfume is sold in "Sac de 2 kg"; if Maman says "2 kilos de riz",
      // 1 sac de 2 kg corresponds to 2 kg, or if she says "4 kilos de riz" -> 2 sacs.
      if (product.id === 'riz-local-parfume' && /\bkilo(s)?\b/.test(trimmed)) {
        qty = Math.max(1, Math.round(qty / 2));
      }

      const existing = foundMap.get(product.id);
      if (existing) {
        existing.quantity = Math.min(25, existing.quantity + qty);
      } else {
        foundMap.set(product.id, { product, quantity: qty });
      }
    }
  }

  return Array.from(foundMap.values());
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

export function VoiceMamanModal({
  open,
  onClose,
  onAddParsedItems,
}: VoiceMamanModalProps) {
  const [spokenText, setSpokenText] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [qtyOverrides, setQtyOverrides] = useState<Record<string, number>>({});
  const [addedDone, setAddedDone] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  useEffect(() => {
    if (!open) {
      recognitionRef.current?.stop();
      setListening(false);
      setAddedDone(false);
    }
  }, [open]);

  const parsedEntries = useMemo(() => {
    return parseFrenchMarketSpeech(spokenText).map((entry) => ({
      product: entry.product,
      quantity: qtyOverrides[entry.product.id] ?? entry.quantity,
    }));
  }, [spokenText, qtyOverrides]);

  if (!open) return null;

  const startListening = () => {
    setVoiceError('');
    setAddedDone(false);
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setVoiceError(
        'Le micro vocal direct n’est pas disponible sur ce navigateur. Tapez ou choisissez une phrase ci-dessous.'
      );
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'fr-FR';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        const transcriptParts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          transcriptParts.push(event.results[i][0].transcript);
        }
        setQtyOverrides({});
        setSpokenText(transcriptParts.join(' '));
      };

      recognition.onerror = () => {
        setListening(false);
        setVoiceError(
          'Impossible d’accéder au micro ici. Vous pouvez dicter avec le clavier ou choisir un exemple.'
        );
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError(
        'Micro non disponible dans cet aperçu : tapez votre phrase ou touchez un exemple.'
      );
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const adjustParsedQty = (productId: string, currentQty: number, delta: number) => {
    const next = Math.max(1, Math.min(25, currentQty + delta));
    setQtyOverrides((prev) => ({ ...prev, [productId]: next }));
  };

  const totalParsedPrice = parsedEntries.reduce((sum, entry) => {
    const { effectivePrice } = getEffectiveProductPrice(entry.product);
    return sum + effectivePrice * entry.quantity;
  }, 0);

  const handleConfirmAdd = () => {
    if (parsedEntries.length === 0) return;
    onAddParsedItems(parsedEntries);
    setAddedDone(true);
    setTimeout(() => {
      setSpokenText('');
      setQtyOverrides({});
      onClose();
    }, 550);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-maman-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#e2e5dd] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#e2e5dd] bg-[#f7f8f5] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#1d5b3a] text-white flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="voice-maman-title"
                className="font-serif text-xl font-semibold text-[#162019]"
              >
                Voix de Maman
              </h2>
              <p className="text-xs text-[#525c55]">
                Dites simplement ce que vous voulez, le panier comprend tout seul.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer Voix de Maman"
            className="p-2 rounded-lg text-[#525c55] hover:text-[#162019] hover:bg-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Microphone trigger */}
          <div className="p-5 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] text-center space-y-3">
            <button
              type="button"
              onClick={listening ? stopListening : startListening}
              className={`mx-auto w-16 h-16 rounded-full inline-flex items-center justify-center transition-all cursor-pointer shadow-md ${
                listening
                  ? 'bg-[#b42318] text-white animate-pulse'
                  : 'bg-[#1d5b3a] text-white hover:bg-[#15462c]'
              }`}
              aria-label={listening ? 'Arrêter le micro' : 'Appuyer pour parler'}
            >
              {listening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
            </button>
            <div>
              <p className="text-sm font-semibold text-[#162019]">
                {listening
                  ? 'Je vous écoute… Parlez maintenant'
                  : speechSupported
                  ? 'Appuyez sur le micro et parlez naturellement'
                  : 'Dictée ou saisie vocale directe'}
              </p>
              <p className="mt-1 text-xs text-[#525c55]">
                Exemple : « Je veux 2 kilos de riz et du poisson »
              </p>
            </div>
            {voiceError && (
              <p className="text-xs text-[#9a6310] bg-[#f9f6ec] border border-[#eadfb9] rounded-lg px-3 py-2">
                {voiceError}
              </p>
            )}
          </div>

          {/* Editable phrase box */}
          <div>
            <label
              htmlFor="voice-maman-input"
              className="block text-xs font-semibold text-[#162019] mb-1.5"
            >
              Votre demande reconnue (modifiable)
            </label>
            <textarea
              id="voice-maman-input"
              rows={2}
              value={spokenText}
              onChange={(e) => {
                setQtyOverrides({});
                setSpokenText(e.target.value);
              }}
              placeholder="Ex. Je veux 2 kilos de riz et du poisson"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
            />
          </div>

          {/* Quick phrases for instant testing */}
          <div>
            <p className="text-[11px] font-semibold text-[#525c55] mb-2">
              Phrases rapides à essayer en 1 touche :
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_PHRASES.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => {
                    setQtyOverrides({});
                    setSpokenText(phrase);
                  }}
                  className="px-3 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-[#f7f8f5] text-[#162019] hover:border-[#1d5b3a] hover:bg-[#eef5f0] transition-colors cursor-pointer text-left"
                >
                  « {phrase} »
                </button>
              ))}
            </div>
          </div>

          {/* Parsed Cart Items Preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#162019] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#1d5b3a]" />
                <span>Articles compris ({parsedEntries.length})</span>
              </span>
              {parsedEntries.length > 0 && (
                <span className="text-xs font-semibold text-[#1d5b3a] tabular-nums">
                  Total : {formatFCFA(totalParsedPrice)}
                </span>
              )}
            </div>

            {parsedEntries.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-[#d6dbd0] text-center text-xs text-[#525c55]">
                Parlez ou choisissez une phrase ci-dessus : tomates, riz, poisson, poulet,
                gombo, plantain, igname, mangue, bissap...
              </div>
            ) : (
              <ul className="divide-y divide-[#e2e5dd] rounded-xl border border-[#e2e5dd] bg-[#f7f8f5]">
                {parsedEntries.map(({ product, quantity }) => {
                  const { effectivePrice } = getEffectiveProductPrice(product);
                  return (
                    <li
                      key={product.id}
                      className="p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-lg overflow-hidden bg-white border border-[#e2e5dd] shrink-0">
                          <MarketImage
                            src={product.image}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#162019] truncate">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-[#525c55] tabular-nums">
                            {product.unit} · {formatFCFA(effectivePrice)}
                          </p>
                        </div>
                      </div>

                      <div className="inline-flex items-center border border-[#d6dbd0] rounded-lg bg-white shrink-0">
                        <button
                          type="button"
                          onClick={() => adjustParsedQty(product.id, quantity, -1)}
                          aria-label={`Diminuer ${product.name}`}
                          className="p-1.5 text-[#162019] hover:bg-[#f2f4ee] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustParsedQty(product.id, quantity, 1)}
                          aria-label={`Augmenter ${product.name}`}
                          className="p-1.5 text-[#162019] hover:bg-[#f2f4ee] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#e2e5dd] bg-[#f7f8f5] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-medium rounded-lg border border-[#d6dbd0] bg-white text-[#525c55] hover:text-[#162019] cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={parsedEntries.length === 0}
            onClick={handleConfirmAdd}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {addedDone ? (
              <>
                <Check className="w-4 h-4" />
                <span>Ajouté au panier !</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4" />
                <span>
                  Tout ajouter au panier ({parsedEntries.length})
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
