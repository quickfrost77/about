# 3. App Store listing (ASO), English and German

Character limits: name 30, subtitle 30, keywords 100, promotional text 170. Don't use competitors' trademarks (such as "Zero" or "Fastic") in keywords; Apple rejects that.

## English (US, UK, CA, AU)

**Name (30):** `Bloomfast: Intermittent Fasting`
**Subtitle (30):** `16:8 Fasting Timer & Tracker`
**Keywords (100):** `fast,tracker,16 8,diet,weight loss,omad,keto,timer,autophagy,eating window,18 6,water,ketosis,coach`

**Promotional text (170):**
> New: a Lock Screen timer and body-stage alerts. Start a 16:8 fast in one tap, and see when your body switches to fat burning. Try Premium free for 7 days.

**Description:**
> Fasting that fits your life. Bloomfast is the simple, private way to do intermittent fasting: tap Start, live your day, and watch your progress add up.
>
> **A PLAN MADE FOR YOU**
> Answer four quick questions and Bloomfast recommends a plan, from a gentle 12:12 to 16:8, 18:6, 20:4 and OMAD.
>
> **A TIMER YOU'LL ACTUALLY USE**
> • One-tap start, and "I started earlier" for when you forget
> • A beautiful progress ring with time elapsed and time left
> • Reminders when your fast is complete and when it's time to start
>
> **KNOW WHAT YOUR BODY IS DOING**
> Follow 8 body stages, from digesting to fat burning to ketosis, with clear, science-informed explanations.
>
> **SEE YOUR PROGRESS**
> Streaks, weekly charts and a full history of your fasts. Log how you felt after each one.
>
> **PRIVATE BY DESIGN**
> No account. No ads. Your fasts stay on your iPhone.
>
> **BLOOMFAST PREMIUM**
> • All plans: 18:6, 20:4, OMAD, 36h, and custom lengths
> • Lock Screen Live Activity and Dynamic Island timer
> • Body-stage alerts as you reach each stage
> • Insights: averages, best streaks, goal success, 30-day trends
> • Weight tracking with Apple Health sync
> • Unlimited history
>
> Premium is available as a monthly or yearly subscription (the yearly plan includes a 7-day free trial), or as a one-time lifetime purchase. Payment is charged to your Apple ID at confirmation of purchase, or when a free trial ends. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel in your App Store account settings.
>
> Terms: https://quickfrost77.github.io/about/fasting-app/legal/terms.html
> Privacy: https://quickfrost77.github.io/about/fasting-app/legal/privacy.html
>
> Bloomfast is for healthy adults and is not medical advice. Talk to your doctor before fasting if you are pregnant or breastfeeding, under 18, have diabetes or another medical condition, or have a history of eating disorders.

## German (Germany, Austria, Switzerland)

**Name (30):** `Bloomfast: Intervallfasten`
**Subtitle (30):** `16:8 Fasten-Timer & Tracker`
**Keywords (100):** `fasten,16 8,abnehmen,timer,diät,omad,keto,ketose,autophagie,essensfenster,tracker,intervall,18 6`

**Promotional text:**
> Neu: Timer auf dem Sperrbildschirm und Hinweise zu Körperphasen. Starte dein 16:8-Fasten mit einem Tipp. Teste Premium 7 Tage gratis.

**Description (short version; translate the full English text for launch):**
> Fasten, das zu deinem Leben passt. Bloomfast ist der einfache, private Weg zum Intervallfasten: Start tippen, Tag genießen, Fortschritt sehen.
>
> • Persönlicher Plan nach 4 kurzen Fragen: 12:12, 14:10, 16:8, 18:6, 20:4 oder OMAD
> • Timer mit Fortschrittsring, Erinnerungen und „Ich habe früher angefangen"
> • 8 Körperphasen, verständlich erklärt
> • Serien, Wochendiagramme und Verlauf
> • Kein Konto, keine Werbung. Deine Daten bleiben auf deinem iPhone.
>
> Bloomfast Premium: alle Pläne, Live-Aktivität auf dem Sperrbildschirm, Hinweise zu Körperphasen, Auswertungen, Gewichtsverlauf mit Apple Health, unbegrenzter Verlauf. Monatlich oder jährlich (mit 7 Tagen gratis) oder einmalig auf Lebenszeit. Das Abo verlängert sich automatisch, wenn es nicht spätestens 24 Stunden vor Ablauf gekündigt wird.
>
> Bloomfast ist für gesunde Erwachsene gedacht und ersetzt keine ärztliche Beratung.

## Screenshots (6.9" and 6.5")

Use the same story in every language:

1. **"Fasting that fits your life"**: the running timer at 62% with the "Fat burning ramps up" stage card
2. **"A plan made for you"**: the onboarding plan recommendation
3. **"Know what your body is doing"**: the body-stages list
4. **"See your progress"**: Progress with streak tiles and the 7-day chart
5. **"Your fast on the Lock Screen"**: Live Activity and Dynamic Island (Premium)
6. **"Private by design. No account, no ads."**: the widget on the Home Screen

Capture with the StoreKit config active and sample data. The simplest route is to fast for real for a few days on a test device.

## App Store Connect settings

- **Category:** Health & Fitness (primary), Lifestyle (secondary)
- **Age rating:** answer "Medical/Treatment Information: Infrequent/Mild". That gives 12+/13+, consistent with the 18+ guidance inside the app.
- **App Privacy:** "Data Not Collected". Accurate as long as no analytics SDK is added. Update it if one is.
- **Review notes:**
  > Bloomfast is a wellness timer for intermittent fasting. No login is required. To test Premium, use the sandbox account provided or the in-app purchase products in the subscription group "Bloomfast Premium". The paywall appears at the end of onboarding and can be closed with ✕ (top right) to use the free tier. Health data (weight) is only written to and read from Apple Health with the user's permission, and is never sent off the device. Medical disclaimers are shown in onboarding, in Learn and in Me.
- **In-app purchase review:** attach a paywall screenshot to each product. Submit the products **with** the first app version.
