# Bon & Bondoq

## للطلاب | تجربة التطبيق بدون كتابة كود

**[نزّل نسخة ويندوز الجاهزة (64 بت)](https://github.com/Adamss16306/Bon-Bondoq_Mobile_Application/releases/download/v1.1.0-classroom.1/Bon-Bondoq-Windows-x64.zip)** ثم فك ضغط الملف كاملًا. لا تحتاج لتثبيت Node.js أو Git لهذه النسخة.

- **على الكمبيوتر** افتح `Start.cmd` واترك النافذة مفتوحة. إذا لم يفتح المتصفح تلقائيًا، افتح [التطبيق المحلي](http://127.0.0.1:8765).
- **على الموبايل داخل الصف** يكفي جهاز ويندوز واحد. افتح `Start-Classroom.cmd` على شبكة خاصة موثوقة واضغط `Y`. اختر شبكة Wi-Fi إذا ظهر أكثر من خيار. وصّل الموبايل بنفس الشبكة وامسح رمز QR بالكاميرا. لا يحتاج الطلاب لتنزيل شيء على الهاتف. إذا كان الاتصال بين الأجهزة محظورًا جرّب نقطة اتصال خاصة.
- **أول استخدام** اختر العربية واضغط «إنشاء حساب». استخدم اسمًا وبريدًا ورقم هاتف وهميًا يبدأ برمز البلد، وكلمة مرور للتجربة فقط. اختر فرع Mitte وجرّب إضافة منتج للسلة.
- **بعد العرض** أغلق نافذة التشغيل. وضع الصف متاح على الشبكة المحلية فقط أثناء تشغيل الكمبيوتر. يستخدم HTTP وتُحفظ بياناته على جهاز العرض، منفصلة عن بيانات الوضع الفردي. لا تستخدم بيانات شخصية أو بطاقات حقيقية.

[تحميل الكود المصدري](https://github.com/Adamss16306/Bon-Bondoq_Mobile_Application/archive/refs/heads/main.zip) · [خطوات تشغيل الكود](#start-from-a-github-checkout) · [إعداد الاستضافة](#preview-from-github)

## Developer guide

Expo SDK 58 / React Native / TypeScript; Arabic, German and English; EUR; light/dark themes. The active app is `mobile/` and its Node 24 + SQLite API is `backend/`. Accounts, roles, orders, points, offers and receipt claims are server-owned. Payments and fulfillment remain demonstrations: no money is charged, no drone is dispatched, and tracking stages are illustrative.

[Current verification](docs/VERIFICATION.md) · [Backend and two-device setup](docs/SHARED_BACKEND.md) · [Development handoff](HANDOFF.md) · [Media checksums](docs/bundled-media-verification.json)

## Start from a GitHub checkout

Use Node.js 24 and npm. Open a terminal **at the repository root** (the folder containing both `mobile/` and `backend/`). Install once with `npm ci --prefix mobile`. The API uses the same dependencies. It creates an empty SQLite database on first run. Create a customer in the app or [provision an admin](#install-and-create-accounts).

- [Run locally on Windows](#run-the-current-app-on-windows)
- [Open in a phone browser](#open-in-a-phone-browser)
- [Preview from GitHub](#preview-from-github)
- [Use Expo Go or a development build](#run-on-a-physical-phone)

### One local URL for the app and API

After installing, run the following from the repository root. Node.js 24 serves the web export and the API at [localhost](http://127.0.0.1:8080). Stop with Ctrl+C. Rebuild after source changes. For live editing, use the two terminals below instead.

```sh
cd mobile
npm run build:hosted
npm run start:hosted
```

The full local SQLite database stays in `backend/data/` unless configured otherwise. The Windows download uses separate databases in `%LOCALAPPDATA%\Bon-Bondoq\data` and `%LOCALAPPDATA%\Bon-Bondoq\classroom`. The optional Wi-Fi launcher binds only the selected private IP on port 8766. Local HTTP can limit camera access. Avoid shared or public Wi-Fi.

## Run the current app on Windows

**شغّل النسخة الموجودة في مجلد `mobile` الرئيسي.** افتح نافذتين PowerShell من جذر المشروع. إذا ظهرت تبويبات Customer وAdmin، افحص مسار التشغيل. النسخة الحالية فيها زر **إنشاء حساب** تحت تسجيل الدخول.

Start each block in a separate terminal at the repository root. If you have a local archive, leave it closed. Older extractions have a different database and can occupy the same ports. [Check existing listeners](#check-the-running-version) before launching another copy.

### Terminal 1 · API

```powershell
Set-Location -LiteralPath .\mobile -ErrorAction Stop
$env:PORT = '8787'
$env:WEB_ORIGIN = 'http://localhost:8082'
npm run backend
```

### Terminal 2 · Expo web

```powershell
Set-Location -LiteralPath .\mobile -ErrorAction Stop
$env:EXPO_PUBLIC_API_URL = 'http://localhost:8787'
npx expo start --web --port 8082 --max-workers 2 --clear
```

Keep both terminals open. Open [Bon & Bondoq](http://localhost:8082). The first launch after clearing Metro's cache may take a minute. You can omit `--clear` on subsequent launches from the same directory.

## Check the running version

| Check | Expected result |
| --- | --- |
| [Sign-in screen](http://localhost:8082) | One email and password form. Sign out first if the app restored your session. |
| [Registration button](docs/journey-auth-ar.png) | **إنشاء حساب** / **Konto erstellen** / **Create Account** directly below Sign In. |
| [API configuration](http://localhost:8787/auth-config) | JSON containing `adminDomain` and `recovery`. A value of `false` for recovery only means reset delivery is disabled. |
| After registration | Choose Mitte, Kreuzberg or Charlottenburg. The next login restores your saved location. |

If you see Customer/Admin tabs or the API check fails, inspect the running paths in PowerShell. Both copies can use the same ports.

```powershell
Get-NetTCPConnection -State Listen -LocalPort 8082,8787 -ErrorAction SilentlyContinue |
  ForEach-Object {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($_.OwningProcess)"
    [PSCustomObject]@{ Port = $_.LocalPort; PID = $_.OwningProcess; Command = $process.CommandLine }
  } | Format-List
```

If a path contains `Bon-Bondoq-Shared-Release`, stop the old servers with **Ctrl+C** in their terminals and use the [two commands above](#run-the-current-app-on-windows). Reload the web page with **Ctrl+F5**. If a port is busy, check its owner before starting another server. Keep both databases intact.

## Install and create accounts

Microsoft Edge is used for the browser tests. If you skipped installation above or the lockfile changed, run this from the repository root.

```powershell
Set-Location -LiteralPath .\mobile -ErrorAction Stop
npm ci
```

The API shares the mobile dependencies. Customers register through the app. Admin provisioning is optional for customer testing. To provision a demo administrator once, start a fresh terminal at the repository root and choose a unique password of at least 12 characters in the prompt.

```powershell
Set-Location -LiteralPath .\mobile -ErrorAction Stop
$env:BB_ACCOUNT_PASSWORD = (Get-Credential -UserName 'admin@bonbondoq.de' -Message 'Choose a demo admin password').GetNetworkCredential().Password
try { npm run backend:account -- admin@bonbondoq.de admin } finally { Remove-Item Env:BB_ACCOUNT_PASSWORD }
```

Use the same login form for both roles. The server reserves `bonbondoq.de` by default and reads the role from the account record. There are no built-in passwords. The default database is `backend/data/bon-bondoq.sqlite`. If you override `BB_DB`, use the same absolute path for provisioning and startup. Keep database files, WAL/SHM files and credentials private. See [registration and recovery](docs/SHARED_BACKEND.md#customer-signup-roles-and-recovery).

## Open in a phone browser

On a trusted Wi-Fi network, the phone can open the web app without installing Expo Go or cloning the repository. Use `ipconfig` on Windows to find the computer's Wi-Fi IPv4 address. Replace `192.168.1.50` in both blocks and the link. Stop any local servers on these ports first. Use a fresh PowerShell terminal at the repository root for each block.

**Terminal 1 — API**

```powershell
Set-Location -LiteralPath .\mobile -ErrorAction Stop
$env:PORT = '8787'
$env:WEB_ORIGIN = 'http://192.168.1.50:8082'
npm run backend
```

**Terminal 2 — Web app**

```powershell
Set-Location -LiteralPath .\mobile -ErrorAction Stop
$env:EXPO_PUBLIC_API_URL = 'http://192.168.1.50:8787'
npx expo start --web --lan --port 8082 --max-workers 2 --clear
```

Open `http://192.168.1.50:8082` on the phone. Use that same URL on the computer while this origin is configured. The API must be reachable at `http://192.168.1.50:8787/auth-config`. Keep the computer awake and both terminals open. Use only demo credentials on local HTTP. Camera features may require HTTPS. Return to the localhost commands above for desktop tests.

## Preview from GitHub

The Docker image serves Expo web and the existing Node API at one origin. Browser calls use `/api`. The repository can be cloned and run without a hosting account. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) cannot run the SQLite service.

### Railway setup for the maintainer

1. Connect this repository's `main` branch to a Railway service. Build from the repository root with the included Dockerfile and `railway.json`. Keep a single replica.
2. Attach a [persistent volume](https://docs.railway.com/volumes/reference) at `/data` before starting. The server requires the Railway volume on Railway. It stores `bon-bondoq.sqlite` there, separate from local accounts. A new volume starts empty. Keep the volume across deployments.
3. Generate a public HTTPS domain for the service using its assigned `PORT`. Verify `/api/health` returns `{"ok":true}`, then test registration, logout and login on a phone. Share the root HTTPS link with students. Never publish tokens, a local database or administrator credentials.
4. Enable [GitHub autodeploys](https://docs.railway.com/deployments/github-autodeploys) with checks required before deployment. Monitor usage and make database backups before presenting. A repository push alone does not provision hosting.

The GitHub Actions workflow builds a Linux container, checks the API, tests a mobile-sized Chrome session and verifies SQLite persistence in the mounted volume. For a local browser check, run `npm run test:hosted` in `mobile/` after `npm run build:hosted`. The browser test uses an isolated backend on port 4186.

### Build the Windows download

After a clean hosted build, run `python scripts/package_windows.py` from the repository root. It verifies the pinned [Node.js Windows x64 distribution](https://nodejs.org/dist/v24.24.0/), bundles the local launchers and notices, and writes `mobile/dist/Bon-Bondoq-Windows-x64.zip`. The packaged app creates its databases on first launch.

## Run on a physical phone

Connect the computer and phone to the same trusted Wi-Fi. Keep the backend running and allow Node through the private-network firewall. Replace the example address with the computer's LAN IPv4:

```powershell
Set-Location -LiteralPath .\mobile -ErrorAction Stop
$env:EXPO_PUBLIC_API_URL = 'http://<PC-LAN-IP>:8787'
npx expo start --go --lan --port 8083
```

Use Expo Go compatible with SDK 58 and scan the terminal QR. `localhost` on a phone refers to that phone, not the computer. Restart Metro after changing the compiled API URL. Expo Go can preview shopping and native camera scanning; it does not verify an installed release's offline startup or remote push. The backend must remain reachable for authentication, shopping synchronization, checkout and receipt redemption.

For an existing development build use `npx expo start --dev-client --lan --port 8083`. Building a native app requires your own EAS project and signing configuration; no cloud build or deployment is performed by the local test commands. See [SHARED_BACKEND.md](docs/SHARED_BACKEND.md) for EAS/FCM/APNs setup and the two-phone demonstration.

## Environment variables

Templates: `mobile/.env.example` and `backend/.env.example`. They contain placeholders only. Set variables in the relevant PowerShell terminal; the backend CLI does not automatically load dotenv files. Expo loads a local `mobile/.env` if you choose to create one. Never put server credentials in an `EXPO_PUBLIC_` variable.

| Variable | Process / purpose |
|---|---|
| `EXPO_PUBLIC_API_URL` | Expo; API reachable from the browser/phone, default localhost:8787 |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | Expo; your EAS project UUID for native remote push |
| `GOOGLE_SERVICES_JSON` | Expo build; path to your Android Firebase configuration |
| `GOOGLE_MAPS_ANDROID_API_KEY` | Expo build; restricted Android Maps SDK key |
| `BB_DB` | Backend database override. Use an absolute path. |
| `BB_ADMIN_DOMAIN` | Reserved email domain for public signup. Defaults to `bonbondoq.de`. |
| `BB_DEV_RESET_FILE` | Optional private inbox outside the repository. Requires `NODE_ENV=development`. |
| `PORT` | Backend; default 8787 |
| `WEB_ORIGIN` | Backend; exact allowed web origin, default http://localhost:8082 |
| `BB_ACCOUNT_PASSWORD` | Provisioning CLI only; remove after account creation |
| `EXPO_ACCESS_TOKEN` | Backend only; optional Expo enhanced push security token |

Use HTTPS outside trusted local development. Standalone Android maps need a key restricted to `com.bonbondoq.demo` and the signing certificate. Without it, the app offers a location list. iOS uses Apple Maps; web uses Leaflet/OpenStreetMap. No device location permission is required. Map tiles and live weather require internet.

## Implemented behavior

- Four customer tabs: Home, Stores, Cart, Rewards. Drawer: saved blends, favorites, history, offers, language/theme, location and logout. The original Vite design is a local reference only.
- Multilingual search accepts Arabic in the German catalog. Blend options (weight, grind, cardamom) and the customer's exact recipe name are preserved. Product/branch/options identify cart lines; branch changes retain lines for availability/price review.
- SQLite is authoritative. AsyncStorage caches state under `bon-bondoq:state:<account id>`; the old anonymous key contributes device preferences only. Native session tokens use SecureStore; the browser uses localStorage. Cold-start authentication requires the API; cached drafts are not an offline shopping mode. Failed unsynchronized edits are not guaranteed to survive reload.
- Checkout snapshots names/options/prices, branch, safe payment label and discounts into stable receipts such as `BB-000001`. A persisted pending identifier prevents duplicate orders after ambiguous responses. Failed checkout keeps the cart for retry.
- Raw card fields stay in component memory; only brand and last four cross the API boundary. Validation supports Visa, Mastercard and Amex, Luhn, month-end expiry and security-code length. Public fictional demo input: Alex Example / 4242 4242 4242 4242 / 12/40 / 123. No payment-provider integration exists.
- New customers start at 180 demo points. Earnings are `floor(finalTotalCents / 100)`. The 500-point package reserves balance in the cart, costs EUR 0, and deducts points once at confirmation. The 250-point voucher discounts EUR 5. Package contents are unspecified.
- Admin paid receipts use branch + normalized reference as identity. Reprinting retains the same opaque QR. Claims expire after 24 hours and atomically award points once; repeats by the owner are idempotent, other accounts are rejected, and scanning creates no order or payment.
- Admin publication drives remote notifications and one-time product discounts. No new 20-second local promotion is scheduled. Expo accepted tickets prove submission, not delivery to a device. Real push requires consent, EAS/FCM/APNs and physical-device verification. Browser tests substitute the push transport only.
- Checkout offers free pickup, standard delivery (€2.90 from all three branches) and drone delivery (€4.90 from Mitte only). Both deliveries use the existing Alexanderplatz or Hackescher Markt drop-off and card or PayPal. The tracking map shows a van for standard delivery and a drone for air delivery. Edit `fulfilmentFees` in `mobile/src/types.ts` in cents to adjust pricing for both the client and server.
- The Mitte cart requests [Open-Meteo](https://open-meteo.com/en/docs) current weather for the branch coordinates every 30 seconds. The app shows wind, gusts and precipitation when available. The app and server recheck before confirming a drone order. Wind ≥25 km/h, gusts ≥40 km/h, precipitation ≥0.5 mm, thunderstorm codes 95/96/99 or invalid, missing or stale readings (over 30 minutes old) block only the drone. The thresholds in `mobile/src/weather/config.ts` are for the simulation. Standard delivery and pickup work even when Open-Meteo is unreachable.
- Tracking uses the saved creation timestamp. Delivery advances at 0/5/15/25/40/50 seconds and pickup at 0/5/15/25. Configure `trackingSeconds` in `mobile/src/delivery.ts`. Open the tracking screen from the home card, status message, receipt or history. In-app messages are separate from promotional push.

## Checks

From `mobile/`, with Metro on port 8082 for Playwright:

```powershell
npm run typecheck
npm run lint
npm test
npx playwright test shared-release.e2e.ts -g 'admin receipt QR' --reporter=list
npm run test:e2e
npm run export:web
npm run export:native
```

Browser tests start their own real HTTP API with an isolated in-memory SQLite database on port 8787. Stop a manually running API on that port first. Use one Playwright process/worker; do not edit app code or run heavy exports during it. Browser camera input is synthetic canvas frames decoded by Expo's real QR decoder; native camera hardware is a separate check. The historical baseline reproduction is intentionally skipped. Actual results and remaining requirements are in `docs/VERIFICATION.md`. Native exports are JS/assets, not APK/IPA or device tests.

## Opening and original assets

The original Higgsfield clip is `docs/hazelnut-source.mp4`. `docs/hazelnut-branded.mp4` and `mobile/assets/hazelnut-opening.mp4` are identical branded copies made previously with original cup lettering. This continuation preserves all video bytes. The opening runs at 1x (~4.04 seconds) and transitions on playback completion, independently of network authentication. Reduced motion uses the poster; unavailable playback has bounded fallback. The local hero video is also preserved.

The original identity, Arabic logo, navy/gold palette and translated loading message remain. Prices/availability and landmark pickup points are demonstrations; real shop addresses are not supplied. The blend photo is temporary, pecan/walnut source images are duplicates, and package contents require source material. Leaflet attribution/license is retained.

## Structure and release package

`mobile/src/app/` contains protected routes; `src/screens/` contains screens; `src/state/` handles session/state; `src/domain.ts` shares calculation rules with `backend/server.ts`; `src/weather/`, `src/notifications/`, and `src/components/` hold the respective features. Backend provisioning/startup is in `backend/cli.ts`.

### Repository contents

Keep the repository root intact. The API imports shared logic from `mobile/src/`. Commit both source folders, the npm lockfile, both placeholder `.env.example` files, the bundled assets, tests and documentation. Review the candidate files with `git status --short --untracked-files=all` before staging. Use Git to publish the project. A manual folder upload may include files ignored by Git.

The older release, Vite reference, private project history, media job IDs, generated reports, extracted frames, one-off migration scripts, local credentials, databases and build products stay local. Four walkthrough screenshots are included as documentation. Historical release notes mention additional files that were available in the original workspace.

### Optional release ZIP

From the repository root, `python scripts/package_release.py` creates and verifies `Bon-Bondoq-Shared-Release.zip`. It replaces any existing archive of that name, so run it in a clean checkout if preserving an older archive. The ZIP is separate from publishing with Git. Review its contents before distributing it.
