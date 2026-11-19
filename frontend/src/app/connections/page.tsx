'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function ConnectionsRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const params = searchParams.toString();
    router.replace(`/integrations${params ? `?${params}` : ''}`);
  }, [router, searchParams]);

  return (
    <div className="min-h-screen bg-surface-canvas flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-brand-lime border-t-transparent animate-spin"></div>
        <p className="text-xs font-mono text-text-secondary">Redirecting to integrations...</p>
      </div>
    </div>
  );
}

export default function ConnectionsRedirectPage() {
  return (
    <Suspense fallback={null}>
      <ConnectionsRedirectInner />
    </Suspense>
  );
}
