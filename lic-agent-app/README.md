# PlanMitra: quotation maker for LIC agents

PlanMitra makes the LIC quotation an agent asks for, and nothing more. It is a quotation maker, not a financial adviser: it doesn't analyse the client's needs, rank plans or recommend a package.

1. **Say what you need.** Type or dictate the request the way agents write it: "Ramesh 34 male, Jeevan Anand 10 lakh 21 years and Yuva Term 1 crore till 60, monthly". The AI reader, or the built-in reader when no AI is connected, turns it into policy lines:
   - plan, by name, short name or plan number, including the numbers plans had before October 2024 (915 → New Jeevan Anand 715);
   - sum assured, or a premium to size the sum assured to;
   - term and paying term ("21/15", "pay 15", "till 60", "single premium");
   - mode and plan option.
2. **Only what's missing is asked.** If the premium can't be worked out, the app asks for exactly that: the client's age, or the child's age for a child plan. It asks for gender or tobacco use only when they change that plan's premium. A term or paying term not in the request is filled with a valid value and marked "assumed" for the agent to change.
3. **Combine or compare.** Plans in one request go into one quotation. "Compare" or "vs" puts each plan in its own option, side by side. "Add to this quotation" adds plans to the current one.
4. **No plan named: the plans that fit.** "43 male, one time 5L, returns in 15 years, high return" lists the plans that can be quoted exactly on those details: here the single-premium plans with a 15-year term, sorted by expected return because high return was asked for (market-linked plans are ranked by their 8% figure, and the note says so). A category can be named too ("suggest 3 money back plans, 50,000 a year, age 40"). Every option shown can be priced as it stands; if fewer plans fit than asked, the app says so. When plans are named, it never adds one.
5. **Questions only when asked.** A question in the request ("what will she get at maturity?") is answered from the quotation's own figures, with AI connected.
6. **Quotation out.** The A4 PDF has:
   - a summary of what was quoted;
   - the options side by side, when there is more than one;
   - the premium for each plan in every payment mode;
   - what each plan pays and when;
   - money-in and money-back charts and a life-cover chart;
   - a year-by-year table;
   - important information and signature lines.

   The app also writes a short WhatsApp message with the figures.

Each option is a result card with four figures: what the client pays, what they get back, the life cover and the return a year. Traditional plans show the amount with bonus and, beside it, what is guaranteed. Market-linked plans are marked "nothing guaranteed" and show a range: the fund value if funds earn 4% a year and if they earn 8%, the two rates IRDAI allows for illustrations, after the plan's charges. The plan inputs open under "Change details", the charts and year-by-year table under "Charts and year by year", and the PDF and WhatsApp buttons sit under the results.

Every field can be edited on screen, including LIC's exact premium from its official quotation, which then replaces the estimate everywhere. Quotations are saved in the browser, and in the artifact's own storage when the app runs as a claude.ai artifact.

## How the numbers are made

The AI never produces a number. It only reads the request into policy lines and, when asked, answers a question from figures the engine computed. Every premium, benefit and return comes from the deterministic engine in `src/engine/`:

| File | What it does |
| --- | --- |
| `catalog.ts` | The 32 plans: eligibility rules, premium tables calibrated to the sample premiums in LIC's sales brochures, and benefit rules (guaranteed additions, bonus, survival benefits, income, annuity rates, ULIP growth). Each plan links to its LIC product page. |
| `calc.ts` | Eligibility, premiums (including the high sum assured rebate and mode rebates) and the year-by-year illustration of each policy. |
| `match.ts` | Finds plans in the agent's words: names, short names, plan numbers and old plan numbers. |
| `quote.ts` | Builds the quotation from a request: fills valid defaults, sizes a sum assured to a premium, and lists what is still needed. |

The built-in reader is `src/ai/offline.ts`. The tests in `src/engine/engine.test.ts` check the engine against brochure sample premiums and benefits, and `src/ai/offline.test.ts` checks the reader and the quotation built from it.

Premiums are **indicative**. Plans marked "approximate" are shown with a note, and the agent should enter LIC's exact premium from LIC's premium calculator before giving the quotation to a client. Expected amounts use LIC's latest declared bonus rates, and final additional bonus is assumed at half of LIC's historical scale. Market-linked plans have no expected amount: they are illustrated at 4% and 8% gross fund growth, net of the plan's charges, and nothing is shown as guaranteed. GST on individual life insurance is nil from 22 September 2025.

PlanMitra is an independent tool for agents. It is not an LIC product, is not affiliated with or endorsed by Life Insurance Corporation of India, and its quotations are illustrations, not LIC documents.

## Where the AI comes from

The app tries three sources in order:

1. **claude.ai artifact.** When the app runs as a claude.ai artifact, it uses the artifact runtime's built-in model. No key is needed.
2. **Your own server.** Deploy the app with the function in `api/ai.ts` (for example on Vercel) and set:

   | Variable | Purpose |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | Required. Your Claude API key. It stays on the server. |
   | `AI_MODEL` | Optional. Defaults to `claude-opus-5-5`. |
   | `APP_ACCESS_CODE` | Optional. When set, the AI answers only requests that carry this code, so a public link can't spend your credits. Agents enter it under Settings → Team access code. |

3. **Built-in reader.** With neither of the above, the app reads requests with its built-in reader and writes the WhatsApp message from a template. Everything works, including the PDF, except answering questions.

On a plain static host, the browser console shows one 404 for `./api/ai`. That request is how the app checks for the server function, and it's expected.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine and request-reader tests
npm run build      # type-check and build to dist/
```

`dist/` is a static site: `vite.config.ts` uses relative paths, so it works from any folder. The PDF fonts (subsets of Inter and Space Grotesk, covering the ₹ sign) live in `public/fonts/` and are rebuilt with `npm run fonts`.

## Deploy on Vercel

1. Import the repository and set **Root Directory** to `lic-agent-app`. The framework is detected as Vite.
2. Add `ANTHROPIC_API_KEY`, and optionally `APP_ACCESS_CODE` and `AI_MODEL`, under **Settings → Environment Variables**.
3. Deploy. `api/ai.ts` becomes the `/api/ai` function.

## Updating plans

LIC changes plans and rates from time to time. To add or change a plan, edit its entry in `src/engine/catalog.ts`. Each entry holds the plan number, UIN, limits, a premium table taken from the brochure's sample premiums, and its benefit rules. Then add a check to `engine.test.ts` using a sample premium from the brochure.
