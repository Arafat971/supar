// NFT AI AGENT — application root: providers + routing.

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { AppProvider } from './lib/store';
import { ConfirmProvider, ToastProvider } from './components/ui';
import { RequireAdmin, RequireAuth } from './components/guards';
import { Shell } from './components/Shell';
import { LangProvider } from './i18n';
import AuthPage from './pages/Auth';
import ResetPasswordPage from './pages/ResetPassword';
import { PrivacyPolicy, TermsOfService } from './pages/Legal';
import Dashboard from './pages/Dashboard';
import Assistant from './pages/Assistant';
import Creator from './pages/Creator';
import Research from './pages/Research';
import MarketAnalyzer from './pages/MarketAnalyzer';
import Collections from './pages/Collections';
import Watchlist from './pages/Watchlist';
import Reports from './pages/Reports';
import Agents from './pages/Agents';
import Settings from './pages/Settings';
import Admin from './pages/Admin';

function Landing() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? '/' : '/auth'} replace />;
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <Shell>{children}</Shell>
    </RequireAuth>
  );
}

export default function App() {
  return (
    <LangProvider>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <AppProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/landing" element={<Landing />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/privacy" element={<PrivacyPolicy />} />
                  <Route path="/terms" element={<TermsOfService />} />

                  <Route path="/" element={<Page><Dashboard /></Page>} />
                  <Route path="/assistant" element={<Page><Assistant /></Page>} />
                  <Route path="/creator" element={<Page><Creator /></Page>} />
                  <Route path="/research" element={<Page><Research /></Page>} />
                  <Route path="/market" element={<Page><MarketAnalyzer /></Page>} />
                  <Route path="/collections" element={<Page><Collections /></Page>} />
                  <Route path="/watchlist" element={<Page><Watchlist /></Page>} />
                  <Route path="/reports" element={<Page><Reports /></Page>} />
                  <Route path="/agents" element={<Page><Agents /></Page>} />
                  <Route path="/settings" element={<Page><Settings /></Page>} />
                  <Route
                    path="/admin/*"
                    element={
                      <Page>
                        <RequireAdmin>
                          <Admin />
                        </RequireAdmin>
                      </Page>
                    }
                  />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </BrowserRouter>
            </AppProvider>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </LangProvider>
  );
}
