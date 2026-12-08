"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Field } from "@/components/admin/ui/ui";
import PasswordInput from "@/components/admin/ui/PasswordInput";
import AuthLayout, { AuthError, authLinkClass } from "@/components/admin/auth/AuthLayout";

const MIN_LENGTH = 10;

function updateError(err: { message?: string; code?: string }): string {
  const text = `${err.code ?? ""} ${err.message ?? ""}`;
  if (/same_password|different from the old/i.test(text)) return "That's your current password. Choose a different one.";
  if (/weak_password|weak|pwned|leaked/i.test(text)) return "That password is too easy to guess. Try a longer one, or a few unrelated words.";
  if (/fetch|network/i.test(text)) return "Couldn't reach the server. Check your connection and try again.";
  return err.message || "Couldn't update your password. Please try again.";
}

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  // Read the one-time token once, then take it out of the address bar.
  const [tokenHash] = useState(() => params.get("token_hash"));
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [linkExpired, setLinkExpired] = useState(false);
  const [verified, setVerified] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (tokenHash) window.history.replaceState(null, "", "/admin/reset-password");
  }, [tokenHash]);

  if (!tokenHash || linkExpired) {
    return (
      <AuthLayout
        title={linkExpired ? "This link has expired" : "Reset link missing"}
        description={
          linkExpired
            ? "Reset links work once and expire after a short time. Request a new one and use the latest email."
            : "Open the link from your password reset email, or request a new one."
        }
      >
        <Link
          href="/admin/forgot-password"
          className="mt-8 flex min-h-[48px] w-full items-center justify-center rounded-md bg-edgeline-red px-4 font-body text-[15px] font-semibold text-white transition-colors hover:bg-edgeline-red-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          Send a new reset link
        </Link>
        <p className="mt-6 text-center">
          <Link href="/admin/login" className={authLinkClass}>
            Back to sign in
          </Link>
        </p>
      </AuthLayout>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_LENGTH) return setError(`Use at least ${MIN_LENGTH} characters.`);
    if (password !== confirm) return setError("The two passwords don't match.");

    setIsSubmitting(true);
    const supabase = createClient();
    try {
      // Spend the token only now, on submit. If saving fails afterwards, the
      // session it created is reused for the retry.
      if (!verified) {
        const { error: verifyError } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
        if (verifyError) {
          setLinkExpired(true);
          return;
        }
        setVerified(true);
      }

      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateError(updateErr));
        return;
      }

      // Lock out anyone else who was signed in, then confirm by email.
      await supabase.auth.signOut({ scope: "others" }).catch(() => {});
      await fetch("/api/admin/security/password-changed", { method: "POST" }).catch(() => {});

      router.replace("/admin/inventory");
      router.refresh();
    } catch (err) {
      setError(updateError(err instanceof Error ? err : {}));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Choose a new password" description="You'll stay signed in on this device. Every other session is signed out.">
      <form onSubmit={onSubmit} className="mt-8" noValidate>
        <div className="space-y-5">
          <Field id="new-password" label="New password" hint={`At least ${MIN_LENGTH} characters. A few unrelated words work well.`}>
            <PasswordInput
              id="new-password"
              autoComplete="new-password"
              required
              minLength={MIN_LENGTH}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Field id="confirm-password" label="Confirm new password">
            <PasswordInput id="confirm-password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
        </div>

        {error && <AuthError>{error}</AuthError>}

        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="mt-6 w-full">
          {isSubmitting ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
