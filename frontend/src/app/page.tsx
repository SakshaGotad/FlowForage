'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  getStoredUser,
  setStoredUser,
  isUserOnboarded,
  setUserOnboarded,
} from '@/lib/api';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    const user = getStoredUser();

    if (!user) {
      // Not logged in -> go to login
      router.replace('/login');
    } else {
      // Sync session cookie
      setStoredUser(user);
      if (!isUserOnboarded(user.id)) {
        // Logged in but not onboarded -> go to onboarding
        router.replace('/onboarding');
      } else {
        // Sync onboarding cookie and go to dashboard
        setUserOnboarded(user.id);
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
