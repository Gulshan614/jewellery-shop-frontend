# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Ground rules

- Work only inside this repository folder. Never list, read or change sibling folders or the parent directory.
- Commit only when asked, and never add a Claude / Claude Code co-author or attribution line to commits or PRs.
- The sign-in page is the owner's approved AURÉLLE design (black velvet, champagne gold, three-photo gallery; source in `Aurelle-Login-Reference/`). Keep it visually identical to that reference; make targeted tweaks only, and propose any redesign before doing one.
- The dashboard also follows a reference image the owner approved on 2026-12-31: emerald silk sidebar, ivory satin page, model banner with today's revenue, four financial cards. Keep that composition; the sales chart lives on Reports. At the owner's request the banner's background follows each photo's own backdrop, best sellers run the full width, and the header is a strip of the page's own silk (`aur-cloth`, a clipped copy of `app-ground`), so it never changes colour when the page scrolls; a gold hem and soft shadow mark its edge. Once the page scrolls it folds into one line: the greeting hides, the rates take its place and search becomes an icon. It keeps its full height in the page, so nothing jumps (`aur-line`, `--fold`). The folded line is see-through in the page's own colour: the silk at 62% over a soft blur (`--sheer`), with the sidebar's rounded corners and a gold hem that follows them. The owner turned down a solid block, a glow below the edge, and glass so clear that content smudged behind the text.

## Commands

Node 20+. All tools here are native (Vite 8 / Rolldown, Tailwind 4, TypeScript 7).

