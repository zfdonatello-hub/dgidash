import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { apiClient, getAuthToken, resolveAuthToken, setAuthToken } from '../lib/apiClient';
import { auth } from '../lib/firebase';
import type {
  ActiveWorkspace,
  AuditLog,
  DashboardDataSourceMode,
  DataSourceRuntimeMeta,
  Diw,
  Dri,
  FiscalDeclaration,
  FiscalUnit,
  RealtimeNotificationEvent,
  UserProfile,
} from '../types/dgi';

import {
  DICTIONARIES,
  localizeDiw,
  localizeDri,
  localizeUnit,
  localizeWilaya,
  type Language,
  type Translations,
} from '../lib/i18n';

export interface GlobalSearchFocus {
  seq: number;
  workspace: ActiveWorkspace;
  driId?: string;
  diwId?: string;
  unitId?: string;
  period?: string;
  drillLevel?: 'dri' | 'diw' | 'unit';
  queryText?: string;
  adminTab?: 'structures' | 'users' | 'audit' | 'datasource';
}

interface DgiContextValue {
  profile: UserProfile | null;
  authReady: boolean;
  dataLoading: boolean;
  activeWorkspace: ActiveWorkspace;
  setActiveWorkspace: (ws: ActiveWorkspace) => void;
  searchFocus: GlobalSearchFocus | null;
  navigateWithSearchFocus: (focus: Omit<GlobalSearchFocus, 'seq'>) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  t: (key: keyof Translations) => string;
  locDri: (dri: { name: string; region: string }) => string;
  locDiw: (diw: { name: string; wilayaCode: string }) => string;
  locUnit: (unit: { name: string; type: string; sviName?: string }) => string;
  locWilaya: (code: string, fallbackName: string) => string;
  dris: Dri[];
  diws: Diw[];
  units: FiscalUnit[];
  declarations: FiscalDeclaration[];
  dbDeclarations: FiscalDeclaration[] | null;
  dataSourceMeta: DataSourceRuntimeMeta | null;
  switchingDataSource: boolean;
  switchDataSource: (mode: DashboardDataSourceMode) => Promise<{
    ok: boolean;
    error?: string;
    needsConfig?: boolean;
    syncError?: string | null;
  }>;
  syncExternalApi: () => Promise<{ ok: boolean; error?: string; count?: number }>;
  users: UserProfile[];
  auditLogs: AuditLog[];
  seeding: boolean;
  canRegisterFirstAccount: boolean;
  unreadMessagesCount: number;
  refreshMessagesCount: () => Promise<void>;
  notifications: RealtimeNotificationEvent[];
  dismissNotification: (id: string) => void;
  refreshData: () => Promise<void>;
  triggerSeed: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerAccount: (email: string, password: string, displayName: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  authError: string | null;
}

const DgiContext = createContext<DgiContextValue | null>(null);

export function DgiProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [canRegisterFirstAccount, setCanRegisterFirstAccount] = useState(false);

  const [activeWorkspace, setActiveWorkspace] = useState<ActiveWorkspace>('dg');
  const [searchFocus, setSearchFocus] = useState<GlobalSearchFocus | null>(null);
  const [language, setLanguage] = useState<Language>('fr');

  const navigateWithSearchFocus = useCallback((focus: Omit<GlobalSearchFocus, 'seq'>) => {
    setActiveWorkspace(focus.workspace);
    setSearchFocus({ ...focus, seq: Date.now() + Math.random() });
  }, []);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const saved = window.localStorage.getItem('dgi_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('dgi_theme', theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const t = useCallback(
    (key: keyof Translations): string => {
      return DICTIONARIES[language]?.[key] || DICTIONARIES.fr[key] || key;
    },
    [language],
  );

  const locDri = useCallback(
    (dri: { name: string; region: string }) => localizeDri(dri, language),
    [language],
  );

  const locDiw = useCallback(
    (diw: { name: string; wilayaCode: string }) => localizeDiw(diw, language),
    [language],
  );

  const locUnit = useCallback(
    (unit: { name: string; type: string; sviName?: string }) => localizeUnit(unit, language),
    [language],
  );

  const locWilaya = useCallback(
    (code: string, fallbackName: string) => localizeWilaya(code, fallbackName, language),
    [language],
  );

