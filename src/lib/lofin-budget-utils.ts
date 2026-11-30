export interface LofinBudgetRow {
  acnt_dv_nm: string;
  dept_cd: string;
  dbiz_cd: string;
  dbiz_nm: string;
  exe_ymd: string;
  bdg_cash_amt: number;
  bdg_ntep: number;
  capep: number;
  sggep: number;
  etc_amt: number;
  ep_amt: number;
  cpl_amt: number;
  fld_nm: string;
  part_nm: string;
  laf_hg_nm: string;
  wa_laf_hg_nm: string;
}

export interface LofinBudgetDebug {
  requestUrl: string;
  httpStatus: number | null;
  responsePreview: string;
  errorKind: string;
}

export interface LofinBudgetResponse {
  asOf: string | null;
  rows: LofinBudgetRow[];
  matched: boolean;
  debug?: LofinBudgetDebug;
}

export function maskLofinRequestUrl(url: string): string {
  const masked = new URL(url);
  masked.searchParams.set("Key", "***");
  return masked.toString();
}

export function redactLofinSecret(value: string, apiKey: string): string {
  return apiKey ? value.split(apiKey).join("***") : value;
}

export function getLofinErrorKind(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") return "TIMEOUT";
    return error.name || "ERROR";
  }
  return "UNKNOWN_ERROR";
}

const PROVINCE_SHORT_MAP: Record<string, string> = {
  충청북도: "충북",
  충북: "충북",
  충청남도: "충남",
  충남: "충남",
  전라북도: "전북",
  전북특별자치도: "전북",
  전북: "전북",
  전라남도: "전남",
  전남: "전남",
  경상북도: "경북",
  경북: "경북",
  경상남도: "경남",
  경남: "경남",
  강원특별자치도: "강원",
  강원도: "강원",
  강원: "강원",
  제주특별자치도: "제주",
  제주도: "제주",
  제주: "제주",
  세종특별자치시: "세종",
  세종시: "세종",
  세종: "세종",
  서울특별시: "서울",
  서울시: "서울",
  서울: "서울",
  부산광역시: "부산",
  부산시: "부산",
  부산: "부산",
  대구광역시: "대구",
  대구시: "대구",
  대구: "대구",
  인천광역시: "인천",
  인천시: "인천",
  인천: "인천",
  광주광역시: "광주",
  광주시: "광주",
  광주: "광주",
  대전광역시: "대전",
  대전시: "대전",
  대전: "대전",
  울산광역시: "울산",
  울산시: "울산",
  울산: "울산",
  경기도: "경기",
  경기: "경기",
};

const SHORT_PROVINCES = new Set(Object.values(PROVINCE_SHORT_MAP));

export function stripSpaces(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, "");
}

export function shortenProvince(province: string | null | undefined): string {
  const clean = stripSpaces(province);
  if (!clean) return "";
  return PROVINCE_SHORT_MAP[clean] ?? clean;
}

export function matchesMunicipality(
  lafName: string,
  province?: string | null,
  district?: string | null,
): boolean {
  const cleanLaf = stripSpaces(lafName);
  if (!cleanLaf) return false;

  const cleanProv = stripSpaces(province);
  const shortProv = shortenProvince(province);
  const cleanDistrict = stripSpaces(district);

  const hasDistrict =
    cleanDistrict.length > 0 &&
    cleanDistrict !== "-" &&
    cleanDistrict !== "본청" &&
    cleanDistrict !== cleanProv &&
    cleanDistrict !== shortProv;

  if (hasDistrict) {
    const target = `${shortProv}${cleanDistrict}`;
    return cleanLaf === target;
  }

  if (!cleanLaf.includes("본청")) return false;
  if (shortProv) return cleanLaf.includes(shortProv);
  return true;
}

