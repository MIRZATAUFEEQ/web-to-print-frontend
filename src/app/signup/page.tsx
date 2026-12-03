"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { ApiClientError } from "@/lib/api-client";
import { getDefaultRouteForRole } from "@/lib/auth-cookies";

const optionalTrimmedString = (
  minLength: number,
  maxLength: number,
  minMessage: string,
  maxMessage: string
) =>
  z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.string().min(minLength, minMessage).max(maxLength, maxMessage).optional());

const signupFormSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(120, "Full name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
  phone: optionalTrimmedString(
    3,
    40,
    "Phone number must be at least 3 characters.",
    "Phone number must be 40 characters or fewer."
  ),
  organization_name: optionalTrimmedString(
    1,
    160,
    "Organization name is required.",
    "Organization name must be 160 characters or fewer."
  ),
});

interface SignupFieldErrors {
  full_name?: string;
  email?: string;
  password?: string;
  phone?: string;
  organization_name?: string;
}

function mapSignupError(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.code === "EMAIL_ALREADY_EXISTS") {
      return "An account with this email already exists. Please log in or reset your password.";
    }
    if (err.code === "NETWORK_ERROR") {
      return "Unable to reach the registration server. Please verify your connection and try again.";
    }
    return err.message;
  }

  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }

  return "Unable to create your account right now. Please try again.";
}

export default function SignupPage() {
  const router = useRouter();
  const { status, user, signup, logout } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const parsed = signupFormSchema.safeParse({
      full_name: fullName,
      email,
      password,
      phone,
      organization_name: organizationName,
    });

    if (!parsed.success) {
      const nextErrors: SignupFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "full_name" && !nextErrors.full_name) {
          nextErrors.full_name = issue.message;
        } else if (key === "email" && !nextErrors.email) {
          nextErrors.email = issue.message;
        } else if (key === "password" && !nextErrors.password) {
          nextErrors.password = issue.message;
        } else if (key === "phone" && !nextErrors.phone) {
          nextErrors.phone = issue.message;
        } else if (key === "organization_name" && !nextErrors.organization_name) {
          nextErrors.organization_name = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await signup({
        full_name: parsed.data.full_name,
        email: parsed.data.email,
        password: parsed.data.password,
        ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.organization_name
          ? { organization_name: parsed.data.organization_name }
          : {}),
      });
      router.replace("/dashboard");
    } catch (err: unknown) {
      setServerError(mapSignupError(err));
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

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
      <Card className="w-full p-6 sm:p-8">
        <div className="space-y-2 border-b border-border pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="neutral">
              <UserPlus className="h-3 w-3" aria-hidden="true" />
              <span>Customer Registration</span>
            </Badge>
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              ROLE · CUSTOMER
            </span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
            Create your account
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Save print specifications, review versioned proofs, and reorder past runs in one click.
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
                    You are already signed in as{" "}
                    <span className="break-all font-mono text-xs">
                      {user.full_name || user.email}
                    </span>
                  </p>
                  <p className="text-xs opacity-90">
                    Sign out first if you want to register a separate customer account.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Link
                href={getDefaultRouteForRole(user.role)}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-industrial border border-transparent bg-accent px-4 font-display text-sm font-medium tracking-tight text-white shadow-industrial transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <span>
                  {user.role === "admin"
                    ? "Go to Admin Console"
                    : "Go to Dashboard"}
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
              label="Full Name"
              name="full_name"
              type="text"
              autoComplete="name"
              placeholder="Alex Mercer"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldErrors.full_name) {
                  setFieldErrors((prev) => ({ ...prev, full_name: undefined }));
                }
              }}
              error={fieldErrors.full_name}
              disabled={submitting}
              required
            />

            <Input
              label="Email Address"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="alex@studio.com"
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
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              hint="Use at least 8 characters."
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

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Phone (Optional)"
                name="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="+44 7700 900123"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) {
                    setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                  }
                }}
                error={fieldErrors.phone}
                disabled={submitting}
              />

              <Input
                label="Organization (Optional)"
                name="organization_name"
                type="text"
                autoComplete="organization"
                placeholder="North Ridge Cycling Club"
                value={organizationName}
                onChange={(e) => {
                  setOrganizationName(e.target.value);
                  if (fieldErrors.organization_name) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      organization_name: undefined,
                    }));
                  }
                }}
                error={fieldErrors.organization_name}
                disabled={submitting}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="w-full"
            >
              <span>{submitting ? "Creating account..." : "Create Account"}</span>
              {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </Button>
          </form>
        )}

        <div className="mt-6 border-t border-border pt-4 text-center text-xs text-muted">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-ink underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Log in
          </Link>
        </div>
      </Card>
    </main>
  );
}
