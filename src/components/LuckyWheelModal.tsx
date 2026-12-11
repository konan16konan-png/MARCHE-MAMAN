import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { Check, Gift, Sparkles, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  addWheelVoucher,
  getWheelPrizeMeta,
  hasOrderSpunWheel,
} from '../lib/rewardsAndChallenges';
import { LIMITS, LoyaltyAccount, WheelPrizeKind } from '../types/market';

interface LuckyWheelModalProps {
  open: boolean;
  onClose: () => void;
  orderId: string | null;
  orderNumber?: string;
  user: User | null;
  loyalty: LoyaltyAccount | null;
  onPrizeWon?: (label: string) => void;
}

const WHEEL_SEGMENTS: WheelPrizeKind[] = [
  'points50',
  'free_mango',
  'discount10',
  'free_delivery',
  'points50',
  'free_mango',
  'discount10',
  'free_delivery',
];

export function LuckyWheelModal({
  open,
  onClose,
  orderId,
  orderNumber,
  user,
  onPrizeWon,
}: LuckyWheelModalProps) {
  const [spinning, setSpinning] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [wonKind, setWonKind] = useState<WheelPrizeKind | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSpinning(false);
      setWonKind(null);
      setRotationDeg(0);
    }
  }, [open, orderId]);

  if (!open) return null;

  const alreadySpun = orderId ? hasOrderSpunWheel(orderId) : false;

  const handleSpin = () => {
    if (spinning || wonKind || alreadySpun) return;

    const targetIndex = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const chosenKind = WHEEL_SEGMENTS[targetIndex];
    const sliceDeg = 360 / WHEEL_SEGMENTS.length;
    // Pointer is at top (0 deg). Center of slice i starts at i * sliceDeg + sliceDeg / 2
    const targetSliceCenter = targetIndex * sliceDeg + sliceDeg / 2;
    const extraTurns = 360 * 5;
    const finalDeg = extraTurns + (360 - targetSliceCenter);

    setSpinning(true);
    setRotationDeg(finalDeg);

    setTimeout(async () => {
      setSpinning(false);
      setWonKind(chosenKind);
      const meta = getWheelPrizeMeta(chosenKind);

      if (orderId) {
        addWheelVoucher({
          id: `wheel-${orderId}`,
          orderId,
          kind: chosenKind,
          label: meta.label,
          used: chosenKind === 'points50',
          wonAtMs: Date.now(),
        });
      }

      if (user && orderId) {
        setSaving(true);
        try {
          if (chosenKind === 'points50') {
            const loyaltyRef = doc(db, 'users', user.uid, 'private', 'loyalty');
            const loyaltySnap = await getDoc(loyaltyRef);
            if (loyaltySnap.exists()) {
              const currentPts = Number(loyaltySnap.data()?.points ?? 0);
              const batch = writeBatch(db);
              batch.update(doc(db, 'orders', orderId), {
                wheelRewardLabel: meta.label,
                updatedAt: serverTimestamp(),
              });
              batch.update(loyaltyRef, {
                points: currentPts + LIMITS.LOYALTY_WHEEL_POINTS,
                lastWheelOrderId: orderId,
                updatedAt: serverTimestamp(),
              });
              await batch.commit();
            } else {
              await updateDoc(doc(db, 'orders', orderId), {
                wheelRewardLabel: meta.label,
                updatedAt: serverTimestamp(),
              });
            }
          } else {
            await updateDoc(doc(db, 'orders', orderId), {
              wheelRewardLabel: meta.label,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.UPDATE,
            `orders/${orderId}`
          );
        } finally {
          setSaving(false);
        }
      }

      onPrizeWon?.(meta.label);
    }, 3600);
  };

  const wonMeta = wonKind ? getWheelPrizeMeta(wonKind) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lucky-wheel-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#e2e5dd] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#e2e5dd] bg-[#f9f6ec] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#1d5b3a] text-white flex items-center justify-center shrink-0">
              <Gift className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="lucky-wheel-title"
                className="font-serif text-xl font-semibold text-[#162019]"
              >
                La Roue de Maman
              </h2>
              <p className="text-xs text-[#5f4716]">
                {orderNumber
                  ? `Bonus après votre commande ${orderNumber}`
                  : 'Tournez pour gagner un cadeau instantané'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la roue"
            className="p-2 rounded-lg text-[#525c55] hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center space-y-5">
          {/* Wheel SVG + Top Pointer */}
          <div className="relative w-64 h-64 flex items-center justify-center">
            <div
              className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[18px] border-t-[#162019]"
              aria-hidden="true"
            />
            <div
              className="w-60 h-60 rounded-full border-4 border-[#162019] shadow-lg overflow-hidden"
              style={{
                transform: `rotate(${rotationDeg}deg)`,
                transition: spinning
                  ? 'transform 3.5s cubic-bezier(0.12, 0.85, 0.2, 1)'
                  : undefined,
              }}
            >
              <svg viewBox="0 0 200 200" className="w-full h-full">
                {WHEEL_SEGMENTS.map((kind, i) => {
                  const slice = 360 / WHEEL_SEGMENTS.length;
                  const startAngle = (i * slice - 90) * (Math.PI / 180);
                  const endAngle = ((i + 1) * slice - 90) * (Math.PI / 180);
                  const x1 = 100 + 100 * Math.cos(startAngle);
                  const y1 = 100 + 100 * Math.sin(startAngle);
                  const x2 = 100 + 100 * Math.cos(endAngle);
                  const y2 = 100 + 100 * Math.sin(endAngle);
                  const meta = getWheelPrizeMeta(kind);
                  const midAngle = ((i + 0.5) * slice - 90) * (Math.PI / 180);
                  const tx = 100 + 62 * Math.cos(midAngle);
                  const ty = 100 + 62 * Math.sin(midAngle);
                  const textRot = (i + 0.5) * slice;

                  return (
                    <g key={`seg-${i}`}>
                      <path
                        d={`M100,100 L${x1},${y1} A100,100 0 0,1 ${x2},${y2} Z`}
                        fill={meta.color}
                        stroke="#d6dbd0"
                        strokeWidth="1"
                      />
                      <text
                        x={tx}
                        y={ty}
                        fill={meta.textColor}
                        fontSize="8.5"
                        fontWeight="700"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${textRot}, ${tx}, ${ty})`}
                      >
                        {meta.shortLabel}
                      </text>
                    </g>
                  );
                })}
                <circle cx="100" cy="100" r="18" fill="#1d5b3a" stroke="#ffffff" strokeWidth="3" />
              </svg>
            </div>
          </div>

          {wonMeta ? (
            <div className="w-full p-4 rounded-xl border border-[#1d5b3a]/30 bg-[#eef5f0] space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b3a]">
                <Sparkles className="w-4 h-4" />
                <span>Félicitations ! Vous avez gagné :</span>
              </div>
              <p className="font-serif text-xl font-semibold text-[#162019]">
                {wonMeta.label}
              </p>
              <p className="text-xs text-[#525c55]">
                {wonMeta.kind === 'points50'
                  ? '+50 points ajoutés directement à votre solde fidélité.'
                  : 'Votre avantage est activé dans votre panier pour votre prochaine commande !'}
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="mt-2 w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#1d5b3a] text-white text-xs font-semibold hover:bg-[#15462c] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Enregistrement...' : 'Super, merci !'}</span>
              </button>
            </div>
          ) : alreadySpun ? (
            <div className="w-full p-4 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] text-xs text-[#525c55]">
              Vous avez déjà tourné la roue pour cette commande. Passez une nouvelle commande pour rejouer !
            </div>
          ) : (
            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="w-full py-3 px-6 rounded-xl bg-[#1d5b3a] text-white text-sm font-semibold hover:bg-[#15462c] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {spinning ? 'La roue tourne…' : 'Tourner la roue maintenant'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
