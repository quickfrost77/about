# 4. Launch checklist: from this repo to revenue

Steps that need **your** accounts, Mac or money are marked 👤. Everything else is done in this repo.

## Accounts and money 👤

- [ ] Join the Apple Developer Program ($99/yr) as an individual, or as an organisation (needs a D-U-N-S number) if you want a company name on the store.
- [ ] Sign the **Paid Apps agreement** and fill in tax and banking in App Store Connect → Business. Subscriptions can't be sold until it shows "Active".
- [ ] Enrol in the **App Store Small Business Program**, which cuts Apple's commission from 30% to 15% under $1M a year.
- [ ] Set up a support mailbox and replace `support@bloomfast.app` in `Bloomfast/Data/Settings.swift` and `legal/*.html`.
- [ ] Optional: register a domain, then update `AppConfig.privacyURL` and `termsURL`.

## Identifiers and capabilities 👤

1. In Certificates, Identifiers & Profiles, create:
   - App ID `app.bloomfast.ios` with **HealthKit** and **App Groups** (`group.app.bloomfast`)
   - App ID `app.bloomfast.ios.widgets` with **App Groups** (`group.app.bloomfast`)
   - App Group `group.app.bloomfast`
2. If any of these IDs is taken, change the prefix in `project.yml`, `AppConfig.appGroup`, `BloomfastWidgets.swift` (`appGroup`) and `ProductID`.
3. Put your Team ID in `DEVELOPMENT_TEAM` in `project.yml`.

## Build 👤 (Mac with Xcode 16+)

```bash
brew install xcodegen
cd fasting-app
xcodegen generate
open Bloomfast.xcodeproj
```

- Run on a simulator. The **Bloomfast** scheme already uses `Bloomfast.storekit`, so the paywall shows real-looking prices and the purchase sheet works locally. Use Debug → StoreKit → Manage Transactions to expire, refund or renew.
- Run the tests with ⌘U. They also run on every push in GitHub Actions (`.github/workflows/bloomfast-ios.yml`).

## App Store Connect 👤

- [ ] Create the app (bundle ID `app.bloomfast.ios`, SKU `bloomfast-ios`, primary language English (U.S.)).
- [ ] **Subscriptions** → create the group **Bloomfast Premium**:
  - `app.bloomfast.premium.yearly`: 1 year, level 1, $49.99, **introductory offer: free, 1 week, new subscribers**
  - `app.bloomfast.premium.monthly`: 1 month, level 2, $9.99
  - Localise the group's display name and each product's name and description in English and German
  - Set the per-country prices from `02-monetization-strategy.md`
- [ ] **In-App Purchases** → non-consumable `app.bloomfast.premium.lifetime`, $99.99, Family Sharing on.
- [ ] Fill in the listing, keywords, screenshots and review notes from `03-app-store-listing.md`, in English and German.
- [ ] App Privacy: "Data Not Collected". Privacy Policy URL: the GitHub Pages URL in `AppConfig.privacyURL`. It goes live once this branch is merged to `main`.
- [ ] Age rating, category and pricing (app: Free).
- [ ] Availability: **all countries**. Marketing focuses on Tier-1 and Tier-2, but the reach costs nothing.

## TestFlight 👤

- [ ] In Xcode: Product → Archive → Distribute → App Store Connect.
- [ ] Do an internal TestFlight round with a sandbox Apple ID. Buy, cancel, restore, let the trial expire (sandbox years last about 1 hour), and check the widget and Live Activity on a real device.
- [ ] Check that onboarding and paywall copy fit on iPhone SE and Pro Max, in English and German.

## Submit 👤

- [ ] Submit the app version **together with** the three IAP products.
- [ ] Common rejection causes and how Bloomfast already handles them:
  - **3.1.2 subscriptions:** the paywall shows price, period, trial terms, Restore, Terms and Privacy ✅
  - **1.4.1 health claims:** stage copy uses "may", "tends to" and "many people"; disclaimers in three places ✅
  - **5.1.1 data:** no account, HealthKit only with consent, usage strings present ✅
  - **2.1 completeness:** the products must be "Ready to Submit" and attached to the version ❗

## First 30 days after launch

- [ ] Apple Search Ads Basic or Advanced on the US, UK, CA, AU and DE storefronts, using exact-match terms from the keyword lists.
- [ ] Reply to every review in the first month.
- [ ] Add an analytics provider in `Analytics.send` and update the privacy label and policy if you do.
- [ ] Week 4: compare the funnel with the benchmarks in `01-market-research.md` and start experiment #1 (trial length).

## Roadmap ideas, ranked by revenue impact

1. **Ramadan mode** (suhoor and iftar times by location) for Gulf and MENA storefronts
2. **Apple Watch app and complication**: a frequent request in fasting-app reviews
3. **Japanese and Korean localisation** plus market-specific ASO
4. **Win-back offers** and an "annual for lapsed monthly" upgrade offer
5. **Water tracking and electrolyte reminders**
6. **iCloud sync** (CloudKit) across devices
