import { SignIn, useUser } from "@clerk/react";
import { useEffect, type ReactNode } from "react";
import { setCaller } from "../../services/user";

export function AuthGate({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser();

  const id = user?.id;
  const name = user ? user.fullName || user.username || user.primaryEmailAddress?.emailAddress || "Recruiter" : undefined;
  const email = user?.primaryEmailAddress?.emailAddress;
  useEffect(() => {
    setCaller(id && name ? { id, name, email } : undefined);
  }, [id, name, email]);

  if (!isLoaded) {
    return (
      <main className="grid min-h-dvh place-items-center" aria-busy="true">
        <img src="/logo.svg" alt="Screening Desk" className="size-12 animate-pulse" />
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-4 py-[max(2rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <img src="/logo.svg" alt="" className="size-10" />
          <span className="font-display text-xl font-semibold tracking-tight">Screening Desk</span>
        </div>
        <p className="text-center text-sm text-muted">Sign in so every call shows which recruiter made it.</p>
        <SignIn routing="hash" />
      </main>
    );
  }

  return children;
}
