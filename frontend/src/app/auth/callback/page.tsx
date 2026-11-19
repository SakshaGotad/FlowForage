'use client';

import React, { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { setStoredUser } from '@/lib/api';

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const userId = searchParams.get('userId');
    const email = searchParams.get('email');
    const name = searchParams.get('name');

    if (userId) {
      setStoredUser({
        id: userId,
        email: email || '',
        name: name || '',
        authProvider: 'google',
      });
      const onboarded = localStorage.getItem('flowforage_onboarded');
      if (!onboarded) {
        router.push('/onboarding');
      } else {
        router.push('/dashboard');
      }
    } else {
      router.push('/login');
    }
  }, [searchParams, router]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-brand-lime border-t-transparent animate-spin"></div>
      <p className="text-sm font-medium text-text-secondary">
        Completing authentication...
      </p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col items-center justify-center">
      <Suspense
        fallback={
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-brand-lime border-t-transparent animate-spin"></div>
            <p className="text-sm font-medium text-text-secondary">
              Loading...
            </p>
          </div>
        }
      >
        <CallbackHandler />
      </Suspense>
    </div>
  );
}
