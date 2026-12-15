// Core domain types shared by the engine, the AI layer, the UI and the PDF.

export type Gender = "male" | "female";
export type Mode = "yearly" | "half-yearly" | "quarterly" | "monthly";

/** What a plan is typically bought for (kept on catalog entries as plan facts). */
export type GoalKey =
  | "protection"
  | "childEducation"
  | "childMarriage"
  | "retirement"
  | "wealth"
  | "regularIncome"
  | "taxSaving"
  | "legacy"
  | "health";

export type CategoryKey =
  | "protection"
  | "savings"
  | "child"
  | "moneyback"
  | "lifelong"
  | "pension"
  | "market"
  | "health";

/** What the amount entered for a policy line means for this plan. */
export type InputKind = "sumAssured" | "annualPremium" | "purchasePrice";

/** The client the quotation is for. Only what a premium needs; null = not told yet. */
export interface Client {
  name: string;
  age: number | null;
  gender: Gender | null;
  /** Tobacco user. Asked only when a quoted plan's premium depends on it. */
  smoker: boolean | null;
  phone: string;
}

/** A child who is the life assured of a child plan. */
export interface ChildLife {
  name: string;
  age: number | null;
  gender: Gender | null;
}

/** The life assured as the engine needs it. */
export interface Insured {
  name: string;
  age: number;
  gender: Gender;
  smoker: boolean;
}

export type AssumedField = "term" | "ppt" | "mode" | "option";

export interface PolicyLine {
  id: string;
  planId: string;
  /** Sum assured, annual premium or purchase price depending on plan.inputKind. 0 = not given yet. */
  amount: number;
  /** When the agent asked for a premium instead of a sum assured: the sum assured is sized to it. */
  targetPremium?: number | null;
  term: number;
  ppt: number;
  mode: Mode;
  /** Exact premium per installment from LIC's official quote, if the agent entered one. */
  premiumOverride?: number | null;
  /** Plan specific option (e.g. income option, survival benefit option). */
  option?: string;
  /** For plans on a child's life: the child. Otherwise the client is the life assured. */
  child?: ChildLife | null;
  /** Values the app chose because the request didn't give them. */
  assumed?: AssumedField[];
}

export interface QuoteOption {
  id: string;
  name: string;
  lines: PolicyLine[];
}

export interface YearRow {
  year: number;
  /** Policy year → calendar year */
  calendarYear: number;
  age: number;
  premium: number;
  /** Guaranteed money paid to the client in this year (survival, income, maturity). */
  payout: number;
  /** Payout including projected (non-guaranteed) bonus or fund growth (market-linked: at 8%). */
  payoutProjected: number;
  /** Market-linked: payout if funds earn 4% a year. Otherwise the guaranteed payout. */
  payoutLow?: number;
  /** Guaranteed death benefit if death happens in this year. */
  cover: number;
  /** Death benefit including projected bonus accrued so far. */
  coverProjected: number;
}

export interface LineResult {
  line: PolicyLine;
  planId: string;
  planName: string;
  sumAssured: number;
  /** Yearly premium (yearly mode, excluding GST). */
  yearlyPremium: number;
  /** Premium per installment in the chosen mode, including GST. */
  installment: number;
  installmentsPerYear: number;
  /** Total of premiums actually payable in a year in the chosen mode, incl. GST. */
  annualOutgo: number;
  premiumIsEstimate: boolean;
  rows: YearRow[];
  totalPremium: number;
  totalPayout: number;
  totalPayoutProjected: number;
  maturityYear: number;
  maturityGuaranteed: number;
  maturityProjected: number;
  /** Market-linked (ULIP): nothing is guaranteed; projected = 8% and low = 4% fund growth. */
  marketLinked: boolean;
  /** Market-linked: maturity if funds earn 4% a year. Otherwise the guaranteed maturity. */
  maturityLow: number;
  initialCover: number;
  irrGuaranteed: number | null;
  irrProjected: number | null;
  irrLow: number | null;
  insuredName: string;
  insuredAge: number;
  warnings: string[];
}

export interface OptionResult {
  id: string;
  name: string;
  lines: LineResult[];
  /** Regular premiums payable in a year (single premiums excluded). */
  annualOutgo: number;
  /** One-time single premiums. */
  singleOutgo: number;
  totalPremium: number;
  totalPayout: number;
  totalPayoutProjected: number;
  initialCover: number;
  /** All lines are child plans: cover, and the age in rows, are the child's. */
  coverOnChild: boolean;
  rows: YearRow[];
  irrProjected: number | null;
  /** Any line is market-linked: its money back ranges from the 4% to the 8% fund growth figure. */
  marketLinked: boolean;
  /** Money back with market-linked lines at 4% fund growth and the rest guaranteed. */
  totalPayoutLow: number;
  irrGuaranteed: number | null;
  irrLow: number | null;
}
