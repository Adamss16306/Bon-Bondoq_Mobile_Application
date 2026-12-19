# Authentication and order tracking

## Delivery options — 19 December 2026

TypeScript and lint passed. All 31 logic and backend tests passed, including all three branches, both delivery payment methods, persisted orders, invalid checkout input and idempotent standard checkout without weather access. Five focused Playwright cases passed against an isolated test backend. They covered pickup and both drone payments, card checkout from product detail, an offer and delivery progress, changing weather at checkout, and standard delivery during simulated strong winds (32 km/h with gusts of 52 km/h). The last case verified the drone was disabled, toggled pickup to remove the fee, completed a €7.39 PayPal order, checked the van, then checked arrival, receipt and points after reload. The local SQLite API responded to `/auth-config` after the test backend stopped. This run did not cover physical devices or the full browser suite.

## Local runtime check · 19 December 2026

Both listeners initially ran from the older extracted release. The active web bundle on port 8082 now includes the registration button in all three languages, the order tracking screen and the delivery completion screen. The API on 8787 returned the current configuration and rejected an empty registration with HTTP 400 and `fieldRequired`. No account was created by this check. This check used HTTP and the served JavaScript bundle. The earlier browser and SQLite tests are listed separately below.

After the December 14 registration button adjustment, TypeScript, lint, 29 backend and logic tests and three targeted browser scenarios passed. The focused browser check covered the full registration button at 320 × 568 in all three languages. A separate browser run verified customer registration, login, session restoration and administrator access on the workspace SQLite database.

## Verification on 14 December 2026

| Check | Result |
| --- | --- |
| TypeScript and ESLint | Both exited 0 |
| `npm test` | 29 passed, zero failed or skipped |
| Microsoft Edge via Playwright | 30 passed, zero failed, one intentionally skipped historical baseline |
| Expo exports | Web, Android and iOS JS/assets exported successfully |
| Emulator and physical devices | No runtime testing on these targets |

The local Playwright report covers the December 14 full-suite run before the separate registration button adjustment. Earlier runs guided corrections to a pickup receipt assertion and readiness windows for repeated page loads and startup. The existing opening playback, timing and media remain unchanged. SHA-256 values for all three hazelnut files match the December 10 record below.

The backend checks used real HTTP with isolated SQLite stores. The on-disk test closed and reopened SQLite and the server, authenticated with the previous session, recovered the order and retried the same checkout key without awarding additional points. A separate CLI smoke test provisioned an administrator, obtained the local inbox code in a temporary private file, reset the password and signed in again. The initial PowerShell request serialized a file object incorrectly. The successful retry sent the raw code as a string. Tests covered reserved-domain and role forgery rejection, duplicates, reset expiry and replay, logout, account separation, weather rules, QR claims, cart and offer behavior.

The [Arabic login](journey-auth-ar.png) was reviewed at 340 × 690 in dark mode. The real-time 50-second walkthrough recorded the [start](journey-start.png), [flight](journey-flight.png) and [arrival](journey-end.png). It checked all six status changes and exactly six distinct in-app messages, left and reopened tracking, verified both route endpoints and the earned points, reloaded the receipt, and checked two concurrent cards plus branch-only pickup. A separate controlled-clock scenario resumed mid-flight and at completion with blocked map tiles. Tests used fixture weather, test promotional transport and synthetic QR camera frames. No live delivery, email, charge, push receipt, emulator run, physical device run or installation was attempted.

## Previous shared release · 10 December 2026

This historical section describes the December 10 mobile and backend source. Older reports below are historical evidence, not proof for this version. All accounts/receipts used by automated tests are fictional; SQLite was in memory. No real payment, delivery, paid service, cloud build or deployment was performed.

### December 10 results

| Command (from mobile/) | Actual result |
|---|---|
| `npm run typecheck` | Passed, exit 0; repeated after final source/test edits |
| `npm run lint` | Passed, exit 0; repeated after final source/test edits |
| `npm test` | 27 passed, 0 failed/skipped; backend/domain/card/weather tests |
| `npx playwright test shared-release.e2e.ts -g 'admin receipt QR' --reporter=list` | 1 passed after fix; also passed in final suite |
| `npx playwright test details-offers.e2e.ts refinements.e2e.ts -g 'blocked map tiles\|opening translated overlay' --reporter=list` | 7 passed |
| `npx playwright test refinements.e2e.ts -g 'distinct destination icons' --reporter=list --repeat-each=2` | 2 passed |
| `npx playwright test --reporter=list,json` | Final: 28 passed, 0 failed, 1 intentionally skipped (4.1m) |
| `npm run export:web` | Passed, exit 0; dist-web, 1104 modules |
| `npm run export:native` | Passed, exit 0; Android 1777 / iOS 1781 modules, dist-native |

