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

interface RpcRow extends ProjectRow {
  match_type?: string | null;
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
    const { match_type, ...rest } = r;
    if (match_type === "exact") exact.push(rest as ProjectRow);
    else if (match_type === "similar") similar.push(rest as ProjectRow);
  }
  return { exact, similar };
}
