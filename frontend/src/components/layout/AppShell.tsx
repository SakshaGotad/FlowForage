'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  clearStoredUser,
  getStoredUser,
  setStoredUser,
  authApi,
  StoredUser,
} from '@/lib/api';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const stored = getStoredUser();
    if (!stored) {
      clearStoredUser();
      router.replace(`/login?redirect=${encodeURIComponent(pathname || '/dashboard')}`);
      return;
    }

    // Ensure session cookie is synced if localStorage had user
    setStoredUser(stored);
    setUser(stored);
    setAuthChecked(true);

    // Verify user still exists on backend
    authApi
      .me()
      .then((res) => {
        if (res?.user?.id) {
          setStoredUser(res.user);
          setUser(res.user);
        }
      })
      .catch(() => {
        clearStoredUser();
        router.replace('/login');
      });
  }, [pathname, router]);

  const handleLogout = () => {
    clearStoredUser();
    router.replace('/login');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-surface-canvas flex flex-col items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-brand-lime border-t-transparent animate-spin"></div>
          <span className="font-mono text-xs text-text-secondary">
            Verifying session...
          </span>
        </div>
      </div>
    );
  }

  const isNavActive = (path: string) => {
    if (path === '/dashboard' && (pathname === '/' || pathname === '/dashboard')) {
      return true;
    }
    return pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-surface-canvas text-text-primary flex">
      {/* =====================================================================
          Aubergine Sidebar (Fixed Left)
      ====================================================================== */}
      <aside className="fixed left-0 top-0 h-screen w-64 bg-sidebar-bg z-50 flex flex-col justify-between border-r border-[#3A3542]">
        <div className="flex flex-col">
          {/* Logo & Brand */}
          <div className="h-16 px-5 flex items-center gap-3 border-b border-[#3A3542]">
            <div className="w-8 h-8 rounded-lg bg-brand-lime flex items-center justify-center text-sidebar-bg font-bold text-lg">
              FF
            </div>
            <span className="font-semibold text-lg text-sidebar-text tracking-tight">
              FlowForage
            </span>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 py-4 flex flex-col gap-4">
            {/* Group: Workspace */}
            <div className="flex flex-col gap-1">
              <div className="px-3 py-1 text-[11px] font-semibold text-sidebar-text-muted uppercase tracking-wider">
                Workspace
              </div>
              <Link
                href="/dashboard"
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  isNavActive('/dashboard')
                    ? 'bg-brand-lime text-primary font-semibold'
                    : 'text-sidebar-text-muted hover:bg-sidebar-surface-active hover:text-sidebar-text'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  dashboard
                </span>
                <span>Dashboard</span>
              </Link>

              <Link
                href="/workflows"
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  isNavActive('/workflows')
                    ? 'bg-brand-lime text-primary font-semibold'
                    : 'text-sidebar-text-muted hover:bg-sidebar-surface-active hover:text-sidebar-text'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  account_tree
                </span>
                <span>My Workflows</span>
              </Link>

              <Link
                href="/integrations"
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  isNavActive('/integrations')
                    ? 'bg-brand-lime text-primary font-semibold'
                    : 'text-sidebar-text-muted hover:bg-sidebar-surface-active hover:text-sidebar-text'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  grid_view
                </span>
                <span>Integrations</span>
              </Link>
            </div>

            {/* Group: Monitor */}
            <div className="flex flex-col gap-1">
              <div className="px-3 py-1 text-[11px] font-semibold text-sidebar-text-muted uppercase tracking-wider">
                Monitor
              </div>
              <Link
                href="/executions"
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  isNavActive('/executions')
                    ? 'bg-brand-lime text-primary font-semibold'
                    : 'text-sidebar-text-muted hover:bg-sidebar-surface-active hover:text-sidebar-text'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  pulse_alert
                </span>
                <span>Execution History</span>
              </Link>
            </div>
          </nav>
        </div>

        {/* Bottom Workspace & Profile Switcher */}
        <div className="p-3 border-t border-[#3A3542] flex flex-col gap-2">
          <div className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#322E3A] text-sidebar-text text-xs font-medium">
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="material-symbols-outlined text-brand-lime text-[18px]">
                corporate_fare
              </span>
              <span className="truncate">Production Workspace</span>
            </div>
          </div>

          <div className="flex items-center justify-between px-3 py-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-sidebar-surface-active border border-[#4E4758] flex items-center justify-center text-xs font-semibold text-sidebar-text">
                {user?.name ? user.name.slice(0, 2).toUpperCase() : 'JD'}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-medium text-sidebar-text leading-tight truncate">
                  {user?.name || 'Developer'}
                </span>
                <span className="text-[10px] text-sidebar-text-muted truncate font-mono">
                  {user?.email || 'dev@flowforage.local'}
                </span>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="text-sidebar-text-muted hover:text-sidebar-text p-1 transition-colors"
              title="Logout"
            >
              <span className="material-symbols-outlined text-[18px]">
                logout
              </span>
            </button>
          </div>
        </div>
      </aside>

      {/* =====================================================================
          Main Content Container & Fixed Top Header
      ====================================================================== */}
      <div className="pl-64 flex flex-col flex-1 min-h-screen">
        <header className="fixed top-0 left-64 right-0 h-16 bg-surface-canvas border-b border-border-subtle z-40 px-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3 text-text-muted text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search workflows, integrations..."
                className="w-80 h-9 pl-9 pr-12 rounded-lg bg-surface-card border border-border-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary focus:ring-1 focus:ring-brand-lime-soft transition-all"
              />
              <kbd className="absolute right-2.5 px-1.5 py-0.5 rounded bg-surface-subtle text-[11px] font-mono text-text-secondary border border-border-subtle">
                ⌘K
              </kbd>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="relative p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors">
              <span className="material-symbols-outlined text-[20px]">
                notifications
              </span>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-lime"></span>
            </button>

            <div className="h-4 w-px bg-border-subtle"></div>

            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-sidebar-bg text-brand-lime flex items-center justify-center text-xs font-semibold">
                FF
              </div>
              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-semibold text-text-primary leading-tight">
                  {user?.name || 'Developer Account'}
                </span>
                <span className="text-[11px] text-text-secondary">
                  FlowForage Engine
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="w-full pt-16 px-8 py-8 flex-1">{children}</main>
      </div>
    </div>
  );
}
