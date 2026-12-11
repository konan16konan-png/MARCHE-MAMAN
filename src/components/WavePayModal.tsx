import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  MessageCircle,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  formatFCFA,
  LIMITS,
  WAVE_MERCHANT_DISPLAY,
  WAVE_MERCHANT_NUMBER,
} from '../types/market';

export function WaveBadgeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="10.5" fill="#1DC4FF" />
      <path
        d="M5.5 13.2C7.2 10.6 9.1 9.8 10.7 11.4C12.2 12.9 13.7 14.1 15.6 12.2C16.6 11.2 17.5 10.2 18.5 9.6"
        stroke="#FFFFFF"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16.8" cy="15.3" r="1.35" fill="#FFFFFF" />
    </svg>
  );
}

interface WavePayModalProps {
  open: boolean;
  onClose: () => void;
  cartSubtotal: number;
  cartCount: number;
  onOpenWaveCheckout: () => void;
  onOpenCatalog: () => void;
}

export function WavePayModal({
  open,
  onClose,
  cartSubtotal,
  cartCount,
  onOpenWaveCheckout,
  onOpenCatalog,
}: WavePayModalProps) {
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [customAmount, setCustomAmount] = useState('');

  if (!open) return null;

  const deliveryFee =
    cartCount === 0
      ? 0
      : cartSubtotal >= LIMITS.FREE_DELIVERY_THRESHOLD
      ? 0
      : LIMITS.DELIVERY_FEE;
  const cartTotal = cartSubtotal + deliveryFee;

  const parsedCustom = Number(customAmount.replace(/\s+/g, ''));
  const activeAmount =
    cartTotal > 0 ? cartTotal : Number.isFinite(parsedCustom) && parsedCustom > 0 ? parsedCustom : 0;

  const handleCopyNumber = () => {
    void navigator.clipboard?.writeText(WAVE_MERCHANT_NUMBER);
    setCopiedNumber(true);
    setTimeout(() => setCopiedNumber(false), 1800);
  };

  const handleCopyAmount = () => {
    if (activeAmount <= 0) return;
    void navigator.clipboard?.writeText(String(activeAmount));
    setCopiedAmount(true);
    setTimeout(() => setCopiedAmount(false), 1800);
  };

  const whatsappMessage = activeAmount > 0
    ? `Bonjour Marché Maman, je viens d'effectuer un transfert Wave de ${formatFCFA(activeAmount)} sur le ${WAVE_MERCHANT_DISPLAY} pour régler mes courses.`
    : `Bonjour Marché Maman, je souhaite régler mes courses par Wave sur le ${WAVE_MERCHANT_DISPLAY}.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="Paiement direct Wave"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-[#cfe7f5] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Wave Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0b6ea6] to-[#1395d8] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <WaveBadgeIcon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-white/85">
                Transfert direct sans frais cachés
              </p>
              <h2 className="font-serif text-lg font-semibold leading-tight">
                Payer avec Wave
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre Wave"
            className="p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Recipient Wave Number */}
          <div className="p-4 rounded-xl bg-[#f1f8fc] border border-[#cfe7f5] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0b4f75]">
                Numéro Wave Marché Maman
              </span>
              <span className="text-[11px] font-medium text-[#31556b]">
                Côte d&apos;Ivoire (+225)
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white border border-[#cfe7f5]">
              <span className="font-mono text-lg font-semibold text-[#0b4f75] tracking-wider tabular-nums">
                {WAVE_MERCHANT_DISPLAY}
              </span>
              <button
                type="button"
                onClick={handleCopyNumber}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0b6ea6] text-white text-xs font-semibold hover:bg-[#095985] transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedNumber ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copier</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Amount Block */}
          {cartCount > 0 ? (
            <div className="p-4 rounded-xl bg-[#f7f8f5] border border-[#e2e5dd] space-y-2 text-xs">
              <div className="flex justify-between text-[#525c55]">
                <span>Panier ({cartCount} article{cartCount > 1 ? 's' : ''})</span>
                <span className="tabular-nums">{formatFCFA(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#525c55]">
                <span>Livraison</span>
                <span className="tabular-nums">
                  {deliveryFee === 0 ? 'Offerte' : formatFCFA(deliveryFee)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#e2e5dd] flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#162019]">
                  Montant Wave à envoyer
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-base font-semibold text-[#0b4f75] tabular-nums">
                    {formatFCFA(cartTotal)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAmount}
                    title="Copier le montant"
                    className="p-1.5 rounded-md border border-[#cfe7f5] bg-white text-[#0b6ea6] hover:bg-[#f1f8fc] cursor-pointer"
                  >
                    {copiedAmount ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label
                htmlFor="wave-custom-amount"
                className="block text-xs font-semibold text-[#162019]"
              >
                Montant à envoyer (optionnel, en FCFA)
              </label>
              <div className="flex gap-2">
                <input
                  id="wave-custom-amount"
                  type="number"
                  min={100}
                  step={50}
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder="Ex. 12500"
                  className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white tabular-nums focus:outline-none focus:border-[#0b6ea6]"
                />
                {activeAmount > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyAmount}
                    className="px-3 py-2 rounded-lg border border-[#cfe7f5] bg-[#f1f8fc] text-[#0b4f75] text-xs font-semibold hover:bg-[#e4f2fa] cursor-pointer whitespace-nowrap"
                  >
                    {copiedAmount ? 'Montant copié' : 'Copier montant'}
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#525c55]">
                Ajoutez des produits au panier pour calculer automatiquement le total avec livraison.
              </p>
            </div>
          )}

          {/* Steps */}
          <ol className="text-xs text-[#525c55] space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Copiez le numéro Wave <strong className="font-mono text-[#162019]">{WAVE_MERCHANT_DISPLAY}</strong>.</li>
            <li>Ouvrez votre application <strong className="text-[#0b4f75]">Wave</strong> et envoyez le montant exact.</li>
            <li>Validez votre commande ou envoyez la confirmation sur WhatsApp.</li>
          </ol>

          {/* Actions */}
          <div className="space-y-2.5 pt-1">
            {cartCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWaveCheckout();
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#0b6ea6] text-white text-sm font-semibold hover:bg-[#095985] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Valider ma commande avec Wave · {formatFCFA(cartTotal)}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCatalog();
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#1d5b3a] text-white text-sm font-semibold hover:bg-[#15462c] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Remplir mon panier du marché</span>
              </button>
            )}

            <a
              href={`https://wa.me/225${WAVE_MERCHANT_NUMBER}?text=${encodeURIComponent(
                whatsappMessage
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl border border-[#cfe7f5] bg-[#f1f8fc] text-[#0b4f75] text-xs font-semibold hover:bg-[#e3f1fa] transition-colors inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Confirmer mon transfert Wave sur WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
