"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Building2, CheckCircle2, PencilLine, ShieldCheck, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SpecTable } from "@/components/ui/spec-table";
import { ApiClientError, authApi } from "@/lib/api-client";
import {
  validateProfileSettingsForm,
  type ProfileSettingsFieldErrors,
} from "@/lib/customer-helpers";
import type {
  AuthMeResponse,
  AuthOrganizationView,
  AuthProfileView,
} from "@/types/auth";

export interface AccountProfilePanelProps {
  user: AuthProfileView;
  organization: AuthOrganizationView;
  accessToken: string;
  onUpdated: (next: AuthMeResponse) => Promise<void> | void;
}

/**
 * PRD §10 Module #1: Account & Profile Status + self-service profile & billing settings editor.
 */
export function AccountProfilePanel({
  user,
  organization,
  accessToken,
  onUpdated,
}: AccountProfilePanelProps) {
  const canEditOrganization =
    organization.org_role === "owner" || user.role === "admin";

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user.full_name ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [organizationName, setOrganizationName] = useState(organization.name);
  const [billingEmail, setBillingEmail] = useState(
    organization.billing_email ?? ""
  );
  const [taxNumber, setTaxNumber] = useState(organization.tax_number ?? "");

  const [fieldErrors, setFieldErrors] = useState<ProfileSettingsFieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) {
      setFullName(user.full_name ?? "");
      setPhone(user.phone ?? "");
      setOrganizationName(organization.name);
      setBillingEmail(organization.billing_email ?? "");
      setTaxNumber(organization.tax_number ?? "");
    }
  }, [editing, organization, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    const validation = validateProfileSettingsForm(
      {
        full_name: fullName,
        phone,
        organization_name: organizationName,
        billing_email: billingEmail,
        tax_number: taxNumber,
      },
      canEditOrganization
    );

    if (!validation.ok) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const updated = await authApi.updateMe(accessToken, validation.payload);
      await onUpdated(updated);
      setEditing(false);
      setSaveSuccess("Account and organization billing details updated.");
    } catch (err: unknown) {
      setSaveError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to save profile updates. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {saveSuccess ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] p-3.5 text-xs text-[var(--color-status-success-ink)]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saveSuccess}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">
                Customer Account Status
              </h2>
            </div>
            <Badge tone="success">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Verified · {user.role}</span>
            </Badge>
          </div>

          <SpecTable
            rows={[
              {
                label: "Full Name",
                value: user.full_name ?? "Not set",
              },
              {
                label: "Email",
                value: user.email,
              },
              {
                label: "Phone",
                value: user.phone ?? "Not provided",
              },
              {
                label: "Access Role",
                value: user.role.toUpperCase(),
              },
            ]}
          />
        </Card>

        <Card className="min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">
                Organization & Billing
              </h2>
            </div>
            <Badge tone="neutral">{organization.org_role}</Badge>
          </div>

          <SpecTable
            rows={[
              {
                label: "Organization",
                value: organization.name,
              },
              {
                label: "Account Type",
                value: organization.is_corporate ? "Corporate" : "Standard",
              },
              {
                label: "Billing Email",
                value: organization.billing_email ?? user.email,
              },
              {
                label: "Tax / VAT No.",
                value: organization.tax_number ?? "Not configured",
              },
            ]}
          />
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Profile & Billing Settings
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Keep your print contact details and invoice recipient metadata up to date.
            </p>
          </div>
          <Button
            type="button"
            variant={editing ? "secondary" : "primary"}
            size="sm"
            onClick={() => {
              setEditing((prev) => !prev);
              setFieldErrors({});
              setSaveError(null);
            }}
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{editing ? "Cancel Edit" : "Edit Account Details"}</span>
          </Button>
        </div>

        {editing ? (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4 border-t border-border pt-5">
            {saveError ? (
              <div
                role="alert"
                className="rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] p-3 text-xs text-[var(--color-status-error-ink)]"
              >
                {saveError}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={fieldErrors.full_name}
                required
              />
              <Input
                label="Phone Number"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+44 7700 900123"
                error={fieldErrors.phone}
                hint="Optional contact number for delivery couriers."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Organization Name"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                disabled={!canEditOrganization}
                error={fieldErrors.organization_name}
              />
              <Input
                label="Billing Email"
                type="email"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                disabled={!canEditOrganization}
                placeholder={user.email}
                error={fieldErrors.billing_email}
              />
              <Input
                label="Tax / VAT Number"
                value={taxNumber}
                onChange={(e) => setTaxNumber(e.target.value)}
                disabled={!canEditOrganization}
                placeholder="GB123456789"
                error={fieldErrors.tax_number}
              />
            </div>

            {!canEditOrganization ? (
              <p className="text-xs text-muted">
                Organization billing fields can only be edited by the organization owner.
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" loading={saving}>
                Save Changes
              </Button>
            </div>
          </form>
        ) : null}
      </Card>
    </div>
  );
}
