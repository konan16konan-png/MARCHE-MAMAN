import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  LIMITS,
  OrderLineItem,
  sanitizeText,
  SavedMarketList,
} from '../types/market';
import { db } from './firebase';

export type ListSyncState =
  | 'synced'
  | 'local-only'
  | 'pending-create'
  | 'pending-update';

export interface LocalMarketList extends SavedMarketList {
  syncState: ListSyncState;
  localUpdatedAtMs: number;
}

interface CachedRemoteList {
  id: string;
  userId: string;
  title: string;
  items: OrderLineItem[];
  totalEstimated: number;
  createdAtMs: number;
  updatedAtMs: number;
}

type OutboxOp =
  | {
      opId: string;
      type: 'create';
      tempId: string;
      title: string;
      items: OrderLineItem[];
      totalEstimated: number;
      timestampMs: number;
    }
  | {
      opId: string;
      type: 'update';
      listId: string;
      title: string;
      items: OrderLineItem[];
      totalEstimated: number;
      timestampMs: number;
    }
  | {
      opId: string;
      type: 'delete';
      listId: string;
      timestampMs: number;
    };

const CACHE_KEY = 'marche_maman_lists_remote_cache_v1';
const OUTBOX_KEY = 'marche_maman_lists_outbox_v1';
const LAST_SYNC_KEY = 'marche_maman_lists_last_sync_v1';
export const LISTS_SYNC_EVENT = 'marche-maman-lists-sync';

let syncInFlight: Promise<{ syncedCount: number; failedCount: number }> | null = null;

function notifySyncChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LISTS_SYNC_EVENT));
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'number') return ts;
  const maybe = ts as { toMillis?: () => number };
  if (typeof maybe.toMillis === 'function') return maybe.toMillis();
  return 0;
}

function normalizeItems(items: OrderLineItem[]): OrderLineItem[] {
  return items.slice(0, LIMITS.LIST_ITEMS_MAX).map((item) => ({
    productId: sanitizeText(item.productId, 64),
    name: sanitizeText(item.name, 100),
    quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
    unit: sanitizeText(item.unit, 30),
    unitPrice: Math.max(0, Number(item.unitPrice) || 0),
  }));
}

