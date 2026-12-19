# Shared backend and two-device demo

The current app requires sign-in. The earlier anonymous `bon-bondoq:state` is retained only as a source of device language/theme; its orders and points are **not assigned to an arbitrary new account**. SQLite is the authority for account roles, balances, orders, discounts and paid receipt claims. AsyncStorage caches drafts under `bon-bondoq:state:<account id>`. Cold-start authentication still requires the API; cached drafts are not restored as an offline shopping session. Unsynchronized draft edits may be lost on reload. Native session tokens use SecureStore; the web preview uses browser storage. Never use real payment details in this simulated checkout.

## Startup (PowerShell, Node 24)

Follow the [two-terminal startup guide](../README.md#run-the-current-app-on-windows) for the active checkout. It covers installation, exact working directories and the web URL. Before starting a second instance, [verify both listeners](../README.md#check-the-running-version). The older extracted release has its own database and lacks public registration.

The API listens on `0.0.0.0:8787`. Default database: `backend/data/bon-bondoq.sqlite`, relative to `backend/cli.ts`, independent of the shell directory. `BB_DB` can override it. SQLite/WAL files contain account data; do not commit or include them in release ZIPs. Back them up as a consistent SQLite database, not by copying only a live main file without its WAL.

Use the [README setup](../README.md#install-and-create-accounts) to provision one administrator locally using `npm run backend:account -- admin@bonbondoq.de admin`. Provisioning and the server must use the same `BB_DB`. Choose **Create Account** to register the demo customers through the app. Salted scrypt hashes protect passwords in SQLite. Duplicate addresses are rejected after normalization.

## Customer signup, roles and recovery

Use **Create Account** with a name, an email, an international phone number starting with + and a password of 8–200 characters entered twice. Registration signs the customer in. Choose Mitte, Kreuzberg or Charlottenburg. The server persists that choice per account. Returning customers without a location are prompted again. Customer accounts start with 180 demo points.

Use the same email/password form for the trusted admin provisioned above. SQLite supplies the role on login and session restoration. Admin access requires the stored role. The optional backend variable `BB_ADMIN_DOMAIN` reserves one domain for public registration and defaults to `bonbondoq.de`. Set it before starting the API. Previously provisioned accounts retain their roles. Registration rejects a forged admin role. Device language and theme survive sign-out. Native sessions use Expo SecureStore. Web preview tokens live in browser storage and require a trusted browser. The backend issues seven-day sessions and stores their digests.

### Local recovery test

No mail service is configured. The normal server reports that recovery is unavailable. For local tests only, run the following from `mobile/` in a dedicated PowerShell window. Use an isolated database of fictional accounts. Anyone with access to the inbox can reset the account that requested the code.

```powershell
$env:NODE_ENV = 'development'
$env:BB_DEV_RESET_FILE = Join-Path $env:LOCALAPPDATA ('bb-reset-' + [guid]::NewGuid().ToString() + '.txt')
npm run backend
```

Select **Forgot password?**, enter the account email and request a code. Read the private file locally using a text editor. Each successful request for an existing account replaces the file contents. The interface explicitly identifies the local test inbox. No email is sent. Paste the code and enter a new password twice. The server stores only the code digest, expires it after 15 minutes, replaces earlier codes for that account and consumes it on success. Successful resets revoke prior sessions and push registrations. Sign in again. Remove the private file when done and close the dedicated terminal. For production, replace the local delivery callback with an authenticated mail transport, adapt the local-inbox text, and verify delivery and abuse controls before enabling recovery.

### Presentation timing

Edit `trackingSeconds` in `mobile/src/delivery.ts`. Values are increasing elapsed seconds since SQLite's order creation timestamp. Reload the app after editing. Existing receipts also use these values. Keep the device and server clocks in sync.

| Seconds | Standard or drone delivery | Pickup |
| --- | --- | --- |
| 0 | Confirmed | Confirmed |
| 5 | Preparing | Preparing |
| 15 | Packing for delivery | Packing for pickup |
| 25 | On the way | Ready for pickup |
| 40 | In the area | Ready for pickup |
| 50 | Delivered | Ready for pickup |

The home card stays for five seconds after completion. History always opens the receipt and the tracking view. The simulation never writes points or submits an additional order. Tracking uses the selected branch and drop-off coordinates. The courier van or drone waits until departure, follows an eased path to 85% at 40 seconds and decelerates to the destination. A pan hands control to the user. Recenter restores automatic framing. Reduce Motion samples positions without continuous animation. The timeline and summary remain available without map tiles. The route is illustrative. No GPS, payment processing or real delivery is involved.

Order messages are local to the app. Each account and device keeps a last-seen stage per order under `bb-order-stages:<account id>`. Reopening advances to the latest stage. Clearing app storage resets these cursors. OS promotional notifications continue to use the separate admin workflow.

## Phone preview

Use the same trusted Wi-Fi and substitute the computer's LAN IPv4 address.

```powershell
Set-Location -LiteralPath "$HOME\Documents\ChatGPT\Mobile App\mobile" -ErrorAction Stop
$env:EXPO_PUBLIC_API_URL = 'http://YOUR-PC-LAN-IP:8787'
npx expo start --go --lan --port 8083
```

Allow the Node backend through the private-network firewall when Windows asks. Expo Go can preview shopping/camera; **remote Android push needs a development build**. Use HTTPS for an installed release and whenever credentials leave a trusted development network. `EXPO_PUBLIC_API_URL` is compiled into the app; rebuild/restart Metro after changing it. If testing web from a different origin, set the backend's `WEB_ORIGIN` to that exact origin (default `http://localhost:8082`).

## Remote push / native builds

1. Sign into your Expo account with `npx eas-cli@latest login`, then run `npx eas-cli@latest init` to link this app to your EAS project.
2. Set `EXPO_PUBLIC_EAS_PROJECT_ID` to that project's UUID. `app.config.ts` reads it into `extra.eas.projectId`; no fabricated project ID is supplied.
3. Configure Android FCM v1 credentials in EAS (`npx eas-cli@latest credentials --platform android`). Provide the matching `google-services.json` through `GOOGLE_SERVICES_JSON`; never put FCM server credentials in the app. iOS requires APNs credentials and a provisioned device/build.
4. Set `EXPO_PUBLIC_API_URL` to the API address reachable from both phones. Set these variables in the EAS environment used by the build as well as Metro. If Expo enhanced push security is enabled, set the **backend-only** `EXPO_ACCESS_TOKEN`.
5. Build/install: `npx eas-cli@latest build --platform android --profile development`; start Metro with `npx expo start --dev-client --lan --port 8083`. For offline opening use `--profile preview` and install the resulting APK; that build includes JS/assets and needs no Metro to open.
6. For standalone Android maps configure `GOOGLE_MAPS_ANDROID_API_KEY` as described in README. The location list works without a key or location permission.

Customer → Offers → enable offers explains consent before OS permission. The device registers its Expo push token against the authenticated customer. Opt-out removes registrations; logout detaches this device. App startup cancels legacy local timers. No new timed local promotion is scheduled.

Admin Send publishes the selected offer and reserves a send row per device before contacting Expo. Repeated taps/restarts do not re-send that offer. An Expo ticket marked accepted is **submission evidence only**, not proof that a phone displayed it. Unknown transport outcomes remain visible and are not automatically retried, to avoid duplicates. A fresh offer may be created after an operator investigates a failed/unknown send. Offers can be published with zero devices; the audience count makes this explicit.

## Shared business rules and ownership

- `backend/server.ts` authenticates every state/QR/order API, checks admin role, and derives customer ownership solely from the session. Changing a client account ID, points, orders or prices cannot grant those values.
- `domain.confirmOrder` remains the pricing/receipt/loyalty calculation: **floor(final total in cents / 100)** points, including the existing delivery rule. The server rechecks availability, prices, reward balance and the current offer. It checks weather only for drone orders. The shared `fulfilmentFees` in `mobile/src/types.ts` sets the fee in cents for `pickup` (0), `standard` (290) and `drone` (490). Standard delivery works from all branches. Both delivery modes require a supported drop-off and a card or PayPal selection. A stable pending checkout key makes an ambiguous-response retry idempotent. Receipts keep the safe card brand/last four only.
- The package is reserved in the regular cart and costs 500 points at successful confirmation. QR-awarded balance is available to the same flow. A voucher retains the project's 250-point rule.
- Paid receipt identity is `(branch, normalized receipt reference)`. Reopening/reprinting returns the same 256-bit opaque QR token. A conflicting amount is rejected. Amount/points/24-hour expiry/claim owner stay in SQLite. `BEGIN IMMEDIATE` makes the claim and balance increment atomic; the winner can retry consistently, another customer cannot claim it. Claims create no order and perform no payment.
- See [presentation timing](#presentation-timing) for the persisted clock, pickup and delivery settings.
- `weather/config.ts`: wind ≥25 km/h, gusts ≥40 km/h, precipitation ≥0.5 mm, WMO thunderstorm codes 95/96/99, or a reading older than 30 minutes disable drone delivery. These configurable **prototype presentation thresholds are not aviation safety rules**. Open-Meteo current data uses selected service-area coordinates from `data/locations.ts`. Missing/invalid/future data fails closed. Existing drone scope remains Mitte. The API checks again before committing a drone order. Pickup and standard delivery remain available.
- Offers use one server record for notification text, product display, cart savings and expiry. The discount applies to the product, excludes delivery, and is used once per account. Expiry during checkout retains the cart and asks the customer to select another offer.

## Two-presenter script

**A — Offers:** Presenter 1 signs in as Admin on device A, selects/creates White Mocha 10%, checks expiry/audience/preview and presses Send once. Presenter 2 signs in as customer A on device B, chooses Mitte, opts in, then backgrounds the phone *before* the send. Record three results separately: published; Expo submission accepted; banner actually received. Tap the banner, check the same offer, add White Mocha, choose drone/Alexanderplatz if weather allows, fill fictional Visa `4242 4242 4242 4242`, `12/40`, `123`, and confirm. With 10% the expected totals are €4.04 pickup / €6.94 standard / €8.94 drone. Open History and the timeline; restart and reopen the same order.

**B — Paid receipt:** Presenter 1 opens the second admin screen, selects Mitte and records an already-paid receipt with a unique reference and €320 eligible amount. Presenter 2 opens Rewards → Scan receipt QR, grants camera permission and scans. Expect 320 points, no charge and no new order. Reprint/re-scan: no additional points. Sign in as customer B and scan the same QR: already claimed, unchanged balance. A fresh customer with 180 starting points can now redeem the package at 500 points; add/remove/re-add and complete regular checkout.

Weather fixtures and simulated push/camera tests are test-only dependency injection; the normal API does not expose a public weather/role/balance override. For an actual phone demonstration in unsuitable weather use standard delivery or pickup, or run the documented automated fixtures separately; do not represent fixture weather as live conditions.


## Browser camera regression (10 December 2026)

The current Playwright fixture serializes the actual admin QR SVG into PNG and supplies it through canvas.captureStream as camera input. Expo Camera performs the real decode and the app sends the resulting opaque token to the real test HTTP backend; SQLite is isolated in memory. The current continuation first observed both first/repeat claim confirmations pass, followed by a blocked Cart click. React Native's error toast intercepted the click because ScanReceiptScreen rendered an empty string from `(result || error) && ...` directly inside View. A boolean guard fixed that error; the unchanged full QR scenario then passed. No Metro override, decoder substitution, native scanner change or fabricated successful response was needed. The older missing-confirmation artifact predates this successful decode and its original cause is not established by current evidence.

This validates the browser fixture, not physical-camera focusing, permission recovery or scanning on iOS/Android. The fallback browser decoder can fetch ZXing WASM from its dependency's CDN when native BarcodeDetector is unavailable; internet restrictions may block that fallback. Native scanning uses the native Expo implementation.
