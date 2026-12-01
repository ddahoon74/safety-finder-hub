import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://rdorpgfabezfhxcipmqp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_kKGvFnk8XybRELWBA7FHsw_QHvnYIM8";

export const supabaseSearch = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export interface ProjectRow {
  id?: number | null;
  Province: string | null;
  District: string | null;
  Bureau: string | null;
  Department: string | null;
  AccountType: string | null;
  ProjectName: string | null;
  Sector: string | null;
  Type: string | null;
  LegalCategory: string | null;
  ManagementStage: string | null;
}

export interface LofinBudget2026Row {
  id: number;
  review_id: number;
  org_name: string;
  account: string;
  project_name: string;
  base_date: string;
  budget: number;
  national: number;
  province_fund: number;
  local_fund: number;
  etc_fund: number;
  spent: number;
  field: string;
  sector: string;
  match_type: string;
}

export interface SearchResult {
  exact: ProjectRow[];
  similar: ProjectRow[];
}

interface RpcRow extends ProjectRow {
  match_type?: string | null;
  score?: number | null;
}

export async function searchProjects(keyword: string): Promise<SearchResult> {
  const trimmed = keyword.trim();
  if (!trimmed) return { exact: [], similar: [] };

  const { data, error } = await supabaseSearch.rpc("search_projects", {
    keyword: trimmed,
  });
  if (error) throw error;

  const rows = (data ?? []) as RpcRow[];
  const exact: ProjectRow[] = [];
  const similar: ProjectRow[] = [];
  for (const r of rows) {
    const { match_type, score: _score, ...rest } = r;
    if (match_type === "exact") exact.push(rest as ProjectRow);
    else if (match_type === "similar") similar.push(rest as ProjectRow);
  }
  return { exact, similar };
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

export async function resolveReviewId(row: ProjectRow): Promise<number | null> {
  if (typeof row.id === "number" && Number.isFinite(row.id)) {
    return row.id;
  }
  if (!row.ProjectName?.trim()) return null;

  let query = supabaseSearch
    .from("Review_41")
    .select("id")
    .eq("ProjectName", row.ProjectName);

  const matchColumns = [
    "Province",
    "District",
    "Bureau",
    "Department",
    "AccountType",
    "Sector",
    "Type",
    "LegalCategory",
    "ManagementStage",
  ] as const;

  for (const col of matchColumns) {
    const val = row[col];
    if (val !== null && val !== undefined) {
      query = query.eq(col, val);
    }
  }

  const { data, error } = await query.limit(1);
  if (error) throw error;
  const first = (data ?? [])[0] as { id?: number } | undefined;
  return typeof first?.id === "number" ? first.id : null;
}

export async function fetchLofinBudget2026(row: ProjectRow): Promise<LofinBudget2026Row[]> {
  const reviewId = await resolveReviewId(row);
  if (reviewId === null) return [];

  const { data, error } = await supabaseSearch
    .from("lofin_budget_2026")
    .select(
      "id,review_id,org_name,account,project_name,base_date,budget,national,province_fund,local_fund,etc_fund,spent,field,sector,match_type",
    )
    .eq("review_id", reviewId)
    .order("id", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as Record<string, unknown>[]).map((raw) => ({
    id: toNumber(raw["id"]),
    review_id: toNumber(raw["review_id"]),
    org_name: toStr(raw["org_name"]),
    account: toStr(raw["account"]),
    project_name: toStr(raw["project_name"]),
    base_date: toStr(raw["base_date"]),
    budget: toNumber(raw["budget"]),
    national: toNumber(raw["national"]),
    province_fund: toNumber(raw["province_fund"]),
    local_fund: toNumber(raw["local_fund"]),
    etc_fund: toNumber(raw["etc_fund"]),
    spent: toNumber(raw["spent"]),
    field: toStr(raw["field"]),
    sector: toStr(raw["sector"]),
    match_type: toStr(raw["match_type"]),
  }));
}
