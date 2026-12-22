# Window or Aisle

A responsive, mobile-first React + TypeScript client for the sibling Spring Boot project. Built around a bespoke dark-luxury aviation design system (`tokens.css` → `base.css` → `components.css` → `layout.css` → `features.css`) with zero extra UI framework bloat.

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
public/               # Favicon and static assets
src/
├── app/              # Root App router, RouteGuards, ErrorBoundary
├── assets/           # Locally bundled editorial photography
├── components/       # Shared UI primitives (Button, Card, BoardingPass, Field, Icon, Feedback)
├── features/
│   ├── auth/         # Auth API, useAuth hook, SVG launch splash, interrupted sign-in page
│   ├── landing/      # Editorial landing page, filterable boarding feed preview, seat showcase
│   ├── profile/      # Onboarding API, validation, live preview card, ProfilePage
│   └── travel/       # Search API, validation, TravellerCard, TravelPage console
├── layouts/          # AppShell, frosted sticky Header, Footer
├── lib/              # Validated env, ApiError, HTTP/CSRF/in-memory token client, QueryClient
├── styles/           # Layered design tokens, base, components, layout, and feature CSS
└── types/            # Domain TypeScript contracts
```

The original Stitch design reference (`window_or_aisle_landing_page.html`) is retained at the repository root for comparison.

## Integration

The source contracts in `SecurityConfig`, `AuthController`, `CurrentUserController`, and `TravellerSearchController` define the integrations:

- Google login starts at `/oauth2/authorization/google` and returns to `/login/complete` or `/login/error`.
- Session restoration and logout bootstrap CSRF before credentialed `POST`s.
- Business requests use an in-memory bearer token with deduplicated refresh and single retry.
- `GET /api/v1/users/me` determines routing.
- `PUT /api/v1/users/me/profile` accepts `name`, `age`, `gender`, `profession`, and `interests` (`bio` omitted by agreement).
- `POST /api/v1/travellers/search` saves the itinerary and returns paginated public matches. Departures are interpreted in the displayed device time zone.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium   # once
npm run e2e                       # set PLAYWRIGHT_CHANNEL=chrome to use local Chrome
```