The skipped test is the historical pre-fix baseline reproduction. No requested current browser scenario was skipped. Install emitted deprecation notices for pinned text-encoding/ESLint; Node emitted its SQLite experimental warning. These did not fail checks; no dependency upgrades were made. The QR test uses synthetic camera input and real decoding. Push transport and weather are test fixtures, not live-service evidence.

## Diagnosed failures and fixes

1. QR: the latest pre-fix trace passed both ?Purchase points added: 320 points? and repeat-scan confirmation, then Cart (1) was blocked by Expo's error toast. ScanReceiptScreen's `(result || error) && ...` returned an empty string directly inside View. Changed only that guard to boolean. The full existing QR test passed (16.7s), and passed in both broad runs. It decodes real QR pixels using Expo Camera and claims against the real HTTP/SQLite backend. No native scanner changes, fake decode callback, Metro override or successful-response mock was introduced. The older missing-confirmation artifact is not enough to establish a separate decoder defect; the existing SVG-to-PNG fixture already decoded successfully when this continuation ran it.
2. Map fallback test: the 5-second message assertion included authentication and lazy Leaflet initialization; trace showed tile failures only near the deadline. Wait for the injected tile request failure, then assert the same message and shopping action. Focused case passed.
3. Opening-language fixture: backend language alone does not define device preferences before /me returns. Seed the existing local language preference for the startup test. All six unchanged text/layout/poster/video assertions passed with the map case: 7 passed (25s). App timing and media were not changed.
4. Test backend shutdown: one broad run completed navigation assertions but timed out waiting for HTTP connections in fixture teardown. Close the listener and its test-only connections before SQLite. Focused navigation repeat: 2 passed (1.2m). No assertion or test timeout was removed or relaxed.

Initial broad run: 25 passed, 3 failed, 1 skipped (5.1m); `playwright-shared-initial-results.json`. Second broad run: 27 passed, 1 teardown failure, 1 skipped (4.2m); `playwright-shared-teardown-results.json`. Final report: `playwright-shared-results.json`.

## Seven release areas and regression coverage

| Area | Executed automated coverage | What it does not prove |
|---|---|---|
| Authentication, roles, location and account ownership | shared-release role/account flow; real HTTP backend rejects role mismatch, unauthorized admin access and cross-account orders; client reload/switching | Production hosting/security audit, real multi-device network deployment |
| Admin offers and notifications | two-browser admin publication, deduplicated send, consent/device ownership, deep link and same discount in checkout | Real Expo delivery, OS banner, background/cold-start notification on phone; push transport is injected |
| Paid receipt QR and loyalty | generated admin QR -> synthetic camera frames -> real Expo decoder -> /claim; +320 once, repeated scan, Claimed status, reward checkout; backend competing accounts, invalid/expired claims | Physical camera focus/lighting, native permissions, Android/iOS scan behavior |
| Weather eligibility | good, wind, rain, stale/missing fixtures, revalidation, removed fee, retained cart, explicit pickup confirmation; server checks again | Live Open-Meteo availability on a presentation network; aviation safety |
| Order progression | persisted creation-time stages after reload; completed stages remain completed; pickup and drone labels | Actual fulfillment or GPS |
| Customer navigation and retained commerce | four tabs/no guide; multilingual search, exact recipe name/options, favorites, cart merging/review, cards/PayPal/pickup, saved receipts, reward reservation, failed order save/retry, RTL/dark/drawer/maps | Exhaustive offline recovery or physical-device ergonomics |
| Original opening | 1x, ~4.04-second duration, impact visible after 2.8s, ended-driven exit even when /me fails; translated overlay, reduced-motion poster, missing-media fallback | Installed APK/IPA cold startup and native video decoder behavior |

## Media integrity

SHA-256 checked against the pre-change inventory; all three videos unchanged:

