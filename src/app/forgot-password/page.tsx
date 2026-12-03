"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { z } from "zod";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid email address.")
    .transform((value) => value.toLowerCase()),
});

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    setSubmitted(false);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setEmailError(firstIssue?.message ?? "Enter a valid email address.");
      return;
    }

    setEmailError(undefined);
    setSubmitting(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/login`;
      const { error } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        { redirectTo }
      );

      if (error) {
        setServerError(
          error.message || "Unable to send a password reset email right now. Please try again."
        );
        return;
      }

      setSubmitted(true);
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : "Unable to connect to the password reset service. Please try again.";
      setServerError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
      <Card className="w-full p-6 sm:p-8">
        <div className="space-y-2 border-b border-border pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="neutral">
              <KeyRound className="h-3 w-3" aria-hidden="true" />
              <span>Password Recovery</span>
            </Badge>
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              RESET LINK
            </span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
            Reset your password
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Enter the email address associated with your Digital Heroes account to receive a reset link.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-4">
          {submitted ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-3.5 py-3 text-xs leading-relaxed text-[var(--color-status-success-ink)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                If an account exists for this email, a reset link has been sent.
              </span>
            </div>
          ) : null}

          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-3.5 py-3 text-xs leading-relaxed text-[var(--color-status-error-ink)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <Input
            label="Email Address"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) {
                setEmailError(undefined);
              }
            }}
            error={emailError}
            disabled={submitting}
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            className="w-full"
          >
            {!submitting ? <Send className="h-4 w-4" aria-hidden="true" /> : null}
            <span>{submitting ? "Sending reset link..." : "Send Reset Link"}</span>
          </Button>
        </form>

        <div className="mt-6 border-t border-border pt-4 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Log In</span>
          </Link>
        </div>
      </Card>
    </main>
  );
}
