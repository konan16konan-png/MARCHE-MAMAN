import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Award,
  Cake,
  Check,
  Copy,
  Gift,
  LogIn,
  MessageCircle,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildDeterministicReferralCode,
  getSavedLocalBirthday,
  getTodayMonthDay,
  getWeeklyChallengeSummary,
  REWARDS_SYNC_EVENT,
  saveLocalBirthday,
} from '../lib/rewardsAndChallenges';
import {
  CustomerProfile,
  LIMITS,
  LoyaltyAccount,
  MarketOrder,
  ReferralRewardDoc,
  sanitizeText,
} from '../types/market';

interface ReferralAndBonusesPanelProps {
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
  loyalty: LoyaltyAccount | null;
  profile: CustomerProfile | null;
  orders: MarketOrder[];
  onToast?: (msg: string) => void;
}

const MONTHS_FR = [
  { value: '01', label: 'Janvier' },
  { value: '02', label: 'Février' },
  { value: '03', label: 'Mars' },
  { value: '04', label: 'Avril' },
  { value: '05', label: 'Mai' },
  { value: '06', label: 'Juin' },
  { value: '07', label: 'Juillet' },
  { value: '08', label: 'Août' },
  { value: '09', label: 'Septembre' },
  { value: '10', label: 'Octobre' },
  { value: '11', label: 'Novembre' },
  { value: '12', label: 'Décembre' },
];

