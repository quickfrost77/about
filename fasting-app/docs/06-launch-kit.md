# 6. Launch kit: everything ready to send, post and run

The product, store listing, screenshots, legal pages and docs are done. This kit covers what's left: the steps only a person can do. Each section has the exact text to copy.

## Who does what

| Done in this repo | Only you can do (needs your identity, money or a signature) |
|---|---|
| App, tests, CI, Xcode 26 build check | Apple Developer Program, Paid Apps agreement, tax and bank details |
| Store listing EN/DE, keywords, captioned screenshots | Creating the app and products in App Store Connect, pressing Submit |
| Privacy policy, terms, support page | Owning the domain and support mailbox |
| Health claims self-review, review pack | Paying a professional to check the health text (section 1) |
| Tester, creator and ad plans with text | Recruiting people, paying creators and ads |

## 1. Expert review (before submitting)

**Who:** a registered dietitian (RD/RDN) or a menopause-certified clinician. Look on Upwork, or in the Menopause Society's practitioner directory, for someone who mentions women's health or menopause. Budget roughly **$150–400 (est.)** for 2–4 hours.

**What to send:** `docs/review-pack.md` (every health-related sentence in the app, about 100 items) and the description in `docs/03-app-store-listing.md`.

**Message to copy:**
> Hi, I'm launching Bloomfast, an intermittent fasting app for women that suggests gentler fasts on days that are often harder (around the period, the week before it, and in perimenopause). It never suggests a longer fast than the user's own plan. I'd like a professional review of the in-app health text before launch: about 100 short sentences plus the App Store description, attached. Please flag anything inaccurate, potentially harmful, or overstated, and suggest better wording. Could you do this within a week, and what would you charge? If you're happy with the final text, I'd like to say "Health content reviewed by a registered dietitian" in the app listing. Would that be OK?

**After the review:** send me their comments and I'll update the app, the German translation and the review pack.

## 2. Beta testers (2–3 weeks before launch)

**Goal:** 5–10 women, at least 3 in their 40s or 50s, using the app daily for two weeks on TestFlight.

**Where:** friends, family, colleagues and their partners. Women's health or running clubs and local Facebook groups also work. Don't post in Reddit health communities: most forbid self-promotion.

**Invitation to copy:**
> I'm building a fasting app designed for women. It adapts to your cycle, perimenopause or menopause and suggests gentler fasts on harder days. I'm looking for a few women to try it free for two weeks before it launches and tell me honestly what's confusing or annoying. It takes 2 minutes a day. Premium is unlocked for testers. Interested? I'll send you a TestFlight link (Apple's official beta app).

**Feedback questions (send after week 1 and week 2):**
1. Did the daily suggestion feel right for how you actually felt? When didn't it?
2. Was anything confusing, patronising or wrong about your cycle or life stage?
3. What made you want to stop using it?
4. Would you pay $49.99 a year for it? If not, what would make it worth it?
5. What would you tell a friend this app is for?

## 3. Creators (launch week onwards)

**Who:** Instagram and TikTok creators with 5k–100k followers who post about perimenopause, menopause, fasting for women or "cycle syncing". Small creators reply more and cost less. Prefer creators who already talk about seeing a doctor, not miracle results.

**What to offer:** a year of Premium free (App Store Connect → Subscriptions → Offer Codes), plus a flat fee or an affiliate deal once you have a budget. Ask for an honest review, not a script.

**DM to copy:**
> Hi [name], I love how you talk about [perimenopause / fasting] without the hype. I've just launched Bloomfast, a fasting app for women that suggests gentler fasts during your period, the week before it and in perimenopause. It never pushes longer fasts. Would you like a free year of Premium to try it? No obligation to post. If you like it and want to share it, I'd be happy to talk about a paid collaboration.

**Rules for any paid post:** they must label it as an ad (#ad), and no claims from the "avoid" list in `05-womens-health-primer.md`.

## 4. Apple Search Ads (first 3 weeks)

Set up at searchads.apple.com, Advanced (not Basic), after the app is live.

| Campaign | Storefronts | Keywords (exact match) | Starting max CPT | Daily budget |
|---|---|---|---|---|
| Women EN | US, UK | fasting for women, intermittent fasting for women, menopause fasting, perimenopause app, fasting app for women, cycle syncing | $2.00 (est.) | $15 |
| Women DE | DE, AT, CH | intervallfasten frauen, fasten wechseljahre, wechseljahre app, intervallfasten app | €1.50 (est.) | €8 |
| Discovery | US | Search Match on, no keywords. Its only job is finding new search terms. | $1.50 (est.) | $5 |

(CPT means cost per tap: the most you'll pay each time someone taps your ad.)

- **Total test:** about $400 over 3 weeks. Check every 3–4 days.
- **Keep a keyword** if cost per trial start stays under **$20**. **Pause it** if it reaches $30 with no trials. Move winning search terms from Discovery into the exact-match campaigns.
- Don't bid on competitor brand names. It's allowed in Search Ads, but expensive and low-converting for a new app.

## 5. Launch week

| Day | Do |
|---|---|
| Before | Review done, testers' fixes in, legal pages live (branch merged to `main`), TelemetryDeck App ID set |
| Day 1 | Release in all countries. Start Search Ads. Message testers and ask them to leave an honest rating. |
| Days 2–3 | Send the creator DMs (aim for 30 to get 3–5 replies). |
| Days 3–7 | Answer every review and support email (replies are in `05-womens-health-primer.md`). Check TelemetryDeck daily: onboarding completion and paywall views. |
| Day 7 | First look: installs, trial starts, cost per trial. Send me the numbers and I'll suggest the next change. |
| Week 4 | Compare with the benchmarks in `01-market-research.md`. Start experiment 1 (trial length) from `02-monetization-strategy.md`. |
