"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, inputClass } from "@/components/admin/ui/ui";

function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Check them and try again.";
  if (/email not confirmed/i.test(message)) return "This account's email hasn't been confirmed yet.";
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Wait a minute, then try again.";
  if (/fetch|network/i.test(message)) return "Couldn't reach the sign-in service. Check your connection and try again.";
  return message;
}

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const { error: signInError } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      // Only same-site admin paths are honoured as a return destination.
      router.replace(next && next.startsWith("/admin/") ? next : "/admin/inventory");
      router.refresh();
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Sign-in failed."));
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="w-full max-w-sm">
      <Image src="/brand/edgeline-logo-white.png" alt="Edgeline Exports" width={501} height={145} className="h-9 w-auto" priority />
      <h1 className="mt-8 font-body text-xl font-semibold text-white">Sign in to the dashboard</h1>
      <p className="mt-1 font-body text-sm text-white/55">Manage inventory, leads and posts.</p>

      <div className="mt-8 space-y-5">
        <Field id="email" label="Email">
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field id="password" label="Password">
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-md border border-red-400/30 bg-red-500/[0.08] px-3 py-2.5 font-body text-sm text-red-100">
          {error}
        </p>
      )}

      <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="mt-6 w-full">
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
      <p className="mt-8 text-center font-body text-[13px] text-white/40">
        <a href="/" className="underline decoration-white/20 underline-offset-2 hover:text-white/70">
          Back to edgelineexports.com
        </a>
      </p>
    </form>
  );
}

export default function AdminLoginPage() {
  return (
    <main className="admin-shell flex min-h-dvh items-center justify-center px-6 py-12">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
