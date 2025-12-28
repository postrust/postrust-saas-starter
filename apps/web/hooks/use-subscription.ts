'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { subscribe, closeConnection } from '@/lib/graphql';

interface UseSubscriptionOptions<T> {
  query: string;
  variables?: Record<string, unknown>;
  token?: string;
  enabled?: boolean;
  onData?: (data: T) => void;
}

interface UseSubscriptionResult<T> {
  data: T | null;
  error: Error | null;
  isConnected: boolean;
}

/**
 * React hook for GraphQL subscriptions
 *
 * @example
 * ```tsx
 * const { data, error, isConnected } = useSubscription({
 *   query: SUBSCRIPTIONS.teams,
 *   token: session?.accessToken,
 *   enabled: !!session,
 * });
 * ```
 */
export function useSubscription<T = unknown>(
  options: UseSubscriptionOptions<T>
): UseSubscriptionResult<T> {
  const { query, variables, token, enabled = true, onData } = options;

  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const unsubscribeRef = useRef<(() => void) | null>(null);

  const handleData = useCallback(
    (newData: T) => {
      setData(newData);
      setError(null);
      setIsConnected(true);
      onData?.(newData);
    },
    [onData]
  );

  const handleError = useCallback((err: Error) => {
    setError(err);
    setIsConnected(false);
    console.error('[useSubscription] Error:', err);
  }, []);

  const handleComplete = useCallback(() => {
    setIsConnected(false);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    // Subscribe
    unsubscribeRef.current = subscribe<T>({
      query,
      variables,
      token,
      onData: handleData,
      onError: handleError,
      onComplete: handleComplete,
    });

    setIsConnected(true);

    // Cleanup on unmount
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [query, variables, token, enabled, handleData, handleError, handleComplete]);

  return { data, error, isConnected };
}

/**
 * Hook to manage multiple subscriptions
 */
export function useSubscriptions<T extends Record<string, unknown>>(
  subscriptions: { [K in keyof T]: { query: string; variables?: Record<string, unknown> } },
  options: { token?: string; enabled?: boolean } = {}
): { data: Partial<T>; errors: Partial<Record<keyof T, Error>>; isConnected: boolean } {
  const { token, enabled = true } = options;

  const [data, setData] = useState<Partial<T>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof T, Error>>>({});
  const [isConnected, setIsConnected] = useState(false);

  const unsubscribesRef = useRef<Map<keyof T, () => void>>(new Map());

  useEffect(() => {
    if (!enabled) {
      return;
    }

    // Subscribe to all
    for (const [key, sub] of Object.entries(subscriptions) as [keyof T, { query: string; variables?: Record<string, unknown> }][]) {
      const unsubscribe = subscribe({
        query: sub.query,
        variables: sub.variables,
        token,
        onData: (newData) => {
          setData((prev) => ({ ...prev, [key]: newData }));
          setErrors((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
          });
        },
        onError: (error) => {
          setErrors((prev) => ({ ...prev, [key]: error }));
        },
      });

      unsubscribesRef.current.set(key, unsubscribe);
    }

    setIsConnected(true);

    // Cleanup
    return () => {
      for (const unsubscribe of unsubscribesRef.current.values()) {
        unsubscribe();
      }
      unsubscribesRef.current.clear();
      setIsConnected(false);
    };
  }, [subscriptions, token, enabled]);

  return { data, errors, isConnected };
}

/**
 * Cleanup hook - call when user logs out
 */
export function useCleanupSubscriptions() {
  return useCallback(() => {
    closeConnection();
  }, []);
}
