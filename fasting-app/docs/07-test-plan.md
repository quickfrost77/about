# Test plan

What is tested automatically on every push, and what a person must check on a real iPhone before launch.

## Automated (GitHub Actions, every push)

| Check | Where | What it proves |
|---|---|---|
| Core logic, 33 tests | `core-tests` (Linux) and `ios` | Timer maths, streaks, free-tier limits, cycle phases, suggestions, plan recommender, period history |
| Purchases, 4 tests | `ios` (`StoreTests`, StoreKit test session) | Products load in order, the yearly plan has the trial, buying unlocks Premium, expiry and refund lock it again |
| User flows, 11 tests | `ui-tests` (robot on the iPhone simulator) | See below. Each step is screenshotted in the `bloomfast-ui-test-steps` artifact |
| Release build with newest Xcode | `newest-xcode` | The app compiles for a device with the iOS 26 SDK that App Store uploads need |
| Screenshots EN + DE | `screenshots` | Every main screen renders in English and German, light and dark |

User flows the robot taps through:

1. Onboarding with a regular cycle: every question, Back, paywall closed, Timer shows today's cycle day.
2. Onboarding without cycle tracking: the period question is skipped (going forward and back), the Premium plan note shows, reminders permission is accepted, free user falls back to 16:8.
3. Start a fast, end it early, rate it, back to the Timer.
4. Start a fast and discard it.
5. "Keep 16:8" overrides the gentler suggestion; "Use …" brings it back.
6. A Premium plan opens the paywall; a free plan doesn't.
7. The locked cycle forecast opens the paywall.
8. Me → Cycle & life stage shows the right phase; Apple Health sync is Premium.
9. Learn article opens; Progress shows the free history limit.
10. A paying user who restarts onboarding doesn't see the paywall again.
11. A Premium user logs a weight and the typed value is saved.

## Manual, on a real iPhone (TestFlight)

A simulator can't do these. Tick each before submitting for review.

**Purchases (sandbox account, Settings → App Store → Sandbox Account)**
- [ ] Yearly trial: buy, Premium unlocks at once, trial reminder is scheduled.
- [ ] Monthly and Lifetime: buy, Premium unlocks.
- [ ] Restore on a second device or after reinstall.
- [ ] Cancel in Settings → Subscriptions; after the sandbox renewal period, Premium locks.
- [ ] Ask to Buy / pending purchase shows no error.
- [ ] Airplane mode: paywall shows "Couldn't reach the App Store" and Try again works.

**Apple Health**
- [ ] Weight sync: log weight in the app, it appears in Health. Deny access: the toggle turns itself off.
- [ ] Period sync: log period days in Health, turn on sync, the cycle day and phase update.
- [ ] Deny Health access: the toggles turn off and nothing crashes.

**Notifications, widgets, Lock Screen**
- [ ] "Goal reached" alert arrives on time with the app closed.
- [ ] Premium stage alerts arrive; free users get none.
- [ ] Daily start reminder at the chosen time.
- [ ] Home Screen and Lock Screen widgets show the running fast and update after ending it.
- [ ] Live Activity on the Lock Screen and Dynamic Island (Premium), ends when the fast ends.

**Devices and settings**
- [ ] iPhone SE (small screen): onboarding, Timer with forecast and paywall fit or scroll.
- [ ] Largest text size (Settings → Accessibility → Larger Text): nothing is cut off.
- [ ] VoiceOver: onboarding choices read once, buttons have names.
- [ ] German phone language: all text is German.
- [ ] A fast running across midnight and across a time-zone change.
- [ ] Kill the app during a fast and reopen: the timer is still right.

**People (5–10 women, see docs/04 and the launch kit)**
- [ ] Each finishes onboarding without help.
- [ ] Each understands why today's suggestion differs from her plan.
- [ ] Nobody finds a claim misleading or the tone off.
