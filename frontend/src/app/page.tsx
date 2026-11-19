'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedUser = localStorage.getItem('flowforage_user');
      const onboarded = localStorage.getItem('flowforage_onboarded');

      if (!storedUser) {
        // Not logged in -> go to login
        router.replace('/login');
      } else if (!onboarded) {
        // Logged in but not onboarded -> go to onboarding
        router.replace('/onboarding');
      } else {
        // Authenticated and onboarded -> go to dashboard
        router.replace('/dashboard');
      }
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-brand-lime border-t-transparent animate-spin"></div>
        <span className="font-mono text-xs text-text-secondary">
          Initializing FlowForage...
        </span>
      </div>
    </div>
  );
}
