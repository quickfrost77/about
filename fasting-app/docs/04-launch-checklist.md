# 4. Launch checklist: from this repo to revenue

Steps that need **your** accounts, Mac or money are marked 👤. Everything else is done in this repo.

## Accounts and money 👤

- [ ] Join the Apple Developer Program ($99/yr) as an individual, or as an organisation (needs a D-U-N-S number) if you want a company name on the store.
- [ ] Sign the **Paid Apps agreement** and fill in tax and banking in App Store Connect → Business. Subscriptions can't be sold until it shows "Active".
- [ ] Enrol in the **App Store Small Business Program**, which cuts Apple's commission from 30% to 15% under $1M a year.
- [ ] Set up a support mailbox and replace `support@bloomfast.app` in `Bloomfast/Data/Settings.swift` and `legal/*.html`.
- [ ] Register `bloomfast.app` (it looked free in December 2026), then update `AppConfig.privacyURL`, `termsURL` and the support email.
- [ ] Do a trademark search for "Bloomfast" (USPTO, and EUIPO/DPMA for Germany) before spending on marketing. My web search found no conflict, but that isn't a legal clearance.
- [ ] Create a free **TelemetryDeck** account, add an app, and paste its App ID into `AppConfig.telemetryDeckAppID` in `Bloomfast/Data/Settings.swift`. While it's empty no events are sent, but the App Privacy answers stay the same (see `03-app-store-listing.md`).

## Identifiers and capabilities 👤

1. In Certificates, Identifiers & Profiles, create:
   - App ID `app.bloomfast.ios` with **HealthKit** and **App Groups** (`group.app.bloomfast`). The app writes weight and reads menstrual flow; no clinical records or background delivery needed.
   - App ID `app.bloomfast.ios.widgets` with **App Groups** (`group.app.bloomfast`)
   - App Group `group.app.bloomfast`
2. If any of these IDs is taken, change the prefix in `project.yml`, `AppConfig.appGroup`, `BloomfastWidgets.swift` (`appGroup`) and `ProductID`.
3. Put your Team ID in `DEVELOPMENT_TEAM` in `project.yml`.

## Version numbers

`MARKETING_VERSION` (1.0.0) and `CURRENT_PROJECT_VERSION` (1) in `project.yml` are the only place to change them; both the app and the widget read them. `scripts/upload_testflight.sh` raises `CURRENT_PROJECT_VERSION` before every upload; raise `MARKETING_VERSION` yourself for each new App Store version. CI checks that the built app and widget carry these numbers and a privacy manifest each.

## Build 👤 (Mac with Xcode 26+)

Since April 2026, App Store uploads must be built with the iOS 26 SDK, which means **Xcode 26 or later**. CI already proves the app archives with Xcode 26.3 (job "Compile with newest Xcode").

1. Install **Xcode** from the Mac App Store and open it once. Install **Homebrew** from https://brew.sh.
2. In Terminal:

   ```bash
   git clone https://github.com/quickfrost77/about.git
   cd about/fasting-app
   ./scripts/mac_setup.sh YOURTEAMID
   ```

   The script checks Xcode, installs XcodeGen, saves your Team ID in `project.yml`, generates `Bloomfast.xcodeproj` and opens it. It stops with a plain explanation if something is missing. Leave out the Team ID to use the simulator only.
3. In Xcode → Settings → Accounts, sign in with the Apple ID of your developer account.

- Run on a simulator: pick an iPhone at the top and press ⌘R. The **Bloomfast** scheme already uses `Bloomfast.storekit`, so the paywall shows real-looking prices and the purchase sheet works locally. Use Debug → StoreKit → Manage Transactions to expire, refund or renew.
- Run on your iPhone: plug it in, pick it at the top and press ⌘R. The first time, turn on Developer Mode on the phone (Settings → Privacy & Security) when it asks.
- Run the tests with ⌘U. They also run on every push in GitHub Actions (`.github/workflows/bloomfast-ios.yml`).

## App Store Connect 👤

- [ ] Create the app (bundle ID `app.bloomfast.ios`, SKU `bloomfast-ios`, primary language English (U.S.)).
- [ ] **Subscriptions** → create the group **Bloomfast Premium**:
  - `app.bloomfast.premium.yearly`: 1 year, level 1, $49.99, **introductory offer: free, 1 week, new subscribers**
  - `app.bloomfast.premium.monthly`: 1 month, level 2, $9.99
  - Localise the group's display name and each product's name and description in English and German
  - Set the per-country prices from `02-monetization-strategy.md`
