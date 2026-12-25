// Route guards: authentication + admin role (role comes from the server
// profile in Supabase mode; hidden buttons are NEVER the security boundary).

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { LoadingBlock } from './ui';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-ink-950">
        <LoadingBlock label="Restoring session…" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }
  if (user.status === 'suspended') {
    return (
      <div className="grid min-h-screen place-items-center bg-ink-950 px-4">
        <div className="max-w-md rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center">
          <div className="mb-2 text-3xl">⛔</div>
          <h1 className="font-display text-lg font-bold text-white">Account suspended</h1>
          <p className="mt-2 text-sm text-white/60">
            This account has been suspended by an administrator. Contact support if you believe this is a mistake.
          </p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="mb-3 text-4xl">🛡️</div>
        <h1 className="font-display text-xl font-bold text-white">Admins only</h1>
        <p className="mt-2 text-sm text-white/55">
          Your account does not have the administrator role. Roles are assigned server-side — this page cannot be
          reached by changing anything in the browser.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
