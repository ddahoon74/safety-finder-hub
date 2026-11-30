import { describe, expect, test } from "bun:test";
import {
  getLofinErrorKind,
  maskLofinRequestUrl,
  redactLofinSecret,
} from "../src/lib/lofin-budget-utils";

describe("LOFIN temporary diagnostics", () => {
  test("masks the API key in the request URL", () => {
    const masked = maskLofinRequestUrl(
      "https://www.lofin365.go.kr/lf/hub/QWGJK?Key=secret-value&Type=json",
    );
    expect(masked).toContain("Key=***");
    expect(masked).not.toContain("secret-value");
    expect(masked).toContain("Type=json");
  });

  test("redacts an API key echoed in an error response", () => {
    expect(redactLofinSecret("failed for secret-value", "secret-value")).toBe("failed for ***");
  });

  test("classifies request timeouts separately from HTTP responses", () => {
    const timeout = new Error("timed out");
    timeout.name = "TimeoutError";
    expect(getLofinErrorKind(timeout)).toBe("TIMEOUT");
    expect(getLofinErrorKind(new TypeError("fetch failed"))).toBe("TypeError");
  });
});