export function computeItemsTotal(items: OrderLineItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

export function saveRemoteListsCache(
  userId: string,
  lists: SavedMarketList[]
): void {
  const existing = readJson<CachedRemoteList[]>(CACHE_KEY, []);
  const others = existing.filter((entry) => entry.userId !== userId);
  const mapped: CachedRemoteList[] = lists.map((list) => ({
    id: list.id,
    userId: list.userId,
    title: list.title,
    items: normalizeItems(list.items),
    totalEstimated: list.totalEstimated,
    createdAtMs: toMillis(list.createdAt) || Date.now(),
    updatedAtMs: toMillis(list.updatedAt) || Date.now(),
  }));
  writeJson(CACHE_KEY, [...mapped, ...others]);
  writeJson(LAST_SYNC_KEY, Date.now());
  notifySyncChange();
}

export function getOutboxOps(): OutboxOp[] {
  const ops = readJson<OutboxOp[]>(OUTBOX_KEY, []);
  return Array.isArray(ops) ? ops : [];
}

export function getPendingOutboxCount(): number {
  return getOutboxOps().length;
}

export function getLastSyncTimestamp(): number | null {
  const val = readJson<number | null>(LAST_SYNC_KEY, null);
  return typeof val === 'number' && val > 0 ? val : null;
}

export function getMergedLists(userId: string | null): LocalMarketList[] {
  const cached = readJson<CachedRemoteList[]>(CACHE_KEY, []);
  const outbox = getOutboxOps();

  const relevantCached = userId
    ? cached.filter((entry) => entry.userId === userId)
    : [];

  const deletedIds = new Set<string>();
  const updateMap = new Map<
    string,
    { title: string; items: OrderLineItem[]; totalEstimated: number; timestampMs: number }
  >();
  const createdOps: Extract<OutboxOp, { type: 'create' }>[] = [];

  for (const op of outbox) {
    if (op.type === 'delete') {
      deletedIds.add(op.listId);
    } else if (op.type === 'update') {
      updateMap.set(op.listId, {
        title: op.title,
        items: op.items,
        totalEstimated: op.totalEstimated,
        timestampMs: op.timestampMs,
      });
    } else if (op.type === 'create') {
      createdOps.push(op);
    }
  }

  const merged: LocalMarketList[] = [];

  for (const remote of relevantCached) {
    if (deletedIds.has(remote.id)) continue;
    const pendingUpd = updateMap.get(remote.id);
    if (pendingUpd) {
      merged.push({
        id: remote.id,
        userId: remote.userId,
        title: pendingUpd.title,
        items: pendingUpd.items,
        totalEstimated: pendingUpd.totalEstimated,
        createdAt: new Date(remote.createdAtMs),
        updatedAt: new Date(pendingUpd.timestampMs),
        syncState: 'pending-update',
        localUpdatedAtMs: pendingUpd.timestampMs,
      });
    } else {
      merged.push({
        id: remote.id,
        userId: remote.userId,
        title: remote.title,
        items: remote.items,
        totalEstimated: remote.totalEstimated,
        createdAt: new Date(remote.createdAtMs),
        updatedAt: new Date(remote.updatedAtMs),
        syncState: 'synced',
        localUpdatedAtMs: remote.updatedAtMs || remote.createdAtMs,
      });
    }
  }

  for (const op of createdOps) {
    if (deletedIds.has(op.tempId)) continue;
    merged.push({
      id: op.tempId,
      userId: userId ?? 'local',
      title: op.title,
      items: op.items,
      totalEstimated: op.totalEstimated,
      createdAt: new Date(op.timestampMs),
      updatedAt: new Date(op.timestampMs),
      syncState: userId ? 'pending-create' : 'local-only',
      localUpdatedAtMs: op.timestampMs,
    });
  }

  merged.sort((a, b) => b.localUpdatedAtMs - a.localUpdatedAtMs);
  return merged;
}

export function enqueueCreateList(params: {
  userId: string | null;
  title: string;
  items: OrderLineItem[];
}): LocalMarketList {
  const cleanTitle = sanitizeText(params.title, LIMITS.TITLE_MAX) || 'Ma liste du marché';
  const safeItems = normalizeItems(params.items);
  const totalEstimated = computeItemsTotal(safeItems);
  const nowMs = Date.now();
  const tempId = `local-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;

  const outbox = getOutboxOps();
  outbox.push({
    opId: `op-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'create',
    tempId,
    title: cleanTitle,
    items: safeItems,
    totalEstimated,
    timestampMs: nowMs,
  });
  writeJson(OUTBOX_KEY, outbox);
  notifySyncChange();

  return {
    id: tempId,
    userId: params.userId ?? 'local',
    title: cleanTitle,
    items: safeItems,
    totalEstimated,
    createdAt: new Date(nowMs),
    updatedAt: new Date(nowMs),
    syncState: params.userId ? 'pending-create' : 'local-only',
    localUpdatedAtMs: nowMs,
  };
}

