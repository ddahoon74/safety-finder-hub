import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { searchProjects, type ProjectRow } from "@/lib/supabase-search";
import { BudgetDialog } from "@/components/BudgetDialog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "재난안전사업 분류 검색 도우미 · 지자체별 분류·예산 조회" },
      { name: "description", content: "재난안전예산 사업을 검색하고 지자체, 분야, 재난관리단계와 예산·집행 정보를 확인하세요." },
      { property: "og:title", content: "재난안전사업 분류 검색 도우미 · 지자체별 분류·예산 조회" },
      { property: "og:description", content: "지자체별 재난안전예산 사업과 예산·집행 정보를 조회합니다." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function tagClass(field: Field, value: string | null): string {
  if (field === "Sector") return "bg-tag-blue-bg text-tag-blue";
  if (field === "Type") return "bg-tag-purple-bg text-tag-purple";
  if (field === "ManagementStage") {
    if (value?.includes("예방")) return "bg-tag-green-bg text-tag-green";
    if (value?.includes("대비")) return "bg-tag-prepared-bg text-tag-prepared";
    if (value?.includes("대응")) return "bg-tag-orange-bg text-tag-orange";
  }
  return "bg-tag-gray-bg text-tag-gray";
}

const PROVINCE_SHORT: Record<string, string> = {
  서울특별시: "서울", 부산광역시: "부산", 대구광역시: "대구",
  인천광역시: "인천", 광주광역시: "광주", 대전광역시: "대전",
  울산광역시: "울산", 세종특별자치시: "세종", 경기도: "경기",
  강원도: "강원", 강원특별자치도: "강원", 충청북도: "충북",
  충청남도: "충남", 전라북도: "전북", 전북특별자치도: "전북",
  전라남도: "전남", 경상북도: "경북", 경상남도: "경남",
  제주도: "제주", 제주특별자치도: "제주",
};
function municipality(row: ProjectRow): string {
  const province = row.Province?.trim() ?? "";
  return [PROVINCE_SHORT[province] ?? province, row.District?.trim()]
    .filter((value) => value && value !== "-").join(" ") || "-";
}

// --- Samsung-blue single-tone palette for statistics breakdown panels
const BREAKDOWN_COLORS = ["#1428A0", "#4D67C3", "#8093D5", "#B3BFE7"];
function breakdownColor(entries: { label: string; count: number }[], targetLabel: string): string {
  if (targetLabel === "기타") return "#D1D5DB";
  const idx = entries.findIndex((e) => e.label === targetLabel);
  if (idx >= 0 && idx < BREAKDOWN_COLORS.length) return BREAKDOWN_COLORS[idx];
  return "#D1D5DB";
}

function Pill({ value, field }: { value: string | null; field: Field }) {
  if (!value) return <span className="text-muted-foreground">-</span>;
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold ${tagClass(field, value)}`}>
      {value}
    </span>
  );
}

function ProjectTags({ row }: { row: ProjectRow }) {
  return <>
    <Pill value={row.Sector} field="Sector" />
    <Pill value={row.Type} field="Type" />
    <Pill value={row.LegalCategory} field="LegalCategory" />
    <Pill value={row.ManagementStage} field="ManagementStage" />
  </>;
}

// ------------ Statistics helpers ------------
type Field = "Sector" | "Type" | "LegalCategory" | "ManagementStage";
const FIELD_LABEL: Record<Field, string> = {
  Sector: "분야",
  Type: "유형",
  LegalCategory: "법정분류",
  ManagementStage: "재난관리단계",
};

function tally(rows: ProjectRow[], field: Field) {
  const map = new Map<string, number>();
  for (const r of rows) {
    const v = (r[field] ?? "").toString().trim() || "미분류";
    map.set(v, (map.get(v) ?? 0) + 1);
  }
  const arr = Array.from(map, ([label, count]) => ({ label, count }));
  arr.sort((a, b) => b.count - a.count);
  const total = arr.reduce((s, x) => s + x.count, 0);
  return { arr, total };
}

function topWithOther(entries: { label: string; count: number }[], topN = 5) {
  if (entries.length <= topN) return entries;
  const top = entries.slice(0, topN);
  const other = entries.slice(topN).reduce((s, x) => s + x.count, 0);
  return [...top, { label: "기타", count: other }];
}

function Donut({
  entries,
  size = 150,
}: {
  entries: { label: string; count: number }[];
  size?: number;
}) {
  const total = entries.reduce((s, x) => s + x.count, 0) || 1;
  const r = size / 2;
  const inner = r * 0.62;
  let acc = 0;
  const paths = entries.map((e) => {
    const start = (acc / total) * Math.PI * 2 - Math.PI / 2;
    acc += e.count;
    const end = (acc / total) * Math.PI * 2 - Math.PI / 2;
    const large = end - start > Math.PI ? 1 : 0;
    const x1 = r + r * Math.cos(start);
    const y1 = r + r * Math.sin(start);
    const x2 = r + r * Math.cos(end);
    const y2 = r + r * Math.sin(end);
    const xi2 = r + inner * Math.cos(end);
    const yi2 = r + inner * Math.sin(end);
    const xi1 = r + inner * Math.cos(start);
    const yi1 = r + inner * Math.sin(start);
    const d = `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${xi2} ${yi2} A ${inner} ${inner} 0 ${large} 0 ${xi1} ${yi1} Z`;
    return { d, color: breakdownColor(entries, e.label), label: e.label, count: e.count };
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {paths.map((p, i) => (
        <path key={i} d={p.d} fill={p.color} />
      ))}
    </svg>
  );
}

function StatPill({
  field,
  rows,
  expanded,
  onToggle,
}: {
  field: Field;
  rows: ProjectRow[];
  expanded: boolean;
  onToggle: () => void;
}) {
  const { arr, total } = useMemo(() => tally(rows, field), [rows, field]);
  const top = arr[0];
  const pct = top && total > 0 ? Math.round((top.count / total) * 100) : 0;

  return (
    <div className="flex flex-col">
      <span className="text-[13px] font-medium text-muted-foreground">{FIELD_LABEL[field]}</span>
      <div className="mt-1.5">
        {top ? (
          <Button
            variant="ghost"
            type="button"
            onClick={onToggle}
            className={`h-auto max-w-full justify-start gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold ${tagClass(field, top.label)}`}
            aria-expanded={expanded}
          >
            <span>
              {top.label} {pct}%
            </span>
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </Button>
        ) : (
          <span className="text-[13px] text-slate-400">-</span>
        )}
      </div>
    </div>
  );
}

function BreakdownPanel({ field, rows }: { field: Field; rows: ProjectRow[] }) {
  const { arr, total } = useMemo(() => tally(rows, field), [rows, field]);
  const display = useMemo(() => topWithOther(arr, 4), [arr]);
  if (display.length === 0) return null;

  return (
    <div
      className="mt-4 flex flex-col items-center gap-6 rounded-2xl bg-muted p-4 sm:flex-row sm:p-5"
    >
      <div style={{ width: 140, height: 140, flexShrink: 0 }}>
        <Donut entries={display} size={140} />
      </div>
      <div className="min-w-0 w-full flex-1">
        <div className="mb-2 text-[13px] font-semibold text-muted-foreground">
          {FIELD_LABEL[field]} 전체 구성
        </div>
        <table className="w-full" style={{ fontSize: 14 }}>
          <tbody>
            {display.map((e) => {
              const c = breakdownColor(display, e.label);
              const p = Math.round((e.count / (total || 1)) * 100);
              return (
                <tr key={e.label} className="border-b border-black/5 last:border-b-0">
                  <td className="py-2 pr-4">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        style={{
                          display: "inline-block",
                          width: 10,
                          height: 10,
                          borderRadius: 9999,
                          backgroundColor: c,
                        }}
                      />
                      <span className="break-keep font-medium text-foreground">{e.label}</span>
                    </div>
                  </td>
                  <td className="py-2 pr-4 text-right text-muted-foreground" style={{ width: 80 }}>
                    {e.count}건
                  </td>
                  <td
                    className="py-2 text-right font-bold text-foreground"
                    style={{ width: 64 }}
                  >
                    {p}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatsCard({ title, rows }: { title: string; rows: ProjectRow[] }) {
  const [expanded, setExpanded] = useState<Field | null>(null);
  const fields: Field[] = ["Sector", "Type", "LegalCategory", "ManagementStage"];

  return (
    <div className="rounded-2xl bg-card p-5 shadow-[0_1px_8px_rgba(0,0,0,0.05)]">
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <span className="text-[13px] text-muted-foreground">{rows.length}건</span>
      </div>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-[#8e8e93]">데이터 없음</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2 md:grid-cols-4">
            {fields.map((f) => (
              <StatPill
                key={f}
                field={f}
                rows={rows}
                expanded={expanded === f}
                onToggle={() => setExpanded(expanded === f ? null : f)}
              />
            ))}
          </div>
          {expanded && <BreakdownPanel field={expanded} rows={rows} />}
        </>
      )}
    </div>
  );
}

// ------------ Main page ------------
function Index() {
  const [input, setInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<ProjectRow | null>(null);
  const [budgetTarget, setBudgetTarget] = useState<ProjectRow | null>(null);
  const [statsOpen, setStatsOpen] = useState(true);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["projects", keyword],
    queryFn: () => searchProjects(keyword),
    enabled: keyword.length > 0,
  });

  const results = useMemo(() => data ?? { exact: [], similar: [] }, [data]);
  const hasAny = results.exact.length + results.similar.length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setKeyword(input.trim());
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-black/5 bg-card/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-10">
          <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-3 md:gap-4">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-primary-foreground shadow-[0_4px_14px_rgba(20,40,160,0.35)]"
              
            >
              <Search className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="break-keep text-[22px] font-bold leading-tight md:text-[28px] text-foreground">
                재난안전사업 분류 검색 도우미
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                사업명 키워드로 빠르게 조회하세요
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <div className="relative min-w-0">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8e8e93]" />
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="예: 하천 정비, 산사태, 소방차량 …"
                className="h-14 rounded-2xl border-transparent bg-background pl-12 pr-4 text-base shadow-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </div>
            <Button
              type="submit"
              className="h-14 shrink-0 rounded-2xl bg-brand px-5 md:px-8 text-base font-semibold text-primary-foreground hover:opacity-90"
              
            >
              검색
            </Button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-10">
        {!keyword && (
          <div className="rounded-2xl border border-dashed border-black/10 bg-card px-6 py-16 text-center shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            <p className="text-muted-foreground">검색어를 입력하면 관련 사업을 찾아드립니다.</p>
          </div>
        )}

        {keyword && isFetching && (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            검색 중…
          </div>
        )}

        {keyword && isError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center text-red-700">
            검색 중 오류가 발생했습니다: {(error as Error).message}
          </div>
        )}

        {keyword && !isFetching && !isError && !hasAny && (
          <div className="rounded-2xl bg-card px-6 py-16 text-center shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            <p className="text-lg font-semibold">일치하는 사업이 없습니다</p>
            <p className="mt-2 text-sm text-muted-foreground">다른 키워드로 다시 시도해 보세요.</p>
          </div>
        )}

        {keyword && !isFetching && hasAny && (
          <div className="space-y-8">
            {/* Stats */}
            <section className="rounded-2xl bg-card p-5 shadow-[0_1px_8px_rgba(0,0,0,0.05)]">
              <button
                type="button"
                onClick={() => setStatsOpen((v) => !v)}
                className="flex w-full items-center justify-between"
              >
                <h2 className="text-base font-bold text-foreground">검색 결과 통계</h2>
                {statsOpen ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {statsOpen && (
                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <StatsCard title="일치 사업 통계" rows={results.exact} />
                  <StatsCard title="유사 사업 통계" rows={results.similar} />
                </div>
              )}
            </section>

            <ResultSection
              title="일치 사업"
              rows={results.exact}
              onSelect={setSelected}
              onBudget={setBudgetTarget}
              emptyText="정확히 포함된 사업이 없습니다."
            />
            <ResultSection
              title="유사 사업"
              rows={results.similar}
              onSelect={setSelected}
              onBudget={setBudgetTarget}
              emptyText="유사한 사업이 없습니다."
            />
          </div>
        )}
      </main>

      <DetailDialog row={selected} onClose={() => setSelected(null)} />
      <BudgetDialog row={budgetTarget} onClose={() => setBudgetTarget(null)} />
    </div>
  );
}

// 일치 사업·유사 사업 표가 함께 쓰는 열 정의(너비 합계 100%)
const TABLE_COLUMNS: { label: string; width: string; align: "left" | "center" }[] = [
  { label: "사업명", width: "26%", align: "left" },
  { label: "지자체", width: "12%", align: "left" },
  { label: "분야", width: "11%", align: "center" },
  { label: "유형", width: "11%", align: "center" },
  { label: "법정분류", width: "9%", align: "center" },
  { label: "재난관리단계", width: "11%", align: "center" },
  { label: "상세", width: "9%", align: "center" },
  { label: "예산·집행", width: "11%", align: "center" },
];

function ResultSection({
  title,
  rows,
  onSelect,
  onBudget,
  emptyText,
}: {
  title: string;
  rows: ProjectRow[];
  onSelect: (r: ProjectRow) => void;
  onBudget: (r: ProjectRow) => void;
  emptyText: string;
}) {
  return (
    <section>
      <div className="mb-4 flex items-baseline gap-2">
        <h2 className="text-lg font-bold text-foreground">{title}</h2>
        <span className="text-sm text-muted-foreground">({rows.length}건)</span>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/10 bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {rows.map((row, idx) => (
              <article key={idx} className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm">
                <h3 className="break-keep text-base font-bold text-foreground">{row.ProjectName ?? "(사업명 없음)"}</h3>
                <p className="mt-1.5 whitespace-nowrap text-sm text-tag-gray">{municipality(row)}</p>
                <div className="mt-3 flex flex-wrap gap-2"><ProjectTags row={row} /></div>
                <div className="mt-4 flex gap-2 border-t border-border pt-3">
                  <Button variant="secondary" className="h-9 bg-tag-blue-bg text-[13px] font-semibold text-tag-blue" onClick={() => onSelect(row)}>상세</Button>
                  <Button variant="secondary" className="h-9 bg-tag-blue-bg text-[13px] font-semibold text-tag-blue" onClick={() => onBudget(row)}>예산·집행</Button>
                </div>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-2xl bg-card shadow-sm md:block">
            {/* 일치·유사 표가 위아래로 같은 열 위치를 갖도록 열 너비를 고정한다 */}
            <table className="w-full min-w-[920px] table-fixed border-collapse text-sm">
              <colgroup>
                {TABLE_COLUMNS.map((c) => (
                  <col key={c.label} style={{ width: c.width }} />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-muted text-tag-gray">
                  {TABLE_COLUMNS.map((c) => (
                    <th key={c.label} className={`whitespace-nowrap border-b border-border px-4 py-3 text-[13px] font-semibold ${c.align === "left" ? "text-left" : "text-center"}`}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={idx} className="border-b border-border even:bg-muted/40 transition hover:bg-muted">
                    <td className="break-keep px-4 py-3 font-medium text-foreground">{row.ProjectName ?? "(사업명 없음)"}</td>
                    <td className="truncate whitespace-nowrap px-4 py-3 text-sm text-tag-gray" title={municipality(row)}>{municipality(row)}</td>
                    <td className="px-4 py-3 text-center"><Pill value={row.Sector} field="Sector" /></td>
                    <td className="px-4 py-3 text-center"><Pill value={row.Type} field="Type" /></td>
                    <td className="px-4 py-3 text-center"><Pill value={row.LegalCategory} field="LegalCategory" /></td>
                    <td className="px-4 py-3 text-center"><Pill value={row.ManagementStage} field="ManagementStage" /></td>
                    <td className="px-4 py-3 text-center"><Button variant="secondary" className="h-8 bg-tag-blue-bg px-3 text-[13px] font-semibold text-tag-blue" onClick={() => onSelect(row)}>상세</Button></td>
                    <td className="px-4 py-3 text-center"><Button variant="secondary" className="h-8 bg-tag-blue-bg px-3 text-[13px] font-semibold text-tag-blue" onClick={() => onBudget(row)}>예산·집행</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function DetailDialog({
  row,
  onClose,
}: {
  row: ProjectRow | null;
  onClose: () => void;
}) {
  const fields: Array<[string, string | null | undefined]> = row
    ? [
        ["시도", row.Province],
        ["구/군", row.District],
        ["실", row.Bureau],
        ["과", row.Department],
        ["회계구분", row.AccountType],
      ]
    : [];

  return (
    <Dialog open={!!row} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left text-xl leading-snug tracking-tight">
            {row?.ProjectName ?? "사업 상세"}
          </DialogTitle>
          <DialogDescription className="text-left">
            소관 부서 및 회계 정보
          </DialogDescription>
        </DialogHeader>

        <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className="border-b border-black/5 pb-3">
              <dt className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">
                {label}
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {value || <span className="text-[#c7c7cc]">-</span>}
              </dd>
            </div>
          ))}
        </dl>

        <DialogFooter>
          <Button
            onClick={onClose}
            className="rounded-xl bg-brand text-primary-foreground hover:opacity-90"
            
          >
            닫기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
