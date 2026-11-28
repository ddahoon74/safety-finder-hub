import { describe, expect, test } from "bun:test";
import {
  calcExecutionRate,
  formatAsOfDate,
  formatExactWon,
  formatKoreanCurrency,
  getKstPastDates,
  matchesMunicipality,
  normalizeLofinRow,
  parseLofinResponse,
  shortenProvince,
} from "../src/lib/lofin-budget-utils";

describe("shortenProvince", () => {
  test("maps full province names to short names", () => {
    expect(shortenProvince("충청북도")).toBe("충북");
    expect(shortenProvince("충청남도")).toBe("충남");
    expect(shortenProvince("전북특별자치도")).toBe("전북");
    expect(shortenProvince("전라북도")).toBe("전북");
    expect(shortenProvince("강원특별자치도")).toBe("강원");
    expect(shortenProvince("제주특별자치도")).toBe("제주");
    expect(shortenProvince("세종특별자치시")).toBe("세종");
    expect(shortenProvince("서울특별시")).toBe("서울");
    expect(shortenProvince("경기도")).toBe("경기");
  });
});

describe("matchesMunicipality", () => {
  test("matches shortProvince + district ignoring spaces", () => {
    expect(matchesMunicipality("충남서천군", "충청남도", "서천군")).toBe(true);
    expect(matchesMunicipality("충남 서천군", "충청남도", "서천군")).toBe(true);
    expect(matchesMunicipality("충남본청", "충청남도", "서천군")).toBe(false);
  });

  test("matches 본청 when district is empty, dash, 본청, or equals province", () => {
    expect(matchesMunicipality("충남본청", "충청남도", "")).toBe(true);
    expect(matchesMunicipality("충남본청", "충청남도", "-")).toBe(true);
    expect(matchesMunicipality("충남본청", "충청남도", "본청")).toBe(true);
    expect(matchesMunicipality("충남본청", "충청남도", "충청남도")).toBe(true);
    expect(matchesMunicipality("경북본청", "충청남도", "")).toBe(false);
    expect(matchesMunicipality("충남서천군", "충청남도", "")).toBe(false);
  });
});

describe("parseLofinResponse", () => {
  test("parses standard QWGJK array structure", () => {
    const payload = {
      QWGJK: [
        { head: [{ list_total_count: 1 }, { RESULT: { CODE: "INFO-000", MESSAGE: "정상" } }] },
        {
          row: [
            {
              laf_hg_nm: "충남서천군",
              dbiz_nm: "하천 정비",
              bdg_cash_amt: "623350000",
              ep_amt: "311675000",
            },
          ],
        },
      ],
    };
    const parsed = parseLofinResponse(payload);
    expect(parsed.code).toBe("INFO-000");
    expect(parsed.rawRows.length).toBe(1);
    const row = normalizeLofinRow(parsed.rawRows[0]!);
    expect(row.laf_hg_nm).toBe("충남서천군");
    expect(row.bdg_cash_amt).toBe(623350000);
  });

  test("handles INFO-200 empty response", () => {
    const payload = { RESULT: { CODE: "INFO-200", MESSAGE: "해당하는 데이터가 없습니다." } };
    const parsed = parseLofinResponse(payload);
    expect(parsed.code).toBe("INFO-200");
    expect(parsed.rawRows.length).toBe(0);
  });
});

describe("formatting and date helpers", () => {
  test("formats Korean currency and exact won", () => {
    expect(formatKoreanCurrency(623350000)).toBe("6억 2,335만 원");
    expect(formatExactWon(623350000)).toBe("623,350,000원");
    expect(formatKoreanCurrency(0)).toBe("0원");
  });

  test("formats as-of date and execution rate", () => {
    expect(formatAsOfDate("20261128")).toBe("2026. 11. 28. 기준");
    expect(calcExecutionRate(311675000, 623350000)).toBeCloseTo(50.0, 1);
    expect(calcExecutionRate(100, 0)).toBe(0);
  });

  test("computes KST past 7 dates starting from yesterday", () => {
    const dates = getKstPastDates(7, new Date("2026-11-28T22:00:00Z"));
    expect(dates.length).toBe(7);
    expect(dates[0]).toBe("20261128");
    expect(dates[6]).toBe("20261122");
  });
});