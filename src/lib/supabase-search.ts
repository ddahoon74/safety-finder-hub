import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://rdorpgfabezfhxcipmqp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_kKGvFnk8XybRELWBA7FHsw_QHvnYIM8";

export const supabaseSearch = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export interface ProjectRow {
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

export interface SearchResult {
  exact: ProjectRow[];
  similar: ProjectRow[];
}

const SELECT_COLS =
  '"Province","District","Bureau","Department","AccountType","ProjectName","Sector","Type","LegalCategory","ManagementStage"';

export async function searchProjects(keyword: string): Promise<SearchResult> {
  const trimmed = keyword.trim();
  if (!trimmed) return { exact: [], similar: [] };

  const safe = trimmed.replace(/[%_]/g, (m) => `\\${m}`);

  // 1) Exact partial match
  const { data: exactData, error: exactErr } = await supabaseSearch
    .from("Review_41")
    .select(SELECT_COLS)
    .ilike("ProjectName", `%${safe}%`)
    .limit(300);
  if (exactErr) throw exactErr;
  const exact = (exactData ?? []) as ProjectRow[];

  const lower = trimmed.toLowerCase();
  exact.sort((a, b) => score(b.ProjectName, lower) - score(a.ProjectName, lower));

  // 2) Similar — split into 2-gram tokens and OR-match; then rank by similarity
  const tokens = tokenize(trimmed);
  let similar: ProjectRow[] = [];
  if (tokens.length > 0) {
    const orExpr = tokens
      .map((t) => `ProjectName.ilike.%${t.replace(/[%_]/g, (m) => `\\${m}`)}%`)
      .join(",");
    const { data: simData, error: simErr } = await supabaseSearch
      .from("Review_41")
      .select(SELECT_COLS)
      .or(orExpr)
      .limit(500);
    if (simErr) throw simErr;

    const exactKeys = new Set(exact.map(rowKey));
    const candidates = ((simData ?? []) as ProjectRow[]).filter(
      (r) => !exactKeys.has(rowKey(r)),
    );

    similar = candidates
      .map((r) => ({ r, s: similarity(r.ProjectName ?? "", trimmed) }))
      .filter((x) => x.s > 0.15)
      .sort((a, b) => b.s - a.s)
      .slice(0, 100)
      .map((x) => x.r);
  }

  return { exact, similar };
}

function rowKey(r: ProjectRow) {
  return [r.Province, r.District, r.Bureau, r.Department, r.ProjectName].join("||");
}

function score(name: string | null, kw: string): number {
  if (!name) return 0;
  const n = name.toLowerCase();
  if (n === kw) return 100;
  if (n.startsWith(kw)) return 50;
  if (n.includes(kw)) return 25;
  return 0;
}

function tokenize(s: string): string[] {
  const cleaned = s.replace(/\s+/g, "");
  const set = new Set<string>();
  if (cleaned.length >= 2) {
    for (let i = 0; i <= cleaned.length - 2; i++) set.add(cleaned.slice(i, i + 2));
  } else if (cleaned.length === 1) {
    set.add(cleaned);
  }
  s.split(/\s+/).forEach((w) => {
    if (w.length >= 2) set.add(w);
  });
  return Array.from(set).slice(0, 8);
}

// Dice coefficient on character bigrams — approximates pg_trgm similarity
function similarity(a: string, b: string): number {
  const ba = bigrams(a);
  const bb = bigrams(b);
  if (ba.size === 0 || bb.size === 0) return 0;
  let inter = 0;
  for (const g of ba) if (bb.has(g)) inter++;
  return (2 * inter) / (ba.size + bb.size);
}

function bigrams(s: string): Set<string> {
  const t = s.toLowerCase().replace(/\s+/g, "");
  const out = new Set<string>();
  for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2));
  return out;
}
