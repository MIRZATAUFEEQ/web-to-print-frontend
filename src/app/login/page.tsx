"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { ApiClientError } from "@/lib/api-client";
import { resolvePostLoginRoute } from "@/lib/auth-cookies";

const loginFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(1, "Password is required.")
    .max(128, "Password must be 128 characters or fewer."),
});

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

function mapLoginError(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.code === "INVALID_CREDENTIALS") {
      return "Invalid email or password. Please check your credentials and try again.";
    }
    if (err.code === "NETWORK_ERROR") {
      return "Unable to reach the authentication server. Please verify your connection and try again.";
    }
    return err.message;
  }

  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }

  return "Unable to sign in right now. Please try again.";
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status, user, login, logout } = useAuth();

  const nextParam = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: LoginFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" && !nextErrors.email) {
          nextErrors.email = issue.message;
        } else if (key === "password" && !nextErrors.password) {
          nextErrors.password = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const session = await login(parsed.data);
      const destination = resolvePostLoginRoute(session.user.role, nextParam);
      router.replace(destination);
    } catch (err: unknown) {
      setServerError(mapLoginError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSwitchAccount() {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  }

  const authenticatedTarget =
    status === "authenticated" && user
      ? resolvePostLoginRoute(user.role, nextParam)
      : "/dashboard";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
      <Card className="w-full p-6 sm:p-8">
        <div className="space-y-2 border-b border-border pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="neutral">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Account Access</span>
            </Badge>
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              SESSION AUTH
            </span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
            Log in to Digital Heroes
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Access your saved print designs, proof approvals, and production order status.
          </p>
        </div>

        {status === "authenticated" && user ? (
          <div className="mt-6 space-y-4">
            <div
              role="status"
              className="rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] p-4 text-[var(--color-status-success-ink)]"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0 space-y-1 text-sm">
                  <p className="font-medium">
                    Already signed in as{" "}
                    <span className="break-all font-mono text-xs">
                      {user.full_name || user.email}
                    </span>
                  </p>
                  <p className="text-xs opacity-90">
                    Active role:{" "}
                    <span className="font-mono uppercase">{user.role}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Link
                href={authenticatedTarget}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-industrial border border-transparent bg-accent px-4 font-display text-sm font-medium tracking-tight text-white shadow-industrial transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <span>
                  {user.role === "admin"
                    ? "Continue to Admin Console"
                    : "Continue to Dashboard"}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Button
                variant="secondary"
                size="md"
                loading={signingOut}
                onClick={() => void handleSwitchAccount()}
              >
                Sign Out
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-4">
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
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              error={fieldErrors.email}
              disabled={submitting}
              required
            />

            <Input
              label="Password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              error={fieldErrors.password}
              disabled={submitting}
              required
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  disabled={submitting}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-industrial text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />

            <div className="flex items-center justify-end">
              <Link
                href="/forgot-password"
                className="font-sans text-xs font-medium text-muted underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="w-full"
            >
              <span>{submitting ? "Signing in..." : "Log In"}</span>
              {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </Button>
          </form>
        )}

        <div className="mt-6 border-t border-border pt-4 text-center text-xs text-muted">
          New to Digital Heroes?{" "}
          <Link
            href="/signup"
            className="font-medium text-ink underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Create a customer account
          </Link>
        </div>
      </Card>
    </main>
  );
}

function LoginFormFallback() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
      <Card role="status" aria-busy="true" className="w-full p-6 sm:p-8">
        <div className="flex items-center gap-3 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          <span>Loading sign-in form...</span>
        </div>
      </Card>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFormFallback />}>
      <LoginFormContent />
    </Suspense>
  );
}
