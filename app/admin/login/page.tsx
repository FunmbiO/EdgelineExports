"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, inputClass } from "@/components/admin/ui/ui";
import PasswordInput from "@/components/admin/ui/PasswordInput";
import AuthLayout, { AuthError, authLinkClass } from "@/components/admin/auth/AuthLayout";

function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Check them and try again.";
  if (/email not confirmed/i.test(message)) return "This account's email hasn't been confirmed yet.";
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Wait a minute, then try again.";
  if (/fetch|network/i.test(message)) return "Couldn't reach the sign-in service. Check your connection and try again.";
  return message;
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const [email, setEmail] = useState(params.get("email") ?? "");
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

  const forgotHref = `/admin/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`;

  return (
    <AuthLayout title="Sign in to the dashboard" description="Manage inventory, leads and posts.">
      <form onSubmit={onSubmit} className="mt-8">
        <div className="space-y-5">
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
          <Field
            id="password"
            label="Password"
            labelAside={
              <Link href={forgotHref} className={authLinkClass}>
                Forgot password?
              </Link>
            }
          >
            <PasswordInput id="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>

        {error && <AuthError>{error}</AuthError>}

        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="mt-6 w-full">
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
