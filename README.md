# web-to-print-frontend

Next.js 15 App Router + React 19 + TypeScript + Tailwind CSS storefront, SKU-less configurator, interactive canvas designer, transactional checkout, proof review, Customer Dashboard, and Admin Production Console for the **Digital Heroes Web-to-Print Platform**.

## Architecture & Design System

- **Theme (`src/styles/tokens.css`, `tailwind.config.ts`):** Boutique-Industrial aesthetic — warm bone canvas (`#F7F6F2`), crisp surface cards (`#FFFFFF`), 1px hairline borders (`#E4E2DC`), deep charcoal ink (`#141413`), muted technical copy (`#57554F`), and single safety-vermilion accent (`#E84A27`, hover `#C93B1B`).
- **Typography (`src/app/layout.tsx`):** `Space Grotesk` (headings), `IBM Plex Sans` (dense-spec body copy), `JetBrains Mono` (`tabular-nums` prices, dimensions, checksums, and DPI tolerances).
- **API & Auth Boundary:** All REST calls go through `src/lib/api-client.ts` targeting `NEXT_PUBLIC_API_BASE_URL` (`web-to-print-api`) using Supabase `Bearer` tokens managed by `src/context/auth-context.tsx`. Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, Stripe secret/webhook keys, Resend keys) never enter frontend environment variables or client bundles.
- **Security Headers & Images (`next.config.ts`):** `poweredByHeader: false`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`, production `Strict-Transport-Security`, and `next/image` configuration allowing local production SVGs plus `https://*.supabase.co` signed image URLs.
- **Accessibility & Motion:** Keyboard skip-to-content link in `src/app/layout.tsx`, explicit `<label>`/`id`/`name` form associations, semantic landmarks, `tabular-nums` alignment, and OS-level `prefers-reduced-motion` support via `MotionConfig reducedMotion="user"` (`src/components/providers/motion-provider.tsx`) and `@media (prefers-reduced-motion: reduce)`.

## Route Map

| Route | Role | Purpose |
| --- | --- | --- |
| `/` | Public | Boutique-Industrial Hero, 6-Division Product Hub, Live Work Gallery preview & Calculator teaser |
| `/divisions/[slug]` | Public | Division specs (`min_dpi`, `bleed_mm`, `safe_margin_mm`, CSV support), product cards & division gallery |
| `/gallery` | Public | Filterable Live Work Gallery across divisions with inspection modal |
| `/products/[slug]` | Public | Interactive SKU-less millimeter configurator, instant pricing breakdown, volume tiers & template specs |
| `/calculator` | Public | Dedicated Instant Live-Price Calculator across all 6 divisions & volume discount matrix |
| `/designer` | Auth (`customer`/`admin`) | SVG/HTML5 Canvas interactive designer, placeholder constraints, artwork uploader & server proof preview |
| `/checkout`, `/checkout/success`, `/checkout/cancel` | Auth (`customer`/`admin`) | Billing summary, Stripe Checkout redirect, payment polling & confirmation |
| `/orders/[id]/proofs` | Owner / Admin | Versioned proof review (`v1`, `v2`...), CSV variable-data merge upload, revision feedback & strict approval gate |
| `/orders/[id]/invoice` | Owner / Admin | Printable VAT receipt & line-item pricing snapshot |
| `/dashboard` | Auth (`customer`) | 6-module Customer Dashboard (Overview, Orders & Tracking, Proof Review, Saved Designs, Quick Reorder, Account) |
| `/admin`, `/admin/orders/[id]`, `/admin/catalog`, `/admin/analytics` | Admin | Pipeline board, stage controls, print/ZIP artifact generation, catalog/template manager & Xero export |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | Public / Recovery | Supabase-backed customer & admin authentication flows |

## Environment Variables Reference

Copy `.env.example` to `.env.local` locally (never commit `.env.local`):

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Public (Browser) | Base URL of `web-to-print-api` (e.g., `http://localhost:4000` locally or deployed API origin) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Browser) | Fresh Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Browser) | Supabase public `anon` key (never place `service_role` or Stripe secret keys here) |

## Local Setup & Verification

1. Install dependencies and configure `.env.local`:
   ```bash
   npm install
   cp .env.example .env.local
   ```
2. Run typecheck, lint, unit tests, and production build:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
3. Start the local dev server (`http://localhost:3000`):
   ```bash
   npm run dev
   ```
