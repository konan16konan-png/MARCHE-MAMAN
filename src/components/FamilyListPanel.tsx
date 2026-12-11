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
} from 'firebase/firestore';
import {
  Check,
  Copy,
  LogIn,
  MessageCircle,
  MessageSquarePlus,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { PRODUCTS } from '../data/marketCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { computeItemsTotal } from '../lib/localListsSync';
import { getEffectiveProductPrice } from '../lib/priceAlerts';
import {
  FamilyList,
  FamilyNote,
  formatFCFA,
  LIMITS,
  OrderLineItem,
  sanitizeText,
} from '../types/market';

interface FamilyListPanelProps {
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
  onLoadItemsToCart: (items: OrderLineItem[]) => void;
  initialFamilyCode?: string;
}

function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FAM-${suffix}`;
}

export function FamilyListPanel({
  user,
  authReady,
  onSignIn,
  onLoadItemsToCart,
  initialFamilyCode = '',
}: FamilyListPanelProps) {
  const [familyLists, setFamilyLists] = useState<FamilyList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const [newTitle, setNewTitle] = useState('Courses de la famille');
  const [joinCodeInput, setJoinCodeInput] = useState(initialFamilyCode);
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [productSearch, setProductSearch] = useState('');
  const [authorLabel, setAuthorLabel] = useState('');
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    if (initialFamilyCode) {
      setJoinCodeInput(initialFamilyCode);
    }
  }, [initialFamilyCode]);

  useEffect(() => {
    if (user?.displayName && !authorLabel) {
      setAuthorLabel(user.displayName.split(' ')[0].slice(0, 30));
    }
  }, [user?.displayName, authorLabel]);

  useEffect(() => {
    if (!authReady || !user) {
      setFamilyLists([]);
      setSelectedListId('');
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'familyLists'),
      where('memberIds', 'array-contains', user.uid),
      limit(15)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const docs: FamilyList[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FamilyList, 'id'>),
        }));
        docs.sort((a, b) => {
          const ta =
            (a.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb =
            (b.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setFamilyLists(docs);
        setSelectedListId((prev) =>
          prev && docs.some((d) => d.id === prev) ? prev : docs[0]?.id ?? ''
        );
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'familyLists');
      }
    );

    return unsub;
  }, [authReady, user]);

  const activeList =
    familyLists.find((l) => l.id === selectedListId) ?? familyLists[0] ?? null;

  const handleCreateFamilyList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg('');
    setFeedback('');

    const cleanTitle = sanitizeText(newTitle, LIMITS.TITLE_MAX) || 'Courses de la famille';
    const shareCode = generateShareCode();
    setCreating(true);
    try {
      await setDoc(doc(db, 'familyLists', shareCode), {
        shareCode,
        ownerId: user.uid,
        title: cleanTitle,
        memberIds: [user.uid],
        items: [
          {
            productId: 'tomate-fraiche',
            name: 'Tomates rondes mûries au soleil',
            quantity: 1,
            unit: '1 kg',
            unitPrice: 800,
          },
          {
            productId: 'riz-local-parfume',
            name: 'Riz local parfumé grain long',
            quantity: 1,
            unit: 'Sac de 2 kg',
            unitPrice: 1700,
          },
        ],
        notes: [
          {
            id: `note-${Date.now()}`,
            authorId: user.uid,
            authorName: sanitizeText(authorLabel || user.displayName || 'Maman', 60),
            text: 'Liste ouverte pour la maison — ajoutez ce qu’il manque !',
            createdAtMs: Math.floor(Date.now()),
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedListId(shareCode);
      setFeedback(`Liste familiale créée ! Partagez le code ${shareCode} avec la famille.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `familyLists/${shareCode}`);
    } finally {
      setCreating(false);
    }
  };

  const handleJoinFamilyList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg('');
    setFeedback('');

    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (!/^FAM-[A-Z0-9]{4,12}$/.test(cleanCode)) {
      setErrorMsg('Format de code invalide (exemple : FAM-ABC123).');
      return;
    }

    setJoining(true);
    try {
      const ref = doc(db, 'familyLists', cleanCode);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        setErrorMsg(`Aucune liste trouvée avec le code ${cleanCode}.`);
        return;
      }

      const data = snap.data() as Omit<FamilyList, 'id'>;
      if (data.memberIds.includes(user.uid)) {
        setSelectedListId(cleanCode);
        setFeedback(`Vous êtes déjà dans la liste « ${data.title} ».`);
        return;
      }

      if (data.memberIds.length >= 15) {
        setErrorMsg('Cette liste familiale a atteint la limite de 15 membres.');
        return;
      }

      await updateDoc(ref, {
        memberIds: [...data.memberIds, user.uid],
        updatedAt: serverTimestamp(),
      });
      setSelectedListId(cleanCode);
      setJoinCodeInput('');
      setFeedback(`Vous avez rejoint la liste « ${data.title} » en temps réel !`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `familyLists/${cleanCode}`);
    } finally {
      setJoining(false);
    }
  };

  const handleAdjustFamilyItem = async (productId: string, delta: number) => {
    if (!user || !activeList) return;
    const prod = PRODUCTS.find((p) => p.id === productId);
    const { effectivePrice } = prod
      ? getEffectiveProductPrice(prod)
      : { effectivePrice: 0 };

    const nextItems: OrderLineItem[] = (() => {
      const existing = activeList.items.find((i) => i.productId === productId);
      if (existing) {
        const nextQty = existing.quantity + delta;
        if (nextQty <= 0) {
          return activeList.items.filter((i) => i.productId !== productId);
        }
        return activeList.items.map((i) =>
          i.productId === productId
            ? { ...i, quantity: Math.min(99, nextQty) }
            : i
        );
      }
      if (!prod || delta <= 0 || activeList.items.length >= LIMITS.LIST_ITEMS_MAX) {
        return activeList.items;
      }
      return [
        ...activeList.items,
        {
          productId: prod.id,
          name: prod.name,
          quantity: 1,
          unit: prod.unit,
          unitPrice: effectivePrice,
        },
      ];
    })();

    try {
      await updateDoc(doc(db, 'familyLists', activeList.id), {
        title: activeList.title,
        items: nextItems,
        notes: activeList.notes,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `familyLists/${activeList.id}`);
    }
  };

  const handleAddFamilyNote = async (e: React.FormEvent, presetText?: string) => {
    e.preventDefault();
    if (!user || !activeList) return;

    const cleanNote = sanitizeText(presetText ?? noteText, 160);
    if (!cleanNote) return;

    const cleanAuthor =
      sanitizeText(authorLabel || user.displayName || 'Famille', 60) || 'Famille';
    const newNote: FamilyNote = {
      id: `note-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      authorId: user.uid,
      authorName: cleanAuthor,
      text: cleanNote,
      createdAtMs: Math.floor(Date.now()),
    };

    const nextNotes = [newNote, ...activeList.notes].slice(0, 30);
    setSavingNote(true);
    try {
      await updateDoc(doc(db, 'familyLists', activeList.id), {
        title: activeList.title,
        items: activeList.items,
        notes: nextNotes,
        updatedAt: serverTimestamp(),
      });
      if (!presetText) setNoteText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `familyLists/${activeList.id}`);
    } finally {
      setSavingNote(false);
    }
  };

  const handleRemoveFamilyNote = async (noteId: string) => {
    if (!user || !activeList) return;
    const nextNotes = activeList.notes.filter((n) => n.id !== noteId);
    try {
      await updateDoc(doc(db, 'familyLists', activeList.id), {
        title: activeList.title,
        items: activeList.items,
        notes: nextNotes,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `familyLists/${activeList.id}`);
    }
  };

  if (!authReady) {
    return (
      <div className="py-12 text-sm text-[#525c55]">
        Vérification de votre session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-8 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1d5b3a] mb-2">
            <Users className="w-4 h-4" />
            <span>Liste partagée en temps réel</span>
          </div>
          <h3 className="font-serif text-xl font-semibold text-[#162019]">
            Toute la famille sur la même liste de courses
          </h3>
          <p className="mt-2 text-sm text-[#525c55] leading-relaxed">
            Maman prépare la liste à la maison, Papa la voit aussitôt sur son téléphone et
            peut ajouter un produit ou un rappel comme « N&apos;oublie pas l&apos;huile ».
            Connectez-vous avec Google pour créer ou rejoindre une liste familiale.
          </p>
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
  }

  const shareUrl =
    typeof window !== 'undefined' && activeList
      ? `${window.location.origin}/?famille=${activeList.shareCode}#espace-marche`
      : '';

  const filteredCatalog = PRODUCTS.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) || p.categoryLabel.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Create or Join Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleCreateFamilyList}
          className="p-5 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1d5b3a]">
            <Users className="w-4 h-4" />
            <span>Créer une liste familiale (Maman)</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              maxLength={LIMITS.TITLE_MAX}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ex. Courses de la semaine"
              aria-label="Nom de la nouvelle liste familiale"
              className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
            />
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {creating ? 'Création...' : 'Créer & générer un code'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleJoinFamilyList}
          className="p-5 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#162019]">
            <UserPlus className="w-4 h-4 text-[#1d5b3a]" />
            <span>Rejoindre la liste de la maison (Papa / Famille)</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              maxLength={24}
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="Code ex. FAM-ABC123"
              aria-label="Code de partage familial"
              className="flex-1 px-3.5 py-2 text-sm font-mono uppercase rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
            />
            <button
              type="submit"
              disabled={joining}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#1d5b3a] bg-white text-[#1d5b3a] hover:bg-[#eef5f0] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {joining ? 'Connexion...' : 'Rejoindre la liste'}
            </button>
          </div>
        </form>
      </div>

      {feedback && (
        <p className="text-xs font-medium text-[#1d5b3a] bg-[#eef5f0] border border-[#cde2d4] rounded-lg px-4 py-2.5">
          {feedback}
        </p>
      )}
      {errorMsg && (
        <p className="text-xs font-medium text-[#b42318] bg-[#fef3f2] border border-[#fecdca] rounded-lg px-4 py-2.5">
          {errorMsg}
        </p>
      )}

      {loading && familyLists.length === 0 ? (
        <div className="py-10 text-sm text-[#525c55]">
          Chargement des listes familiales...
        </div>
      ) : !activeList ? (
        <div className="py-10 px-6 rounded-xl border border-[#e2e5dd] bg-[#f7f8f5] text-center">
          <Users className="w-7 h-7 mx-auto text-[#1d5b3a] mb-3" strokeWidth={1.6} />
          <h3 className="font-serif text-lg font-semibold text-[#162019]">
            Aucune liste familiale active
          </h3>
          <p className="mt-1.5 text-sm text-[#525c55] max-w-md mx-auto">
            Créez votre première liste ci-dessus ou saisissez le code reçu sur WhatsApp
            pour synchroniser vos courses avec toute la maison.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Selector if member of multiple family lists */}
          {familyLists.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {familyLists.map((fl) => (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => setSelectedListId(fl.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    fl.id === activeList.id
                      ? 'border-[#1d5b3a] bg-[#1d5b3a] text-white'
                      : 'border-[#d6dbd0] bg-white text-[#525c55] hover:text-[#162019]'
                  }`}
                >
                  {fl.title} ({fl.shareCode})
                </button>
              ))}
            </div>
          )}

          {/* Active Family List Workspace */}
          <div className="p-6 rounded-2xl border border-[#e2e5dd] bg-[#f7f8f5] space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#e2e5dd]">
              <div>
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#525c55]">
                  <span className="font-mono font-semibold px-2 py-0.5 rounded bg-white border border-[#d6dbd0] text-[#162019]">
                    {activeList.shareCode}
                  </span>
                  <span>
                    {activeList.memberIds.length} membre
                    {activeList.memberIds.length > 1 ? 's' : ''} connecté
                    {activeList.memberIds.length > 1 ? 's' : ''}
                  </span>
                  <span>·</span>
                  <span className="text-[#1d5b3a] font-medium">
                    Synchronisation en direct
                  </span>
                </div>
                <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#162019]">
                  {activeList.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(
                      `Rejoins notre liste Marché Maman avec le code ${activeList.shareCode} : ${shareUrl}`
                    );
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#d6dbd0] bg-white text-[#162019] hover:bg-[#eef0eb] cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1d5b3a]" />
                      <span>Lien copié</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#1d5b3a]" />
                      <span>Copier le code</span>
                    </>
                  )}
                </button>

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Rejoins notre liste de courses "${activeList.title}" sur Marché Maman avec le code ${activeList.shareCode} : ${shareUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#b8dfc5] bg-[#eef8f1] text-[#1d5b3a] hover:bg-[#def2e4]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Inviter sur WhatsApp</span>
                </a>

                <button
                  type="button"
                  disabled={activeList.items.length === 0}
                  onClick={() => onLoadItemsToCart(activeList.items)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] disabled:opacity-50 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>
                    Tout mettre au panier ({formatFCFA(computeItemsTotal(activeList.items))})
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Shared Grocery Items + Quick Add */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#162019]">
                    Produits sur la liste ({activeList.items.length})
                  </h4>
                  <span className="text-xs font-semibold text-[#1d5b3a] tabular-nums">
                    Total : {formatFCFA(computeItemsTotal(activeList.items))}
                  </span>
                </div>

                {activeList.items.length === 0 ? (
                  <p className="p-4 rounded-xl border border-dashed border-[#d6dbd0] bg-white text-xs text-[#525c55]">
                    La liste est vide pour l’instant. Ajoutez des produits ci-dessous.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#e2e5dd] rounded-xl border border-[#e2e5dd] bg-white">
                    {activeList.items.map((item) => (
                      <li
                        key={item.productId}
                        className="px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#162019] truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-[#525c55] tabular-nums">
                            {item.unit} · {formatFCFA(item.unitPrice)}
                          </p>
                        </div>
                        <div className="inline-flex items-center border border-[#d6dbd0] rounded-md shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void handleAdjustFamilyItem(item.productId, -1)
                            }
                            aria-label={`Retirer ${item.name}`}
                            className="p-1.5 text-[#162019] hover:bg-[#f2f4ee] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleAdjustFamilyItem(item.productId, 1)
                            }
                            aria-label={`Ajouter ${item.name}`}
                            className="p-1.5 text-[#162019] hover:bg-[#f2f4ee] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Quick catalog add */}
                <div className="p-4 rounded-xl border border-[#e2e5dd] bg-white space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#162019]">
                      Ajouter un produit à la liste familiale
                    </span>
                    <input
                      type="search"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Rechercher tomate, riz, dorade..."
                      aria-label="Rechercher un produit pour la liste familiale"
                      className="px-3 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-[#f7f8f5] focus:outline-none focus:border-[#1d5b3a]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                    {filteredCatalog.map((prod) => {
                      const { effectivePrice } = getEffectiveProductPrice(prod);
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => void handleAdjustFamilyItem(prod.id, 1)}
                          className="px-3 py-2 rounded-lg border border-[#e2e5dd] hover:border-[#1d5b3a] hover:bg-[#eef5f0] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <span className="text-xs font-medium text-[#162019] truncate">
                            {prod.name}
                          </span>
                          <span className="text-[11px] font-semibold text-[#1d5b3a] tabular-nums shrink-0">
                            + {formatFCFA(effectivePrice)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Family Messages / Notes ("N'oublie pas l'huile") */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-xl border border-[#e2e5dd] bg-white space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#162019]">
                    <MessageSquarePlus className="w-4 h-4 text-[#1d5b3a]" />
                    <span>Mots & rappels de la famille</span>
                  </div>

                  <form
                    onSubmit={(e) => void handleAddFamilyNote(e)}
                    className="space-y-2.5"
                  >
                    <input
                      type="text"
                      maxLength={30}
                      value={authorLabel}
                      onChange={(e) => setAuthorLabel(e.target.value)}
                      placeholder="Votre prénom (ex. Papa, Maman)"
                      aria-label="Prénom de l'auteur du message"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#d6dbd0] bg-[#f7f8f5] focus:outline-none focus:border-[#1d5b3a]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={160}
                        required
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Ex. N'oublie pas l'huile !"
                        aria-label="Message ou rappel pour la famille"
                        className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#d6dbd0] bg-white focus:outline-none focus:border-[#1d5b3a]"
                      />
                      <button
                        type="submit"
                        disabled={savingNote}
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] disabled:opacity-60 cursor-pointer shrink-0"
                      >
                        Envoyer
                      </button>
                    </div>
                  </form>

                  <div className="flex flex-wrap gap-1.5">
                    {["N'oublie pas l'huile", 'Prends du piment frais', 'On rentre à 18 h'].map(
                      (quick) => (
                        <button
                          key={quick}
                          type="button"
                          onClick={(e) => void handleAddFamilyNote(e, quick)}
                          className="px-2.5 py-1 text-[11px] rounded-md bg-[#f7f8f5] border border-[#e2e5dd] text-[#525c55] hover:border-[#1d5b3a] hover:text-[#162019] cursor-pointer"
                        >
                          + « {quick} »
                        </button>
                      )
                    )}
                  </div>

                  <ul className="space-y-2 max-h-64 overflow-y-auto pt-1">
                    {activeList.notes.map((n) => (
                      <li
                        key={n.id}
                        className="p-3 rounded-lg bg-[#f7f8f5] border border-[#e2e5dd] flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#1d5b3a]">
                            {n.authorName}
                          </p>
                          <p className="text-xs text-[#162019] mt-0.5 break-words">
                            {n.text}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRemoveFamilyNote(n.id)}
                          aria-label="Supprimer le rappel"
                          className="p-1 text-[#78827a] hover:text-[#b42318] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