export function ReferralAndBonusesPanel({
  user,
  authReady,
  onSignIn,
  loyalty,
  profile,
  orders,
  onToast,
}: ReferralAndBonusesPanelProps) {
  const [birthMonthDay, setBirthMonthDay] = useState<string>(
    () => profile?.birthMonthDay || getSavedLocalBirthday()
  );
  const [birthMonth, setBirthMonth] = useState('01');
  const [birthDay, setBirthDay] = useState('01');
  const [savingBirthday, setSavingBirthday] = useState(false);
  const [claimingBirthday, setClaimingBirthday] = useState(false);

  const [referralRewards, setReferralRewards] = useState<ReferralRewardDoc[]>([]);
  const [codeReady, setCodeReady] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [claimingRewardId, setClaimingRewardId] = useState<string | null>(null);

  useEffect(() => {
    const syncLocal = () => {
      const val = profile?.birthMonthDay || getSavedLocalBirthday();
      setBirthMonthDay(val);
      if (/^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(val)) {
        const [m, d] = val.split('-');
        setBirthMonth(m);
        setBirthDay(d);
      }
    };
    syncLocal();
    window.addEventListener(REWARDS_SYNC_EVENT, syncLocal);
    return () => window.removeEventListener(REWARDS_SYNC_EVENT, syncLocal);
  }, [profile?.birthMonthDay]);

  const myReferralCode = user ? buildDeterministicReferralCode(user.uid) : '';

  // Ensure deterministic referral code exists on Firestore for signed-in user
  useEffect(() => {
    if (!authReady || !user || !myReferralCode) {
      setCodeReady(false);
      setReferralRewards([]);
      return;
    }

    let cancelled = false;
    const ensureCode = async () => {
      const codeRef = doc(db, 'referralCodes', myReferralCode);
      try {
        const snap = await getDoc(codeRef);
        if (!snap.exists()) {
          const ownerName = sanitizeText(
            profile?.fullName || user.displayName || 'Maman',
            60
          );
          await setDoc(codeRef, {
            code: myReferralCode,
            ownerId: user.uid,
            ownerName: ownerName || 'Maman',
            createdAt: serverTimestamp(),
          });
        }
        if (!cancelled) setCodeReady(true);
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(
            err,
            OperationType.WRITE,
            `referralCodes/${myReferralCode}`
          );
        }
      }
    };
    void ensureCode();

    const rewardsQuery = query(
      collection(db, 'referralRewards'),
      where('referrerId', '==', user.uid),
      limit(20)
    );
    const unsub = onSnapshot(
      rewardsQuery,
      (snap) => {
        const docs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReferralRewardDoc, 'id'>),
        }));
        setReferralRewards(docs);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'referralRewards');
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, user, myReferralCode, profile?.fullName]);

  const weekly = getWeeklyChallengeSummary(orders);
  const todayMMDD = getTodayMonthDay();
  const isBirthdayToday = Boolean(birthMonthDay) && birthMonthDay === todayMMDD;
  const currentYear = new Date().getFullYear();
  const birthdayAlreadyClaimed = loyalty?.lastBirthdayYear === currentYear;

  const firstName =
    (profile?.fullName || user?.displayName || 'Awa').trim().split(/\s+/)[0] ||
    'Awa';

  const persistBirthday = async (mmdd: string) => {
    setSavingBirthday(true);
    saveLocalBirthday(mmdd);
    setBirthMonthDay(mmdd);
    if (user && profile) {
      try {
        await updateDoc(doc(db, 'users', user.uid, 'private', 'profile'), {
          birthMonthDay: mmdd,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `users/${user.uid}/private/profile`
        );
      }
    }
    setSavingBirthday(false);
    onToast?.(
      mmdd === todayMMDD
        ? `Joyeux Anniversaire Maman ${firstName} ! Votre cadeau 🎂 est prêt ci-dessous.`
        : 'Date d’anniversaire enregistrée.'
    );
  };

  const handleSaveBirthday = async (e: React.FormEvent) => {
    e.preventDefault();
    const mmdd = `${birthMonth}-${birthDay}`;
    await persistBirthday(mmdd);
  };

  const handleClaimBirthday = async () => {
    if (!user) {
      await onSignIn();
      return;
    }
    if (birthdayAlreadyClaimed) return;
    setClaimingBirthday(true);
    const loyaltyRef = doc(db, 'users', user.uid, 'private', 'loyalty');
    try {
      if (loyalty) {
        await updateDoc(loyaltyRef, {
          points: loyalty.points + LIMITS.LOYALTY_BIRTHDAY_POINTS,
          lastBirthdayYear: currentYear,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(loyaltyRef, {
          userId: user.uid,
          points: LIMITS.LOYALTY_BIRTHDAY_POINTS,
          totalOrders: 0,
          freeDeliveriesRedeemed: 0,
          lastOrderId: 'birthday-gift',
          lastBirthdayYear: currentYear,
          updatedAt: serverTimestamp(),
        });
      }
      onToast?.(
        `Joyeux Anniversaire Maman ${firstName} ! +500 points cadeau ajoutés 🎂`
      );
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `users/${user.uid}/private/loyalty`
      );
    } finally {
      setClaimingBirthday(false);
    }
  };

  const handleClaimReferralReward = async (reward: ReferralRewardDoc) => {
    if (!user || reward.claimedByReferrer) return;
    setClaimingRewardId(reward.id);
    const loyaltyRef = doc(db, 'users', user.uid, 'private', 'loyalty');
    const rewardRef = doc(db, 'referralRewards', reward.id);
    try {
      const batch = writeBatch(db);
      batch.update(rewardRef, {
        claimedByReferrer: true,
        updatedAt: serverTimestamp(),
      });
      if (loyalty) {
        batch.update(loyaltyRef, {
          points: loyalty.points + LIMITS.LOYALTY_REFERRAL_POINTS,
          referralsCount: (loyalty.referralsCount ?? 0) + 1,
          lastReferralClaimId: reward.id,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(loyaltyRef, {
          userId: user.uid,
          points: LIMITS.LOYALTY_REFERRAL_POINTS,
          totalOrders: 0,
          freeDeliveriesRedeemed: 0,
          lastOrderId: 'referral-reward',
          lastReferralClaimId: reward.id,
          referralsCount: 1,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      onToast?.(
        `+200 points crédités grâce au parrainage de ${reward.inviteeName} !`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `referralRewards/${reward.id}`);
    } finally {
      setClaimingRewardId(null);
    }
  };

  const inviteUrl =
    typeof window !== 'undefined' && myReferralCode
      ? `${window.location.origin}/?parrain=${myReferralCode}`
      : '';

  const referralsCredited = loyalty?.referralsCount ?? 0;
  const totalNeighborsInvited = Math.max(referralsCredited, referralRewards.length);
  const referralCycle = totalNeighborsInvited % 5 === 0 && totalNeighborsInvited > 0
    ? 5
    : totalNeighborsInvited % 5;

  return (
    <div className="space-y-6">
      {/* Row 1: Défi de la Semaine + Cadeau d'Anniversaire */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* #17 Défi de la Semaine */}
        <div className="p-6 rounded-2xl border border-[#cce3d3] bg-[#eef5f0] flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b3a]">
              <Award className="w-4 h-4 shrink-0" />
              <span>Défi de la Semaine</span>
            </div>
            <h4 className="font-serif text-xl font-semibold text-[#162019]">
              3 commandes cette semaine = 1 poulet fermier gratuit
            </h4>
            <p className="text-xs text-[#3f5747] leading-relaxed">
              {weekly.availableFreeChicken
                ? 'Bravo ! Votre défi 3/3 est rempli : votre poulet fermier gratuit sera offert automatiquement lors de votre prochaine commande dans le panier.'
                : `Déjà ${weekly.ordersThisWeek} commande${
                    weekly.ordersThisWeek > 1 ? 's' : ''
                  } cette semaine. Plus que ${weekly.remainingOrders} commande${
                    weekly.remainingOrders > 1 ? 's' : ''
                  } pour décrocher votre poulet gratuit !`}
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              {weekly.progressSlots.map((filled, idx) => (
                <div
                  key={`slot-${idx}`}
                  className={`h-10 rounded-lg border flex items-center justify-center text-xs font-semibold transition-colors ${
                    filled
                      ? 'bg-[#1d5b3a] border-[#1d5b3a] text-white'
                      : 'bg-white border-[#cce3d3] text-[#525c55]'
                  }`}
                >
                  {filled ? (
                    <span className="inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Commande {idx + 1}</span>
                    </span>
                  ) : (
                    <span>Commande {idx + 1}</span>
                  )}
                </div>
              ))}
            </div>
            {weekly.availableFreeChicken && (
              <div className="px-3 py-2 rounded-lg bg-white border border-[#1d5b3a]/40 text-xs font-semibold text-[#1d5b3a] flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Poulet fermier gratuit débloqué (activé dans votre panier)</span>
              </div>
            )}
          </div>
        </div>

        {/* #18 Cadeau d'Anniversaire */}
        <div
          className={`p-6 rounded-2xl border flex flex-col justify-between gap-4 ${
            isBirthdayToday
              ? 'border-[#e0b861] bg-[#fdf5e2]'
              : 'border-[#e2e5dd] bg-[#f7f8f5]'
          }`}
        >
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9a6310]">
              <Cake className="w-4 h-4 shrink-0" />
              <span>Cadeau d’Anniversaire · +500 points</span>
            </div>
            {isBirthdayToday ? (
              <>
                <h4 className="font-serif text-xl font-semibold text-[#162019]">
                  Joyeux Anniversaire Maman {firstName} ! Voici 500 points cadeau 🎂
                </h4>
                <p className="text-xs text-[#5f4716] leading-relaxed">
                  Toute l’équipe Marché Maman vous fête aujourd’hui ! Récupérez vos 500
                  points offerts en un clic.
                </p>
              </>
            ) : (
              <>
                <h4 className="font-serif text-xl font-semibold text-[#162019]">
                  Recevez 500 points offerts le jour de votre anniversaire
                </h4>
                <p className="text-xs text-[#525c55] leading-relaxed">
                  Enregistrez votre jour et mois d’anniversaire pour recevoir automatiquement
                  un message festif et 500 points fidélité ce jour-là.
                </p>
              </>
            )}
          </div>

          <div className="space-y-3">
            {isBirthdayToday && (
              <button
                type="button"
                disabled={claimingBirthday || birthdayAlreadyClaimed}
                onClick={() => void handleClaimBirthday()}
                className="w-full py-2.5 px-4 rounded-lg bg-[#9a6310] text-white text-xs font-semibold hover:bg-[#7c4d08] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {birthdayAlreadyClaimed
                  ? `Cadeau d’anniversaire ${currentYear} déjà crédité (+500 pts)`
                  : claimingBirthday
                  ? 'Enregistrement...'
                  : 'Récupérer mes 500 points cadeau 🎂'}
              </button>
            )}

            <form
              onSubmit={handleSaveBirthday}
              className="flex flex-wrap items-center gap-2"
            >
              <select
                aria-label="Jour d'anniversaire"
                value={birthDay}
                onChange={(e) => setBirthDay(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-white text-[#162019]"
              >
                {Array.from({ length: 31 }, (_, i) =>
                  String(i + 1).padStart(2, '0')
                ).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                aria-label="Mois d'anniversaire"
                value={birthMonth}
                onChange={(e) => setBirthMonth(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-white text-[#162019]"
              >
                {MONTHS_FR.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={savingBirthday}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#1d5b3a] text-[#1d5b3a] bg-white hover:bg-[#eef5f0] cursor-pointer"
              >
                Enregistrer
              </button>
              {!isBirthdayToday && (
                <button
                  type="button"
                  disabled={savingBirthday}
                  onClick={() => void persistBirthday(todayMMDD)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#f9f6ec] border border-[#eadfb9] text-[#7c4d08] hover:bg-[#f3ebd3] cursor-pointer"
                >
                  C’est mon anniversaire aujourd’hui 🎂
                </button>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* #13 Parrainage — Inviter ses voisines */}
      <div className="p-6 rounded-2xl border border-[#e2e5dd] bg-[#f7f8f5] space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b3a]">
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>Parrainage · +200 points par voisine</span>
            </div>
            <h4 className="font-serif text-xl font-semibold text-[#162019]">
              Invitez 5 voisines = 1 livraison gratuite (1 000 points)
            </h4>
            <p className="text-xs text-[#525c55] max-w-2xl leading-relaxed">
              Partagez votre code à une voisine : dès qu’elle passe commande avec votre
              code, vous recevez +200 points fidélité.
            </p>
          </div>

          <div className="px-4 py-2.5 rounded-xl bg-white border border-[#e2e5dd] text-right shrink-0">
            <p className="text-[11px] font-medium text-[#525c55]">
              Voisines parrainées
            </p>
            <p className="text-lg font-semibold text-[#1d5b3a] tabular-nums">
              {referralCycle} / 5 voisines
            </p>
          </div>
        </div>

        {/* 5-neighbor progress bar */}
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-[#e2e5dd] overflow-hidden">
            <div
              className="h-full bg-[#1d5b3a] transition-all duration-300"
              style={{ width: `${(referralCycle / 5) * 100}%` }}
            />
          </div>
          <p className="text-[11px] text-[#525c55] tabular-nums">
            Total cumulé : {totalNeighborsInvited} voisine
            {totalNeighborsInvited > 1 ? 's' : ''} ·{' '}
            {(referralsCredited * LIMITS.LOYALTY_REFERRAL_POINTS).toLocaleString('fr-FR')}{' '}
            pts crédités par parrainage
          </p>
        </div>

        {!user ? (
          <div className="p-4 rounded-xl bg-white border border-[#e2e5dd] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#525c55]">
              Connectez-vous avec Google pour obtenir votre code de parrainage personnel
              et cumuler +200 points par voisine.
            </p>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Obtenir mon code</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-5 p-4 rounded-xl bg-white border border-[#d6dbd0] flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#525c55]">
                  Votre code parrainage {codeReady ? 'actif' : ''}
                </p>
                <p className="font-mono text-lg font-semibold text-[#162019] tracking-wide">
                  {myReferralCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(myReferralCode);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#eef5f0] text-[#1d5b3a] hover:bg-[#dcebe1] cursor-pointer"
              >
                {copiedCode ? (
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

            <div className="md:col-span-7 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(inviteUrl);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#d6dbd0] bg-white text-[#162019] hover:bg-[#eef0eb] cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#1d5b3a]" />
                    <span>Lien d’invitation copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#1d5b3a]" />
                    <span>Copier le lien d’invitation</span>
                  </>
                )}
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Bonjour voisine ! Fais ton marché frais livré à la maison avec Marché Maman. Utilise mon code ${myReferralCode} lors de ta commande ici : ${inviteUrl}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Inviter sur WhatsApp</span>
              </a>
            </div>
          </div>
        )}

        {/* List of invited neighbor rewards to claim */}
        {user && referralRewards.length > 0 && (
          <div className="pt-2 space-y-2.5">
            <p className="text-xs font-semibold text-[#162019]">
              Voisines ayant commandé avec votre code ({referralRewards.length})
            </p>
            <ul className="divide-y divide-[#e2e5dd] rounded-xl border border-[#e2e5dd] bg-white px-4">
              {referralRewards.map((rw) => (
                <li
                  key={rw.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#162019]">{rw.inviteeName}</p>
                    <p className="text-[#525c55]">
                      Commande validée · Code {rw.code}
                    </p>
                  </div>
                  {rw.claimedByReferrer ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d5b3a]">
                      <Check className="w-3.5 h-3.5" />
                      <span>+200 pts crédités</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={claimingRewardId === rw.id}
                      onClick={() => void handleClaimReferralReward(rw)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#9a6310] text-white font-semibold hover:bg-[#7c4d08] disabled:opacity-60 cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>
                        {claimingRewardId === rw.id
                          ? 'Crédit...'
                          : 'Récupérer +200 pts'}
                      </span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
