'use client';

import { useEffect } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from './useAuth';

export function useAuthCheck() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoggedIn } = useAuth();

  useEffect(() => {
    if (!isLoggedIn) {
      signIn('subrite', {
        callbackUrl: `/auth-check?${searchParams.toString()}`,
      });
    } else {
      router.replace(searchParams.get('reference') ?? '/');
    }
  }, [isLoggedIn, searchParams, router]);
}
