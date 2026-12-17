import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  BookmarkItem,
  BrowserSettings,
  HistoryItem,
  PasswordCategory,
  PasswordVaultItem,
  SyncedDeviceItem,
} from '../types/browser';
import {
  createSafeId,
  DEFAULT_BOOKMARKS,
  DEFAULT_SETTINGS,
  detectDeviceInfo,
  getOrCreateLocalDeviceId,
  LEGACY_DEFAULT_BOOKMARK_IDS,
} from '../lib/browserData';

const LOCAL_KEYS = {
  settings: 'veloce_settings_v1',
  bookmarks: 'veloce_bookmarks_v1',
  history: 'veloce_history_v1',
  passwords: 'veloce_passwords_v1',
  vaultMeta: 'veloce_vault_meta_v1',
  stats: 'veloce_total_ads_blocked_v1',
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export interface VaultMeta {
  salt: string | null;
  verifier: string | null;
}

export function useCloudSync() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accountReady, setAccountReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [authError, setAuthError] = useState<string | null>(null);

  const [settings, setSettingsState] = useState<BrowserSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readLocal<Partial<BrowserSettings>>(LOCAL_KEYS.settings, {}),
  }));
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    const saved = readLocal<BookmarkItem[]>(LOCAL_KEYS.bookmarks, DEFAULT_BOOKMARKS);
    const migratedKey = 'kairo_default_bookmarks_v2';
    if (localStorage.getItem(migratedKey) !== '1') {
      localStorage.setItem(migratedKey, '1');
      const customBookmarks = saved.filter((b) => !LEGACY_DEFAULT_BOOKMARK_IDS.has(b.id));
      const next = [...DEFAULT_BOOKMARKS, ...customBookmarks];
      localStorage.setItem(LOCAL_KEYS.bookmarks, JSON.stringify(next));
      return next;
    }
    return saved;
  });
  const [history, setHistory] = useState<HistoryItem[]>(() =>
    readLocal<HistoryItem[]>(LOCAL_KEYS.history, [])
  );
  const [passwords, setPasswords] = useState<PasswordVaultItem[]>(() =>
    readLocal<PasswordVaultItem[]>(LOCAL_KEYS.passwords, [])
  );
  const [vaultMeta, setVaultMeta] = useState<VaultMeta>(() =>
    readLocal<VaultMeta>(LOCAL_KEYS.vaultMeta, { salt: null, verifier: null })
  );
  const [devices, setDevices] = useState<SyncedDeviceItem[]>([]);
  const [totalAdsBlocked, setTotalAdsBlocked] = useState<number>(() =>
    readLocal<number>(LOCAL_KEYS.stats, 0)
  );

  const settingsWriteTimerRef = useRef<number | null>(null);
  const deviceIdRef = useRef<string>(getOrCreateLocalDeviceId());

  // Persist local cache cleanly
  useEffect(() => {
    localStorage.setItem(LOCAL_KEYS.settings, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_KEYS.bookmarks, JSON.stringify(bookmarks));
    }
  }, [bookmarks, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_KEYS.history, JSON.stringify(history));
    }
  }, [history, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_KEYS.passwords, JSON.stringify(passwords));
    }
  }, [passwords, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_KEYS.vaultMeta, JSON.stringify(vaultMeta));
    }
  }, [vaultMeta, user]);

  useEffect(() => {
    localStorage.setItem(LOCAL_KEYS.stats, String(totalAdsBlocked));
  }, [totalAdsBlocked]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setAccountReady(false);
        setSyncStatus('local');
        setDevices([]);
      }
    });
    return unsub;
  }, []);

  // Bootstrap parent user document & private profile on authenticated sign-in
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) return;
    let cancelled = false;

    async function bootstrapAccount(currentUser: User) {
      setSyncStatus('syncing');
      const userDocPath = `users/${currentUser.uid}`;
      const userDocRef = doc(db, 'users', currentUser.uid);

      try {
        const snap = await getDoc(userDocRef);
        const safeName = (currentUser.displayName || currentUser.email || 'Người dùng Kairo').slice(
          0,
          BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
        );
        const safePhoto = (currentUser.photoURL || '').slice(0, BLUEPRINT_LIMITS.PHOTO_URL_MAX);

        if (!snap.exists()) {
          await setDoc(userDocRef, {
            ownerId: currentUser.uid,
            displayName: safeName,
            photoURL: safePhoto,
            syncEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userDocPath);
      }

      // Ensure private profile exists (PII isolated)
      const privatePath = `users/${currentUser.uid}/private/profile`;
      const privateRef = doc(db, 'users', currentUser.uid, 'private', 'profile');
      try {
        const privSnap = await getDoc(privateRef);
        if (!privSnap.exists()) {
          await setDoc(privateRef, {
            ownerId: currentUser.uid,
            email: (currentUser.email || 'user@kairo.local').slice(0, 254),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, privatePath);
      }

      // Ensure settings doc exists (seed with local preferences if brand new)
      const settingsPath = `users/${currentUser.uid}/settings/preferences`;
      const settingsRef = doc(db, 'users', currentUser.uid, 'settings', 'preferences');
      try {
        const setSnap = await getDoc(settingsRef);
        if (!setSnap.exists()) {
          await setDoc(settingsRef, {
            ownerId: currentUser.uid,
            ...settings,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, settingsPath);
      }

      // Register current device session
      const deviceId = deviceIdRef.current;
      const devicePath = `users/${currentUser.uid}/devices/${deviceId}`;
      const deviceRef = doc(db, 'users', currentUser.uid, 'devices', deviceId);
      const { deviceName, platform } = detectDeviceInfo();
      try {
        const devSnap = await getDoc(deviceRef);
        if (!devSnap.exists()) {
          await setDoc(deviceRef, {
            ownerId: currentUser.uid,
            deviceName: deviceName.slice(0, BLUEPRINT_LIMITS.DEVICE_NAME_MAX),
            platform: platform.slice(0, BLUEPRINT_LIMITS.DEVICE_PLATFORM_MAX),
            openTabCount: 1,
            lastActiveTabTitle: 'Tab mới',
            lastActiveTabUrl: 'kairo://newtab',
            createdAt: serverTimestamp(),
            lastSyncAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, devicePath);
      }

      if (!cancelled) {
        setAccountReady(true);
        setSyncStatus('synced');
      }
    }

    void bootstrapAccount(user);
    return () => {
      cancelled = true;
    };
    // Intentionally scoped to authReady & user?.uid to run once per login
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  // Attach real-time Firestore listeners once accountReady === true
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid || !accountReady) return;

    const unsubs: Array<() => void> = [];

    // 1. Settings listener
    const settingsPath = `users/${uid}/settings/preferences`;
    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid, 'settings', 'preferences'),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setSettingsState((prev) => ({
              ...prev,
              theme: d.theme ?? prev.theme,
              accentColor: d.accentColor ?? prev.accentColor,
              wallpaper: d.wallpaper ?? prev.wallpaper,
              tabLayout: d.tabLayout ?? prev.tabLayout,
              density: d.density ?? prev.density,
              adBlockLevel: d.adBlockLevel ?? prev.adBlockLevel,
              httpsOnly: typeof d.httpsOnly === 'boolean' ? d.httpsOnly : prev.httpsOnly,
              antiFingerprint:
                typeof d.antiFingerprint === 'boolean' ? d.antiFingerprint : prev.antiFingerprint,
              batterySaver: typeof d.batterySaver === 'boolean' ? d.batterySaver : prev.batterySaver,
              sleepAfterMinutes:
                typeof d.sleepAfterMinutes === 'number'
                  ? d.sleepAfterMinutes
                  : prev.sleepAfterMinutes,
              showBookmarkBar:
                typeof d.showBookmarkBar === 'boolean' ? d.showBookmarkBar : prev.showBookmarkBar,
              readerFontSize:
                typeof d.readerFontSize === 'number' ? d.readerFontSize : prev.readerFontSize,
            }));
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, settingsPath)
      )
    );

    // 2. Private profile (vault verifier) listener
    const privatePath = `users/${uid}/private/profile`;
    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid, 'private', 'profile'),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setVaultMeta({
              salt: typeof d.masterKeySalt === 'string' ? d.masterKeySalt : null,
              verifier: typeof d.masterKeyVerifier === 'string' ? d.masterKeyVerifier : null,
            });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, privatePath)
      )
    );

    // 3. Bookmarks listener
    const bmPath = `users/${uid}/bookmarks`;
    const bmQuery = query(
      collection(db, 'users', uid, 'bookmarks'),
      where('ownerId', '==', uid),
      limit(60)
    );
    unsubs.push(
      onSnapshot(
        bmQuery,
        (snap) => {
          const items: BookmarkItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                title: String(d.title || ''),
                url: String(d.url || ''),
                folder: String(d.folder || 'Chung'),
                isPinned: Boolean(d.isPinned),
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setBookmarks(items.length > 0 ? items : DEFAULT_BOOKMARKS);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, bmPath)
      )
    );

    // 4. History listener
    const histPath = `users/${uid}/history`;
    const histQuery = query(
      collection(db, 'users', uid, 'history'),
      where('ownerId', '==', uid),
      limit(60)
    );
    unsubs.push(
      onSnapshot(
        histQuery,
        (snap) => {
          const items: HistoryItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                title: String(d.title || ''),
                url: String(d.url || ''),
                domain: String(d.domain || ''),
                adsBlockedCount: Number(d.adsBlockedCount || 0),
                loadTimeMs: Number(d.loadTimeMs || 0),
                visitedAtMs: toMillis(d.visitedAt),
              };
            })
            .sort((a, b) => b.visitedAtMs - a.visitedAtMs);
          setHistory(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, histPath)
      )
    );

    // 5. Encrypted Password Vault listener
    const pwPath = `users/${uid}/passwords`;
    const pwQuery = query(
      collection(db, 'users', uid, 'passwords'),
      where('ownerId', '==', uid),
      limit(80)
    );
    unsubs.push(
      onSnapshot(
        pwQuery,
        (snap) => {
          const items: PasswordVaultItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                siteName: String(d.siteName || ''),
                domain: String(d.domain || ''),
                username: String(d.username || ''),
                encryptedPassword: String(d.encryptedPassword || ''),
                iv: String(d.iv || ''),
                category: (d.category as PasswordCategory) || 'other',
                strengthScore: Number(d.strengthScore || 0),
                notes: typeof d.notes === 'string' ? d.notes : '',
                createdAtMs: toMillis(d.createdAt),
                updatedAtMs: toMillis(d.updatedAt),
              };
            })
            .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
          setPasswords(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, pwPath)
      )
    );

    // 6. Synced Devices listener
    const devPath = `users/${uid}/devices`;
    const devQuery = query(
      collection(db, 'users', uid, 'devices'),
      where('ownerId', '==', uid),
      limit(12)
    );
    unsubs.push(
      onSnapshot(
        devQuery,
        (snap) => {
          const items: SyncedDeviceItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                deviceName: String(d.deviceName || 'Thiết bị Kairo'),
                platform: String(d.platform || 'Web'),
                openTabCount: Number(d.openTabCount || 1),
                lastActiveTabTitle: String(d.lastActiveTabTitle || 'Tab mới'),
                lastActiveTabUrl: String(d.lastActiveTabUrl || 'kairo://newtab'),
                lastSyncAtMs: toMillis(d.lastSyncAt),
              };
            })
            .sort((a, b) => b.lastSyncAtMs - a.lastSyncAtMs);
          setDevices(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, devPath)
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user?.uid, accountReady]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Bạn đã đóng cửa sổ đăng nhập.'
          : 'Không thể đăng nhập Google lúc này. Hãy thử lại.';
      setAuthError(msg);
    }
  }, []);

  const switchGoogleAccount = useCallback(async () => {
    setAuthError(null);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Bạn đã hủy đổi tài khoản.'
          : 'Không thể đổi tài khoản Google lúc này. Hãy thử lại.';
      setAuthError(msg);
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  // Debounced settings update
  const updateSettings = useCallback(
    (patch: Partial<BrowserSettings>) => {
      setSettingsState((prev) => {
        const next = { ...prev, ...patch };
        if (user?.uid && accountReady) {
          if (settingsWriteTimerRef.current) {
            window.clearTimeout(settingsWriteTimerRef.current);
          }
          setSyncStatus('syncing');
          settingsWriteTimerRef.current = window.setTimeout(async () => {
            const path = `users/${user.uid}/settings/preferences`;
            try {
              await updateDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), {
                ...next,
                updatedAt: serverTimestamp(),
              });
              setSyncStatus('synced');
            } catch (err) {
              setSyncStatus('error');
              handleFirestoreError(err, OperationType.UPDATE, path);
            }
          }, 900);
        }
        return next;
      });
    },
    [user?.uid, accountReady]
  );

  const addBookmark = useCallback(
    async (input: { title: string; url: string; folder?: string; isPinned?: boolean }) => {
      const id = createSafeId('bm');
      const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.BOOKMARK_TITLE_MAX) || 'Trang web';
      const url = input.url.trim().slice(0, BLUEPRINT_LIMITS.BOOKMARK_URL_MAX);
      const folder = (input.folder || 'Chung').trim().slice(0, BLUEPRINT_LIMITS.BOOKMARK_FOLDER_MAX);
      const isPinned = input.isPinned ?? true;

      if (!user?.uid || !accountReady) {
        setBookmarks((prev) => [
          { id, title, url, folder, isPinned, createdAtMs: Date.now() },
          ...prev.filter((b) => b.url !== url),
        ]);
        return;
      }

      const path = `users/${user.uid}/bookmarks/${id}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'bookmarks', id), {
          ownerId: user.uid,
          title,
          url,
          folder,
          isPinned,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user?.uid, accountReady]
  );

  const removeBookmark = useCallback(
    async (id: string) => {
      if (!user?.uid || !accountReady) {
        setBookmarks((prev) => prev.filter((b) => b.id !== id));
        return;
      }
      if (!BLUEPRINT_LIMITS.ID_PATTERN.test(id)) return;
      const path = `users/${user.uid}/bookmarks/${id}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user?.uid, accountReady]
  );

  const recordHistory = useCallback(
    async (entry: {
      title: string;
      url: string;
      domain: string;
      adsBlockedCount: number;
      loadTimeMs: number;
    }) => {
      const id = createSafeId('hist');
      const title = entry.title.trim().slice(0, BLUEPRINT_LIMITS.HISTORY_TITLE_MAX) || entry.domain;
      const url = entry.url.trim().slice(0, BLUEPRINT_LIMITS.BOOKMARK_URL_MAX);
      const domain = entry.domain.trim().slice(0, BLUEPRINT_LIMITS.HISTORY_DOMAIN_MAX) || 'web';
      const adsBlockedCount = Math.max(0, Math.min(10000, Math.round(entry.adsBlockedCount)));
      const loadTimeMs = Math.max(0, Math.min(120000, Math.round(entry.loadTimeMs)));

      if (!user?.uid || !accountReady) {
        setHistory((prev) => [
          { id, title, url, domain, adsBlockedCount, loadTimeMs, visitedAtMs: Date.now() },
          ...prev.slice(0, 59),
        ]);
        return;
      }

      const path = `users/${user.uid}/history/${id}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'history', id), {
          ownerId: user.uid,
          title,
          url,
          domain,
          adsBlockedCount,
          loadTimeMs,
          visitedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user?.uid, accountReady]
  );

  const clearHistory = useCallback(async () => {
    if (!user?.uid || !accountReady) {
      setHistory([]);
      return;
    }
    const path = `users/${user.uid}/history`;
    try {
      const batch = writeBatch(db);
      history.slice(0, 50).forEach((item) => {
        if (BLUEPRINT_LIMITS.ID_PATTERN.test(item.id)) {
          batch.delete(doc(db, 'users', user.uid, 'history', item.id));
        }
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, [user?.uid, accountReady, history]);

  const saveVaultMasterMeta = useCallback(
    async (salt: string, verifier: string) => {
      setVaultMeta({ salt, verifier });
      if (!user?.uid || !accountReady) {
        localStorage.setItem(LOCAL_KEYS.vaultMeta, JSON.stringify({ salt, verifier }));
        return;
      }
      const path = `users/${user.uid}/private/profile`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'private', 'profile'), {
          masterKeySalt: salt.slice(0, 128),
          masterKeyVerifier: verifier.slice(0, 256),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid, accountReady]
  );

  const savePasswordItem = useCallback(
    async (item: {
      id?: string;
      siteName: string;
      domain: string;
      username: string;
      encryptedPassword: string;
      iv: string;
      category: PasswordCategory;
      strengthScore: number;
      notes?: string;
    }) => {
      const id = item.id && BLUEPRINT_LIMITS.ID_PATTERN.test(item.id) ? item.id : createSafeId('pw');
      const siteName = item.siteName.trim().slice(0, BLUEPRINT_LIMITS.PASSWORD_SITE_MAX);
      const domain = item.domain.trim().slice(0, BLUEPRINT_LIMITS.HISTORY_DOMAIN_MAX);
      const username = item.username.trim().slice(0, BLUEPRINT_LIMITS.PASSWORD_USERNAME_MAX);
      const notes = (item.notes || '').trim().slice(0, BLUEPRINT_LIMITS.PASSWORD_NOTES_MAX);
      const strengthScore = Math.max(0, Math.min(100, Math.round(item.strengthScore)));

      if (!user?.uid || !accountReady) {
        const now = Date.now();
        setPasswords((prev) => {
          const exists = prev.some((p) => p.id === id);
          if (exists) {
            return prev.map((p) =>
              p.id === id
                ? {
                    ...p,
                    siteName,
                    domain,
                    username,
                    encryptedPassword: item.encryptedPassword,
                    iv: item.iv,
                    category: item.category,
                    strengthScore,
                    notes,
                    updatedAtMs: now,
                  }
                : p
            );
          }
          return [
            {
              id,
              siteName,
              domain,
              username,
              encryptedPassword: item.encryptedPassword,
              iv: item.iv,
              category: item.category,
              strengthScore,
              notes,
              createdAtMs: now,
              updatedAtMs: now,
            },
            ...prev,
          ];
        });
        return;
      }

      const path = `users/${user.uid}/passwords/${id}`;
      const docRef = doc(db, 'users', user.uid, 'passwords', id);
      try {
        if (item.id) {
          await updateDoc(docRef, {
            siteName,
            domain,
            username,
            encryptedPassword: item.encryptedPassword.slice(0, 1024),
            iv: item.iv.slice(0, 64),
            category: item.category,
            strengthScore,
            notes,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: user.uid,
            siteName,
            domain,
            username,
            encryptedPassword: item.encryptedPassword.slice(0, 1024),
            iv: item.iv.slice(0, 64),
            category: item.category,
            strengthScore,
            notes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, item.id ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user?.uid, accountReady]
  );

  const deletePasswordItem = useCallback(
    async (id: string) => {
      if (!user?.uid || !accountReady) {
        setPasswords((prev) => prev.filter((p) => p.id !== id));
        return;
      }
      if (!BLUEPRINT_LIMITS.ID_PATTERN.test(id)) return;
      const path = `users/${user.uid}/passwords/${id}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'passwords', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user?.uid, accountReady]
  );

  const syncDeviceState = useCallback(
    async (openTabCount: number, activeTabTitle: string, activeTabUrl: string) => {
      if (!user?.uid || !accountReady) return;
      const deviceId = deviceIdRef.current;
      const path = `users/${user.uid}/devices/${deviceId}`;
      const { deviceName, platform } = detectDeviceInfo();
      try {
        await updateDoc(doc(db, 'users', user.uid, 'devices', deviceId), {
          deviceName: deviceName.slice(0, BLUEPRINT_LIMITS.DEVICE_NAME_MAX),
          platform: platform.slice(0, BLUEPRINT_LIMITS.DEVICE_PLATFORM_MAX),
          openTabCount: Math.max(0, Math.min(500, openTabCount)),
          lastActiveTabTitle: activeTabTitle.slice(0, 200),
          lastActiveTabUrl: activeTabUrl.slice(0, 2048),
          lastSyncAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid, accountReady]
  );

  const incrementAdsBlocked = useCallback((count: number) => {
    if (count > 0) {
      setTotalAdsBlocked((prev) => prev + count);
    }
  }, []);

  return {
    user,
    authReady,
    accountReady,
    syncStatus,
    authError,
    currentDeviceId: deviceIdRef.current,
    settings,
    bookmarks,
    history,
    passwords,
    vaultMeta,
    devices,
    totalAdsBlocked,
    signInWithGoogle,
    switchGoogleAccount,
    signOutAccount,
    updateSettings,
    addBookmark,
    removeBookmark,
    recordHistory,
    clearHistory,
    saveVaultMasterMeta,
    savePasswordItem,
    deletePasswordItem,
    syncDeviceState,
    incrementAdsBlocked,
  };
}
