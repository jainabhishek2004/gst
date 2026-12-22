import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [manager, setManager] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnread = useCallback(async (activeUser) => {
    if (!activeUser || activeUser.registrationPending || !activeUser.companyId) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await api('/api/dashboard/notifications');
      setUnreadCount(data.unread || 0);
    } catch {
      // Ignore silent background polling errors
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api('/api/auth/me');
      setUser(data.user);
      setCompany(data.company || null);
      setManager(data.manager || null);
      await refreshUnread(data.user);
      return data.user;
    } catch {
      setUser(null);
      setCompany(null);
      setManager(null);
      setUnreadCount(0);
      return null;
    } finally {
      setLoading(false);
    }
  }, [refreshUnread]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setCompany(null);
      setManager(null);
      setUnreadCount(0);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        manager,
        loading,
        unreadCount,
        setUser,
        setCompany,
        setUnreadCount,
        refresh,
        refreshUnread,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
