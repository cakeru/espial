"use client";
import { useState, useEffect } from "react";
import { getToken, getStoredUser } from "./api";

type StoredUser = { id: string; name: string; email: string; plan?: string; imageUrl?: string | null };

export function useAuth() {
  const [user, setUser] = useState<StoredUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (getToken()) {
      setUser(getStoredUser<StoredUser>());
    }
    setReady(true);
  }, []);

  return { isLoggedIn: ready && !!user, user, ready };
}