- `docs/hazelnut-source.mp4`: `536d94cef44c5e98ba399ee53ae74567e6f972829dfcf67e7ce8db906eb631c4`
- `docs/hazelnut-branded.mp4`: `19ef85cc943cc22503d70e3dc02f4311b1547cfc4b31c9768b564bf28be6d379`
- `mobile/assets/hazelnut-opening.mp4`: same branded hash.

No generation, editing, rebranding or credits used. The prior source backup was retained locally and the old ZIP/unpacked release was not replaced.

## Remaining limitations / native checklist

- No physical Android/iOS device, emulator, APK or IPA was tested. Native JS/asset exports, if listed above, are not binary builds or device execution.
- Verify native camera permissions (grant/deny/retry), scan/re-scan and another customer on two phones; verify no order/payment is created by a claim.
- Configure EAS project, FCM/APNs and signing before remote push testing. Record published, Expo ticket accepted, and actual OS receipt separately. Test background and cold-start deep links, opt-out and logout.
- Test installed opening at normal/reduced motion and offline startup. The media is local; authentication and shared operations require the API. Cached drafts are not an offline account session; unsynchronized edits may be lost on reload.
- Source-review issue remains: an expired selected offer is retained by backend draft fallback and there is no explicit clear-offer action. Another valid offer can replace it; checkout recovery when none exists is unresolved and was not executed as an acceptance case. Do not describe this build as production-ready.
- Browser QR fallback may fetch ZXing WASM from its dependency's CDN where native BarcodeDetector is absent. Browser tests validate the current network environment, not disconnected decoder initialization.
- Maps require external tiles (web) / Android key (standalone); real addresses, package contents and replacement blend/pecan photography remain unavailable source material.

## Changed and added files

Source/configuration: `mobile/src/screens/ScanReceiptScreen.tsx`, `mobile/tests/details-offers.e2e.ts`, `mobile/tests/refinements.e2e.ts`, `mobile/tests/authenticatedFixture.ts`, `scripts/package_release.py`, `.gitignore`.

Documentation/templates: `README.md`, `HANDOFF.md` (new), `docs/VERIFICATION.md`, `docs/SHARED_BACKEND.md`, `mobile/.env.example` (new), `backend/.env.example` (new).

Reports: new `docs/playwright-shared-initial-results.json`, `docs/playwright-shared-teardown-results.json`, `docs/playwright-shared-results.json`. Generated test-results and exports are excluded from distribution. The following existing docs screenshots were refreshed by executed tests:

`card-validation.png`, `checkout-card.png`, `checkout-paypal.png`, `confirmation.png`, `drawer-ar.png`, `favorite-dark.png`, `home-320-reduced-motion.png`, `manual-card-ar-dark.png`, `map-navy-pins.png`, `opening-message-ar.png`, `opening-message-de.png`, `opening-message-en.png`, `payment-dark.png`, `recipes-ar-dark.png`, `release-card.png`, `release-detail-blend-ar-dark.png`, `release-detail-blend-de.png`, `release-detail-drink-ar.png`, `release-detail-drink-de.png`, `release-drawer-ar.png`, `release-drawer-de.png`, `release-map.png`, `release-offer-receipt.png`, `release-receipt.png`, `shared-account-history.png`, `shared-admin-offer.png`, `shared-admin-qr.png`.

## Distribution verification

`python scripts/package_release.py` creates `Bon-Bondoq-Shared-Release.zip` without overwriting the old archive. It verifies ZIP CRC, required files, every file in mobile/src, exclusions and byte equality with the workspace. Runtime backend/data is excluded; mobile/src/data is required. All original video bytes remain unchanged. Source, backend, lockfile, templates, reference assets, current reports and documentation are included; credentials, local dotenv files, DB/WAL/SHM, dependencies, generated exports and test traces are excluded.

Extracted into a fresh isolated directory. Actual checks:

- `npm ci --no-audit --no-fund` in extracted mobile/: passed; 869 packages installed from the unchanged lockfile.
- Initial extracted typecheck and provisioning failed because the first packaging rule incorrectly excluded all directories named data. Corrected the rule to backend/data and added complete mobile/src coverage. Regenerated and re-extracted source; retained only the already installed dependencies (lockfile unchanged). Every extracted archive file was byte-checked.
- `npm run typecheck` in the corrected extracted mobile/: passed, exit 0.
- Extracted CLI smoke used `node node_modules/tsx/dist/cli.mjs ../backend/cli.ts account` (same entrypoint as npm run backend:account), a random temporary password and an isolated BB_DB. Provisioning passed. Started CLI on an unused local port, verified login/180 points, rejected customer admin access, saved language/location, stopped and restarted the process, recovered both session and SQLite state, then logged out and verified 401. Both processes stopped; no normal application DB was touched.
- The owned Metro server was stopped after verification. Temporary test credentials were never printed. Temporary extraction/dependencies and fictional smoke DB remain outside the workspace and package.