```sh
npm install
npm run dev         # http://localhost:5173, proxies /api to http://localhost:8080
npm run demo        # same app on built-in sample data, no backend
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

React 19 + React Router 7 + TanStack Query/Table (v8) + React Hook Form/Zod + Zustand + Recharts + framer-motion + GSAP (hero only) + React Three Fiber (ring only) + lucide-react.

- `src/api/` — axios client (`client.ts`: bearer token, 401 → sign out), `errors.ts` (backend `ApiError` → message + `fieldErrors`), one file per area (`auth`, `catalog`, `sales`, `admin`).
- `src/types/` — DTOs (`api.ts`) and enums (`enums.ts`). Enum values and `ORDER_STATUS_NEXT` must match the backend's Java enums exactly; `label()` gives human text.
- `src/auth/` — `AuthContext` (token + user in `sessionStorage`, or `localStorage` with Remember me, auto sign-out at JWT `exp`), `RequireAuth`, `RequireRole`, `AdminOnly`.
- `src/stores/` — Zustand, all persisted to localStorage: `ui` (saved look, look being previewed, sidebar), `settings` (shop, demo currency/tax, profit margin, branches), `cart` (POS), `studio` (records of the demo modules).
- **Demo modules** (`src/pages/studio/`: repairs, custom jewellery, old gold, purchases, suppliers, expenses, accounts; plus wishlist, loyalty and hallmark tags) have no backend endpoints. Keep them labelled as demo; when an endpoint appears, move that table to `src/api` and a query. `StudioPage` is the shared list/form; each module only describes its fields. The POS, collections and dashboard figures use the real API.
- `src/components/shell/` — sidebar, top bar, search (Ctrl K), alerts drawer, `nav.ts` (add new pages here). `src/components/appearance/` — the theme editor, used by the palette drawer and Settings. `src/components/dashboard/` — hero, four cards, charts, rates, best sellers, recent orders, 3D ring (`ring/` is plain three.js: the cut as facet planes, a ray-traced gem shader, lighting built in code; `Ring3D` is its thin React wrapper). `utils/insights.ts` derives the dashboard figures; profit is an estimate from the margin in Settings, taken on sales before GST (`beforeTax`), because the backend has no cost prices.
- `src/components/` — `Layout` (shell, bottom nav, page transition, intro), `PageBoundary` (shown when a page crashes or its code cannot be fetched), `ui.tsx` (PageHeader, Section, StatusBadge with per-status colour + icon, Modal, ConfirmDialog, Pagination, Field…), `Jewel.tsx` (gold line-art per jewellery category, `JewelBadge`), `RateBoard`, `PieceModal` (quick view), `motion.tsx` (`Tilt`, `Reveal`), `PaymentActions`.
- `src/pages/` — one file per route (see `App.tsx`; everything except sign-in is lazy-loaded).
- `src/utils/` — `format.ts` (INR, weights, dates incl. `friendlyDateTime`), `page.ts` (normalises the backend's three page shapes into `Paged<T>`), `hooks.ts` (`useCustomers`, `useActiveProducts`, `useAction` mutation + toast), `forms.ts` (`applyServerErrors`), `photos.ts` (`photoFor(piece)`: matches the name, then the category), `print.ts`.

### Backend quirks the client handles

- Three pagination shapes (custom `PageResponse`, `MetalRatePageResponse`, raw Spring `PageImpl`) → always go through `toPaged`.
- Customers, notifications, payments and low-stock come back as full lists → filter/page in the browser (`pageArray`).
- Inventory has no list endpoint → load stock per visible product (`useQueries`, 404 = "stock not set up").
- `OrderResponse` has only `customerId` → map names via `useCustomers().byId`.
- Invoice print HTML needs the auth header → fetched as text and opened from a Blob URL (`utils/print.ts`).
- Invoices can only be created for orders in CONFIRMED or READY_FOR_BILLING.

## Design system

Look: AURÉLLE, a luxury jewellery house. Default theme Royal Emerald & Silk Ivory, nine more, and a custom colour.

- **Themes are data, not CSS.** `src/theme/appearance.ts` holds the presets and `toCssVars`, which turns a look (sidebar, header, background, silk, gold, icons, active item, buttons, cards) into every CSS variable, including text colours that stay readable on whatever was picked. Add a colour there, never as hex in a page. `src/themes.css` holds the shell surfaces built from those variables (`aur-side`, `aur-silk`, `aur-head`, `aur-pearl`, `aur-card`, `aur-wall` for the banner, `aur-velvet` for the ring, `aur-cloth` for the header, `app-ground`). Panels that stick below the header use `top-22`, just under its folded line.
- Silk is four alpha-only WebP masks in `public/images/silk/`, tinted by CSS so they follow the theme.

- Tokens live in the `@theme` block at the top of `src/index.css` (brand = text, brand-solid = fills under white text, brand-deep/-soft/-wash, surface = cards, paper, ivory, gold/-light/-bright/-wash, ink/-soft, line, ruby, leaf, amber + gradients `bg-gold-sheen`, `bg-brand-velvet`, shadows `shadow-card`/`shadow-lift`). Never hard-code hex or `bg-white` in pages, or the dark and custom themes break. Shared component classes are `@utility` rules there (`btn`, `btn-primary`, `btn-gold`, `panel`, `input`, `data-table`, `num`…).
- Fonts: `font-display` Source Serif 4 (headings, money), Inter body, `font-logo` Cormorant Garamond (the AURÉLLE wordmark), `font-brand` Cinzel (rate board figures). Keep `lining-nums` on `num`.
- **Logo** (chosen by the owner from four options, 2026-12-31): a diamond cut from solid gold with a small spark, beside the name in `font-logo`. `src/components/shell/DiamondMark.tsx` draws it: the outline draws itself, the gold fills in facet by facet, then the spark. Its shades are `--gem-0` to `--gem-5` from `appearance.ts`, so it follows the theme. The tab and phone icons and the files in `brand/` match it. The sign-in page keeps its own line diamond. The owner turned down a logo made only of letters.
- Tracked capitals are only for the wordmark, the sidebar's section headings and the banner's label (as in the reference); sentence case elsewhere.
- Wide tables go in an `overflow-x-auto` box. When checking phones, compare `scrollWidth` with the device width: emulated phones widen `innerWidth` to fit overflowing content, which hides the problem.
- Motion respects `prefers-reduced-motion` everywhere.
- The sign-in page has its own look and fonts (Inter + Cormorant, framer-motion), with styles in `src/pages/login/aurelle-login.css` scoped under `.aurelle`, so none of it reaches other pages. Remember Me keeps the session in `localStorage` instead of `sessionStorage`. The backend has no password-reset endpoint, so "Forgot Password?" points people to their admin (`VITE_ADMIN_EMAIL`).
- Photos are in `public/images/` (Pexels License; sources in `public/images/CREDITS.md`). Each photo is used once: sign-in = `login/ring|earrings|pendant.webp` (owner-supplied, AI-generated), dashboard hero = `hero/*.webp` (`sapphire.webp` is cut from the owner's reference image); pieces map to photos in `utils/photos.ts`, with focal points in `index.css` for jewels that sit off centre. A new banner photo needs a plain backdrop with nothing cut off at its left edge, and its `wall` colour measured there. New photos must be free-licence and added to CREDITS.md.
