"use client";

import { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, Printer, Shield, User as UserIcon, X } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface NavItem {
  href: string;
  label: string;
}

const PUBLIC_NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Product Hub" },
  { href: "/gallery", label: "Live Gallery" },
  { href: "/calculator", label: "Instant Calculator" },
];

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Responsive Boutique-Industrial header with role-gated navigation and mobile slide-over drawer.
 */
export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const drawerId = useId();
  const { status, user, logout } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const closeDrawer = useCallback(() => {
    setMobileOpen(false);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  const handleSignOut = async (): Promise<void> => {
    setSigningOut(true);
    try {
      await logout();
      setMobileOpen(false);
      if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) {
        router.push("/login");
      } else {
        router.refresh();
      }
    } finally {
      setSigningOut(false);
    }
  };

  const navItems: NavItem[] = [...PUBLIC_NAV_ITEMS];
  if (status === "authenticated" && user) {
    navItems.push({ href: "/dashboard", label: "Dashboard" });
    if (user.role === "admin") {
      navItems.push({ href: "/admin", label: "Admin Console" });
    }
  }

  const displayName = user ? user.full_name || user.email : "";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-industrial focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-industrial bg-ink text-surface"
            aria-hidden="true"
          >
            <Printer className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold tracking-tight text-ink">
              DIGITAL HEROES
            </p>
            <p className="hidden truncate font-mono text-[10px] uppercase tracking-widest text-muted sm:block">
              Web-to-Print · Production Engine
            </p>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active = isActiveRoute(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "rounded-industrial px-3 py-2 text-xs font-medium tracking-tight transition-colors whitespace-nowrap",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                  active
                    ? "bg-canvas text-ink ring-1 ring-inset ring-border"
                    : "text-muted hover:bg-canvas/70 hover:text-ink",
                ].join(" ")}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          {status === "loading" ? (
            <div
              className="h-9 w-36 animate-pulse rounded-industrial border border-border bg-canvas"
              aria-label="Checking session"
            />
          ) : status === "authenticated" && user ? (
            <div className="flex items-center gap-2.5">
              <div className="flex max-w-[240px] items-center gap-2 rounded-industrial border border-border bg-canvas px-2.5 py-1.5">
                {user.role === "admin" ? (
                  <Shield className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                ) : (
                  <UserIcon className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                )}
                <span className="truncate text-xs font-medium text-ink" title={displayName}>
                  {displayName}
                </span>
                <Badge tone={user.role === "admin" ? "accent" : "neutral"}>
                  {user.role}
                </Badge>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={signingOut}
                onClick={() => void handleSignOut()}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex h-9 items-center justify-center rounded-industrial border border-border bg-surface px-3.5 font-display text-xs font-medium tracking-tight text-ink transition-colors hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                Log In
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center justify-center rounded-industrial bg-[#E84A27] px-3.5 font-display text-xs font-medium tracking-tight text-white shadow-industrial transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls={drawerId}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-industrial border border-border bg-surface text-ink transition-colors hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface lg:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>

    {mobileOpen ? (
      <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={closeDrawer}
          />
          <aside
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="fixed inset-y-0 right-0 flex w-full max-w-xs flex-col border-l border-border bg-surface shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted">
                Navigation
              </span>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close navigation menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-industrial border border-border bg-surface text-ink transition-colors hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-1 flex-col justify-between overflow-y-auto px-4 py-5">
              <nav aria-label="Mobile primary navigation" className="space-y-1.5">
                {navItems.map((item) => {
                  const active = isActiveRoute(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeDrawer}
                      aria-current={active ? "page" : undefined}
                      className={[
                        "flex min-h-[44px] items-center justify-between rounded-industrial px-3.5 py-2.5 text-sm font-medium transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        active
                          ? "border border-border bg-canvas text-ink"
                          : "text-muted hover:bg-canvas/70 hover:text-ink",
                      ].join(" ")}
                    >
                      <span>{item.label}</span>
                      {active ? (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-accent"
                          aria-hidden="true"
                        />
                      ) : null}
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-6 border-t border-border pt-5">
                {status === "loading" ? (
                  <div
                    className="h-11 w-full animate-pulse rounded-industrial border border-border bg-canvas"
                    aria-label="Checking session"
                  />
                ) : status === "authenticated" && user ? (
                  <div className="space-y-3">
                    <div className="rounded-industrial border border-border bg-canvas p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-ink" title={displayName}>
                          {displayName}
                        </span>
                        <Badge tone={user.role === "admin" ? "accent" : "neutral"}>
                          {user.role}
                        </Badge>
                      </div>
                      {user.full_name ? (
                        <p className="mt-1 truncate font-mono text-[11px] text-muted">
                          {user.email}
                        </p>
                      ) : null}
                    </div>
                    <Button
                      variant="secondary"
                      size="md"
                      loading={signingOut}
                      onClick={() => void handleSignOut()}
                      className="w-full"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-2.5">
                    <Link
                      href="/login"
                      onClick={closeDrawer}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-industrial border border-border bg-surface px-4 font-display text-sm font-medium tracking-tight text-ink transition-colors hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Log In
                    </Link>
                    <Link
                      href="/signup"
                      onClick={closeDrawer}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-industrial bg-[#E84A27] px-4 font-display text-sm font-medium tracking-tight text-white shadow-industrial transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Sign Up
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
