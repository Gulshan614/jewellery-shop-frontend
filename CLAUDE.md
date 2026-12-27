# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Ground rules

- Work only inside this repository folder. Never list, read or change sibling folders or the parent directory.
- Commit only when asked, and never add a Claude / Claude Code co-author or attribution line to commits or PRs.
- The sign-in page layout is the owner's chosen design (velvet frame, cream sheet, outlined form card, portrait in a rounded frame). Make targeted tweaks; propose a full redesign before doing one.

## Commands

Node 20+. All tools here are native (Vite 8 / Rolldown, Tailwind 4, TypeScript 7).

```sh
npm install
npm run dev         # http://localhost:5173, proxies /api to http://localhost:8080
npm run typecheck   # TypeScript 7 (native) via the `typescript7` alias
npm run lint        # ESLint (uses TypeScript 6 — see below)
npm run build       # typecheck + vite build
```

Run `typecheck`, `lint` and `build` before calling work done. For UI work, also look at the page in a browser at desktop (≈1366×633 laptop) and phone (390 px) widths — no sideways page scroll.

- **Two TypeScripts on purpose:** `typescript7` (npm alias of `typescript@7`) does builds/typecheck; `typescript` stays on 6.x only because typescript-eslint doesn't support 7 yet. Move ESLint to 7 when it does.
- `VITE_DEV_BACKEND_URL` (see `.env.example`) points the dev proxy elsewhere; `VITE_API_BASE_URL` is for production builds. The proxy strips the `Origin` header so the backend's CORS list doesn't need the dev server.

## Backend

Spring Boot app: https://github.com/satyamsingh1401/jewellery-shop-management-system (Java 21). Quickest local run with no MySQL/Kafka, from the backend folder:

```sh
./mvnw spring-boot:test-run -Dspring-boot.run.profiles=test
```

Test login: `admin@test.local` / `test-admin-pass` (ADMIN). That database is in memory and empty on each start; create a SALES_STAFF user from the Staff page to test the staff view.

## Architecture

React 19 + React Router 7 + TanStack Query + React Hook Form/Zod + Recharts + lucide-react.

- `src/api/` — axios client (`client.ts`: bearer token, 401 → sign out), `errors.ts` (backend `ApiError` → message + `fieldErrors`), one file per area (`auth`, `catalog`, `sales`, `admin`).
- `src/types/` — DTOs (`api.ts`) and enums (`enums.ts`). Enum values and `ORDER_STATUS_NEXT` must match the backend's Java enums exactly; `label()` gives human text.
- `src/auth/` — `AuthContext` (token + user in `sessionStorage`, auto sign-out at JWT `exp`), `RequireAuth`, `RequireRole`, `AdminOnly`.
- `src/components/` — `Layout` (maroon top bar with live rate ticker, cream icon sidebar, page transition), `ui.tsx` (PageHeader, Section, StatusBadge with per-status colour + icon, Modal, ConfirmDialog, Pagination, Field…), `Jewel.tsx` (gold line-art per jewellery category, `JewelBadge`, `BrandMark`), `RateBoard`, `Showcase` (bridal banner, category photo tiles), `motion.tsx` (`Tilt`, `Reveal`), `PaymentActions`.
- `src/pages/` — one file per route (see `App.tsx`; Reports is lazy-loaded for Recharts).
- `src/utils/` — `format.ts` (INR, weights, dates incl. `friendlyDateTime`), `page.ts` (normalises the backend's three page shapes into `Paged<T>`), `hooks.ts` (`useCustomers`, `useActiveProducts`, `useAction` mutation + toast), `forms.ts` (`applyServerErrors`), `photos.ts`, `print.ts`.

### Backend quirks the client handles

- Three pagination shapes (custom `PageResponse`, `MetalRatePageResponse`, raw Spring `PageImpl`) → always go through `toPaged`.
- Customers, notifications, payments and low-stock come back as full lists → filter/page in the browser (`pageArray`).
- Inventory has no list endpoint → load stock per visible product (`useQueries`, 404 = "stock not set up").
- `OrderResponse` has only `customerId` → map names via `useCustomers().byId`.
- Invoice print HTML needs the auth header → fetched as text and opened from a Blob URL (`utils/print.ts`).
- Invoices can only be created for orders in CONFIRMED or READY_FOR_BILLING.

## Design system

Look: classic Indian jewellery showroom — warm cream ground, maroon brand colour, thin gold detailing.

- Tokens live in the `@theme` block at the top of `src/index.css` (maroon/-deep/-soft/-wash, gold/-light/-bright/-wash, paper, ink/-soft, line, ruby, leaf, amber + gradients `bg-gold-sheen`, `bg-maroon-velvet`, shadows `shadow-card`/`shadow-lift`). Shared component classes are `@utility` rules there (`btn`, `btn-primary`, `btn-gold`, `panel`, `input`, `data-table`, `num`…).
- Fonts: `font-brand` Cinzel (wordmark, rate figures), `font-display` Cormorant Garamond (headings, money), Jost body. Display fonts must use lining figures — keep `lining-nums` on `num`.
- Avoid tracked ALL-CAPS labels except the brand wordmark; sentence case elsewhere.
- Motion respects `prefers-reduced-motion` everywhere.
- Photos are in `public/images/` (Pexels License; sources in `public/images/CREDITS.md`). Each photo is used once: sign-in = `model-teal-saree.jpg`, dashboard hero = `model-gold-saree.jpg`, bridal banner = `bride-portrait.jpg`; product categories map to photos in `utils/photos.ts`. New photos must be free-licence and added to CREDITS.md.
