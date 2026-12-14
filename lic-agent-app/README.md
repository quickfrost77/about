# PlanMitra: plan advisor and quotation maker for LIC agents

PlanMitra helps an LIC agent go from a conversation with a client to a printed, illustrated proposal in a few minutes.

1. **Client notes in.** Type, paste or dictate notes in any order ("34, software engineer, 14 lakh a year, wife and two kids, 35 lakh home loan…"). The AI reader, or the built-in offline reader, fills a fact-find form for the agent to check.
2. **Needs worked out.** The app estimates the client's life-cover gap, the cost of each child's education and marriage, and the retirement corpus, all in rupees and at future prices.
3. **Plans ranked and grouped.** 32 current LIC plans are checked against the client's age, gender, term and budget. They are scored and grouped into protection, savings, money back, lifelong income, child, pension, market-linked and health.
4. **Plans combined.** Three packages (balanced, maximum protection and guaranteed wealth) split the yearly budget across several policies, so each goal is covered by a plan suited to it. The agent can edit any line: plan, life assured, sum assured, term, paying term, mode, plan option and premium.
5. **Proposal out.** The app produces an A4 PDF with:
   - a cover;
   - the family's needs;
   - the packages side by side;
   - plan-by-plan cards;
   - money-in and money-back charts and a life-cover chart;
   - a year-by-year table;
   - important information and signature lines.

   It also writes a short WhatsApp summary.

Clients and agent details are saved in the browser, and in the artifact's own storage when the app runs as a claude.ai artifact.

## How the numbers are made

The AI never produces a number. It only reads notes into a profile and writes the explanation. Every premium, benefit and return comes from the deterministic engine in `src/engine/`:

| File | What it does |
| --- | --- |
| `catalog.ts` | The 32 plans: eligibility rules, premium tables calibrated to the sample premiums in LIC's sales brochures, and benefit rules (guaranteed additions, bonus, survival benefits, income, annuity rates, ULIP growth). Each plan links to its LIC product page. |
| `calc.ts` | Eligibility, premiums (including the high sum assured rebate and mode rebates) and the year-by-year illustration of each policy. |
| `needs.ts` | Human life value and goal-based needs. |
| `recommend.ts`, `combos.ts` | Plan scoring, sizing and package building. |

The tests in `src/engine/engine.test.ts` check the engine against brochure sample premiums and benefits.

Premiums are **indicative**. Plans marked "approximate" are shown with a note, and the agent should enter LIC's exact premium from LIC's premium calculator before giving the proposal to a client. Expected amounts use LIC's latest declared bonus rates, and final additional bonus is assumed at half of LIC's historical scale. GST on individual life insurance is nil from 22 September 2025.

PlanMitra is an independent tool for agents. It is not an LIC product, is not affiliated with or endorsed by Life Insurance Corporation of India, and its proposals are illustrations, not LIC documents.

## Where the AI comes from

The app tries three sources in order:

1. **claude.ai artifact.** When the app runs as a claude.ai artifact, it uses the artifact runtime's built-in model. No key is needed.
2. **Your own server.** Deploy the app with the function in `api/ai.ts` (for example on Vercel) and set:

   | Variable | Purpose |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | Required. Your Claude API key. It stays on the server. |
   | `AI_MODEL` | Optional. Defaults to `claude-opus-5-5`. |
   | `APP_ACCESS_CODE` | Optional. When set, the AI answers only requests that carry this code, so a public link can't spend your credits. Agents enter it under Settings → Team access code. |

3. **Offline engine.** With neither of the above, the app uses its built-in note reader and template text. Everything still works, including the PDF.

On a plain static host, the browser console shows one 404 for `./api/ai`. That request is how the app checks for the server function, and it's expected.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine and note-reader tests
npm run build      # type-check and build to dist/
```

`dist/` is a static site: `vite.config.ts` uses relative paths, so it works from any folder. The PDF fonts (subsets of Inter and Space Grotesk, covering the ₹ sign) live in `public/fonts/` and are rebuilt with `npm run fonts`.

## Deploy on Vercel

1. Import the repository and set **Root Directory** to `lic-agent-app`. The framework is detected as Vite.
2. Add `ANTHROPIC_API_KEY`, and optionally `APP_ACCESS_CODE` and `AI_MODEL`, under **Settings → Environment Variables**.
3. Deploy. `api/ai.ts` becomes the `/api/ai` function.

## Updating plans

LIC changes plans and rates from time to time. To add or change a plan, edit its entry in `src/engine/catalog.ts`. Each entry holds the plan number, UIN, limits, a premium table taken from the brochure's sample premiums, and its benefit rules. Then add a check to `engine.test.ts` using a sample premium from the brochure.
