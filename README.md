# Window or Aisle

A responsive, mobile-first React + TypeScript client for the sibling Spring Boot project. Built around a restrained, architectural dark-editorial design system (`tokens.css` → `base.css` → `components.css` → `layout.css` → `features.css`) with zero extra UI framework bloat.

## Getting Started

Use Node 22.12+ and npm:

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Set `VITE_API_BASE_URL` to the backend API origin (public variable — never place secrets in frontend env vars). Configure the backend's `FRONTEND_ORIGIN` to match Vite (normally `http://localhost:5173`) and `API_ORIGIN` to match the API (normally `http://localhost:8080`). Use same-site HTTPS origins in production for the backend's `SameSite=Lax` refresh cookie. Serve `dist/` with an `index.html` fallback for client routes.

## Project Structure

```text
public/               # Minimal geometric favicon and static assets
src/
├── app/              # Root App router, RouteGuards, ErrorBoundary
├── assets/           # Locally bundled editorial photography
├── components/       # Shared UI primitives (Button, Card, BoardingPass, Field, Icon, Feedback)
├── features/
│   ├── auth/         # Auth API, useAuth hook, SVG launch splash, interrupted sign-in page
│   ├── landing/      # Editorial landing page, departure ledger, lounge & seating split
│   ├── profile/      # Onboarding API, validation, live preview card, ProfilePage
│   └── travel/       # Search API, validation, TravellerCard, TravelPage console
├── layouts/          # AppShell, slim frosted Header, compact Footer
├── lib/              # Validated env, ApiError, HTTP/CSRF/in-memory token client, QueryClient
├── styles/           # Layered design tokens, base, components, layout, and feature CSS
└── types/            # Domain TypeScript contracts
```

The original Stitch design reference (`window_or_aisle_landing_page.html`) is retained at the repository root for comparison.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium   # once
npm run e2e                       # set PLAYWRIGHT_CHANNEL=chrome to use local Chrome
```
