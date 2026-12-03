import Link from "next/link";
import { Printer } from "lucide-react";

const PRINT_DIVISIONS = [
  { slug: "labels_stickers", label: "Labels & Stickers" },
  { slug: "race_event_numbers", label: "Race & Event Numbers" },
  { slug: "mtb_boards", label: "MTB Boards" },
  { slug: "stamps", label: "Stamps" },
  { slug: "trophies", label: "Trophies" },
  { slug: "laser_cut_work", label: "Laser-Cut Work" },
] as const;

const STOREFRONT_LINKS = [
  { href: "/", label: "Product Hub" },
  { href: "/gallery", label: "Live Gallery" },
  { href: "/calculator", label: "Instant Calculator" },
  { href: "/dashboard", label: "Customer Dashboard" },
] as const;

/**
 * Boutique-Industrial architectural footer listing the 6 print divisions and technical baseline.
 */
export function Footer() {
  return (
    <footer className="border-t border-border bg-surface text-ink">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-industrial bg-ink text-surface"
                aria-hidden="true"
              >
                <Printer className="h-4 w-4" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold tracking-tight text-ink">
                  DIGITAL HEROES
                </p>
                <p className="font-mono text-[10px] uppercase tracking-widest text-muted">
                  Web-to-Print · Production Engine
                </p>
              </div>
            </Link>
            <p className="max-w-sm text-xs leading-relaxed text-muted">
              Owned technical print platform with constrained in-browser artwork setup,
              authoritative server pricing, and versioned proof approval gates.
            </p>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink tabular-nums">
              300/600 DPI · Server-Side Print Engine
            </p>
          </div>

          <div className="space-y-3 lg:col-span-4">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted">
              6 Print Divisions
            </h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-ink">
              {PRINT_DIVISIONS.map((division) => (
                <li key={division.slug}>
                  <Link
                    href={`/divisions/${division.slug}`}
                    className="inline-flex items-center gap-2 text-ink transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      aria-hidden="true"
                    />
                    <span>{division.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted">
              Storefront &amp; Account
            </h2>
            <ul className="space-y-2 text-xs">
              {STOREFRONT_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[11px] tabular-nums">
            © {new Date().getFullYear()} DIGITAL HEROES · ALL RIGHTS RESERVED
          </p>
          <p className="font-mono text-[11px] uppercase tracking-wider tabular-nums">
            Quote → Order → Artwork → Proof → Production → Completed
          </p>
        </div>
      </div>
    </footer>
  );
}