export function enqueueUpdateList(params: {
  listId: string;
  title: string;
  items: OrderLineItem[];
}): void {
  const cleanTitle = sanitizeText(params.title, LIMITS.TITLE_MAX) || 'Ma liste du marché';
  const safeItems = normalizeItems(params.items);
  const totalEstimated = computeItemsTotal(safeItems);
  const nowMs = Date.now();

  const outbox = getOutboxOps();

  if (params.listId.startsWith('local-')) {
    // Coalesce into pending create op
    const updated = outbox.map((op) =>
      op.type === 'create' && op.tempId === params.listId
        ? {
            ...op,
            title: cleanTitle,
            items: safeItems,
            totalEstimated,
            timestampMs: nowMs,
          }
        : op
    );
    writeJson(OUTBOX_KEY, updated);
    notifySyncChange();
    return;
  }

  // Replace any prior pending update for this remote listId
  const filtered = outbox.filter(
    (op) => !(op.type === 'update' && op.listId === params.listId)
  );
  filtered.push({
    opId: `op-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'update',
    listId: params.listId,
    title: cleanTitle,
    items: safeItems,
    totalEstimated,
    timestampMs: nowMs,
  });
  writeJson(OUTBOX_KEY, filtered);
  notifySyncChange();
}

export function enqueueDeleteList(listId: string): void {
  const outbox = getOutboxOps();

  if (listId.startsWith('local-')) {
    // Cancel local-only create + any edits
    const filtered = outbox.filter(
      (op) => !(op.type === 'create' && op.tempId === listId)
    );
    writeJson(OUTBOX_KEY, filtered);
    notifySyncChange();
    return;
  }

  const nowMs = Date.now();
  const filtered = outbox.filter(
    (op) =>
      !(
        (op.type === 'update' && op.listId === listId) ||
        (op.type === 'delete' && op.listId === listId)
      )
  );
  filtered.push({
    opId: `op-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'delete',
    listId,
    timestampMs: nowMs,
  });
  writeJson(OUTBOX_KEY, filtered);
  notifySyncChange();
}

export async function flushOutboxToFirestore(
  user: User
): Promise<{ syncedCount: number; failedCount: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { syncedCount: 0, failedCount: getPendingOutboxCount() };
  }

  if (syncInFlight) {
    return syncInFlight;
  }

  syncInFlight = (async () => {
    let syncedCount = 0;
    let failedCount = 0;

    const ops = getOutboxOps();
    if (ops.length === 0) {
      return { syncedCount: 0, failedCount: 0 };
    }

    const remainingOps: OutboxOp[] = [];
    let networkBroken = false;

    for (const op of ops) {
      if (networkBroken) {
        remainingOps.push(op);
        failedCount += 1;
        continue;
      }

      try {
        if (op.type === 'create') {
          if (op.items.length === 0) {
            syncedCount += 1;
            continue;
          }
          const createdRef = await addDoc(collection(db, 'marketLists'), {
            userId: user.uid,
            title: op.title,
            items: op.items,
            totalEstimated: op.totalEstimated,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Optimistically mirror into local remote cache so UI stays seamless
          const cached = readJson<CachedRemoteList[]>(CACHE_KEY, []);
          cached.unshift({
            id: createdRef.id,
            userId: user.uid,
            title: op.title,
            items: op.items,
            totalEstimated: op.totalEstimated,
            createdAtMs: op.timestampMs,
            updatedAtMs: op.timestampMs,
          });
          writeJson(CACHE_KEY, cached);
          syncedCount += 1;
        } else if (op.type === 'update') {
          if (op.items.length === 0) {
            syncedCount += 1;
            continue;
          }
          await updateDoc(doc(db, 'marketLists', op.listId), {
            title: op.title,
            items: op.items,
            totalEstimated: op.totalEstimated,
            updatedAt: serverTimestamp(),
          });
          syncedCount += 1;
        } else if (op.type === 'delete') {
          await deleteDoc(doc(db, 'marketLists', op.listId));
          const cached = readJson<CachedRemoteList[]>(CACHE_KEY, []);
          writeJson(
            CACHE_KEY,
            cached.filter((c) => c.id !== op.listId)
          );
          syncedCount += 1;
        }
      } catch {
        remainingOps.push(op);
        failedCount += 1;
        networkBroken = true;
      }
    }

    writeJson(OUTBOX_KEY, remainingOps);
    if (syncedCount > 0) {
      writeJson(LAST_SYNC_KEY, Date.now());
    }
    notifySyncChange();
    return { syncedCount, failedCount };
  })();

  try {
    return await syncInFlight;
  } finally {
    syncInFlight = null;
  }
}
