# Authentication and tracking release · 14 December 2026

**Phase 6 complete** · [Handoff](../HANDOFF.md) · [Final verification](VERIFICATION.md). The entries below are chronological. The last one records the current handoff.

Phase 1 complete. Inspected the active SQLite schema, scrypt sessions, protected Expo Router routes, account store, promotional bridge, map adapters, receipt timeline, brand tokens and tests. No mail transport exists. Next implement shared validation, registration, automatic roles and single-use reset, then timestamp tracking, maps, in-app updates and acceptance checks. Previous release results do not cover this release.

### Phase 2a · 14 December 2026

Added shared auth validation, SQLite profiles and hashed, expiring single-use reset records, CLI-only development inbox, credential-only login and session cleanup. Files: backend/{server,cli}.ts, mobile/src/auth.ts and state/store.tsx. No test claims yet.

Next — Implement localized authentication screens, then exercise the API.

### Phase 2 · 14 December 2026

Unified SignInScreen, register and recovery views, localized inline validation, mobile autofill, strength indicator and automatic role routing wired. Added journeyMessages.ts and i18n.ts integration. Testing scheduled in phase 6.

Next — Implement shared timestamp progress and dedicated order route.

### Phase 3 · 14 December 2026

Added delivery.ts timestamp stages, DeliveryTimeline components, protected tracking/[id] route, CheckoutScreen delivery navigation and HistoryScreen links. Pickup fee hidden. No changes to order accounting. Phase 2 typecheck passed.

Next — Connect platform maps to the same progress calculation.

### Phase 4 · 14 December 2026

Connected TrackingMap.tsx, TrackingMap.web.tsx and shared routeArt.ts to saved branch/dropoff coordinates. Added fit, manual override, recenter, drone easing, pickup branch and motion preferences. Native interaction awaits device testing.

Next — Add order notices, home cards and completion.

### Phase 5 · 14 December 2026

Integrated OrderNotices in App.tsx and independent OrderHighlights cards in CatalogScreen. Delivery completion shows order points and receipt actions. Local stage cursors are scoped to each account. Promotional pushes are unchanged.

Next — Run automated and visual acceptance checks, address findings and update handoff.

### Phase 6a · 14 December 2026

28/28 unit, domain and SQLite HTTP tests passed, including role escalation rejection, reserved registration, token expiry and replay, precise stage boundaries, coordinates and accounting. Static checks passed for the application before final test additions. Updated checkout and role browser assertions for the new routes.

Next — Run the expanded browser suite, evaluate the full real-time flight and finish release notes.

### Phase 6b · 14 December 2026

First complete Edge run passed 27 scenarios including live 50-second movement, all six unique notices and customer recovery. Three failures involved two launch observation deadlines and a pickup test looking for the delivery route after successful QR redemption. Corrected the test target, aligned waits with the existing launch fallback and adjusted drone alignment after screenshot review. Added disk-backed SQLite restart coverage.

Next — Verify fixes, rerun web acceptance, exports and final checks.

### Phase 6c · 14 December 2026

29/29 logic and server tests passed including SQLite restart. Second complete browser run passed 29, including QR, the six opening variants and recovered order notices. One repeated page-load check timed out in the Arabic startup loader with successful /me responses. Adjusted only that test’s readiness window. All three media SHA-256 hashes match the prior verification.

Next — Collect final Playwright report and web/Android/iOS export results. Update HANDOFF and verification.

### Phase 6 · 14 December 2026

Completed the authentication and tracking scope in the workspace. TypeScript and ESLint exited 0. All 29 logic/backend tests and all 30 active browser tests passed with one historical skip. Expo web, iOS and Android exports succeeded. Verified all native bundle references, the 50-second walkthrough screenshots, the isolated CLI recovery flow and original media hashes. Updated README, SHARED_BACKEND, VERIFICATION and HANDOFF. The prior release ZIP is historical.

Next — For a native demo, test camera, motion, map gestures, startup and push on configured devices. For production recovery, configure a mail transport. See HANDOFF.md for the exact remaining limits.

### Local startup · 19 December 2026

Found both services running from the extracted release. Switched to the top-level app and API and verified the served registration and tracking code. Updated README, SHARED_BACKEND, VERIFICATION and HANDOFF. See the [startup instructions](../README.md#run-the-current-app-on-windows) and [verification scope](VERIFICATION.md#local-runtime-check--19-december-2026). No changes to application code or archived files during this check.
