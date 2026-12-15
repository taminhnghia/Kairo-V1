/**
 * Security Rules Verification Specification for Veloce Browser
 * Maps all 12 Dirty Dozen adversarial payloads against expected PERMISSION_DENIED outcomes.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Cross-tenant password vault read',
    operation: 'get',
    path: '/users/userA/passwords/pw1',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Owner ID spoofing on bookmark create',
    operation: 'create',
    path: '/users/userA/bookmarks/bm1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', title: 'Test', url: 'https://example.com', folder: 'Chung', isPinned: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Shadow field injection on create',
    operation: 'create',
    path: '/users/userA/bookmarks/bm2',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Test', url: 'https://example.com', folder: 'Chung', isPinned: false, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Unverified email write attempt',
    operation: 'create',
    path: '/users/userA/settings/preferences',
    auth: { uid: 'userA', email_verified: false },
    payload: { ownerId: 'userA', theme: 'dark' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Orphaned password write without parent user doc',
    operation: 'create',
    path: '/users/ghostUser/passwords/pw1',
    auth: { uid: 'ghostUser', email_verified: true },
    payload: { ownerId: 'ghostUser', siteName: 'GitHub', domain: 'github.com', username: 'dev', encryptedPassword: 'abc', iv: '123', category: 'work', strengthScore: 90 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Immutable createdAt tampering on update',
    operation: 'update',
    path: '/users/userA/bookmarks/bm1',
    auth: { uid: 'userA', email_verified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Client-forged timestamp on history create',
    operation: 'create',
    path: '/users/userA/history/h1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Site', url: 'https://example.com', domain: 'example.com', adsBlockedCount: 3, loadTimeMs: 120, visitedAt: '2020-01-01' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'ID poisoning with invalid characters',
    operation: 'create',
    path: '/users/userA/bookmarks/bad..id$hack',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Site', url: 'https://example.com', folder: 'Chung', isPinned: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Value poisoning oversized title string',
    operation: 'create',
    path: '/users/userA/bookmarks/bm3',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'A'.repeat(5000), url: 'https://example.com', folder: 'Chung', isPinned: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Invalid enum value on settings',
    operation: 'update',
    path: '/users/userA/settings/preferences',
    auth: { uid: 'userA', email_verified: true },
    payload: { adBlockLevel: 'invalid_mode' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Cross-tenant private PII profile read',
    operation: 'get',
    path: '/users/userA/private/profile',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Cross-tenant collection list query',
    operation: 'list',
    path: '/users/userA/bookmarks',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