No further application source changed after the passing 28-case browser suite. Final regeneration after documentation changes repeats all structural/byte checks; no claim of an APK/IPA install is made.

---

# Six refinements — observed verification, 7 December 2026

This section supersedes the earlier release results retained below. Platform: Windows, Microsoft Edge 158.0.4370.61 headless through Playwright 1.65.2; Expo 58 / RN 0.88. No physical phone or emulator was used.

## Failed tests investigated and fixed

The resumed report contained **10 passing UI tests and 3 failures**. The first actual error was a strict locator resolving two accessible hamburger buttons: one in the shared header and one in the product modal. Details now render as a normal Expo Router route within the existing shell, retaining a bounded scroll area and action footer. The duplicate trigger and inline language/theme controls are removed; the single header drawer changes settings without unmounting the detail's selected options.

The remaining card failure was an interaction bug: blur-time validation inserted the security-code error and moved Confirm during the tap, leaving focus on the button. Validation now runs on submission and uses stable field refs to focus the first invalid input after errors render. The same invalid-field/cart/order assertions passed after the fix; they were not weakened. The diagnostic script used fictional data, logged only focus target IDs, and was removed afterward.

## Web checks

- Offers uses the existing Ionicons price-tag icon; History uses a receipt icon; Cart retains its bag icon. Drawer labels/accessibility names remain translated. Both destination icons were checked in the rendered drawer.
- Product cards/details have no language or theme controls. Drawer changes preserve 500 g / fine / light cardamom and the €18.00 cart price. Drink/blend detail checks pass at 320 px in Arabic/German; Arabic card fields remain LTR in dark mode.
- All five map pins are navy. Selecting Kreuzberg then Charlottenburg leaves them navy, with marker taps, list selection and camera focus working. The existing second-selection-during-active-zoom regression and blocked-tile fallback also pass.
- Missing fields, unsupported length, invalid Luhn number, invalid month, expired date, short and malformed security code show inline errors, focus the relevant field, retain the cart, and create no order.
- Valid fictional Visa entry formats as typed/pasted. Navigating away from checkout and returning shows empty sensitive fields. Double Confirm creates exactly one €9.39 order. History survives reload with only `Visa •••• 4242`; raw cardholder/number/expiry/security-code fields are absent from the saved snapshot. Observed browser request URLs/bodies and console messages contain none of the fictional name/full number/expiry values.
- Arabic, German and English opening text is rendered on the actual opening video and Reduce Motion poster. Six checks assert exact text, top safe-area placement, white text on a dark panel, and the expected video/poster state. Startup timing is unchanged. Screenshots were visually reviewed in all three languages: the cup/logo remain unobstructed. Existing MP4-failure and browse/search fallback checks remain active.
- The rendered catalog, Stores, cart, History, Rewards, Offers and guide were inspected automatically in all three languages for retired technical/prototype wording. New and legacy receipt presentation uses customer wording without modifying saved item prices, identifiers or user-written recipe names. Pickup/delivery remain explicitly unavailable; checkout retains “No charge will be made.”
- Existing pickup/PayPal/card totals, order persistence, rewards reservation/removal/failure recovery, offer discounts, favorites and saved-blend flows pass in the full suite.

Final full UI result: **22 passed, 1 historical reproduction skipped, 0 failures, 0 flaky tests**, in **181.4 seconds**. This includes the strengthened populated-receipt check in Arabic, English and German after purchase and reload. The affected test also passed independently before the full run. Command from `mobile/`: `npm run test:e2e -- --reporter=list,json`, using the running Expo web server at `http://localhost:8082`. Machine-readable results are in `playwright-refinements-results.json`. The skipped baseline is the old broken-drawer reproduction, not a current acceptance omission.

## Code checks

