import { describe, expect, test } from "bun:test";
import {
  calcExecutionRate,
  formatAsOfDate,
  formatExactWon,
  formatKoreanCurrency,
  summarizeBudgetRows,
} from "../src/lib/lofin-budget-utils";

describe("formatting and date helpers", () => {
  test("formats Korean currency and exact won", () => {
    expect(formatKoreanCurrency(623350000)).toBe("6억 2,335만 원");
    expect(formatExactWon(623350000)).toBe("623,350,000원");
    expect(formatKoreanCurrency(0)).toBe("0원");
  });

  test("formats as-of date and execution rate", () => {
    expect(formatAsOfDate("20261129")).toBe("2026. 11. 29. 기준");
    expect(calcExecutionRate(311675000, 623350000)).toBeCloseTo(50.0, 1);
    expect(calcExecutionRate(100, 0)).toBe(0);
  });

  test("summarizes multiple budget rows into total budget, spent, and execution rate", () => {
    const summary = summarizeBudgetRows([
      { budget: 62036000, spent: 62036000 },
      { budget: 26000000, spent: 13000000 },
      { budget: 0, spent: 0 },
    ]);
    expect(summary.totalBudget).toBe(88036000);
    expect(summary.totalSpent).toBe(75036000);
    expect(summary.executionRate).toBeCloseTo((75036000 / 88036000) * 100, 2);
  });
});