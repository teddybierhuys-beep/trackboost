import { describe, expect, it } from "vitest";
import { isFriday, nextFriday, releasePlan } from "@/lib/release-plan";

describe("release plan", () => {
  it("finds Fridays", () => {
    expect(isFriday("2027-01-08")).toBe(true);
    expect(nextFriday("2027-01-05")).toBe("2027-01-08");
    expect(nextFriday("2027-01-08")).toBe("2027-01-08");
  });
  it("plans dates around the release and marks what is past", () => {
    const plan = releasePlan("2027-01-29", "2027-01-20");
    expect(plan.map((s) => s.date)).toEqual(["2027-01-01", "2027-01-22", "2027-01-26", "2027-01-29", "2027-02-01", "2027-02-26"]);
    expect(plan[0].state).toBe("done");
    expect(plan[1].state).toBe("now");
    expect(plan[3].state).toBe("upcoming");
  });
});