`npm run typecheck` and `npm run lint` passed with no errors/warnings. `npm test` passed **24/24**. Card logic covers Visa/Mastercard/Amex lengths, Luhn, expiry through the end of the month including leap day/year rollover, security-code lengths and safe receipt construction. The prior 20 business/notification workflow tests remain intact.

Fictional inputs only: Alex Example, Visa `4242 4242 4242 4242`, expiry `12/40`, security code `123`. `CardForm.tsx` owns raw fields only in component state. `payments/card.ts` returns just brand/last4; `domain.confirmOrder` retains the existing durable checkout transaction. No payment gateway, server call or analytics was added.

The bundled hazelnut MP4/poster and home MP4 hashes remain unchanged. No media generation or credit use occurred. Earlier export/build-configuration checks below predate these six refinements; they are not claimed as a new installed native build or a new native runtime check.

## Phone/emulator checks

**None performed.** No accessible adb, standard Android SDK installation or running emulator was detected. This Windows environment has no iOS Simulator. Browser dimensions do not count as a phone test.

Shortest remaining device checks (use README's Expo Go/development commands; use an installed preview build for offline launch):

| Check | Short steps and expected result |
|---|---|
| Native card focus/keyboard and clearing | Add White Mocha at Mitte → drone → Alexanderplatz → Bank card. Fill the fictional values above, then try number ending `4241`, expiry `01/20`, and code `12` separately. Confirm each: inline error, focused field, cart unchanged. Use valid values and double-tap Confirm: one masked receipt. Leave checkout before confirming and return: all four fields empty. |
| Drawer/settings/Android Back | Open a blend, select 500 g/fine/light cardamom → hamburger → Arabic + Dark → close. Options/€18 remain. Reopen and press Android Back once: only the drawer closes. Check TalkBack/VoiceOver returns focus to the trigger. |
| Native pins/camera | On Android use a build with the map provider key (or Expo Go); open Stores without location permission. Select two list locations rapidly, then tap their pins: navy pins, matching name/camera; no gold dots. With networking off, use the list. |
| Offline opening and safe area | Install preview APK, open once, then enable airplane mode/Wi-Fi off and force-close/reopen. Check original logo/cup video and translated overlay, then Home. Repeat Arabic/German/English; enable Reduce Motion and repeat for the still poster. Opening must run only once per cold launch. |
| Notification preservation | Enable Offers, grant permission, press Home and wait about 20 seconds. Tap the OS offer: Offers opens. Add White Mocha and verify €4.04 pickup / €8.94 drone. Opt out before a pending offer fires to check cancellation. No native OS delivery/tap test has been performed here. |

## Evidence and handoff

`playwright-refinements-results.json` contains the final full UI report. Screenshots: `opening-message-ar.png`, `opening-message-de.png`, `opening-message-en.png`, `manual-card-ar-dark.png`, `card-validation.png`, `map-navy-pins.png`, and the updated detail/receipt captures. README documents launch commands, manual fictional card entry, original ID meaning, storage boundaries and presenter steps.

<!-- Previous release verification -->

# Verification — release 1.1, 7 December 2026

Environment: Windows, Node 24.13.1, Expo 58.1.1 / React Native 0.88.1, Playwright 1.65.2 with Microsoft Edge 158.0.4370.61 headless. Browser viewports: 390×844 and 320×740. A narrow browser viewport is not a phone test.

## Resume failure investigation

The interrupted combined run had 10 passing tests and one failure. The first error was a Playwright strict-mode selector resolving two `local-video-cover` elements: the opening poster and the home poster during transition. The test now waits for `opening-scene` to disappear before asserting the home fallback. The next exposed assumption was that reload returned Home; Expo Router correctly retained `/catalog`. The test now uses the Home tab before reloading with MP4 requests blocked. All original fallback, search, empty-state, reset and narrow-layout assertions remain.

The existing map fix was then tested more strictly: a MutationObserver detects Leaflet's actual `leaflet-zoom-anim` class, and dispatches the second location list button while the 250 ms transition is active. That test failed: the label changed but the camera stayed on the first point. `stop()` did not cancel CSS zoom. `MapCanvas.web.tsx` now retains the newest selection and applies it at `zoomend`; the test verifies the second marker is within 4 pixels of the map center, after the old animation has finished. It passed after the fix. Normal pan/zoom remains enabled.

One subsequent full run timed out at app startup while lint/doctor ran concurrently; the saved screenshot showed the loading screen, before any shopping interaction. The exact affected recipe test passed alone, without weakened assertions. Final suite runs are isolated from heavy build/lint work and app edits.

## Web acceptance checks

Final isolated run: **12 passed, 1 historical test skipped, 0 failures, 0 flaky tests**, in 92.4 seconds. Command from `mobile/`: `npm run test:e2e -- --reporter=list,json`, with the existing Expo server at `http://localhost:8082`. The machine-readable Playwright report is kept locally. No acceptance assertion was removed or relaxed.

Active checks retained/extended in `mobile/tests/`:

| Test area | What the browser checks actually exercise |
|---|---|
| Purchase → History | Product details → demo card → Alexanderplatz; €4.49 + €4.90 = €9.39; double confirm creates one order; History receipt has the same reference/total after reload |
| Reward → Cart | 500-point eligibility fixture; add/remove/re-add; reload reservation; injected localStorage failure leaves cart/500 points/no order; retry gives one €0 receipt and one 500-point deduction |
| Fulfillment | Mitte pickup €4.49; card/Alexanderplatz and PayPal/Hackescher Markt €9.39; missing fields retain cart; earnings and persistent confirmation agree |
| Recipes/persistence | Arabic search in German, localized results, favorites, 500 g/fine/light cardamom, exact name «قهوة الصبح», separate grind lines, language/theme/reload, reorder and branch-specific rejection |
| Drawer | Repeated German/Arabic opening at the measured hamburger edge, close button/backdrop/destination, focus restoration and usable tabs; Arabic button/drawer physically left in this layout, German right |
| Map | Actual Leaflet markers, list→camera focus, zoom, branch shopping action, second selection during active zoom, and list fallback with blocked OSM tiles |
| Product details | Ordinary drink and customizable blend at 320 px in German/Arabic; description/availability, reachable footer, options/€18 price retained through language/theme change |
| Offer pricing | Web explains native-only notifications; eligible fixture exercises €0.45 discount, €4.04 pickup / €8.94 drone, and matching receipt. This does not test OS permission or delivery |
| Video/fallback | Local-origin playback, pause behind drawer/resume, removal off Home, no video with reduced motion, blocked MP4 fallback and usable browse/search |
| Dark mode | Favorite selected state, euro price, selected card payment and narrow-screen Arabic blend footer |

`baseline.e2e.ts` remains intentionally skipped: it reproduces the historical wrong drawer position. It is not an omitted current acceptance check. Current drawer checks are active in two other test files.

## Code and configuration checks

- TypeScript: passed.
- ESLint: passed without warnings/errors.
- Node/tsx domain/workflow tests: **20/20 passed**. Includes legacy references, receipt snapshots after catalog mutation, reward reservation/overdraw, price math, storage migration, and mocked notification permission/schedule/cancel/failure behavior.
- `npx expo install --check`: dependencies up to date.
- `npx expo-doctor`: initially found 810×821 icon dimensions. The original logo was preserved; `app-icon.png` pads it to 821×821 for native icon fields. Rerun: **20/20 passed**.
- `npm run export:web -- --max-workers 2`: passed; current web bundle exported.
- `npm run export:native -- --max-workers 2`: passed; current Android and iOS Hermes bundles exported. These are JS/assets, not installed APK/IPA builds.
- SHA-256 verification found the exact hazelnut clip/poster, home clip/poster and original logo in **both native platform asset lists and the web export**. Evidence: [`bundled-media-verification.json`](bundled-media-verification.json). The square icon's inner logo pixels were also checked byte-for-byte against the original. Build logs: `export-web.log`, `export-native.log`.

## Phone or emulator checks

**None passed on a phone or emulator. None were attempted on an identified device.** No `adb` command, Android SDK at the standard local path, or running Android emulator was found; iOS Simulator is unavailable on this Windows host. No installed APK/IPA or EAS build was produced. Native code, browser checks and exports do not establish native runtime behavior.

### Exact phone verification steps

Use README's launch/build commands. For offline/splash checks use the installed `preview` APK, not Expo Go/Metro. Record model, OS version, build/profile and outcome for each step.

1. **Purchase and restart:** With offers off, choose Mitte; add one White Mocha from its detail screen; choose drone → Alexanderplatz → Bank card → test card. Check €9.39 and “no charge”. Double-tap Confirm; check one History entry with Ordered / «تم الطلب», matching reference and full receipt. Force-close/reopen; revisit it. Repeat Hackescher Markt/PayPal and pickup (€4.49). Missing dropoff/payment must preserve the cart.
2. **Reward:** Fresh balance is 180. Earn at least 500 with demo purchases (18 × the €18 blend earns 324, reaching 504). Add the package, remove it, add again, restart and confirm. Points remain reserved before checkout and deduct 500 once afterward; receipt shows the reward and €0 product charge. Do not use a €5 voucher while preparing this demo. Native storage-failure injection was not performed; the equivalent browser failure check passed.
3. **Android Back and drawer:** Open a product or Stores, open the hamburger menu in Arabic, press Android Back once. Only the drawer closes and the screen remains. Immediately use a bottom tab. Repeat open/close/backdrop/destination/reopen several times in German. Check physical edge and TalkBack focus restoration. Repeat relevant dismissal/focus checks with VoiceOver on iOS.
4. **Map:** Use a build with the Android provider key (or Expo Go / iOS). Browse without location permission; pan/zoom and select a marker. Select a second list point before the first camera motion finishes; its marker/name must agree. Verify pickup/demo-delivery labels and shopping action. Disable networking: the location list/action must still work even without tiles.
5. **Notification:** Drawer → Offers & discounts. Read the explanation, enable, grant OS permission, then press Home immediately (background the app; do not force-stop Android). Wait about 20 seconds with notifications allowed and Focus/Do Not Disturb off. Check one translated demo offer in the OS tray, tap it, and verify the Offers screen. Open White Mocha and check €4.04 pickup / €8.94 drone at Mitte. Confirm and check the receipt's €0.45 offer discount. Relaunch without toggling consent: no extra scheduled promotion. Opt out before a newly scheduled notification fires: it must be cancelled. Deny permission on a fresh permission state: show an explanation/settings route, keep shopping usable. Re-enable after opt-out and verify tapping a new notification still navigates. Android force-stop may suppress scheduled notifications; test backgrounding separately from offline cold launch.
6. **Airplane cold launch:** Install preview APK and open once, save/favorite «قهوة الصبح» and leave an item in the cart. Enable airplane mode and explicitly turn Wi-Fi off. Force-close the app and reopen from its icon. Check native logo splash, branded hazelnut clip once, home local video/poster, search and persisted state. Navigate away/back: opening must not repeat. There must be no Metro/network requirement. Map tiles may be unavailable; list must remain usable.
7. **Reduce Motion:** Enable the device's Reduce Motion / Remove animations setting. Force-close and relaunch, still offline. Verify local still poster and immediate usable Home, no moving video, and static reward feedback. Turn it off and repeat. Check app background/foreground pauses/resumes the home video.
8. **Small-screen details:** In Arabic and German open White Mocha and the blend. Select 500 g / fine / light cardamom; change language/theme and verify €18.00 and the same option IDs on addition. Long names wrap and the add action stays reachable. Check selected card numbers and total in Arabic/dark mode.

## Bundled media and source inspection

No generation was requested during this resume; no credits spent. Existing hazelnut video/poster were reused and their hashes recorded in `media-provenance.json`. `hero.mp4` SHA-256 still matches the earlier home asset. The final sampled frame was visually inspected: original main cup lettering remains stable. Native airplane-mode playback remains untested.

Actual screenshots inspected include `release-detail-drink-de.png`, `release-detail-blend-ar-dark.png`, `release-card.png`, `release-map.png`, and `hazelnut-final-96.jpg`. The saved Playwright screenshots come from actual rendered app routes, not mockups. Some development captures include transient snackbars.

Earlier reference audit: original ZIP's 104 extracted files matched their source hashes; screenshots and exported Figma Make code were inspected. No live Figma/Canva link was available. Package contents and real shop addresses are absent; markers/contents are labelled honestly. Generic blend image and duplicate pecan image remain documented temporary source limitations.

## Implementation and handoff

`docs/RELEASE_PLAN.md` was checked against actual files. Orders/rewards remain in the shared version-2 AsyncStorage snapshot; no checkout transaction logic was replaced during this resume. The old BB timestamp ID and stable receipt reference are explained in README, along with the two-presenter script and real file/function trace for «قهوة الصبح».

The native map key/build, OS notifications, Android Back/accessibility and installed offline launch are the remaining acceptance gates. They require device/build access, not another browser screenshot.
