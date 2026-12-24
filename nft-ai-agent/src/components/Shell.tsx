// Application shell: sidebar (desktop), drawer + bottom nav (mobile),
// topbar with quick search, status chips, language toggle and user menu.
// Fully localised (EN/AR) with RTL-aware layout.

import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from './icons';
import { Badge, Button, Modal, cx } from './ui';
import { useAuth } from '../lib/auth';
import { useApp } from '../lib/store';
import { supabaseConfigured } from '../lib/supabase';
import { CHAT_CATEGORIES } from '../lib/types';
import { useLang } from '../i18n';

export interface NavItem {
  key: string;
  path: string;
  label: string;
  icon: IconName;
  adminOnly?: boolean;
  group: 'main' | 'workspace' | 'system';
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', path: '/', label: 'Dashboard', icon: 'dashboard', group: 'main' },
  { key: 'assistant', path: '/assistant', label: 'AI Assistant', icon: 'chat', group: 'main' },
  { key: 'creator', path: '/creator', label: 'NFT Creator', icon: 'spark', group: 'main' },
  { key: 'research', path: '/research', label: 'NFT Research', icon: 'search', group: 'main' },
  { key: 'market', path: '/market', label: 'Market Analyzer', icon: 'chart', group: 'main' },
  { key: 'collections', path: '/collections', label: 'Collection Manager', icon: 'layers', group: 'workspace' },
  { key: 'watchlist', path: '/watchlist', label: 'Watchlist', icon: 'star', group: 'workspace' },
  { key: 'reports', path: '/reports', label: 'Reports', icon: 'doc', group: 'workspace' },
  { key: 'agents', path: '/agents', label: 'Agent Center', icon: 'bot', group: 'system' },
  { key: 'settings', path: '/settings', label: 'Settings', icon: 'gear', group: 'system' },
  { key: 'admin', path: '/admin', label: 'Admin', icon: 'shield', adminOnly: true, group: 'system' },
];

function usePageTitle(): string {
  const { pathname } = useLocation();
  const item = NAV_ITEMS.find((n) => (n.path === '/' ? pathname === '/' : pathname.startsWith(n.path)));
  return item?.label ?? 'NFT AI AGENT';
}

/* ------------------------------ quick search ------------------------------ */

function QuickSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useApp();
  const { t } = useLang();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  useEffect(() => {
    if (open) setQ('');
  }, [open]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const items: { group: string; label: string; sub: string; go: () => void }[] = [];
    NAV_ITEMS.filter((n) => !n.adminOnly).forEach((n) =>
      items.push({ group: 'Pages', label: n.label, sub: n.path, go: () => nav(n.path) }),
    );
    if (term.length >= 1) {
      data.collections
        .filter((c) => c.name.toLowerCase().includes(term))
        .slice(0, 5)
        .forEach((c) => items.push({ group: 'Collections', label: c.name, sub: c.theme || 'collection', go: () => nav('/collections') }));
      data.artworks
        .filter((a) => a.title.toLowerCase().includes(term))
        .slice(0, 5)
        .forEach((a) => items.push({ group: 'Artworks', label: a.title, sub: 'artwork', go: () => nav('/creator') }));
      data.projects
        .filter((p) => p.name.toLowerCase().includes(term))
        .slice(0, 5)
        .forEach((p) => items.push({ group: 'Projects', label: p.name, sub: p.status, go: () => nav('/dashboard') }));
      data.reports
        .filter((r) => r.title.toLowerCase().includes(term))
        .slice(0, 5)
        .forEach((r) => items.push({ group: 'Reports', label: r.title, sub: 'research report', go: () => nav('/reports') }));
      data.watchlist
        .filter((w) => w.name.toLowerCase().includes(term) || w.notes.toLowerCase().includes(term))
        .slice(0, 5)
        .forEach((w) => items.push({ group: 'Watchlist', label: w.name, sub: w.category, go: () => nav('/watchlist') }));
    }
    return items.slice(0, 14);
  }, [q, data, nav]);

  return (
    <Modal open={open} onClose={onClose} title={t('Quick search')} width="max-w-xl">
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('Search pages, projects, collections, artworks, reports…')}
        className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-electric/60 focus:outline-none"
        aria-label={t('Quick search')}
      />
      <div className="mt-3 max-h-[50vh] space-y-1.5 overflow-y-auto">
        {results.length === 0 && (
          <p className="py-6 text-center text-[13px] text-white/40">
            {q ? `${t('No matches for')} “${q}”.` : `${t('No matches')}.`}
          </p>
        )}
        {results.map((r, i) => (
          <button
            key={`${r.group}-${r.label}-${i}`}
            onClick={() => {
              r.go();
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
          >
            <span className="w-24 shrink-0 text-[10px] font-bold uppercase tracking-wider text-white/35">{t(r.group)}</span>
            <span className="flex-1 truncate text-sm font-medium text-white">{r.label}</span>
            <span className="text-[11px] text-white/40">{r.sub}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-white/35">
        {t('Tip: press')} <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">/</kbd> {t('anywhere to open search.')}
      </div>
    </Modal>
  );
}

/* --------------------------------- shell --------------------------------- */

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const { data, mode, warnings } = useApp();
  const { t, lang, setLang } = useLang();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  const nav = useNavigate();
  const title = usePageTitle();
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setDrawer(false);
    setMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const visibleNav = NAV_ITEMS.filter((n) => {
    if (n.adminOnly && !isAdmin) return false;
    const vis = data.platform.navVisibility[n.key];
    return vis !== false;
  });

  const navGroups: { key: NavItem['group']; label: string }[] = [
    { key: 'main', label: 'Explore' },
    { key: 'workspace', label: 'Workspace' },
    { key: 'system', label: 'System' },
  ];

  const navList = (mobile = false) => (
    <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label="Main navigation">
      {navGroups.map((g) => {
        const items = visibleNav.filter((n) => n.group === g.key);
        if (!items.length) return null;
        return (
          <div key={g.key}>
            <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white/30">{t(g.label)}</div>
            <div className="space-y-0.5">
              {items.map((n) => (
                <NavLink
                  key={n.key}
                  to={n.path}
                  end={n.path === '/'}
                  className={({ isActive }) =>
                    cx(
                      'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all duration-150',
                      isActive
                        ? 'bg-gradient-to-r from-neon-purple/25 to-electric/10 text-white shadow-[inset_0_0_0_1px_rgba(139,92,246,0.35)]'
                        : 'text-white/55 hover:bg-white/[0.06] hover:text-white',
                    )
                  }
                >
                  <Icon name={n.icon} size={17} className="shrink-0" />
                  <span className="flex-1">{t(n.label)}</span>
                  {n.key === 'agents' && data.tasks.filter((task) => task.status === 'running').length > 0 && (
                    <span className="h-2 w-2 animate-blink rounded-full bg-electric" title="Task running" />
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );

  const sidebarInner = (mobile = false) => (
    <>
      <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-neon-purple via-neon-blue to-electric-deep shadow-[0_6px_20px_-6px_rgba(139,92,246,0.7)]">
          <Icon name="spark" size={20} className="text-white" />
        </div>
        <div className="min-w-0">
          <div className="truncate font-display text-[15px] font-bold leading-tight text-white">
            {data.platform.siteName || 'NFT AI AGENT'}
          </div>
          <div className="truncate text-[10px] font-semibold uppercase tracking-widest text-electric/80">{t('AI Workspace')}</div>
        </div>
        {mobile && (
          <button
            onClick={() => setDrawer(false)}
            aria-label={t('Close menu')}
            className="ms-auto grid h-8 w-8 place-items-center rounded-lg text-white/50 hover:bg-white/10"
          >
            <Icon name="close" size={17} />
          </button>
        )}
      </div>
      {navList(mobile)}
      <div className="space-y-2 border-t border-white/[0.07] px-4 py-3.5">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={mode === 'supabase' ? 'live' : 'demo'}>{mode === 'supabase' ? 'Supabase' : t('Local demo')}</Badge>
          <Badge tone="muted">{t('No transactions')}</Badge>
        </div>
        <p className="text-[10.5px] leading-snug text-white/35">{t('Demo figures are labelled synthetic. No wallets, keys or trades.')}</p>
      </div>
    </>
  );

  const langToggle = (
    <button
      onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
      aria-label={t('Language')}
      title={t('Language')}
      className="grid h-9 min-w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] px-2 text-[12px] font-black text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white"
    >
      {lang === 'en' ? 'ع' : 'EN'}
    </button>
  );

  return (
    <div className="min-h-screen bg-ink-950 text-white">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/[0.07] bg-ink-900/95 backdrop-blur rtl:left-auto rtl:right-0 rtl:border-l rtl:border-r-0 lg:flex">
        {sidebarInner()}
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawer(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 flex w-[82vw] max-w-xs flex-col border-r border-white/10 bg-ink-900 animate-slideIn rtl:left-auto rtl:right-0 rtl:border-l rtl:border-r-0">
            {sidebarInner(true)}
          </div>
        </div>
      )}

      <div className="lg:ps-64">
        {/* Topbar */}
        <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-ink-950/85 backdrop-blur-lg">
          <div className="flex h-14 items-center gap-3 px-3 sm:px-5">
            <button
              onClick={() => setDrawer(true)}
              aria-label={t('Open menu')}
              className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-white/70 hover:bg-white/10 lg:hidden"
            >
              <Icon name="menu" size={18} />
            </button>
            <h1 className="hidden truncate font-display text-[15px] font-bold text-white sm:block">{t(title)}</h1>
            <button
              onClick={() => setSearch(true)}
              className="ms-auto flex h-9 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-[13px] text-white/40 transition-colors hover:border-white/20 hover:text-white/70 sm:max-w-xs"
            >
              <Icon name="search" size={15} />
              <span className="hidden sm:inline">{t('Search…')}</span>
              <kbd className="ms-auto hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] sm:inline">/</kbd>
            </button>
            <div className="hidden items-center gap-2 md:flex">
              <Badge tone="demo">{t('◆ Demo data')}</Badge>
              {!supabaseConfigured && <Badge tone="warn">{t('Backend off')}</Badge>}
            </div>
            {langToggle}
            <div className="relative">
              <button
                onClick={() => setMenu((v) => !v)}
                aria-label={t('User menu')}
                aria-expanded={menu}
                className="flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2 hover:bg-white/[0.08]"
              >
                <span className="grid h-6 w-6 place-items-center rounded-lg bg-gradient-to-br from-neon-purple to-electric-deep text-[11px] font-black text-white">
                  {(user?.displayName || '?').slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[110px] truncate text-[13px] font-semibold text-white/80 sm:block">
                  {user?.displayName}
                </span>
                {user?.role === 'admin' && <Badge tone="info">{t('Admin')}</Badge>}
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} aria-hidden />
                  <div className="absolute right-0 top-11 z-20 w-60 overflow-hidden rounded-xl border border-white/10 bg-ink-800 shadow-2xl animate-fadeUp rtl:left-0 rtl:right-auto">
                    <div className="border-b border-white/10 px-4 py-3">
                      <div className="truncate text-sm font-bold text-white">{user?.displayName}</div>
                      <div className="truncate text-[11.5px] text-white/45">{user?.email}</div>
                    </div>
                    <button
                      onClick={() => {
                        nav('/settings');
                        setMenu(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[13px] text-white/70 hover:bg-white/[0.06] hover:text-white"
                    >
                      <Icon name="user" size={15} /> {t('Profile & settings')}
                    </button>
                    <button
                      onClick={() => {
                        nav('/reports');
                        setMenu(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[13px] text-white/70 hover:bg-white/[0.06] hover:text-white"
                    >
                      <Icon name="doc" size={15} /> {t('My reports')}
                    </button>
                    <button
                      onClick={async () => {
                        await signOut();
                        nav('/auth');
                      }}
                      className="flex w-full items-center gap-2.5 border-t border-white/10 px-4 py-2.5 text-[13px] text-red-300 hover:bg-red-500/10"
                    >
                      <Icon name="logout" size={15} /> {t('Sign out')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          {data.platform.announcement && (
            <div className="border-t border-white/[0.05] bg-gradient-to-r from-neon-purple/15 via-transparent to-electric/10 px-4 py-1.5 text-center text-[11.5px] font-medium text-white/65">
              {data.platform.announcement}
            </div>
          )}
          {warnings.length > 0 && (
            <div className="border-t border-orange-400/20 bg-orange-400/10 px-4 py-2 text-[11.5px] text-orange-200">
              {t('⚠ Supabase sync warning:')} {warnings[0]}
              {warnings.length > 1 && ` (+${warnings.length - 1} more)`}
            </div>
          )}
        </header>

        {/* Content */}
        <main className="min-h-[calc(100vh-3.5rem)] pb-24 lg:pb-8">
          <div key={location.pathname} className="mx-auto max-w-[1400px] px-3 py-5 animate-fadeUp sm:px-5 sm:py-6">
            {children}
          </div>
        </main>

        {/* Footer */}
        <footer className="hidden border-t border-white/[0.07] px-6 py-5 text-center text-[11.5px] text-white/35 lg:block">
          {data.platform.footerText}
        </footer>
      </div>

      {/* Mobile bottom nav */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
        aria-label="Bottom navigation"
      >
        {[
          { path: '/', label: 'Home', icon: 'dashboard' as IconName },
          { path: '/assistant', label: 'AI Chat', icon: 'chat' as IconName },
          { path: '/creator', label: 'Create', icon: 'spark' as IconName },
          { path: '/market', label: 'Market', icon: 'chart' as IconName },
        ].map((b) => (
          <NavLink
            key={b.path}
            to={b.path}
            end={b.path === '/'}
            className={({ isActive }) =>
              cx(
                'flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold transition-colors',
                isActive ? 'text-electric' : 'text-white/45',
              )
            }
          >
            <Icon name={b.icon} size={19} />
            {t(b.label)}
          </NavLink>
        ))}
        <button
          onClick={() => setDrawer(true)}
          className="flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold text-white/45"
          aria-label={t('More')}
        >
          <Icon name="menu" size={19} />
          {t('More')}
        </button>
      </nav>

      <QuickSearch open={search} onClose={() => setSearch(false)} />

      {/* FAB for quick actions on mobile */}
      <button
        onClick={() => nav('/assistant')}
        aria-label={t('New AI chat')}
        className="fixed bottom-20 right-4 z-40 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-neon-purple to-electric-deep p-3.5 text-white shadow-[0_10px_30px_-8px_rgba(139,92,246,0.7)] transition-transform hover:scale-105 rtl:left-4 rtl:right-auto lg:hidden"
      >
        <Icon name="chat" size={22} />
      </button>

      <span className="sr-only">{CHAT_CATEGORIES.length} assistant categories available</span>
    </div>
  );
}
