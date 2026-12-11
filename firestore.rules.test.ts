/**
 * Security verification spec for Marché Maman Firestore Rules.
 * Covers all 12 Dirty Dozen adversarial payloads defined in security_spec.md.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Anonymous list query on /orders',
    collectionPath: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Identity spoofing: create order with another userId',
    collectionPath: 'orders/ord_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'victim_uid', status: 'confirmed' },
  },
  {
    id: 'DD-03',
    description: 'Cross-user PII read on /users/victim_uid/private/profile',
    collectionPath: 'users/victim_uid/private/profile',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Unscoped list query on /orders without userId filter',
    collectionPath: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Shadow field injection on /marketLists',
    collectionPath: 'marketLists/list_shadow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'actor_uid', title: 'Test', isDiscounted: true },
  },
  {
    id: 'DD-06',
    description: 'Initial status bypass on /orders (creating directly as delivered)',
    collectionPath: 'orders/ord_bypass',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'actor_uid', status: 'delivered' },
  },
  {
    id: 'DD-07',
    description: 'Terminal state mutation on delivered order',
    collectionPath: 'orders/ord_delivered',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'cancelled' },
  },
  {
    id: 'DD-08',
    description: 'Immortal field mutation (changing userId or createdAt on marketList)',
    collectionPath: 'marketLists/list_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'other_uid' },
  },
  {
    id: 'DD-09',
    description: 'Client-forged createdAt timestamp instead of server request.time',
    collectionPath: 'orders/ord_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-10',
    description: 'Invalid document ID exceeding 128 characters or bad pattern',
    collectionPath: `marketLists/${'a'.repeat(140)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Oversized items array (> 40 items) or oversized notes (> 300 chars)',
    collectionPath: 'marketLists/list_big',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { items: Array.from({ length: 45 }, (_, i) => ({ productId: `p_${i}` })) },
  },
  {
    id: 'DD-12',
    description: 'Unauthorized order deletion attempt',
    collectionPath: 'orders/ord_1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
  },
];
