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

export async function searchProjects(keyword: string): Promise<ProjectRow[]> {
  const trimmed = keyword.trim();
  if (!trimmed) return [];

  // ilike for case-insensitive partial match. Escape % and _.
  const safe = trimmed.replace(/[%_]/g, (m) => `\\${m}`);

  const { data, error } = await supabaseSearch
    .from("review_41")
    .select(
      '"Province","District","Bureau","Department","AccountType","ProjectName","Sector","Type","LegalCategory","ManagementStage"',
    )
    .ilike("ProjectName", `%${safe}%`)
    .limit(200);

  if (error) throw error;

  const rows = (data ?? []) as ProjectRow[];

  // Prioritize exact > startsWith > contains
  const lower = trimmed.toLowerCase();
  return rows.sort((a, b) => score(b.ProjectName, lower) - score(a.ProjectName, lower));
}

function score(name: string | null, kw: string): number {
  if (!name) return 0;
  const n = name.toLowerCase();
  if (n === kw) return 100;
  if (n.startsWith(kw)) return 50;
  if (n.includes(kw)) return 25;
  return 0;
}
