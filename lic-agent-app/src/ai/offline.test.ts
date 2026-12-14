import { describe, expect, it } from "vitest";
import { parseNotesOffline } from "./offline";
import { SAMPLE_NOTES } from "../engine/profile";

describe("offline notes parser", () => {
  it("reads the sample client", () => {
    const x = parseNotesOffline(SAMPLE_NOTES);
    expect(x.name).toBe("Ramesh Kumar");
    expect(x.age).toBe(34);
    expect(x.gender).toBe("male");
    expect(x.smoker).toBe(false);
    expect(x.city).toBe("Chennai");
    expect(x.occupation).toBe("Software engineer");
    expect(x.annualIncome).toBe(1400000);
    expect(x.spouseAge).toBe(31);
    expect(x.spouseWorking).toBe(false);
    expect(x.children).toEqual([
      { name: "Aarav", age: 6, gender: null },
      { name: "Diya", age: 2, gender: null },
    ]);
    expect(x.loans).toBe(3500000);
    expect(x.existingCover).toBe(2500000);
    expect(x.savings).toBe(300000);
    expect(x.budgetAnnual).toBe(120000);
    expect(x.risk).toBe("conservative");
    expect(x.retireAge).toBe(60);
    expect(x.goals).toEqual(expect.arrayContaining(["childEducation", "retirement", "protection"]));
  });

  it("handles monthly salary and short notes", () => {
    const x = parseNotesOffline("Meena, 41, teacher in Madurai. Salary 60k per month. She wants pension. Budget 5000 per month.");
    expect(x.name).toBe("Meena");
    expect(x.age).toBe(41);
    expect(x.gender).toBe("female");
    expect(x.annualIncome).toBe(720000);
    expect(x.budgetAnnual).toBe(60000);
    expect(x.city).toBe("Madurai");
  });
});