- [ ] **In-App Purchases** → non-consumable `app.bloomfast.premium.lifetime`, $99.99.
- [ ] **Family Sharing: leave it off** for all three products at launch. It can be switched on later but never off again, so turn it on only once you know it doesn't eat into purchases.
- [ ] **Billing Grace Period: turn it on** (App Store Connect → the app → Subscriptions → Billing Grace Period). Subscribers whose card fails keep Premium while Apple retries; the app already honours it.
- [ ] Once the app record exists, copy its **Apple ID** (App Information) into `AppConfig.appStoreID` in `Bloomfast/Data/Settings.swift`. That shows "Rate Bloomfast" in Me, linked to the App Store review page.
- [ ] Fill in the listing, keywords, screenshots and review notes from `03-app-store-listing.md`, in English and German.
- [ ] App Privacy: Device ID, Product Interaction and Purchase History, all "not linked" and "not used for tracking", purpose Analytics (see `03-app-store-listing.md`). Privacy Policy URL: the GitHub Pages URL in `AppConfig.privacyURL`. It goes live once this branch is merged to `main`.
- [ ] Support URL (required): https://quickfrost77.github.io/about/fasting-app/legal/support.html (FAQ on cancelling, restoring, refunds, cycle sync, safety).
- [ ] Age rating, category and pricing (app: Free).
- [ ] Availability: **all countries**. Marketing focuses on Tier-1 and Tier-2, but the reach costs nothing.

## TestFlight 👤

- [ ] Read `05-womens-health-primer.md`.
- [ ] Have a registered dietitian or menopause-certified clinician review `docs/review-pack.md` and the store listing (about $150–400, est.). The message to send is in `06-launch-kit.md`.
- [ ] Run TestFlight with 5–10 women for 2–3 weeks, including women in their 40s and 50s (invitation and feedback questions in `06-launch-kit.md`).

- [ ] Upload a build: `./scripts/upload_testflight.sh`. It raises the build number in `project.yml`, archives and uploads; the build appears in TestFlight after Apple's processing (usually under 30 minutes). Keep the changed `project.yml` (commit it). Xcode's Product → Archive → Distribute does the same by hand.
- [ ] Do an internal TestFlight round with a sandbox Apple ID. Buy, cancel, restore, let the trial expire (sandbox years last about 1 hour), and check the widget and Live Activity on a real device.
- [ ] Check that onboarding and paywall copy fit on iPhone SE and Pro Max, in English and German.
- [ ] Cycle features on a real device: log a few period days in the Health app, turn on "Sync period dates from Apple Health" (Premium) and check that the date and cycle length update. Change the date by hand and check the Timer's suggestion and the 7-day forecast.

## Submit 👤

- [ ] Submit the app version **together with** the three IAP products.
- [ ] Common rejection causes and how Bloomfast already handles them:
  - **3.1.2 subscriptions:** the paywall shows price, period, trial terms, Restore, Terms and Privacy ✅
  - **1.4.1 health claims:** stage and cycle copy uses "may", "tends to" and "many women"; suggestions only ever shorten a fast; "not contraception" notice; disclaimers in four places ✅
  - **5.1.1 / 27.x HealthKit and data:** no account; HealthKit only with consent; menstrual data read-only, on device, never used for ads; usage strings present; privacy policy covers it ✅
  - **2.1 completeness:** the products must be "Ready to Submit" and attached to the version ❗

## First 30 days after launch

- [ ] Apple Search Ads Advanced, **$300–500 test budget**, on the US, UK and DE storefronts, exact-match women's terms first ("fasting for women", "menopause fasting", "perimenopause", "cycle syncing", "Intervallfasten Frauen", "Wechseljahre"). Judge by cost per trial start, not installs.
- [ ] Reply to every review in the first month.
- [ ] Check the TelemetryDeck dashboard weekly: onboarding completion, paywall views by source, `suggestionUsed` vs `suggestionOverridden`.
- [ ] Week 4: compare the funnel with the benchmarks in `01-market-research.md` and start experiment #1 (trial length).

## Roadmap ideas, ranked by revenue impact

1. **Symptom check-in** (energy, cravings, sleep, hot flushes) after each fast, to personalise suggestions from her own data instead of population averages
2. **Ramadan mode** (suhoor and iftar times by location) for Gulf and MENA storefronts
3. **Apple Watch app and complication**: a frequent request in fasting-app reviews
4. **French, Spanish and Dutch localisation**, then Japanese and Korean with market-specific ASO
5. **Win-back offers** and an "annual for lapsed monthly" upgrade offer
6. **Water tracking and electrolyte reminders**
7. **iCloud sync** (CloudKit) across devices
