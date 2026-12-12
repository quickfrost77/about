# 1. Market research: where people pay for a fasting app

_Research date: December 2026. Sources are linked inline; figures marked **(est.)** are my assumptions, not sourced data._

## Decision: Bloomfast is fasting for women, adapted to cycle and life stage

The first version of this research looked at "intermittent fasting" as a whole. That market pays, but it's saturated. A new generic fasting app would have to outrank apps with hundreds of thousands of ratings. So the app now targets a niche where demand is growing, buyers pay, and the App Store results are still weak.

**1. The generic category is locked up.** Top US App Store results for "intermittent fasting", from the iTunes Search API on 12 Dec 2026:

| App | Ratings (US) |
|---|---|
| Zero | ~445,000 |
| Simple | ~413,000 |
| Fastic | ~246,000 |
| BodyFast | ~147,000 |

Every top-10 result had more than 30,000 ratings. A new app has almost no chance of ranking there in its first year.

**2. The women's niche is wide open.** Top US results for "fasting for women", "menopause fasting" and "cycle syncing fasting" included **Vida (15 ratings), Mochi (0), Nuray (0), Fasted Harmony (1) and FastSyncer (18)**. Only one established women-focused fasting app showed up: **WeFast (~9,000 ratings)**. When the top results have under 20 ratings, a well-made app with good ASO can rank within weeks.

