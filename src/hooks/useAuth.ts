import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { clearLocalBucketData } from '../lib/localBucketDb';
import { supabase } from '../lib/supabase';
import { mapAuthError } from '../utils/authErrors';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(supabase));

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Supabase Auth belum dikonfigurasi.');
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(mapAuthError(error.message));
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      if (supabase) {
        const { error } = await supabase.auth.signOut();
        if (error) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        }
      }
    } catch {
      if (supabase) {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      }
    } finally {
      setSession(null);
      await clearLocalBucketData().catch(() => undefined);
    }
  }, []);

  return {
    session,
    user: session?.user ?? null,
    isLoading,
    signIn,
    signOut,
  };
}
