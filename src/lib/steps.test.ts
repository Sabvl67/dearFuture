import { describe, expect, it } from "vitest";
import { STEPS, getStep, nextStep, prevStep } from "./steps";

describe("steps", () => {
  it("lists the four rooms in flow order", () => {
    expect(STEPS.map((s) => s.id)).toEqual(["basket", "discovery", "studio", "finishing"]);
  });

  it("links each step to its own route", () => {
    for (const s of STEPS) expect(s.href).toBe(`/${s.id}/`);
  });

  it("walks forward and back through the flow", () => {
    expect(nextStep("basket")?.id).toBe("discovery");
    expect(nextStep("finishing")).toBeNull();
    expect(prevStep("basket")).toBeNull();
    expect(prevStep("finishing")?.id).toBe("studio");
    expect(getStep("studio").label).toBe("Studio");
  });
});
