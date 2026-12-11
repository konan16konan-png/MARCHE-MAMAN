import React, { useEffect, useState } from 'react';
import { Check, Heart, Minus, Plus, X } from 'lucide-react';
import { getEffectiveProductPrice } from '../lib/priceAlerts';
import { formatFCFA, Product } from '../types/market';
import { MarketImage } from './ProduceArtwork';

interface ProductDetailModalProps {
  product: Product | null;
  isFavorite?: boolean;
  onToggleFavorite?: (product: Product) => void;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  isFavorite = false,
  onToggleFavorite,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setAdded(false);
  }, [product?.id]);

  if (!product) return null;

  const { effectivePrice, originalPrice, badgeLabel } =
    getEffectiveProductPrice(product);
  const hasDiscount = effectivePrice < originalPrice;

  const handleAdd = () => {
    onAddToCart(product, quantity);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
      onClose();
    }, 350);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#e2e5dd] rounded-xl max-w-2xl w-full overflow-hidden shadow-xl grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Visual left */}
        <div className="bg-[#f2f4ee] relative min-h-[260px] md:min-h-full overflow-hidden">
          <MarketImage
            src={product.image}
            alt={product.name}
            fallbackLabel={product.name}
            className={`w-full h-full object-cover ${product.imagePosition ?? 'object-center'}`}
          />
          {badgeLabel && (
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#b42318] text-white text-[11px] font-semibold shadow-sm">
              {badgeLabel}
            </span>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-5 py-4">
            <p className="text-xs font-medium text-white">
              {product.origin} · {product.freshnessNote}
            </p>
          </div>
        </div>

        {/* Contiguous purchase module right */}
        <div className="p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="text-xs font-medium text-[#525c55]">
                {product.categoryLabel} · {product.unit}
              </div>
              <div className="flex items-center gap-1.5">
                {onToggleFavorite && (
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(product)}
                    aria-label={
                      isFavorite
                        ? `Retirer ${product.name} des favoris`
                        : `Ajouter ${product.name} aux favoris pour suivre les baisses de prix`
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      isFavorite
                        ? 'border-[#f3b6b2] bg-[#fef3f2] text-[#b42318]'
                        : 'border-[#e2e5dd] bg-white text-[#525c55] hover:text-[#b42318]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#b42318] text-[#b42318]' : ''}`}
                    />
                    <span>{isFavorite ? 'Suivi ❤️' : 'Suivre'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer la fiche produit"
                  className="p-1.5 rounded-lg text-[#525c55] hover:text-[#162019] hover:bg-[#f2f4ee] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <h2
              id="pdp-title"
              className="mt-2 font-serif text-2xl font-semibold text-[#162019] leading-snug"
            >
              {product.name}
            </h2>

            <div className="mt-3 flex items-baseline gap-2.5">
              <p className="text-xl font-semibold text-[#162019] tabular-nums">
                {formatFCFA(effectivePrice)}
              </p>
              {hasDiscount && (
                <p className="text-sm text-[#78827a] line-through tabular-nums">
                  {formatFCFA(originalPrice)}
                </p>
              )}
            </div>

            <p className="mt-4 text-sm text-[#525c55] leading-relaxed">
              {product.description}
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-[#e2e5dd] space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#162019]">Quantité</span>
              <div className="inline-flex items-center border border-[#d6dbd0] rounded-lg bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuer la quantité"
                  className="p-2.5 text-[#162019] hover:bg-[#f2f4ee] transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                  aria-label="Augmenter la quantité"
                  className="p-2.5 text-[#162019] hover:bg-[#f2f4ee] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors cursor-pointer whitespace-nowrap"
            >
              {added ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Ajouté au panier</span>
                </>
              ) : (
                <span>
                  Ajouter au panier · {formatFCFA(effectivePrice * quantity)}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
