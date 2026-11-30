import {
  getKstPastDates,
  getLofinErrorKind,
  maskLofinRequestUrl,
  matchesMunicipality,
  normalizeLofinRow,
  parseLofinResponse,
  redactLofinSecret,
  type LofinBudgetDebug,
  type LofinBudgetResponse,
} from "./lofin-budget-utils";

const LOFIN_ENDPOINT = "https://www.lofin365.go.kr/lf/hub/QWGJK";
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_SIZE = 200;
const REQUEST_TIMEOUT_MS = 8000;
const DEBUG_RESPONSE_LENGTH = 200;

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

class LofinRequestError extends Error {
  readonly debug: LofinBudgetDebug;

  constructor(message: string, debug: LofinBudgetDebug) {
    super(message);
    this.name = "LofinRequestError";
    this.debug = debug;
  }
}

function fail(message: string, debug: LofinBudgetDebug): never {
  console.error("[lofin-budget] request failed", debug);
  throw new LofinRequestError(message, debug);
}

export function getLofinBudgetDebug(error: unknown, apiKey: string): LofinBudgetDebug {
  if (error instanceof LofinRequestError) return error.debug;
  return {
    requestUrl: "",
    httpStatus: null,
    responsePreview: redactLofinSecret(
      error instanceof Error ? error.message : String(error),
      apiKey,
    ).slice(0, DEBUG_RESPONSE_LENGTH),
    errorKind: getLofinErrorKind(error),
  };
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
    const requestUrl = `${LOFIN_ENDPOINT}?${params.toString()}`;
    const maskedRequestUrl = maskLofinRequestUrl(requestUrl);

    let res: Response;
    try {
      res = await fetch(requestUrl, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { Accept: "application/json" },
      });
    } catch (error) {
      fail("LOFIN365 request failed", {
        requestUrl: maskedRequestUrl,
        httpStatus: null,
        responsePreview: "",
        errorKind: getLofinErrorKind(error),
      });
    }

    let text: string;
    try {
      text = await res.text();
    } catch (error) {
      fail("LOFIN365 response read failed", {
        requestUrl: maskedRequestUrl,
        httpStatus: res.status,
        responsePreview: "",
        errorKind: getLofinErrorKind(error),
      });
    }

    const responsePreview = redactLofinSecret(text, apiKey).slice(0, DEBUG_RESPONSE_LENGTH);
    const debugBase = {
      requestUrl: maskedRequestUrl,
      httpStatus: res.status,
      responsePreview,
    };

    if (res.status >= 300 && res.status < 400) {
      fail(`LOFIN365 unexpected redirect (${res.status})`, {
        ...debugBase,
        errorKind: "UNEXPECTED_REDIRECT",
      });
    }
    if (!res.ok) {
      fail(`LOFIN365 HTTP ${res.status}`, { ...debugBase, errorKind: "HTTP_ERROR" });
    }

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      fail("LOFIN365 invalid JSON response", {
        ...debugBase,
        errorKind: "INVALID_JSON",
      });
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
      fail(`LOFIN365 API error (${code})`, { ...debugBase, errorKind: "API_ERROR" });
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
