# Bloomfast: intermittent fasting for iOS

A subscription-based intermittent fasting app for iPhone: SwiftUI, SwiftData, StoreKit 2 and WidgetKit. No backend, no account, no ads.

| | |
|---|---|
| **Business case** | [docs/01-market-research.md](docs/01-market-research.md): competitors, target countries, benchmarks |
| **Pricing and revenue model** | [docs/02-monetization-strategy.md](docs/02-monetization-strategy.md) |
| **App Store listing (EN/DE)** | [docs/03-app-store-listing.md](docs/03-app-store-listing.md) |
| **Steps to ship** | [docs/04-launch-checklist.md](docs/04-launch-checklist.md) |
| **Legal pages** | [legal/privacy.html](legal/privacy.html), [legal/terms.html](legal/terms.html), served by GitHub Pages |

## Features

**Free:** 12:12, 14:10 and 16:8 plans · fasting timer with ring, "I started earlier" and editable start time · 8 body stages · goal and halfway notifications · daily start reminder · streaks · 7-day chart and history · Home Screen and Lock Screen widgets · Learn guides.

**Premium** (yearly $49.99 with a 7-day trial, monthly $9.99, lifetime $99.99): 18:6, 20:4, OMAD, 36h and custom plans · Lock Screen Live Activity and Dynamic Island · body-stage alerts · insights (averages, best streak, goal success, 30-day chart) · weight tracking with Apple Health sync · unlimited history.

**Built for conversion:** quiz-style onboarding → recommended plan → paywall with a trial timeline and a "Save 58%" badge on yearly → contextual paywalls on every locked feature → a reminder 2 days before the trial ends → review prompt after the 3rd, 10th and 30th completed fast.

**Built for App Review:** Restore, Terms and Privacy on the paywall; clear billing terms; health disclaimers and a safety question in onboarding; privacy manifest; "Data Not Collected".

## Project layout

```
fasting-app/
├── project.yml                 XcodeGen spec (app, widget extension, tests)
├── Package.swift               SwiftPM package for the core logic (runs `swift test` on Linux or macOS)
├── Bloomfast/
│   ├── App/                    App entry, root tabs, router
│   ├── Core/                   Platform-independent logic: plans, stages, engine, free-tier rules, product IDs
│   ├── Data/                   SwiftData models, FastingController, settings keys
│   ├── Services/               StoreKit 2, notifications, HealthKit, Live Activities, analytics seam
│   ├── Shared/                 ActivityKit attributes shared with the widget
│   ├── Design/                 Theme, ring, buttons
│   ├── Features/               Onboarding, Timer, Plans, History, Weight, Learn, Profile, Paywall
│   └── Resources/              Assets (icon), Localizable.xcstrings (en, de), StoreKit config, privacy manifest
├── BloomfastWidgets/            Home and Lock Screen widget + Live Activity
├── BloomfastTests/              Unit tests (shared by Xcode and SwiftPM)
├── scripts/                    Icon generator, string extraction, string catalog builder
├── docs/                       Research, monetization, ASO, launch checklist
└── legal/                      Privacy policy and terms (HTML)
```

## Run it

```bash
brew install xcodegen
cd fasting-app && xcodegen generate && open Bloomfast.xcodeproj
```

Pick the **Bloomfast** scheme and run. The local StoreKit configuration is already attached, so purchases work in the simulator without App Store Connect.

Core tests without Xcode (Linux or macOS):

```bash
cd fasting-app && swift test
```

After adding UI strings, update the string catalog. The script fails if a German translation is missing:

```bash
python3 scripts/build_catalog.py
```

## Before you ship

Work through [docs/04-launch-checklist.md](docs/04-launch-checklist.md): Apple Developer account, Team ID, App IDs and App Group, the three products in App Store Connect, and the support email.