function toNumber(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const cleaned = v.replace(/,/g, "").trim();
    if (!cleaned) return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function toStr(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  return "";
}

export function extractMunicipalityFields(raw: Record<string, unknown>): {
  lafName: string;
  provinceName: string;
} {
  const lafCandidates = ["laf_hg_nm", "laf_nm", "locgov_nm", "org_nm", "sgg_nm"];
  const provCandidates = ["wa_laf_hg_nm", "wa_laf_nm", "sido_nm", "ctpv_nm"];

  let lafName = "";
  for (const k of lafCandidates) {
    const val = toStr(raw[k]);
    if (val) {
      lafName = val;
      break;
    }
  }

  let provinceName = "";
  for (const k of provCandidates) {
    const val = toStr(raw[k]);
    if (val) {
      provinceName = val;
      break;
    }
  }

  if (!lafName) {
    for (const [k, v] of Object.entries(raw)) {
      if (k === "dbiz_nm" || k === "fld_nm" || k === "part_nm" || k === "acnt_dv_nm") continue;
      const s = stripSpaces(toStr(v));
      if (!s) continue;
      const prefix2 = s.slice(0, 2);
      if (SHORT_PROVINCES.has(prefix2) && s.length > 2) {
        lafName = toStr(v);
        if (!provinceName) provinceName = prefix2;
        break;
      }
    }
  }

  return { lafName, provinceName };
}

export function normalizeLofinRow(raw: Record<string, unknown>): LofinBudgetRow {
  const { lafName, provinceName } = extractMunicipalityFields(raw);
  return {
    acnt_dv_nm: toStr(raw["acnt_dv_nm"]),
    dept_cd: toStr(raw["dept_cd"]),
    dbiz_cd: toStr(raw["dbiz_cd"]),
    dbiz_nm: toStr(raw["dbiz_nm"]),
    exe_ymd: toStr(raw["exe_ymd"]),
    bdg_cash_amt: toNumber(raw["bdg_cash_amt"]),
    bdg_ntep: toNumber(raw["bdg_ntep"]),
    capep: toNumber(raw["capep"]),
    sggep: toNumber(raw["sggep"]),
    etc_amt: toNumber(raw["etc_amt"]),
    ep_amt: toNumber(raw["ep_amt"]),
    cpl_amt: toNumber(raw["cpl_amt"]),
    fld_nm: toStr(raw["fld_nm"]),
    part_nm: toStr(raw["part_nm"]),
    laf_hg_nm: lafName,
    wa_laf_hg_nm: provinceName,
  };
}

export interface ParsedLofinPayload {
  code: string | null;
  message: string | null;
  rawRows: Record<string, unknown>[];
}

export function parseLofinResponse(json: unknown): ParsedLofinPayload {
  let code: string | null = null;
  let message: string | null = null;
  const rawRows: Record<string, unknown>[] = [];

  function inspect(node: unknown, depth = 0) {
    if (!node || typeof node !== "object" || depth > 8) return;

    if (Array.isArray(node)) {
      for (const item of node) inspect(item, depth + 1);
      return;
    }

    const obj = node as Record<string, unknown>;

    const resultObj = (obj["RESULT"] ?? obj["result"]) as Record<string, unknown> | undefined;
    if (resultObj && typeof resultObj === "object" && !Array.isArray(resultObj)) {
      const c = toStr(resultObj["CODE"] ?? resultObj["code"]);
      const m = toStr(resultObj["MESSAGE"] ?? resultObj["message"]);
      if (c && !code) code = c;
      if (m && !message) message = m;
    }

    const rowVal = obj["row"] ?? obj["rows"];
    if (Array.isArray(rowVal)) {
      for (const r of rowVal) {
        if (r && typeof r === "object" && !Array.isArray(r)) {
          rawRows.push(r as Record<string, unknown>);
        }
      }
    } else if (rowVal && typeof rowVal === "object") {
      rawRows.push(rowVal as Record<string, unknown>);
    }

    for (const [key, val] of Object.entries(obj)) {
      if (key === "RESULT" || key === "result" || key === "row" || key === "rows") continue;
      inspect(val, depth + 1);
    }
  }

  inspect(json);
  return { code, message, rawRows };
}

export function getKstPastDates(days: number, now: Date = new Date()): string[] {
  const kstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const dates: string[] = [];
  for (let offset = 1; offset <= days; offset++) {
    const d = new Date(kstNow.getTime() - offset * 24 * 60 * 60 * 1000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    dates.push(`${y}${m}${day}`);
  }
  return dates;
}

export function formatKoreanCurrency(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return "0원";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.round(Math.abs(amount));

  const jo = Math.floor(abs / 1_0000_0000_0000);
  const eok = Math.floor((abs % 1_0000_0000_0000) / 1_0000_0000);
  const man = Math.floor((abs % 1_0000_0000) / 1_0000);
  const rest = abs % 1_0000;

  const parts: string[] = [];
  if (jo > 0) parts.push(`${jo.toLocaleString("ko-KR")}조`);
  if (eok > 0) parts.push(`${eok.toLocaleString("ko-KR")}억`);
  if (man > 0) parts.push(`${man.toLocaleString("ko-KR")}만`);
  if (parts.length === 0) {
    return `${sign}${rest.toLocaleString("ko-KR")}원`;
  }
  return `${sign}${parts.join(" ")} 원`;
}

export function formatExactWon(amount: number): string {
  if (!Number.isFinite(amount)) return "0원";
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function formatAsOfDate(yyyymmdd: string | null): string {
  if (!yyyymmdd || yyyymmdd.length !== 8) return "";
  return `${yyyymmdd.slice(0, 4)}. ${yyyymmdd.slice(4, 6)}. ${yyyymmdd.slice(6, 8)}. 기준`;
}

export function calcExecutionRate(epAmt: number, bdgCashAmt: number): number {
  if (!Number.isFinite(epAmt) || !Number.isFinite(bdgCashAmt) || bdgCashAmt <= 0) return 0;
  return (epAmt / bdgCashAmt) * 100;
}