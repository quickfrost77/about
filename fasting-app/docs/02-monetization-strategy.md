# 2. Monetization strategy

## Model: freemium with a soft paywall in onboarding

```
Install → quiz (life stage, last period if cycling, goal, experience, safety,
                recommended plan, reminders)
        → Paywall: Yearly with 7-day free trial pre-selected
           ├── Subscribe → Premium
           └── ✕ close → Free tier (12:12, 14:10, 16:8 timer, today's cycle
                         suggestion, 7-day history)
                         └── contextual paywalls when a locked feature is tapped
```

The paywall comes up again at these points, each tagged with a `source` for analytics:

| Trigger | `source` |
|---|---|
| The blurred 7-day cycle forecast on the Timer | `cycle_forecast` |
| "Sync period dates from Apple Health" toggle | `cycle_sync` |
| Tapping a locked plan (18:6, 20:4, OMAD, 36h, custom) | `plan_<id>` |
| History older than 7 days | `history_locked` |
| Insights tiles (averages, best streak, goal success) | `insights` |
| Weight tab | `weight` |
| Body-stage alerts, Lock Screen timer and Health sync toggles | `stage_alerts`, `live_activity`, `health_sync` |
| Upsell card on the idle timer | `timer_upsell` |
| Profile "Upgrade" row | `profile` |

## Products

The App Store Connect IDs are defined in `Bloomfast/Core/Monetization.swift` and `Bloomfast/Resources/Bloomfast.storekit`.

| Product ID | Type | US price | Trial | Purpose |
|---|---|---|---|---|
| `app.bloomfast.premium.yearly` | Auto-renewable, 1 year, group level 1 | **$49.99** | **7 days free** | Main plan. Pre-selected. Shows "Save 58%". |
| `app.bloomfast.premium.monthly` | Auto-renewable, 1 month, group level 2 | **$9.99** | none | Price anchor and for people who won't commit for a year |
| `app.bloomfast.premium.lifetime` | Non-consumable | **$99.99** | n/a | For subscription-averse buyers, common in DACH |

Subscription group: **Bloomfast Premium**. Turn on **Family Sharing**: it's a selling point and costs little.

**What's free and what's Premium.** The daily cycle-phase suggestion is free, because it's the reason to download the app and the thing people will talk about. Premium sells *planning ahead* (the 7-day forecast), *less effort* (period dates from Apple Health), and the existing power features (longer plans, alerts, Live Activity, insights, weight, full history).

**Why $49.99 a year:**

- It's about 30% below Zero ($69.99) and about 40% below Fastic ($79.99).
- It's still above the category's median yearly price of $39.94, so it doesn't signal "cheap".
- It works out to "$0.96 / week", which the paywall shows.
- With monthly at $9.99, the yearly plan saves 58%, a strong anchor.

**No weekly plan.** Weekly plans lift trial starts, but they draw refunds and 1-star "scam" reviews in health apps, and they hurt trust in Germany. Reconsider only if the US numbers lag.

## Price localisation (set by hand in App Store Connect)

Apple's automatic equalisation converts by exchange rate and ignores local price psychology. Set these tiers manually:

| Storefront | Yearly | Monthly | Lifetime |
|---|---|---|---|
| United States | $49.99 | $9.99 | $99.99 |
| United Kingdom | £44.99 | £8.99 | £89.99 |
| Eurozone (DE, AT, NL, IE, FI) | €49.99 | €9.99 | €99.99 |
| Switzerland | CHF 49.00 | CHF 9.90 | CHF 99.00 |
| Sweden | 549 kr | 99 kr | 1 090 kr |
| Norway | 549 kr | 109 kr | 1 090 kr |
| Denmark | 379 kr | 75 kr | 749 kr |
| Canada | CA$64.99 | CA$12.99 | CA$129.99 |
| Australia | A$79.99 | A$14.99 | A$149.99 |
| New Zealand | NZ$84.99 | NZ$15.99 | NZ$159.99 |
| Singapore | S$68.98 | S$12.98 | S$138.98 |
| UAE | AED 199.99 | AED 37.99 | AED 399.99 |
| Saudi Arabia | SAR 199.99 | SAR 37.99 | SAR 399.99 |
| Japan | ¥6,800 | ¥1,300 | ¥13,800 |
| Everywhere else | Apple auto-equalised from the US price, but **lower it in India, Brazil, Mexico, Indonesia and Türkiye** to keep conversion from collapsing (for example India ₹1,499/yr) | | |

