import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';

// Holds the logged-in session:
// { user, organization, organizations, role, permissions, employee }
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | authenticated | guest | suspended
  const [suspendedMessage, setSuspendedMessage] = useState('');

  const loadedAt = useRef(0);
  const signIn = useCallback((s) => {
    loadedAt.current = Date.now();
    setSession(s);
    setStatus('authenticated');
    return s;
  }, []);

  // Coming back to the tab after a while: fetch the company's details again, so a plan
  // change, new feature or new permission reaches people without logging out
  useEffect(() => {
    if (status !== 'authenticated') return undefined;
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - loadedAt.current < 5 * 60 * 1000) return;
      loadedAt.current = Date.now();
      api('/api/auth/me').then(signIn).catch(() => {});
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [status, signIn]);

  useEffect(() => {
    let active = true;
    // The super admin area (/admin) has its own log-in   don't ask about a company session there
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      setStatus('guest');
      return () => {
        active = false;
      };
    }
    api('/api/auth/me')
      .then((s) => active && signIn(s))
      .catch((err) => active && setStatus(err.status === 423 ? 'suspended' : 'guest'));
    // Any request can find out the company has been suspended by Workard
    const onSuspended = (e) => {
      setSuspendedMessage(e.detail || '');
      setStatus('suspended');
    };
    window.addEventListener('workard:suspended', onSuspended);
    return () => {
      active = false;
      window.removeEventListener('workard:suspended', onSuspended);
    };
  }, [signIn]);

  const value = useMemo(() => {
    const permissions = session?.permissions || {};
    return {
      ...session,
      status,
      suspendedMessage,
      isAuthenticated: status === 'authenticated',
      // A Workard support visit (read-only)   see AppLayout's banner
      isSupportVisit: Boolean(session?.support),

      // can('employees.view') → scope string ("team", "all"...) or undefined
      can: (key) => permissions[key],
      canAny: (...keys) => keys.some((k) => permissions[k]),

      // Step 1 of login/sign up returns { challengeToken, email }   the code is then entered in OtpStep
      startLogin: (credentials) => api('/api/auth/login', { method: 'POST', body: credentials }),
      startRegister: (details) => api('/api/auth/register', { method: 'POST', body: details }),

      // Step 2: the emailed code
      // Returns { requiresOrganization, organizations, selectToken } instead of logging in
      // when the person works for more than one company → they pick one (selectOrganization)
      verifyOtp: async (challengeToken, code) => {
        const result = await api('/api/auth/verify-otp', { method: 'POST', body: { challengeToken, code } });
        return result.requiresOrganization ? result : signIn(result);
      },

      // Step 3 of login (more than one company): open the chosen company
      selectOrganization: async (selectToken, organizationId) =>
        signIn(await api('/api/auth/select-organization', { method: 'POST', body: { selectToken, organizationId } })),

      acceptInvite: async (token, body) =>
        signIn(await api(`/api/invites/${token}/accept`, { method: 'POST', body })),

      switchOrganization: async (organizationId) =>
        signIn(await api('/api/auth/switch-organization', { method: 'POST', body: { organizationId } })),

      reloadSession: async () => signIn(await api('/api/auth/me')),

      logout: async () => {
        try {
          await api('/api/auth/logout', { method: 'POST' });
        } finally {
          setSession(null);
          setStatus('guest');
        }
      },
    };
  }, [session, status, signIn]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
