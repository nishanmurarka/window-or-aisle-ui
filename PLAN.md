# Window or Aisle — React UI Implementation Plan

## 1. Objective
Build a responsive, mobile-first React UI for a platform that helps travelers discover fellow travelers with matching journeys and interests. Integrate with the existing Spring Boot API; do not reimplement backend authentication or business logic.

## 2. Project setup
- Use React, TypeScript, Vite, React Router and TanStack Query.
- Use a centralized API client and environment-configured API base URL (`VITE_API_BASE_URL`). Provide `.env.example`; never expose secrets in frontend variables.
- Organize code into `app/`, `features/auth/`, `features/profile/`, `features/travel/`, `components/`, `lib/` and `styles/` under `src/`.
- Inspect the existing HTML reference before implementation. Reuse its palette, typography, spacing and visual identity through shared CSS variables and reusable components. Do not copy static markup blindly.
- Inspect backend OpenAPI/Swagger documentation or source before integration. Confirm endpoint paths, payloads, authentication flow, profile completion flag and validation rules. Do not invent API contracts; document blockers.

## 3. Mobile-first design
- Design for 320–430px mobile widths first, then adapt to tablets and desktops.
- Use responsive layouts, touch-friendly controls (at least 44px where practical), accessible labels, visible focus, sufficient contrast and no horizontal overflow.
- Build reusable buttons, inputs, cards, navigation, loading indicators and error states. Avoid unnecessary dependencies and large assets.

## 4. Launch animation
- Create a lightweight splash screen: black background, airplane silhouette flying across the screen with a subtle trail and Window or Aisle branding.
- Prefer CSS transforms and SVG; keep animation around 1–1.5 seconds. Show once per browser-tab session, not on every route change.
- Initialize authentication concurrently; never block API calls for animation. Respect `prefers-reduced-motion` and provide a static fallback. No artificial delay beyond the splash duration.

## 5. Authentication and routing
- Provide a public landing/home page (`/`) with a clear Sign in with Google action.
- Use the existing backend Google authentication flow and its configured callback/redirect contract. After successful authentication, return to `/` and call `GET /api/v1/users/me`.
- Maintain explicit auth states: initializing, unauthenticated, authenticated/incomplete, authenticated/complete, and error.
- If profile is incomplete, redirect to `/complete-profile`. Otherwise render the authenticated home page. Prevent protected content flashing before auth initialization completes.
- Protect onboarding and travel routes with centralized route guards. Redirect unauthenticated users to sign-in; incomplete users to onboarding. Avoid redirect loops.
- Follow the existing backend token contract. If it uses short-lived access tokens and HttpOnly refresh cookies, keep access tokens in memory, restore sessions through the documented refresh endpoint, and use credentials only where required. Deduplicate concurrent refresh requests and retry a failed request at most once. Do not persist tokens in localStorage or sessionStorage. Follow backend CSRF/CORS requirements.
- Treat 401 as an authentication issue, 403 as authorization failure, and network/5xx errors as recoverable errors, not automatic logout. Implement logout using the documented backend contract.

## 6. Profile onboarding
- Create `/complete-profile` with fields for name, age, gender, occupation, interests (multi-select or chips), and a short bio. Add other fields only when supported by the backend contract.
- Prefill available profile data from `/api/v1/users/me`, including Google-provided details if returned.
- Validate required fields, ranges and lengths according to backend rules. Display inline errors and preserve entered values on failed submissions.
- Submit using the documented profile create/update endpoint. Disable duplicate submissions and show progress.
- On success, invalidate/refetch the current-user query. Redirect to `/` only after the backend confirms profile completion; otherwise show actionable feedback.

## 7. Authenticated home
- Show a personalized welcome and a prominent travel-details form or entry point.
- Support origin, destination, travel date, airline and other itinerary fields according to the backend contract.
- Provide a Find Fellow Travelers action, enabled only when required inputs are valid. Integrate itinerary and matching APIs if available; otherwise implement clearly labeled UI scaffolding without fabricated results.
- Provide loading, empty, error and success states. Do not expose sensitive booking or profile data unnecessarily.
- Keep chat, ticket verification, advanced matching and other future features outside this initial scope.

## 8. Engineering and testing
- Use TanStack Query for server state; keep local UI/form state local. Avoid Redux unless justified by actual complexity.
- Centralize request handling, typed API models and error mapping. Keep components small and avoid duplicate requests. Lazy-load noncritical routes where useful.
- Add ESLint, formatting, type checking and a production build. Test critical flows with Vitest/React Testing Library and Playwright (mock API responses in automated tests where necessary).
- Verify mobile layouts, Google sign-in integration, session restoration, incomplete-profile redirects, profile submission failures, successful onboarding, expired sessions, logout and reduced-motion behavior.

## 9. Implementation order and acceptance criteria
1. Inspect HTML reference and backend contracts; record missing dependencies or decisions.
2. Scaffold project, design tokens, shared components and responsive navigation.
3. Implement splash screen, authentication, current-user query and route guards.
4. Implement profile onboarding and submission.
5. Implement authenticated home and travel entry flow.
6. Run tests, lint, type checks and production build; document setup and environment variables in README.

The initial release is complete when a mobile user can open the app, sign in with Google, complete a missing profile, return to the authenticated home and enter travel details. Existing backend functionality must remain unchanged. Do not claim end-to-end integration for APIs that are unavailable or unverified.