## Revenue model (estimates)

Assumptions: payers live in Tier-1 and Tier-2 markets; Apple's Small Business Program commission is 15%; the purchase mix is 75% yearly, 20% monthly (3.5 months paid on average in year 1) and 5% lifetime.

| Scenario | Download → paid | Payers per 1,000 installs | Year-1 gross per 1,000 | Net after Apple (15%) | **Net per install** |
|---|---|---|---|---|---|
| Conservative (category median) | 2.5% | 25 | ~$1,210 | ~$1,030 | **~$1.03** |
| Base (soft paywall, Tier-1 mix) | 4.0% | 40 | ~$1,980 | ~$1,680 | **~$1.68** |
| Strong (top-quartile funnel) | 6.5% | 65 | ~$3,220 | ~$2,740 | **~$2.74** |

The base case breaks down as 30 yearly × $49.99, plus 8 monthly × $9.99 × 3.5 months, plus 2 lifetime × $99.99. Renewals are on top: first renewal of annual plans runs about **63–72%** ([RevenueCat](https://www.revenuecat.com/blog/growth/free-trial-length)), which adds roughly 45–50% to the yearly cohort's lifetime value.

**What you can afford to pay per install:** paid installs make sense only while CPI stays below about 80% of net year-1 value plus expected renewals. In the base case that's **about $2.00 per install**. Health & fitness CPIs on Meta and Apple Search Ads in the US often run higher **(est.)**, so:

1. Lead with **ASO and organic**: keywords and screenshots in `03-app-store-listing.md`.
2. Run **Apple Search Ads** on niche, high-intent terms first: "fasting for women", "intermittent fasting for women", "menopause fasting", "perimenopause", "cycle syncing", "Intervallfasten Frauen", "Wechseljahre". These cost less than the generic terms and match the product. Target **$17–24 per trial start** ($1.68 net per install ÷ a 7–10% install-to-trial rate). Start with a **$300–500 test** across US, UK and DE and judge it on cost per trial, not installs.
3. Use **creator content** on TikTok, Instagram and YouTube Shorts aimed at Tier-1 countries; cost per install is usually lowest there. Perimenopause and "cycle syncing" creators are a natural fit: the "gentler fast on harder days" story is easy to film.
4. Scale paid user acquisition only once actual cohort data beats the model.

**Rough path to $10k MRR (base case):** about $10k a month of net revenue needs about 6,000 installs a month from Tier-1 and Tier-2 countries, around 200 a day. Ranking in the top 3 for the women's fasting searches, where today's leaders have fewer than 20 ratings, gets part of the way. The rest has to come from search ads and creators. This is an estimate, not a forecast; check it against the first 60 days of real data.

## Experiments, in order

1. **Trial length:** 7 vs 14 days on the yearly plan. RevenueCat data favours 10–16 days for conversion and renewal.
2. **Hard vs soft paywall:** remove ✕ for the first 3 seconds, or hide "Not now" behind a second screen. Measure 35-day conversion **and** rating.
3. **Price:** $49.99 vs $39.99 vs $59.99 yearly in the US, one storefront at a time.
4. **Lifetime on or off the main paywall.** It may cannibalise yearly; it may lift DACH conversion.
5. **Win-back offer:** StoreKit win-back offers for lapsed subscribers. A `winbackOffers` slot is ready in the StoreKit config.
6. **Paywall headline:** "Your cycle forecast, every plan…" (current) vs a life-stage-specific headline ("Fasting that works with perimenopause").
7. **Ramadan mode** for UAE and Saudi Arabia: suhoor and iftar based timer, timed to launch 6 weeks before Ramadan.

## What to measure

`Bloomfast/Services/Analytics.swift` sends every funnel event to **TelemetryDeck** (anonymous, EU-hosted, free tier covers launch). It does nothing until you paste your TelemetryDeck App ID into `AppConfig.telemetryDeckAppID`. Users can switch it off in Me → Privacy. It never sends health or cycle data. Watch:

- onboarding completion, paywall views by source (especially `cycle_forecast`), and trial-start rate
- how often the cycle suggestion is used vs overridden (`suggestionUsed`, `suggestionOverridden`)
- trial → paid (from App Store Connect or RevenueCat)
- refunds and cancellation reasons (App Store Connect)
- D1, D7 and D30 retention, and completed fasts per active user
- App Store rating, prompted after the 3rd, 10th and 30th completed fast
