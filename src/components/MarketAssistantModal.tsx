import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChefHat,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { PRODUCTS } from '../data/marketCatalog';
import { CartItem, formatFCFA, Product } from '../types/market';

interface SuggestedItem {
  productId: string;
  name: string;
  unit: string;
  price: number;
  quantity: number;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  suggestedItems?: SuggestedItem[];
  error?: boolean;
}

interface MarketAssistantModalProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onAddToCart: (product: Product, qty?: number) => void;
  onOpenCart: () => void;
}

const QUICK_PROMPTS = [
  'Idée de repas complet pour 4 personnes ce soir',
  'Que préparer avec du gombo et du poisson ?',
  'Composer un panier fruits & vitamines pas cher',
  'Comment payer avec Wave et quand suis-je livré ?',
];

export function MarketAssistantModal({
  open,
  onClose,
  cart,
  onAddToCart,
  onOpenCart,
}: MarketAssistantModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Bonjour ! Je suis la conseillère Marché Maman. Dites-moi ce que vous souhaitez cuisiner, votre budget ou vos envies du jour, et je vous aide à choisir vos produits frais.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [addedKeys, setAddedKeys] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading, open]);

  if (!open) return null;

  const markAdded = (key: string) => {
    setAddedKeys((prev) => ({ ...prev, [key]: true }));
    setTimeout(() => {
      setAddedKeys((prev) => ({ ...prev, [key]: false }));
    }, 1500);
  };

  const handleAddSuggested = (msgId: string, item: SuggestedItem) => {
    const prod = PRODUCTS.find((p) => p.id === item.productId);
    if (!prod) return;
    onAddToCart(prod, item.quantity);
    markAdded(`${msgId}:${item.productId}`);
  };

  const handleAddAllSuggested = (msgId: string, items: SuggestedItem[]) => {
    items.forEach((item) => {
      const prod = PRODUCTS.find((p) => p.id === item.productId);
      if (prod) {
        onAddToCart(prod, item.quantity);
      }
    });
    markAdded(`${msgId}:all`);
  };

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome' && !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: historyForApi,
          cartItems: cart.map((c) => ({
            name: c.name,
            quantity: c.quantity,
            unit: c.unit,
          })),
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        suggestedItems?: SuggestedItem[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error || 'Une erreur est survenue lors de la réponse de l’assistant.'
        );
      }

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: data.reply || 'Voici mes conseils pour votre marché.',
        suggestedItems: Array.isArray(data.suggestedItems) ? data.suggestedItems : [],
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      const errMessage =
        err instanceof Error
          ? err.message
          : 'Impossible de joindre l’assistant pour le moment.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: errMessage,
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleReset = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: 'Bonjour ! Je suis la conseillère Marché Maman. Dites-moi ce que vous souhaitez cuisiner, votre budget ou vos envies du jour, et je vous aide à choisir vos produits frais.',
      },
    ]);
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assistant-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg h-[88vh] sm:h-[640px] sm:max-h-[88vh] bg-[#f7f8f5] sm:rounded-2xl rounded-t-2xl border border-[#e2e5dd] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#e2e5dd] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#1d5b3a] text-white flex items-center justify-center shrink-0">
              <ChefHat className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="assistant-modal-title"
                className="font-serif text-lg font-semibold text-[#162019] leading-tight"
              >
                Conseillère Marché Maman
              </h2>
              <p className="text-xs text-[#525c55]">
                Recettes, paniers et choix de produits frais
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReset}
              aria-label="Nouvelle conversation"
              title="Nouvelle conversation"
              className="p-2 rounded-lg text-[#525c55] hover:text-[#162019] hover:bg-[#f2f4ee] cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCart();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#d6dbd0] bg-white text-xs font-semibold text-[#162019] hover:bg-[#eef0eb] cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#1d5b3a]" />
              <span className="font-mono tabular-nums">{cartCount}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’assistant"
              className="p-2 rounded-lg text-[#525c55] hover:text-[#162019] hover:bg-[#f2f4ee] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Conversation Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#1d5b3a] text-white rounded-br-sm'
                    : msg.error
                    ? 'bg-[#fef3f2] text-[#b42318] border border-[#fecdca] rounded-bl-sm'
                    : 'bg-white text-[#162019] border border-[#e2e5dd] rounded-bl-sm'
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>
              </div>

              {msg.suggestedItems && msg.suggestedItems.length > 0 && (
                <div className="mt-2.5 w-full max-w-[92%] rounded-xl bg-white border border-[#e2e5dd] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#eef0eb]">
                    <span className="text-[11px] font-semibold text-[#525c55]">
                      Produits recommandés du marché
                    </span>
                    {msg.suggestedItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleAddAllSuggested(msg.id, msg.suggestedItems || [])
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d5b3a] hover:underline cursor-pointer"
                      >
                        {addedKeys[`${msg.id}:all`] ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Tout ajouté</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" />
                            <span>Tout ajouter au panier</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-[#f2f4ee]">
                    {msg.suggestedItems.map((item) => {
                      const added = Boolean(addedKeys[`${msg.id}:${item.productId}`]);
                      return (
                        <div
                          key={item.productId}
                          className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#162019] truncate">
                              {item.quantity > 1 ? `${item.quantity} × ` : ''}
                              {item.name}
                            </p>
                            <p className="text-[11px] text-[#525c55] tabular-nums">
                              {item.unit} · {formatFCFA(item.price * item.quantity)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddSuggested(msg.id, item)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                              added
                                ? 'bg-[#1d5b3a] text-white'
                                : 'bg-[#f2f6f3] text-[#1d5b3a] hover:bg-[#e5efe8]'
                            }`}
                          >
                            {added ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>Ajouté</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                <span>Ajouter</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="bg-white border border-[#e2e5dd] rounded-2xl rounded-bl-sm px-4 py-3 text-xs text-[#525c55]">
                La conseillère prépare ses recommandations…
              </div>
            </div>
          )}

          {/* Starter quick questions when chat just started */}
          {messages.length === 1 && !loading && (
            <div className="pt-2 space-y-2">
              <p className="text-xs font-medium text-[#525c55]">Exemples de demandes :</p>
              <div className="flex flex-col gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="text-left px-3.5 py-2.5 rounded-xl bg-white border border-[#e2e5dd] text-xs font-medium text-[#162019] hover:border-[#1d5b3a] hover:bg-[#f2f6f3] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 bg-white border-t border-[#e2e5dd] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={600}
            disabled={loading}
            placeholder="Posez une question sur les produits, recettes ou livraisons..."
            className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-[#d6dbd0] bg-[#f7f8f5] text-[#162019] placeholder:text-[#707a73] focus:outline-none focus:border-[#1d5b3a] focus:bg-white"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Envoyer la question"
            className="w-10 h-10 rounded-xl bg-[#1d5b3a] text-white flex items-center justify-center hover:bg-[#15462c] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
