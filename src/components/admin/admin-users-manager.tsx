"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Search,
  Shield,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import { adminApi, ApiClientError } from "@/lib/api-client";
import { formatUtcTimestamp } from "@/lib/admin-helpers";
import type { AdminUserSummary } from "@/types/admin";
import type { AuthUserRole } from "@/types/auth";
import { AdminShell } from "./admin-shell";

const PAGE_LIMIT = 25;

/**
 * Admin Account Roster & Role Assignment Manager (`/admin/users`).
 */
export function AdminUsersManager() {
  const { accessToken, user: activeAdmin } = useAuth();

  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<AuthUserRole | "all">("all");
  const [offset, setOffset] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) {
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await adminApi.listUsers(
          accessToken,
          {
            ...(roleFilter !== "all" ? { role: roleFilter } : {}),
            ...(search.trim().length > 0 ? { search: search.trim() } : {}),
            limit: PAGE_LIMIT,
            offset,
          },
          { ...(signal ? { signal } : {}) }
        );
        setUsers(res.users);
        setTotalUsers(res.total);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof ApiClientError ? err.message : "Failed loading user roster."
        );
      } finally {
        setLoading(false);
      }
    },
    [accessToken, offset, roleFilter, search]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers, reloadTick]);

  const handleRoleChange = async (
    target: AdminUserSummary,
    nextRole: AuthUserRole
  ): Promise<void> => {
    if (!accessToken || target.role === nextRole) {
      return;
    }
    setUpdatingUserId(target.id);
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await adminApi.updateUserRole(target.id, nextRole, accessToken);
      setStatusMessage(
        `Updated ${updated.email} role to '${updated.role.toUpperCase()}'.`
      );
      setReloadTick((v) => v + 1);
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError
          ? `${err.code}: ${err.message}`
          : "Failed updating user role."
      );
    } finally {
      setUpdatingUserId(null);
    }
  };

  return (
    <AdminShell
      title="Users, Organizations & Role Access"
      subtitle="Manage registered customers, corporate account bindings, and internal admin privileges with self-demotion protection."
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setReloadTick((v) => v + 1)}
          disabled={loading}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      }
    >
      <Card className="grid gap-3 p-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label
            htmlFor="admin-users-search"
            className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
          >
            Search Name or Email
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="admin-users-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOffset(0);
              }}
              placeholder="Search user email or name..."
              className="h-10 w-full rounded-industrial border border-border bg-surface pl-8 pr-3 text-sm text-ink"
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="admin-users-role-filter"
            className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
          >
            Filter by Role
          </label>
          <select
            id="admin-users-role-filter"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as AuthUserRole | "all");
              setOffset(0);
            }}
            className="h-10 w-full rounded-industrial border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">All Roles ({totalUsers})</option>
            <option value="customer">Customer</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </Card>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-4 py-3 text-sm text-[var(--color-status-error-ink)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-4 py-3 text-sm text-[var(--color-status-success-ink)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      {loading ? (
        <Card className="p-8 text-center text-sm text-muted">
          Loading user accounts...
        </Card>
      ) : users.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted">
          No user accounts matched this filter.
        </Card>
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            {users.map((entry) => {
              const isSelf = activeAdmin?.id === entry.id;
              return (
                <Card key={entry.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-ink">
                        {entry.full_name || "Unnamed User"}
                      </p>
                      <p className="truncate text-xs text-muted">{entry.email}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {entry.organization?.name ?? "No organization"}
                      </p>
                    </div>
                    <Badge tone={entry.role === "admin" ? "accent" : "neutral"}>
                      {entry.role}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                    <span className="font-mono text-[10px] text-muted">
                      {isSelf ? "Active Self Account" : formatUtcTimestamp(entry.created_at)}
                    </span>
                    <select
                      aria-label={`Change role for ${entry.email}`}
                      value={entry.role}
                      disabled={isSelf || updatingUserId === entry.id}
                      onChange={(e) =>
                        void handleRoleChange(entry, e.target.value as AuthUserRole)
                      }
                      className="h-9 rounded-industrial border border-border bg-surface px-2 font-mono text-xs disabled:opacity-55"
                    >
                      <option value="customer">customer</option>
                      <option value="admin">admin</option>
                    </select>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border bg-canvas font-mono text-[11px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Organization</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Registered</th>
                    <th className="px-4 py-3 text-right">Update Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {users.map((entry) => {
                    const isSelf = activeAdmin?.id === entry.id;
                    return (
                      <tr key={entry.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">
                            {entry.full_name || "Unnamed User"}
                            {isSelf ? (
                              <span className="ml-2 font-mono text-[10px] text-accent">
                                (You)
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-muted">{entry.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink">
                          {entry.organization ? (
                            <div>
                              <div>{entry.organization.name}</div>
                              <div className="font-mono text-[10px] text-muted">
                                {entry.organization.org_role}
                                {entry.organization.is_corporate ? " · Corporate" : ""}
                              </div>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={entry.role === "admin" ? "accent" : "neutral"}>
                            {entry.role === "admin" ? (
                              <Shield className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <UserCheck className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{entry.role}</span>
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted">
                          {formatUtcTimestamp(entry.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <select
                            aria-label={`Change role for ${entry.email}`}
                            value={entry.role}
                            disabled={isSelf || updatingUserId === entry.id}
                            title={
                              isSelf
                                ? "Self-demotion is blocked while signed in"
                                : "Assign user application role"
                            }
                            onChange={(e) =>
                              void handleRoleChange(entry, e.target.value as AuthUserRole)
                            }
                            className="h-9 rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs text-ink disabled:cursor-not-allowed disabled:opacity-55"
                          >
                            <option value="customer">customer</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {totalUsers > PAGE_LIMIT ? (
            <div className="flex items-center justify-between border-t border-border pt-4">
              <p className="font-mono text-xs text-muted tabular-nums">
                Showing {offset + 1}–{Math.min(offset + PAGE_LIMIT, totalUsers)} of{" "}
                {totalUsers}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={offset + PAGE_LIMIT >= totalUsers}
                  onClick={() => setOffset(offset + PAGE_LIMIT)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </AdminShell>
  );
}
