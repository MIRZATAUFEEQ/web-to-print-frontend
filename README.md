# web-to-print-frontend

Next.js (App Router) + React + TypeScript + Tailwind CSS storefront, Web-to-Print Designer, Customer Dashboard, and Admin Production Console for the **Digital Heroes Web-to-Print Platform**.

## Baseline & Design System
- **Theme:** Boutique-Industrial (`#F7F6F2` warm bone canvas, `#FFFFFF` surface, `#E4E2DC` hairline borders, `#141413` charcoal ink, `#57554F` muted spec text, `#E84A27` safety vermilion CTA).
- **Typography:** `Space Grotesk` (headings), `IBM Plex Sans` (dense-spec body), `JetBrains Mono` (`tabular-nums` specs).
- **API Boundary:** All backend communication flows through `src/lib/api-client.ts` to `NEXT_PUBLIC_API_BASE_URL` (`web-to-print-api`). Never place service-role or payment secret keys in frontend environment variables.

## Local Setup
1. Copy `.env.example` to `.env.local` (never commit `.env.local`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run checks & dev server:
   ```bash
   npm run typecheck
   npm run lint
   npm run build
   npm run dev
   ```
