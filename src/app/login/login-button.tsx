"use client";
import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function LoginButton({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);
  const signIn = async () => {
    setBusy(true);
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
    await getBrowserClient().auth.signInWithOAuth({
      provider: "azure",
      options: { scopes: "email", redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}` },
    });
  };
  return (
    <Button onClick={signIn} disabled={busy} className="w-full">
      {busy ? "Opening Microsoft..." : "Sign in with Microsoft"}
    </Button>
  );
}
