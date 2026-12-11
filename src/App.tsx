import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { LoginModal } from './components/LoginModal';
import { PublicPortal } from './components/PublicPortal';
import { ToastProvider } from './components/SharedUI';
import { AdminWorkspace } from './components/admin/AdminWorkspace';
import type { AuthUser, PortalPayload } from './types';
import { apiFetch } from './utils/api';
import { auth } from './utils/firebase';
import { clearCachedAuthUser, resolveFirebaseAuthUser } from './utils/firebaseRouter';
import { OfflineIndicator } from './utils/pwa';

function AppInner() {
  const [portalData, setPortalData] = useState<PortalPayload | null>(null);
  const [portalLoading, setPortalLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState('');
  const [mode, setMode] = useState<'portal' | 'admin'>('portal');
  const [loginOpen, setLoginOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('liendoi_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('liendoi_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const loadPortal = useCallback(async () => {
    try {
      const data = await apiFetch<PortalPayload>('/public/portal');
      setPortalData(data);
    } catch {
      // ignore initial offline error
    } finally {
      setPortalLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        clearCachedAuthUser();
        setAuthUser(null);
        setAuthChecked(true);
        return;
      }
      try {
        const resolved = await resolveFirebaseAuthUser(fbUser);
        if (resolved) {
          setAuthUser(resolved);
          setAuthError('');
          setMode('admin');
        } else {
          setAuthUser(null);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Tài khoản Google chưa được cấp quyền truy cập.';
        setAuthError(msg);
        setAuthUser(null);
        await signOut(auth).catch(() => {});
      } finally {
        setAuthChecked(true);
      }
    });
    return () => unsub();
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    clearCachedAuthUser();
    setAuthUser(null);
    setMode('portal');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-9 h-9 rounded-full border-4 border-red-700 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (authUser && mode === 'admin') {
    return (
      <>
        <OfflineIndicator />
        <AdminWorkspace
          user={authUser}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onBackToPortal={() => {
            void loadPortal();
            setMode('portal');
          }}
          onLogout={handleLogout}
          onPortalRefresh={loadPortal}
        />
      </>
    );
  }

  return (
    <>
      <OfflineIndicator />
      <PublicPortal
        data={portalData}
        loading={portalLoading}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onOpenLogin={() => {
          if (authUser) {
            setMode('admin');
          } else {
            setLoginOpen(true);
          }
        }}
        onRefresh={loadPortal}
      />
      <LoginModal
        open={loginOpen}
        initialError={authError}
        onClose={() => {
          setLoginOpen(false);
          setAuthError('');
        }}
        onAuthenticated={(user) => {
          setAuthUser(user);
          setAuthError('');
          setLoginOpen(false);
          setMode('admin');
          void loadPortal();
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