**3. The audience pays, and the segment is growing.**
- Women's health apps: about **$1.42 bn in 2026**, and **menopause and perimenopause apps are the fastest-growing segment at ~21% CAGR** ([Future Market Insights](https://www.futuremarketinsights.com/reports/womens-health-app-market)).
- Peri- and post-menopausal women spend a median **$84 a month** on longevity and wellness products, and BCG calls this an under-served market gap ([BCG, 2026](https://www.bcg.com/publications/2026/womens-longevity-health-market-gap)).
- Big players are moving in: Flo added a perimenopause product in 2025. That confirms the demand, but none of them is a fasting app.

**4. The product angle is real but must be honest.** Many women report that fasting feels harder in the week before their period and in perimenopause. Clinicians commonly advise shorter fasts then ([Cleveland Clinic](https://health.clevelandclinic.org/intermittent-fasting-for-women)). **The hard evidence is thin:** most studies of fasting in women are small, and "cycle syncing" rests mostly on physiology and expert consensus rather than trials ([review, PMC9182756](https://pmc.ncbi.nlm.nih.gov/articles/PMC9182756), [luteal-phase study, BMC Women's Health](https://link.springer.com/article/10.1186/s12905-015-0224-z)). So Bloomfast:
- only ever suggests a **shorter** fast than the user's own plan, never a longer one;
- frames everything as "many women find…", never as a promise;
- says in the app that cycle estimates are not contraception or diagnosis;
- keeps the generic features (timer, plans, stages, progress) strong, so the app works for anyone.

**5. Name.** "Fastwell" was taken (four App Store apps). **Bloomfast** had no App Store matches and no conflicting trademark in my web search (only unrelated marks like BLOOM FRESH and BLOOMING FAST). `bloomfast.com` is taken and `bloomfast.app` looked unregistered. **Run a proper USPTO/EUIPO search before you spend money on the brand.**

**6. What this changes.**
- Onboarding asks about life stage (regular cycle, irregular, perimenopause, menopause, or not tracking) and the last period date.
- The Timer shows **today's phase and a suggested fast**, for free. That free feature is the hook.
- **Premium** adds a 7-day cycle forecast, period sync from Apple Health, and everything Premium had before.
- The Learn tab covers cycle phases, perimenopause and menopause, and protein and strength after 40.
- ASO targets "fasting for women", "menopause", "perimenopause", "cycle syncing" and "hormone". See `03-app-store-listing.md`.

**Considered and parked:** *Ramadan fasting.* App Store competitors are weak, but demand is seasonal (about 6 weeks a year). It's on the roadmap as a Gulf/MENA add-on, not the core positioning.

_The rest of this document is the original market research. The country tiers, prices and benchmarks still apply._

## TL;DR

- **The category pays.** Health & Fitness is the best-monetising subscription category in the early days of an install: median revenue per install at day 14 is **$0.48**, about 6× gaming ([RevenueCat, State of Subscription Apps 2026](https://www.revenuecat.com/state-of-subscription-apps)). Health & fitness apps took **$4.5 bn** in in-app revenue in 2025, up 13% year on year ([Sensor Tower via rirlift.com](https://www.rirlift.com/blog/fitness-app-statistics/)).
- **Fasting specifically** is a ~$0.6 bn app niche growing ~8% a year ([Business Research Insights](https://www.businessresearchinsights.com/market-reports/intermittent-fasting-app-market-114025), [Verified Market Reports](https://www.verifiedmarketreports.com/product/intermittent-fasting-app-market/)). Treat the analyst-report numbers as rough; they disagree with each other by 4×.
- **Incumbents charge $60–90 a year** and paywall most of the useful features. There's room for a cheaper, cleaner, privacy-first app at **$49.99 a year**.
- **Launch in English-speaking and DACH markets first**: US, UK, Canada, Australia, New Zealand, Ireland, then Germany, Austria, Switzerland and the Netherlands. Add the Nordics, the Gulf states (Ramadan is a natural fit) and Singapore next. Japan and Korea come later with full localisation.

## Competitors (US App Store prices)

| App | Free tier | Price | Notes |
|---|---|---|---|
| Zero | Timer, limited | $9.99/mo, $69.99/yr, $89.99/yr ([Zero help center](https://zerofasting.zendesk.com/hc/en-us/articles/4402526584091-How-Much-Does-A-Zero-Plus-Subscription-Cost), [Sensor Tower](https://app.sensortower.com/overview/1168348542?country=US)) | Market leader. 7-day trial. Moved into food logging. |
| Fastic | Timer, limited | $14.99/mo, $79.99/yr ([swoodie.app](https://swoodie.app/blog/zero-vs-fastic-vs-swoodie-2026)) | German company. Strong in DE, US and UK. Heavy ads. |
| Simple | Limited | Items $14.99–$59.99 ([platelens.app](https://platelens.app/blog/best-intermittent-fasting-apps)) | Quiz-to-paywall funnel. AI coach. |
| BodyFast | Limited | Coach $11.99–$16.99/mo | German company. |
| Fastient | Most features | $4.99/yr | Low-price niche. Shows price-sensitive demand exists. |

**Gaps I'd exploit:**

1. **Price.** Everyone big sits at $70–90 a year. At $49.99 we're roughly 30–40% cheaper and still above the category's median yearly price of **$39.94** ([Sahha, citing RevenueCat 2026](https://sahha.ai/blog/health-app-monetization-first-month/)).
2. **Privacy.** Competitors need accounts and push AI food logging. Bloomfast needs no account, and health and cycle data never leave the device. Only anonymous usage counts go to TelemetryDeck, and users can switch that off. For a women's health app, that matters even more: period-tracking privacy is a known worry.
3. **Focus.** Bloomfast is a fasting app first. A well-made timer, widgets, a Live Activity and body stages are what users praise in reviews. Calorie tracking is crowded and expensive to build.
4. **16:8 is free.** Searchers want "16 8 fasting". Keeping the most-searched plan free gets better ratings than paywalling everything, and the upgrade sells itself through longer plans, insights and the Lock Screen timer.

## Where demand is: Google Trends, last 12 months

Interest in "intermittent fasting" by country, scaled 0–100 ([Google Trends data via Firecrawl Trends](https://trends.firecrawl.dev/explore?q=intermittent+fasting&date=today+12-m)):

| Country | "intermittent fasting" | "fasting app" |
|---|---|---|
| Singapore | 100 | 100 |
| United States | 99 | 76 |
| Canada | 86 | 57 |
| South Korea | 85 | 97 |
| Netherlands | 81 | 86 |
| Ireland | 78 | 47 |
| United Kingdom | 76 | 57 |
| UAE | 65 | 63 |
| Australia | 63 | 42 |
| New Zealand | 60 | 44 |
| Germany | 22* | 42 |
| Switzerland | 21* | 34 |
| Norway | 29 | 39 |
| Japan | 9* | 18 |

\*These are English search terms, so they undercount non-English markets. Germans search "Intervallfasten". Two of the five biggest fasting apps (Fastic and BodyFast) are German, which tells you the DACH market pays.

High interest also shows up in the Philippines, Nigeria, Ghana, Kenya, Bangladesh and Pakistan. **Willingness to pay is much lower there.** RevenueCat reports Latin America converting at 1.5% versus much higher rates in North America and Western Europe, and IN/SEA sits lower still ([RevenueCat 2026](https://www.revenuecat.com/state-of-subscription-apps)). Bloomfast can still be available in those countries with Apple's automatic lower prices, but marketing money shouldn't go there.

## Ability and habit to pay

- **App Store spending:** the US is the single largest App Store economy ([Apple, Global App Store Ecosystem 2025](https://www.apple.com/newsroom/pdfs/Apples_Global_App_Store_Ecosystem_and_Its_Growth_2025.pdf)). Statista puts US fitness-app revenue at about $2.5 bn in 2026, the global #1 ([Statista](https://www.statista.com/outlook/hmo/digital-health/digital-fitness-well-being/health-wellness-coaching/fitness-apps/worldwide/)).
- **Health spending per person** is a decent proxy for willingness to pay for wellness. The US ($14.8k), Switzerland ($10.0k), Germany ($9.4k), the Netherlands ($8.4k), Austria, Sweden, Australia, the UK and Japan lead ([Peterson-KFF](https://www.healthsystemtracker.org/spending/health-spending-u-s-compare-countries/)).
- **iPhone share** is high in the US, UK, Australia, Japan, the Nordics, the Gulf and Switzerland, which matters for an iOS-only launch.

## Target-market scoring

Scores run from 1 to 5. Demand comes from the Trends tables above. Pay = willingness and habit to pay. iOS = iPhone share. Effort = localisation work, where 5 means none.

| Tier | Market | Demand | Pay | iOS | Effort | Why |
|---|---|---|---|---|---|---|
| **1** | United States | 5 | 5 | 5 | 5 | Biggest revenue pool; highest fasting interest |
| **1** | United Kingdom, Ireland | 4 | 4 | 4 | 5 | English, strong interest, high ARPU |
| **1** | Canada | 5 | 4 | 4 | 5 | Second-highest Western interest |
| **1** | Australia, New Zealand | 4 | 5 | 5 | 5 | High prices accepted, iPhone-heavy |
| **2** | Germany, Austria, Switzerland | 4 | 5 | 3 | 3 (German included) | Proven fasting-app market, privacy-minded buyers |
| **2** | Netherlands | 5 | 4 | 3 | 4 (English works) | Top-3 in "fasting app" interest |
| **2** | Nordics (SE, NO, DK, FI) | 3 | 5 | 4 | 4 | High ARPU; English widely accepted |
| **2** | UAE, Saudi Arabia | 4 | 5 | 4 | 3 | High spend, iPhone-heavy; **Ramadan mode** could own a niche |
| **2** | Singapore | 5 | 5 | 4 | 5 | #1 interest; English |
| **3** | Japan | 2 | 5 | 5 | 1 | Huge spend, but needs full JP localisation and its own ASO |
| **3** | South Korea | 5 | 4 | 2 | 1 | Very high interest; Android-heavy; needs Korean |

## Benchmarks to plan against

From RevenueCat's _State of Subscription Apps_ ([2025](https://www.revenuecat.com/state-of-subscription-apps-2025), [2026](https://www.revenuecat.com/state-of-subscription-apps), [summary](https://www.rocketshiphq.com/revenuecat-state-of-subscription-apps-2025-summary/), [H&F cut](https://sahha.ai/blog/health-app-monetization-first-month/)):

| Metric (Health & Fitness) | Median | Top performers |
|---|---|---|
| Download → trial | 6.9% | above 23% |
| Trial → paid | 37.7–39.9% | 51–68% |
| Download → paid within 35 days | 2.9% | above 6.2% |
| Download → paid, hard paywall vs freemium (all categories) | 12.1% vs 2.2% | |
| Share of trials started on install day | 82% | |
| First-year value of a paying user | $35.64 | |
| Median prices | $9.99/mo, $39.94/yr | |
| Yearly plans' share of H&F revenue | 65–68% | |

**What this means for the design:**

1. **82% of trials start on day 1**, so the paywall belongs at the end of onboarding. Bloomfast does this.
2. **Hard paywalls convert ~5× better than freemium**, but they cost ratings and organic reach. Bloomfast uses a **soft paywall**: a full-screen offer after a personalised quiz, which can be dismissed into a useful free tier. Test a hard paywall later (see the monetization doc).
3. **Yearly plans are about two-thirds of revenue**, so the yearly plan is pre-selected, carries the trial and shows "Save X%".
4. **Longer trials convert better.** 17–32-day trials converted at 42.5% versus 25.5% for trials of 4 days or less ([RevenueCat trial-length study](https://www.revenuecat.com/blog/growth/free-trial-length)). Start with 7 days, since most of the category uses it and users understand it, then A/B test 14 days.
