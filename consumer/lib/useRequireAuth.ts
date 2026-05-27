import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToken } from "./api";

export function useRequireAuth(): boolean {
  const router = useRouter();
  const [isAuthed] = useState<boolean>(() =>
    typeof window !== "undefined" ? !!getToken() : false
  );

  useEffect(() => {
    if (!getToken()) {
      router.replace("/auth");
    }
  }, [router]);

  return isAuthed;
}
