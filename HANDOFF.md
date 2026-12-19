# Bon & Bondoq · Handoff for 19 December 2026

## Classroom release — 19 December 2026

The [public repository](https://github.com/Adamss16306/Bon-Bondoq_Mobile_Application) contains a one-origin Expo web export and Node 24 API, Dockerfile, Railway configuration and a [Windows classroom download](https://github.com/Adamss16306/Bon-Bondoq_Mobile_Application/releases/tag/v1.1.0-classroom.1). The [Linux verification](https://github.com/Adamss16306/Bon-Bondoq_Mobile_Application/actions/runs/50534883695) passed including container replacement with the same SQLite volume. Windows packaging passed an isolated registration and relaunch check and a simulated private-network QR page check. Physical phone and real Wi-Fi checks remain outstanding. A public GitHub repository or release does not supply the running API. For cloud hosting, follow the [Railway setup](README.md#preview-from-github).

## Repository preparation — 19 December 2026

The active app and API belong in one repository. Start from the [checkout guide](README.md#start-from-a-github-checkout). The old extraction, design reference, machine reports, private history, signing credentials and databases stay local. A fresh checkout starts with an empty database. The [phone browser guide](README.md#open-in-a-phone-browser) covers a trusted local network. Cloud hosting is separate.

## Standard delivery and weather — 19 December 2026

The active app and API support free pickup, standard delivery (€2.90 across all branches) and drone delivery (€4.90 from Mitte in suitable weather). Standard delivery uses the existing two drop-offs and payment methods and has a van marker on the tracking map. The fee is provisional. Adjust `fulfilmentFees` in `mobile/src/types.ts` as needed. Restart the API when updating an older running copy. Only the drone depends on Open-Meteo. Checkout now shows available readings and a reason when the drone is disabled.

TypeScript, lint, 31 logic and backend tests and five focused browser scenarios passed. See [verification](docs/VERIFICATION.md). Tracking, payment and fulfillment remain simulated. No new archive or deployment was made.

## Running the right copy · 19 December 2026

Start both processes from the top-level `mobile/` directory using the [Windows startup guide](README.md#run-the-current-app-on-windows). The older extracted folder has a separate database and a role selector. Its servers can occupy the same ports. Check [the login screen and API](README.md#check-the-running-version) before debugging registration. Never copy the archived database over the active one. The latest [runtime check](docs/VERIFICATION.md#local-runtime-check--19-december-2026) confirmed the registration and tracking code on the local web server.

## Current workspace

Continue in `mobile/` and `backend/`. The existing `Bon-Bondoq-Shared-Release.zip` belongs to the earlier release. This update preserves that archive, the original Higgsfield source and the two matching branded copies. There are no new dependencies or deployments. See [setup](README.md), [recovery and timing](docs/SHARED_BACKEND.md#customer-signup-roles-and-recovery), [verification](docs/VERIFICATION.md) and [phase notes](docs/RELEASE_PROGRESS.md).

## Changes in this release

- `backend/server.ts`, `backend/cli.ts` and `backend/.env.example` add public customer registration, profile and reset tables, recovery and a configurable reserved domain. Existing accounts retain their roles. CLI administrators need a password of at least 12 characters. Registration requires at least eight. Login and session restoration use the database role. The default is no mail transport and no reset delivery.
- `mobile/src/auth.ts`, `screens/SignInScreen.tsx`, `state/store.tsx`, `i18n.ts`, `journeyMessages.ts` and `mobile/App.tsx` provide shared validation, responsive sign-in, registration and reset forms, role routing, private session cleanup, localized feedback and app-wide order notices.
- `mobile/src/delivery.ts` and `app/tracking/[id].tsx` use server-created order timestamps and account-owned orders. The 50-second delivery and 25-second pickup durations are configurable. `CheckoutScreen` opens tracking after delivery checkout. Pickup retains the receipt with a tracking button. `HistoryScreen` reopens both views. Tracking reads the earned points recorded at checkout.
- `components/TrackingMap.tsx`, `TrackingMap.web.tsx` and `routeArt.ts` render the illustrative route or pickup branch. `DeliveryTimeline`, `OrderHighlights`, `CatalogScreen` and `notifications/OrderNotices.tsx` handle visual progress, separate home cards and persisted in-app message cursors. Existing admin promotions remain separate.
- Added `mobile/tests/auth.test.ts`, `restart.test.ts` and `journey.e2e.ts`. Updated the shared, checkout and multilingual tests and isolated authentication fixture. Browser evidence in `docs/journey-{auth-ar,start,flight,end}.png` shows a narrow Arabic dark login and the English delivery journey. See the final report below for actual results.

## Next steps and limits

1. For the presentation, use a fictional customer, select Mitte and prepare the cart. Check the existing weather gate before the demo. If delivery is unavailable, use pickup or show the recorded browser screenshots. The tests supply controlled weather. Commercial fulfillment and payments are simulated.
2. Production recovery needs a private mail provider and corresponding UI copy. The optional local inbox holds a sensitive one-time code for one developer. Keep it outside the repository. SecureStore applies on native devices. Web preview uses browser storage. Cold starts require the API. Unsynced drafts can be lost. Keep clocks in sync because status uses the device time and stored server timestamp.
3. Verify physical iOS and Android startup, native map gestures, keyboard/autofill, accessibility, camera permissions, background/resume and actual remote push delivery with the required map keys, development builds and push credentials. Browser QR used synthetic frames and real decoding. Map tiles and the browser decoder fallback may need network access.
4. The previously documented expired-offer draft fallback, placeholder photography and unspecified package contents remain outside this update. Use another valid offer to replace an expired selection when possible.

## Verification on 14 December 2026

| Check | Result |
| --- | --- |
| TypeScript and ESLint | Both exited 0 |
| `npm test` | 29 passed, zero failed or skipped |
| Microsoft Edge via Playwright | 30 passed, zero failed, one intentionally skipped historical baseline |
| Expo exports | Web, Android and iOS JS/assets exported successfully |
| Emulator and physical devices | No runtime testing on these targets |

The local Playwright report covers the final workspace. Earlier runs guided corrections to a pickup receipt assertion and readiness windows for repeated page loads and startup. The existing opening playback, timing and media remain unchanged. SHA-256 values for all three hazelnut files match the December 10 record below.

The backend checks used real HTTP with isolated SQLite stores. The on-disk test closed and reopened SQLite and the server, authenticated with the previous session, recovered the order and retried the same checkout key without awarding additional points. A separate CLI smoke test provisioned an administrator, obtained the local inbox code in a temporary private file, reset the password and signed in again. The initial PowerShell request serialized a file object incorrectly. The successful retry sent the raw code as a string. Tests covered reserved-domain and role forgery rejection, duplicates, reset expiry and replay, logout, account separation, weather rules, QR claims, cart and offer behavior.

The [Arabic login](docs/journey-auth-ar.png) was reviewed at 340 × 690 in dark mode. The real-time 50-second walkthrough recorded the [start](docs/journey-start.png), [flight](docs/journey-flight.png) and [arrival](docs/journey-end.png). It checked all six status changes and exactly six distinct in-app messages, left and reopened tracking, verified both route endpoints and the earned points, reloaded the receipt, and checked two concurrent cards plus branch-only pickup. A separate controlled-clock scenario resumed mid-flight and at completion with blocked map tiles. Tests used fixture weather, test promotional transport and synthetic QR camera frames. No live delivery, email, charge, push receipt, emulator run, physical device run or installation was attempted.

## عرض الهاكاثون في 60 ثانية

جهّز حساب عميل تجريبي بفرع Mitte وطلبًا جاهزًا للتأكيد. تحقّق من ملاءمة الطقس قبل العرض. عند تعذّر التوصيل، اعرض الاستلام ثم صور الرحلة المسجّلة.

| الوقت | العرض |
| --- | --- |
| 0–5 | اشرح أن شاشة الدخول واحدة وأن الخادم يحدّد الدور. أكّد طلب التوصيل عند الثانية الخامسة. |
| 5–10 | أشر إلى رقم الطلب وظهور الطائرة عند الفرع. |
| 10–20 | انتقل للرئيسية واعرض بطاقة التحضير. |
| 20–30 | اضغط تنبيه التغليف للعودة إلى الخريطة واعرض المراحل المتبقية. |
| 30–45 | تابع حركة الطائرة، وحرّك الخريطة ثم أعد توسيطها. وضّح أن المسار محاكاة. |
| 45–55 | أشر إلى الوصول للمنطقة والاقتراب من الوجهة. |
| 55–60 | اعرض علامة النجاح والنقاط المكتسبة، وافتح الإيصال. |

---

## Archived handoff for the preceding shared release

### Earlier state and source of truth
Active source: mobile/ + backend/. Current workspace wins over PROJECT_CONTEXT.md history and archived Bon-Bondoq-Expo/. All previous uncommitted work preserved; no Git commits/reset/rebuild/redesign/deployment. A backup was kept locally. Original ZIP and video assets preserved.

## Completed
- Fixed ScanReceiptScreen empty-string View child using a boolean guard. Latest pre-fix trace already decoded QR and passed both 320-point/repeat confirmations; Expo error-toast then intercepted Cart. Existing complete QR test now passes. Original older missing-confirmation artifact's separate cause is not established; do not invent a decoder/Metro defect.
- Fixed browser fixtures: wait for actual failed map tile before asserting fallback; seed local device language for opening before online /me; close HTTP connections at backend teardown. Assertions/timeouts retained; no successful QR decoding/claim mocks. Native scanner unchanged.
- README and backend/verification docs now describe shared auth/SQLite, startup, env, browser/native distinctions and limitations. Added mobile/backend .env.example and Git exclusions.
- Packaging includes backend and all mobile/src (including src/data). First extraction caught an overbroad data exclusion; corrected to backend/data only, added full source coverage checks. Output is Bon-Bondoq-Shared-Release.zip; old archive untouched.

## Confirmed checks (10 December execution; final package validation continued afterward)
- npm run typecheck: passed (final workspace and corrected extracted package).
- npm run lint: passed after final source/test edits.
- npm test: 27 passed, 0 failed/skipped; real HTTP + isolated in-memory SQLite, domain/card/weather. No backend/domain source edits since.
- Focused QR: 1 passed; map/opening: 7 passed; navigation teardown repeat: 2 passed.
- Final npx playwright test --reporter=list,json: 28 passed, 0 failed, 1 intentionally skipped historical baseline, 4.1m. docs/playwright-shared-results.json. Earlier 25/3/1 and 27/1/1 runs retained as initial/teardown reports, causes fixed.
- npm run export:web and npm run export:native: passed. Web 1104 modules; Android 1777 / iOS 1781. JS/assets only, not binaries/devices.
- SHA-256 of all 3 hazelnut videos unchanged; original media integrated at 1x, completion-driven exit/fallback verified by browser suite.
- ZIP structural checks: CRC, required files, complete mobile/src, secret/runtime exclusions, all entries equal workspace bytes.
- Fresh extraction in a temporary directory, npm ci --no-audit --no-fund passed (869 packages). After packaging-only correction, refreshed extracted source with identical lockfile/dependencies; all extracted entries checked.
- Isolated extracted CLI/HTTP smoke passed: provision customer, login, 180 points, deny admin, persist language/location, restart process, restore SQLite/session, logout/401. Smoke DB is outside workspace/package. All temporary API processes and owned Metro stopped.

## Changed/new files
Modified: .gitignore; README.md; scripts/package_release.py; mobile/src/screens/ScanReceiptScreen.tsx; mobile/tests/{details-offers.e2e.ts,refinements.e2e.ts,authenticatedFixture.ts}; docs/{VERIFICATION.md,SHARED_BACKEND.md}.
New: HANDOFF.md; mobile/.env.example; backend/.env.example; docs/playwright-shared-{initial-results,teardown-results,results}.json; Bon-Bondoq-Shared-Release.zip. Executed tests refreshed docs screenshots (all filenames in VERIFICATION.md) and generated excluded mobile/test-results, dist-web, dist-native.

## Remaining limitations / next work
- Physical Android/iOS camera, permissions, installed-video startup, native maps, and genuine remote push/OS delivery still require devices and EAS/FCM/APNs/signing. No paid/cloud operation authorized or performed. Browser camera is synthetic input + real decoder; weather and push transport are fixtures.
- API required at cold start; unsynchronized drafts may be lost on reload. No fully offline account session.
- Known source-review issue (not executed/fixed here): expired selected offer retained by draft fallback; no explicit clear action. Another valid offer replaces it; recovery without another offer remains unresolved. Do not claim production readiness.
- Browser fallback decoder may fetch external ZXing WASM. Original demo addresses/prices, missing specific photography/package contents unchanged.
- Exact next action: use the verified release and README commands for native-device acceptance, or address the documented expired-offer recovery when requested. Do not redo passing browser/backend checks without relevant changes. Final distribution has 370 files; final documentation and archive byte checks are complete. No pending implementation step is implied beyond the limitations listed above.
