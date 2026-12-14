// Core domain types shared by the engine, the AI layer, the UI and the PDF.

export type Gender = "male" | "female";
export type Risk = "conservative" | "moderate" | "aggressive";
export type Mode = "yearly" | "half-yearly" | "quarterly" | "monthly";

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

export interface Child {
  name: string;
  age: number;
  gender?: Gender;
}

export interface ClientProfile {
  name: string;
  age: number;
  gender: Gender;
  smoker: boolean;
  city: string;
  occupation: string;
  phone: string;
  annualIncome: number;
  spouseAge: number | null;
  spouseWorking: boolean;
  children: Child[];
  existingCover: number;
  existingPolicies: string;
  loans: number;
  savings: number;
  monthlyExpenses: number;
  goals: GoalKey[];
  /** Today's cost of one child's graduation, in rupees. */
  educationCost: number;
  /** Today's cost of one child's wedding, in rupees. */
  marriageCost: number;
  retireAge: number;
  /** Monthly income wanted in retirement, in today's rupees. */
  retirementMonthly: number;
  /** Monthly income wanted from savings, in rupees (regular income goal). */
  incomeMonthly: number;
  risk: Risk;
  /** Premium the client can pay per year, all policies together. */
  budgetAnnual: number;
  /** Preferred premium paying term: short (≤ 10 yrs), long or no preference. */
  pptPreference: "short" | "medium" | "long" | "any";
  notes: string;
}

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

export interface PolicyLine {
  id: string;
  planId: string;
  /** Sum assured, annual premium or purchase price depending on plan.inputKind. */
  amount: number;
  term: number;
  ppt: number;
  mode: Mode;
  /** Exact yearly premium from LIC's official quote, if the agent entered one. */
  premiumOverride?: number | null;
  /** Who is insured: the client or one of the children (index). */
  insured: "self" | number;
  /** Plan specific option (e.g. income option, survival benefit option). */
  option?: string;
}

export interface YearRow {
  year: number;
  /** Policy year → calendar year */
  calendarYear: number;
  age: number;
  premium: number;
  /** Guaranteed money paid to the client in this year (survival, income, maturity). */
  payout: number;
  /** Payout including projected (non-guaranteed) bonus or fund growth. */
  payoutProjected: number;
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
  initialCover: number;
  irrGuaranteed: number | null;
  irrProjected: number | null;
  insuredName: string;
  insuredAge: number;
  warnings: string[];
}

export interface ComboResult {
  id: string;
  name: string;
  tagline: string;
  lines: LineResult[];
  annualOutgo: number;
  totalPremium: number;
  totalPayout: number;
  totalPayoutProjected: number;
  initialCover: number;
  rows: YearRow[];
  goalsCovered: GoalKey[];
  irrProjected: number | null;
}
