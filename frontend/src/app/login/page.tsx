'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  authApi,
  workflowsApi,
  getStoredUser,
  setStoredUser,
  isUserOnboarded,
  setUserOnboarded,
} from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const existing = getStoredUser();
    if (existing) {
      setStoredUser(existing);
      if (isUserOnboarded(existing.id)) {
        router.replace('/dashboard');
      } else {
        router.replace('/onboarding');
      }
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await authApi.login({ email, password });
      setStoredUser(res.user);

      let onboarded = isUserOnboarded(res.user.id);
      if (!onboarded) {
        // Returning user on a new browser/session: check if they already have workflows
        const existingWorkflows = await workflowsApi.list().catch(() => []);
        if (Array.isArray(existingWorkflows) && existingWorkflows.length > 0) {
          setUserOnboarded(res.user.id);
          onboarded = true;
        }
      } else {
        setUserOnboarded(res.user.id);
      }

      if (!onboarded) {
        router.replace('/onboarding');
      } else {
        const redirectParam =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('redirect')
            : null;
        const safeRedirect =
          redirectParam && redirectParam.startsWith('/') ? redirectParam : '/dashboard';
        router.replace(safeRedirect);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = () => {
    window.location.href = `${authApi.getGoogleAuthUrl()}?redirect=true`;
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-10 h-10 rounded-xl bg-sidebar-bg flex items-center justify-center text-brand-lime font-bold text-xl mb-3 shadow-sm">
            FF
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Sign in to FlowForage
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Build, test, and monitor your automated workflows.
          </p>
        </div>

        {/* Card Form */}
        <div className="bg-surface-card rounded-2xl p-8 border border-border-subtle shadow-sm">
          {error && (
            <div className="mb-6 p-3 rounded-lg bg-status-error-bg text-status-error text-xs font-medium border border-status-error/20 flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">error</span>
              <span>{error}</span>
            </div>
          )}

          {/* Google Sign In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="w-full h-10 rounded-lg bg-surface-subtle/70 hover:bg-surface-subtle border border-border-subtle flex items-center justify-center gap-3 text-sm font-semibold text-text-primary transition-colors mb-6 shadow-xs"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="relative flex items-center justify-center mb-6">
            <div className="w-full border-t border-border-subtle"></div>
            <span className="bg-surface-card px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted absolute">
              Or email
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-text-primary mb-1.5">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="developer@example.com"
                className="w-full h-10 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary focus:ring-1 focus:ring-brand-lime-soft transition-all"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-text-primary">
                  Password
                </label>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary focus:ring-1 focus:ring-brand-lime-soft transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 mt-2 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-sm transition-colors flex items-center justify-center shadow-xs disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-text-secondary mt-6">
          Don’t have an account?{' '}
          <Link
            href="/signup"
            className="font-semibold text-text-primary hover:underline"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
