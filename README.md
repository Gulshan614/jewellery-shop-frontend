# AURÉLLE — jewellery shop frontend

The web app for the jewellery shop management system. It talks to the Spring Boot backend in
[`jewellery-shop-management-system`](https://github.com/satyamsingh1401/jewellery-shop-management-system).

Built with React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router, TanStack Query,
React Hook Form + Zod, Zustand, Recharts, Framer Motion, GSAP and React Three Fiber. Ten themes and
a custom colour, with every surface adjustable, are in the palette drawer and Settings → Appearance.

## What it covers

| Area | Pages |
| --- | --- |
| Counter | Dashboard, Point of sale, Orders, New order, Order detail, Invoice, Payments, Customers |
| Collection | Collections (look-book), Products, Inventory, Metal rates, Quick estimate |
| Atelier (demo) | Custom jewellery, Repairs, Old gold exchange |
| Back office | Purchases, Suppliers and Expenses (demo); Accounts and Reports (ADMIN only) |
| Administration | Staff, Notifications and Audit log (ADMIN only); Settings |

**Demo modules** have no backend endpoints yet. They are marked "Demo" in the menu, start with sample
records and save to this browser's localStorage only (`src/stores/studio.ts`). The same goes for
wishlists, loyalty points, hallmark tags and everything in Settings. All other pages use the backend.
Profit figures are estimates: the backend stores no cost prices, so they apply the margin in Settings.

Sales staff do not see admin-only pages or buttons. The backend still checks every request, so
anything a staff member cannot do gets a 403 even if it is called directly.

The online UPI payment desk and the personal-UPI QR page stay as the backend's own static pages
(`/gateway.html`, `/personal-upi.html`). They are switched off unless the backend enables them.

## Run it locally

You need Node.js 20 or later.

```sh
npm install
npm run dev            # http://localhost:5173
```

The dev server forwards `/api` to the backend at `http://localhost:8080`, so you do not need any
CORS setup while developing. To point it at another backend, copy `.env.example` to `.env` and
set `VITE_DEV_BACKEND_URL`.

Start the backend first. With no MySQL or Kafka, the quickest way is the in-memory test profile
(Java 21):

```sh
cd <path-to>/jewellery-shop-management-system
./mvnw spring-boot:test-run -Dspring-boot.run.profiles=test
```

Then sign in as `admin@test.local` / `test-admin-pass`. That database is empty and is wiped when
the backend stops.

To see the app without any backend, run `npm run demo` and use one of the sign-ins shown on the page.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-checks and builds to `dist/` |
| `npm run preview` | Serves the built `dist/` locally |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript only |

## Deploying

1. Set `VITE_API_BASE_URL` to the backend's public URL, for example
   `https://jewellery-api.example.com`, then run `npm run build`.
2. Host `dist/` on any static host. Send unknown paths to `index.html` so links like
   `/orders/12` work after a refresh.
3. Add the frontend's URL to the backend's `CORS_ALLOWED_ORIGINS` environment variable.

## Notes for developers

- **Sign-in.** The token from `POST /api/auth/login` is kept in `sessionStorage`, so a refresh
  keeps you signed in but closing the tab signs you out, unless "Remember me" was ticked
  (`localStorage`). The app signs out by itself when the
  token expires or the backend answers 401.
- **Errors.** Backend `fieldErrors` show on the matching form fields; the message is shown as a
  toast (`src/utils/forms.ts`, `src/api/errors.ts`).
- **Paging.** The backend returns three page shapes; `src/utils/page.ts` turns them into one.
  Customers, notifications and payments come back as full lists and are filtered in the browser.
- **Enums** in `src/types/enums.ts` must match the backend's Java enums, including the order
  status moves in `ORDER_STATUS_NEXT`.
- **Invoice printing** fetches the backend's HTML invoice with the auth header and opens it in a
  new tab, where the browser's print dialog saves it as PDF.
- **Theme.** `src/theme/appearance.ts` holds the ten themes and works out every CSS variable from a
  look, including readable text colours. `src/themes.css` styles the shell from those variables;
  tokens and shared classes (`btn`, `panel`, `data-table`, …) are in `src/index.css`. The chosen look
  is kept in the browser's `localStorage`.
- **Dashboard banner** (`src/components/dashboard/Hero.tsx`). Each slide says how wide its photo may be
  for the banner's height, so faces and jewellery stay in frame on any screen. The photo's own studio
  wall carries on across the banner: `wall` is its colour where the photo begins, `shade` the same wall
  in shadow behind the text. The slides pause on hover, on focus, in a hidden tab and with reduced motion.
- **Best sellers** rank by revenue or units over 30 days, 90 days or a year. The backend ranks by
  revenue only, so the page asks for its maximum of 100 rows and ranks units itself.
- **The 3D solitaire** (`src/components/dashboard/ring/`) is plain three.js inside React Three Fiber.
  The stone is a real round brilliant described by its facet planes and ray-traced in a shader; the
  lighting is built in code, so nothing is downloaded. It loads when scrolled to, rests off screen, and
  falls back to a photograph without WebGL 2.
- **Pages load on demand**, and the rest are fetched quietly once the first has settled. If a page's
  code cannot be fetched, `PageBoundary` offers a reload.
- **Motion.** `src/components/motion.tsx` exports `Tilt` (3D tilt with a gold sheen) and `Reveal`.
  Everything respects `prefers-reduced-motion`.
- **Logo.** `src/components/shell/DiamondMark.tsx` draws the gold diamond and animates it once; its
  shades come from the theme. Ready-made files for print, documents and social media are in `brand/`.
- **Photos** live in `public/images/` (mostly Pexels License; sources in `public/images/CREDITS.md`).
  `src/utils/photos.ts` picks the photo that best fits a piece from its name, then its category.
- **TypeScript 6 and 7 side by side.** Builds and `typecheck` use native TypeScript 7 (the
  `typescript7` alias). `typescript` stays on 6.x because typescript-eslint does not support
  TypeScript 7 yet; move ESLint over when it does.
