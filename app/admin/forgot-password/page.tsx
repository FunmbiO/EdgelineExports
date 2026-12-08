"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, Field, inputClass } from "@/components/admin/ui/ui";
import AuthLayout, { AuthError, authLinkClass } from "@/components/admin/auth/AuthLayout";

function ForgotPasswordForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(typeof json.error === "string" ? json.error : "Something went wrong. Please try again.");
      }
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof TypeError ? "Couldn't reach the server. Check your connection and try again." : err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <AuthLayout title="Check your inbox">
        <div role="status" className="mt-6 space-y-3 font-body text-sm leading-relaxed text-white/70">
          <p>
            If <strong className="font-medium text-white">{sentTo}</strong> has a dashboard account, we&apos;ve sent it a link to choose a new
            password. It can take a minute to arrive, so check spam too.
          </p>
          <p>The link works once and expires after a short time.</p>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <Link href={`/admin/login?email=${encodeURIComponent(sentTo)}`} className={authLinkClass}>
            Back to sign in
          </Link>
          <button type="button" onClick={() => setSentTo(null)} className={authLinkClass}>
            Use a different email
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset your password" description="Enter your account email and we'll send you a link to choose a new password.">
      <form onSubmit={onSubmit} className="mt-8">
        <Field id="email" label="Email">
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            required
            autoFocus={!email}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </Field>
        {error && <AuthError>{error}</AuthError>}
        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="mt-6 w-full">
          {isSubmitting ? "Sending…" : "Send reset link"}
        </Button>
        <p className="mt-6 text-center">
          <Link href="/admin/login" className={authLinkClass}>
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}
