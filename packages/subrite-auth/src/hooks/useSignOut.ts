import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from './useAuth';
import { useEffect } from 'react';
import { signOut } from 'next-auth/react';
import { logger } from '../lib/logger';

export function useSignOut(callbackUrl: string = '/') {
  const { isLoggedIn } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (isLoggedIn) {
      signOut({ callbackUrl })
        .catch((err) => {
          logger.error('Sign out error', err);
        })
        .then(() => {
          logger.debug('Sign out success');
        });
    } else {
      router.push(callbackUrl);
      return;
    }
  }, [isLoggedIn, router, callbackUrl]);
}