  const [dris, setDris] = useState<Dri[]>([]);
  const [diws, setDiws] = useState<Diw[]>([]);
  const [units, setUnits] = useState<FiscalUnit[]>([]);
  const [declarations, setDeclarations] = useState<FiscalDeclaration[]>([]);
  const [dbDeclarations, setDbDeclarations] = useState<FiscalDeclaration[] | null>(null);
  const [dataSourceMeta, setDataSourceMeta] = useState<DataSourceRuntimeMeta | null>(null);
  const [switchingDataSource, setSwitchingDataSource] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [notifications, setNotifications] = useState<RealtimeNotificationEvent[]>([]);
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const applyDefaultWorkspace = useCallback((user: UserProfile) => {
    if (user.role === 'admin' || user.role === 'dg') {
      setActiveWorkspace('dg');
    } else if (user.role === 'agent') {
      setActiveWorkspace('agent');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const currentMemToken = getAuthToken();
      if (!firebaseUser) {
        if (!(currentMemToken && currentMemToken.split('.').length === 2)) {
          setAuthToken(null);
          setProfile(null);
        }
        setAuthReady(true);
        return;
      }

      if (currentMemToken && currentMemToken.split('.').length === 2) {
        setAuthReady(true);
        return;
      }

      try {
        const token = await firebaseUser.getIdToken();
        setAuthToken(token);
        const me = await apiClient.me();
        setProfile(me.user);
        applyDefaultWorkspace(me.user);
        setAuthError(null);
      } catch (err) {
        console.error('Firebase auth sync error:', err);
        setAuthToken(null);
        setProfile(null);
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Erreur lors de la vérification du compte utilisateur.',
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const refreshBootstrapStatus = useCallback(async () => {
    try {
      const status = await apiClient.getBootstrapStatus();
      setCanRegisterFirstAccount(Boolean(status.canRegisterFirstAccount));
    } catch {
      setCanRegisterFirstAccount(false);
    }
  }, []);

  useEffect(() => {
    if (!profile) {
      void refreshBootstrapStatus();
    }
  }, [profile, refreshBootstrapStatus]);

  const refreshData = useCallback(async () => {
    if (!profile || !profile.active || profile.role === 'pending') return;
    try {
      const data = await apiClient.getData();
      setDris(data.dris);
      setDiws(data.diws);
      setUnits(data.units);
      setDeclarations(data.declarations);
      setDbDeclarations(data.dbDeclarations ?? null);
      setDataSourceMeta(profile.role === 'admin' ? (data.dataSourceMeta ?? null) : null);
      setUsers(data.users);
      setAuditLogs(data.auditLogs);
      if (profile.role === 'admin' || profile.role === 'agent') {
        void apiClient
          .getMessages()
          .then((res) => setUnreadMessagesCount(res.unreadCount))
          .catch(() => {});
      }
    } catch (err) {
      console.error('Data sync error:', err);
    }
  }, [profile]);

  const refreshMessagesCount = useCallback(async () => {
    if (!profile || !profile.active || (profile.role !== 'admin' && profile.role !== 'agent')) {
      setUnreadMessagesCount(0);
      return;
    }
    try {
      const res = await apiClient.getMessages();
      setUnreadMessagesCount(res.unreadCount);
    } catch {
      // Ignore transient error
    }
  }, [profile]);

  useEffect(() => {
    if (!profile || !profile.active || profile.role === 'pending') {
      setDris([]);
      setDiws([]);
      setUnits([]);
      setDeclarations([]);
      setDbDeclarations(null);
      setDataSourceMeta(null);
      setUsers([]);
      setAuditLogs([]);
      setUnreadMessagesCount(0);
      return;
    }

    setDataLoading(true);
    refreshData().finally(() => setDataLoading(false));

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshData();
      }
    }, 8000);

    return () => window.clearInterval(timer);
  }, [profile, refreshData]);

  // Real-time WebSocket notification channel (reconnection + idempotency + live profile/data sync)
  const profileUid = profile?.uid ?? null;
  const profileRole = profile?.role ?? null;
  const refreshDataRef = useRef(refreshData);
  refreshDataRef.current = refreshData;

  useEffect(() => {
    if (!profileUid) {
      setNotifications([]);
      seenNotificationIdsRef.current.clear();
      return;
    }

    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let attempt = 0;
    let hasConnectedOnce = false;

    const connect = async () => {
      if (disposed) return;
      const token = await resolveAuthToken();
      if (!token || disposed) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socketUrl = `${protocol}//${window.location.host}/ws/notifications`;

      try {
        ws = new WebSocket(socketUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (disposed || !ws) return;
        ws.send(JSON.stringify({ type: 'auth', token }));
      };

      ws.onmessage = (evt) => {
        if (disposed) return;
        try {
          const msg = JSON.parse(String(evt.data)) as {
            type?: string;
            event?: RealtimeNotificationEvent;
          };

          if (msg.type === 'auth:ok') {
            const isReconnect = hasConnectedOnce;
            hasConnectedOnce = true;
            attempt = 0;

            if (pingTimer) window.clearInterval(pingTimer);
            pingTimer = window.setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'ping' }));
              }
            }, 20000);

            if (isReconnect) {
              void apiClient
                .me()
                .then((res) => {
                  if (!disposed) {
                    setProfile(res.user);
                  }
                })
                .catch(() => {});
              void refreshDataRef.current();
            }
            return;
          }

          if (msg.type === 'notification' && msg.event?.id) {
            const incoming = msg.event;
            if (seenNotificationIdsRef.current.has(incoming.id)) return;
            seenNotificationIdsRef.current.add(incoming.id);
            if (seenNotificationIdsRef.current.size > 250) {
              const first = seenNotificationIdsRef.current.values().next().value;
              if (first) seenNotificationIdsRef.current.delete(first);
            }

            if (!(incoming.type === 'data-source:changed' && profileRole !== 'admin')) {
              setNotifications((prev) => [incoming, ...prev].slice(0, 5));
            }

            if (
              (incoming.type === 'user:permissions-updated' ||
                incoming.type === 'user:password-reset') &&
              incoming.targetUid === profileUid
            ) {
              void apiClient
                .me()
                .then((res) => {
                  if (disposed) return;
                  setProfile((prev) => {
                    if (prev && prev.role === 'pending' && res.user.role !== 'pending') {
                      applyDefaultWorkspace(res.user);
                    }
                    return res.user;
                  });
                })
                .catch(() => {});
            }

            void refreshDataRef.current();
          }
        } catch {
          // Ignore malformed server message
        }
      };

      ws.onclose = () => {
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!disposed) {
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // Closed via onclose handler
      };
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      const delayMs = Math.min(15000, 1000 * 2 ** Math.min(attempt, 4));
      attempt += 1;
      reconnectTimer = window.setTimeout(() => {
        void connect();
      }, delayMs);
    };

    void connect();

    return () => {
      disposed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [profileUid, profileRole, applyDefaultWorkspace]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const user = await apiClient.login(email, password);
      setProfile(user);
      applyDefaultWorkspace(user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Identifiants invalides.');
      throw err;
    }
  }, []);

  const registerAccount = useCallback(async (email: string, password: string, displayName: string) => {
    setAuthError(null);
    try {
      const user = await apiClient.register(email, password, displayName);
      setCanRegisterFirstAccount(false);
      setProfile(user);
      applyDefaultWorkspace(user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erreur lors de la création du compte.');
      throw err;
    }
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const updatedUser = await apiClient.changePassword({ currentPassword, newPassword });
    setProfile(updatedUser);
  }, []);

  const logout = useCallback(async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    setAuthToken(null);
    setProfile(null);
    setAuthError(null);
    void refreshBootstrapStatus();
  }, [refreshBootstrapStatus]);

  const triggerSeed = useCallback(async () => {
    if (!profile || profile.role !== 'admin') return;
    setSeeding(true);
    try {
      await apiClient.seedDatabase();
      await refreshData();
    } finally {
      setSeeding(false);
    }
  }, [profile, refreshData]);

  const switchDataSource = useCallback(
    async (mode: DashboardDataSourceMode) => {
      if (!profile || profile.role !== 'admin') {
        return { ok: false, error: 'Accès administrateur requis.' };
      }
      setSwitchingDataSource(true);
      try {
        const res = await apiClient.switchDataSource(mode);
        await refreshData();
        return { ok: true, syncError: res.syncError };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Impossible de basculer la source.';
        const needsConfig = msg.toLowerCase().includes('configur');
        return { ok: false, error: msg, needsConfig };
      } finally {
        setSwitchingDataSource(false);
      }
    },
    [profile, refreshData],
  );

  const syncExternalApi = useCallback(async () => {
    if (!profile || profile.role !== 'admin') {
      return { ok: false, error: 'Accès administrateur requis.' };
    }
    setSwitchingDataSource(true);
    try {
      const res = await apiClient.syncDataSourceApi();
      await refreshData();
      return { ok: res.ok, error: res.error ?? undefined, count: res.count };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Échec de synchronisation.',
      };
    } finally {
      setSwitchingDataSource(false);
    }
  }, [profile, refreshData]);

  const value = useMemo<DgiContextValue>(
    () => ({
      profile,
      authReady,
      dataLoading,
      activeWorkspace,
      setActiveWorkspace,
      searchFocus,
      navigateWithSearchFocus,
      language,
      setLanguage,
      theme,
      toggleTheme,
      t,
      locDri,
      locDiw,
      locUnit,
      locWilaya,
      dris,
      diws,
      units,
      declarations,
      dbDeclarations,
      dataSourceMeta,
      switchingDataSource,
      switchDataSource,
      syncExternalApi,
      users,
      auditLogs,
      seeding,
      canRegisterFirstAccount,
      unreadMessagesCount,
      refreshMessagesCount,
      notifications,
      dismissNotification,
      refreshData,
      triggerSeed,
      loginWithEmail,
      registerAccount,
      changePassword,
      logout,
      authError,
    }),
    [
      profile,
      authReady,
      dataLoading,
      activeWorkspace,
      searchFocus,
      navigateWithSearchFocus,
      language,
      setLanguage,
      theme,
      toggleTheme,
      t,
      locDri,
      locDiw,
      locUnit,
      locWilaya,
      dris,
      diws,
      units,
      declarations,
      dbDeclarations,
      dataSourceMeta,
      switchingDataSource,
      switchDataSource,
      syncExternalApi,
      users,
      auditLogs,
      seeding,
      canRegisterFirstAccount,
      unreadMessagesCount,
      refreshMessagesCount,
      notifications,
      dismissNotification,
      refreshData,
      triggerSeed,
      loginWithEmail,
      registerAccount,
      changePassword,
      logout,
      authError,
    ],
  );

  return <DgiContext.Provider value={value}>{children}</DgiContext.Provider>;
}

export function useDgi() {
  const ctx = useContext(DgiContext);
  if (!ctx) throw new Error('useDgi must be used within DgiProvider');
  return ctx;
}
