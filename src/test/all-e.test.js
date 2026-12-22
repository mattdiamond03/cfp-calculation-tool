import { describe, expect, test } from "bun:test";
import { calculateAllE, defaults, explanation } from "../all-e/model.ts";

const input = { ...defaults, corporation: "overig", rentMonthly: 0 };
describe("Independent All-E model", () => {
  test("all space heating and hot water switch to electricity with distinct SCOPs", () => {
    const r = calculateAllE(input);
    expect(r.newGas).toBe(0);
    expect(r.heatingElectricity).toBeCloseTo(900 * 9.77 * .95 / 3.9);
    expect(r.hotWaterElectricity).toBeCloseTo(100 * 9.77 * .95 / 2.2);
    expect(r.newBill).toBeCloseTo((900 * 9.77 * .95 / 3.9 + 100 * 9.77 * .95 / 2.2) * .35);
  });
  test("monthly rent always converts to annual rent", () => {
    const r = calculateAllE({ ...input, rentMonthly: 10 });
    expect(r.rentAnnual).toBe(120);
    expect(r.netSavings).toBeCloseTo(r.savings - 120);
  });
  test("Ymere has no rent and De Alliantie has thirty euros monthly", () => {
    expect(calculateAllE({ ...input, corporation: "ymere", rentMonthly: 35 }).rentAnnual).toBe(0);
    expect(calculateAllE({ ...input, corporation: "alliantie", rentMonthly: 0 }).rentAnnual).toBe(360);
  });
  test("no calculation without a manual corporation selection", () => {
    expect(() => calculateAllE(defaults)).toThrow("Kies eerst");
  });
  test("fixed gas costs disappear only after connection removal with no gas remaining", () => {
    expect(calculateAllE({ ...input, gasFixedCosts: 300 }).fixedCostSavings).toBe(0);
    expect(calculateAllE({ ...input, gasFixedCosts: 300, removeGasConnection: true }).fixedCostSavings).toBe(300);
    expect(calculateAllE({ ...input, cookingOnGas: true, gasFixedCosts: 300, removeGasConnection: true }).fixedCostSavings).toBe(300);
  });
  test("switching cooking adds electricity and removes cooking gas", () => {
    const r = calculateAllE({ ...input, cookingOnGas: true });
    expect(r.heatingGas).toBe(863);
    expect(r.newGas).toBe(0);
    expect(r.cookingElectricity).toBe(175);
  });
  test("zero and small gas inputs cannot create negative electricity or heat", () => {
    for (const gas of [0, 20, 3000]) {
      const r = calculateAllE({ ...input, gas, cookingOnGas: true });
      expect(r.heatingElectricity).toBeGreaterThanOrEqual(0);
      expect(r.hotWaterElectricity).toBeGreaterThanOrEqual(0);
      expect(r.heatingGas + r.hotWaterGas + r.oldCookingGas).toBe(gas);
    }
  });
  test("rejects invalid efficiencies", () => {
    expect(() => calculateAllE({ ...input, scopHeating: 0 })).toThrow();
    expect(() => calculateAllE({ ...input, gas: NaN })).toThrow();
  });
  test("PDF explanations omit inapplicable cooking and rent blocks", () => {
    expect(explanation(input).some(b => b.title === "Koken")).toBe(false);
    expect(explanation(input).some(b => b.title === "Besparing na huurverhoging")).toBe(false);
    expect(explanation({ ...input, rentMonthly: 10 }).some(b => b.formula.includes("maandbedrag × 12"))).toBe(true);
  });
});