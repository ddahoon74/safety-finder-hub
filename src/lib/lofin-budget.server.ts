import {
  getKstPastDates,
  matchesMunicipality,
  normalizeLofinRow,
  parseLofinResponse,
  type LofinBudgetResponse,
} from "./lofin-budget-utils";

const LOFIN_ENDPOINT = "https://www.lofin365.go.kr/lf/hub/QWGJK";
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_SIZE = 200;

interface CacheEntry {
  expiresAt: number;
  value: LofinBudgetResponse;
}

const memoryCache = new Map<string, CacheEntry>();

function makeCacheKey(name: string, province?: string | null, district?: string | null) {
  return `${name.trim()}|${(province ?? "").trim()}|${(district ?? "").trim()}`;
}

function setCache(key: string, value: LofinBudgetResponse) {
  if (memoryCache.size >= CACHE_MAX_SIZE) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey !== undefined) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

export interface LofinBudgetInput {
  name: string;
  province?: string | null;
  district?: string | null;
}

export async function fetchLofinBudget(
  input: LofinBudgetInput,
  apiKey: string,
): Promise<LofinBudgetResponse> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    return { asOf: null, rows: [], matched: false };
  }

  const cacheKey = makeCacheKey(trimmedName, input.province, input.district);
  const cached = memoryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const dates = getKstPastDates(7);
  let loggedSample = false;

  for (const exeYmd of dates) {
    const params = new URLSearchParams({
      Key: apiKey,
      Type: "json",
      pIndex: "1",
      pSize: "100",
      fyr: "2026",
      dbiz_nm: trimmedName,
      exe_ymd: exeYmd,
    });

    const res = await fetch(`${LOFIN_ENDPOINT}?${params.toString()}`, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    });

    if (res.status >= 300 && res.status < 400) {
      throw new Error(`LOFIN365 unexpected redirect (${res.status})`);
    }
    if (!res.ok) {
      throw new Error(`LOFIN365 HTTP ${res.status}`);
    }

    const text = await res.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      console.error("[lofin-budget] non-JSON response snippet:", text.slice(0, 300));
      throw new Error("LOFIN365 invalid JSON response");
    }

    const { code, message, rawRows } = parseLofinResponse(json);

    if (!loggedSample) {
      loggedSample = true;
      const firstRowKeys = rawRows[0] ? Object.keys(rawRows[0]) : [];
      console.log("[lofin-budget] response summary", {
        exeYmd,
        code,
        message,
        rowCount: rawRows.length,
        firstRowKeys,
        sampleRow: rawRows[0] ?? null,
      });
    }

    // INFO-200 or other INFO-* non-error empty codes: step back 1 day
    if (code && code !== "INFO-000") {
      if (code.startsWith("INFO-")) {
        continue;
      }
      throw new Error(`LOFIN365 API error (${code})`);
    }

    if (rawRows.length === 0) {
      continue;
    }

    const normalized = rawRows.map(normalizeLofinRow);
    const matchedRows = normalized.filter((r) =>
      matchesMunicipality(r.laf_hg_nm, input.province, input.district),
    );

    const result: LofinBudgetResponse = {
      asOf: exeYmd,
      rows: matchedRows,
      matched: matchedRows.length > 0,
    };
    setCache(cacheKey, result);
    return result;
  }

  const emptyResult: LofinBudgetResponse = {
    asOf: dates[0] ?? null,
    rows: [],
    matched: false,
  };
  setCache(cacheKey, emptyResult);
  return emptyResult;
}