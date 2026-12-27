# Jewellery Shop — frontend

The web app for the jewellery shop management system. It talks to the Spring Boot backend in
[`jewellery-shop-management-system`](https://github.com/satyamsingh1401/jewellery-shop-management-system).

Built with React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router, TanStack Query,
React Hook Form + Zod, Recharts and three.js. The look follows a classic Indian jewellery
showroom: cream, maroon and gold, a live gold-rate ticker, a 3D gold necklace on the dashboard
and real jewellery photography.

## What it covers

| Area | Pages |
| --- | --- |
| Counter | Today (rate board, latest orders, payments to confirm, low stock), Orders, New order, Order detail, Invoice, Customers, Payments |
| Stock | Metal rates (rate board, history, metal value calculator), Products, Inventory (stock in, adjust, reorder level, movement history) |
| Tools | Bill calculator |
| Shop admin (ADMIN only) | Sales reports (charts + tables), Staff, Notifications, Audit log |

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
  keeps you signed in but closing the tab signs you out. The app signs out by itself when the
  token expires or the backend answers 401.
- **Errors.** Backend `fieldErrors` show on the matching form fields; the message is shown as a
  toast (`src/utils/forms.ts`, `src/api/errors.ts`).
- **Paging.** The backend returns three page shapes; `src/utils/page.ts` turns them into one.
  Customers, notifications and payments come back as full lists and are filtered in the browser.
- **Enums** in `src/types/enums.ts` must match the backend's Java enums, including the order
  status moves in `ORDER_STATUS_NEXT`.
- **Invoice printing** fetches the backend's HTML invoice with the auth header and opens it in a
  new tab, where the browser's print dialog saves it as PDF.
- **Theme.** Colours, fonts and gradients are Tailwind 4 `@theme` tokens at the top of
  `src/index.css`; shared component classes (`btn`, `panel`, `data-table`, …) are `@utility` rules
  in the same file.
- **3D necklace.** `src/components/three/NecklaceScene.tsx` is lazy-loaded on the dashboard, so
  three.js (~520 kB) only downloads there. Its look and motion are named constants at the top of
  the file. It sizes to its container, pauses offscreen and calms down under reduced motion.
- **Motion.** `src/components/motion.tsx` exports `Tilt` (3D tilt with a gold sheen) and `Reveal`.
  Everything respects `prefers-reduced-motion`.
- **Photos** live in `public/images/` (Pexels License; sources in `public/images/CREDITS.md`).
  `src/utils/photos.ts` picks a photo for each product category.
- **TypeScript 6 and 7 side by side.** Builds and `typecheck` use native TypeScript 7 (the
  `typescript7` alias). `typescript` stays on 6.x because typescript-eslint does not support
  TypeScript 7 yet; move ESLint over when it does.
