import { useAuth as useClerkAuth, useClerk } from "@clerk/expo";
import { useCallback, useEffect, useMemo, useState } from "react";

import * as Api from "@/lib/_core/api";

export type AppUser = {
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  lastSignedIn: Date;
};

type UseAuthOptions = { autoFetch?: boolean };

export function useAuth(options?: UseAuthOptions) {
  const { autoFetch = true } = options ?? {};
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const { signOut } = useClerk();
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchUser = useCallback(async () => {
    if (!isLoaded) {
      setLoading(true);
      return;
    }
    if (!isSignedIn) {
      setUser(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("The Clerk session token is not available.");
      const apiUser = await Api.getMe(token);
      if (!apiUser) {
        setUser(null);
        return;
      }
      setUser({
        id: apiUser.id,
        openId: apiUser.openId,
        name: apiUser.name,
        email: apiUser.email,
        loginMethod: apiUser.loginMethod,
        lastSignedIn: new Date(apiUser.lastSignedIn),
      });
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Could not load the account."));
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [getToken, isLoaded, isSignedIn]);

  const logout = useCallback(async () => {
    try {
      await signOut();
    } finally {
      setUser(null);
      setError(null);
    }
  }, [signOut]);

  useEffect(() => {
    if (autoFetch) void fetchUser();
    else setLoading(false);
  }, [autoFetch, fetchUser]);

  const isAuthenticated = useMemo(() => Boolean(user), [user]);
  return { user, loading, error, isAuthenticated, refresh: fetchUser, logout };
}
