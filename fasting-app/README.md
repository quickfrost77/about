# Bloomfast: fasting for women (iOS)

A subscription intermittent fasting app for iPhone, designed around a woman's body. It adapts daily suggestions to her cycle phase or to perimenopause and menopause. Built with SwiftUI, SwiftData, StoreKit 2, WidgetKit and HealthKit. No backend, no account, no ads. Health and cycle data stay on the device.

**Why this niche:** generic "intermittent fasting" search results are dominated by apps with 150k–445k ratings, while the top results for "fasting for women", "menopause fasting" and "cycle syncing fasting" have under 20. See [docs/01-market-research.md](docs/01-market-research.md).

| | |
|---|---|
| **Business case** | [docs/01-market-research.md](docs/01-market-research.md): niche decision, competitors, target countries, benchmarks |
| **Pricing and revenue model** | [docs/02-monetization-strategy.md](docs/02-monetization-strategy.md) |
| **App Store listing (EN/DE)** | [docs/03-app-store-listing.md](docs/03-app-store-listing.md) |
| **Steps to ship** | [docs/04-launch-checklist.md](docs/04-launch-checklist.md) |
| **Launch kit** | [docs/06-launch-kit.md](docs/06-launch-kit.md): who does what, expert review brief ([review pack](docs/review-pack.md)), tester and creator messages, Search Ads plan, launch week |
| **Test plan** | [docs/07-test-plan.md](docs/07-test-plan.md): what CI tests on every push (unit, purchase and robot user-flow tests) and the checklist for real iPhones |
| **Women's health basics** | [docs/05-womens-health-primer.md](docs/05-womens-health-primer.md): cycles, perimenopause and menopause explained, support replies, claims to avoid |
| **Legal pages** | [legal/privacy.html](legal/privacy.html), [legal/terms.html](legal/terms.html), served by GitHub Pages |

## Features

**Free:** life-stage and cycle onboarding · **today's cycle phase and a suggested fast** (gentler on days many women find harder, never longer than her plan) · 12:12, 14:10 and 16:8 plans · fasting timer with ring, "I started earlier" and editable start time · 8 body stages · goal and halfway notifications · daily start reminder · streaks · 7-day chart and history · Home Screen and Lock Screen widgets · Learn: cycle phases, perimenopause and menopause, protein and strength after 40.

**Premium** (yearly $49.99 with a 7-day trial, monthly $9.99, lifetime $99.99): **7-day cycle forecast** · **period dates from Apple Health** · 18:6, 20:4, OMAD, 36h and custom plans · Lock Screen Live Activity and Dynamic Island · body-stage alerts · insights (averages, best streak, goal success, 30-day chart) · weight tracking with Apple Health · unlimited history.

**Built for conversion:** quiz-style onboarding → recommended plan → paywall with a trial timeline and a "Save 58%" badge on yearly → contextual paywalls on every locked feature → a reminder 2 days before the trial ends → review prompt after the 3rd, 10th and 30th completed fast.

**Built for App Review:** Restore (with feedback), Terms and Privacy on the paywall; clear billing terms; health disclaimers, a safety question in onboarding and a "not contraception" notice; privacy manifest; read-only, on-device menstrual data.

**Analytics:** anonymous TelemetryDeck events (no health or cycle data) with an off switch in Me → Privacy. Inactive until you set `AppConfig.telemetryDeckAppID`.

## Project layout

```
fasting-app/
├── project.yml                 XcodeGen spec (app, widget extension, tests)
├── Package.swift               SwiftPM package for the core logic (runs `swift test` on Linux or macOS)
├── Bloomfast/
│   ├── App/                    App entry, root tabs, router
│   ├── Core/                   Platform-independent logic: plans, stages, engine, cycle phases and suggestions, free-tier rules, product IDs
│   ├── Data/                   SwiftData models, FastingController, settings keys
│   ├── Services/               StoreKit 2, notifications, HealthKit (weight, periods), Live Activities, TelemetryDeck analytics
│   ├── Shared/                 ActivityKit attributes shared with the widget
│   ├── Design/                 Theme, ring, buttons
│   ├── Features/               Onboarding, Timer, Cycle, Plans, History, Weight, Learn, Profile, Paywall
│   └── Resources/              Assets (icon), Localizable.xcstrings (en, de), StoreKit config, privacy manifest
├── BloomfastWidgets/            Home and Lock Screen widget + Live Activity
├── BloomfastTests/              Unit tests (shared by Xcode and SwiftPM) and StoreKit purchase tests
├── BloomfastUITests/            Robot user-flow tests on the simulator (screenshots every step)
├── scripts/                    Icon generator, string extraction, string catalog builder, screenshot capture
├── docs/                       Research, monetization, ASO, launch checklist
└── legal/                      Privacy policy and terms (HTML)
```

## Run it on a Mac

Needs Xcode 26 or later (required for App Store uploads) and [Homebrew](https://brew.sh).

```bash
git clone https://github.com/quickfrost77/about.git
cd about/fasting-app
./scripts/mac_setup.sh                # checks Xcode, installs XcodeGen, opens the project
```

In Xcode, pick an iPhone simulator and press Run (⌘R). The local StoreKit configuration is already attached, so purchases work in the simulator without App Store Connect.

For your own iPhone and TestFlight, add your Team ID once, then upload with one command:

```bash
./scripts/mac_setup.sh ABCDE12345     # your 10-character Team ID
./scripts/upload_testflight.sh        # raises the build number, archives, uploads
```

CI runs both scripts on every push (the upload one with `--dry-run`, which archives without signing or uploading).

All tests in Xcode: Product → Test (⌘U). The user-flow tests take about 8 minutes.

Core tests without Xcode (Linux or macOS):

```bash
cd fasting-app && swift test
```

After adding UI strings, update the string catalog. The script fails if a German translation is missing:

```bash
python3 scripts/build_catalog.py
```

## Before you ship

Work through [docs/04-launch-checklist.md](docs/04-launch-checklist.md): Apple Developer account, Team ID, App IDs and App Group, the three products in App Store Connect, the TelemetryDeck App ID, the support email and a trademark check.

App Store screenshots: the CI job "Capture screenshots" uploads them as the `bloomfast-screenshots` artifact (or run `scripts/capture_screenshots.sh` locally).
