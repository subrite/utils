import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from './useAuth';
import { useEffect } from 'react';
import { signOut } from 'next-auth/react';

export function useSignOut(callbackUrl: string = '/') {
  const { isLoggedIn } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (isLoggedIn) {
      signOut({ callbackUrl })
        .catch((err) => {
          console.error('Sign out error', err);
        })
        .then(() => {
          console.log('Sign out success');
        });
    } else {
      router.push(callbackUrl);
      return;
    }
  }, [isLoggedIn, router, callbackUrl]);
}
