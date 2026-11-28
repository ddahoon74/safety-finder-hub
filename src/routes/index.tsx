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
  component: Index,
});

// --- Apple-style stage colors (예방=green, 대비=blue, 대응=orange, 복구=gray)
const STAGE_COLORS: Record<string, string> = {
  예방: "#34C759",
  대비: "#007AFF",
  대응: "#FF9500",
  복구: "#8E8E93",
};
function stageColor(stage: string | null): string {
  if (!stage) return "#8E8E93";
  for (const key of Object.keys(STAGE_COLORS)) {
    if (stage.includes(key)) return STAGE_COLORS[key];
  }
  return "#8E8E93";
}

// --- Column-scoped palettes as HEX so we can render tint + solid text
const SECTOR_PALETTE = ["#007AFF", "#0A84FF", "#5AC8FA", "#5856D6", "#32ADE6", "#64D2FF", "#40A0FF"];
const TYPE_PALETTE = ["#AF52DE", "#BF5AF2", "#5856D6", "#FF2D92", "#DA70D6", "#9370DB", "#8E44EC"];
const LEGAL_PALETTE = ["#6E6E73", "#8E8E93", "#3A3A3C", "#48484A", "#636366", "#545458", "#7C7C82"];

// --- Samsung-blue single-tone palette for statistics breakdown panels
const BREAKDOWN_COLORS = ["#1428A0", "#4D67C3", "#8093D5", "#B3BFE7"];
function breakdownColor(entries: { label: string; count: number }[], targetLabel: string): string {
  if (targetLabel === "기타") return "#D1D5DB";
  const idx = entries.findIndex((e) => e.label === targetLabel);
  if (idx >= 0 && idx < BREAKDOWN_COLORS.length) return BREAKDOWN_COLORS[idx];
  return "#D1D5DB";
}

function hashIdx(value: string, len: number) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h % len;
}
function colorFor(value: string, palette: string[]) {
  return palette[hashIdx(value, palette.length)];
}
function tintStyle(hex: string): React.CSSProperties {
  // 13% alpha tint bg + solid text
  return {
    backgroundColor: hex + "22",
    color: hex,
    boxShadow: `inset 0 0 0 1px ${hex}22`,
  };
}
function Pill({
  value,
  color,
  onClick,
}: {
  value: string | null;
  color: string;
  onClick?: () => void;
}) {
  if (!value) return <span className="text-slate-400">-</span>;
  return (
    <span
      onClick={onClick}
      className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${onClick ? "cursor-pointer transition hover:opacity-80" : ""}`}
      style={tintStyle(color)}
    >
      {value}
    </span>
  );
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

function colorForField(field: Field, label: string): string {
  if (field === "ManagementStage") return stageColor(label);
  const palette =
    field === "Sector" ? SECTOR_PALETTE : field === "Type" ? TYPE_PALETTE : LEGAL_PALETTE;
  return colorFor(label, palette);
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
  const color = top
    ? field === "ManagementStage"
      ? stageColor(top.label)
      : "#1428A0"
    : "#8E8E93";

  return (
    <div className="flex flex-col">
      <span className="text-xs font-medium text-[#6e6e73]">{FIELD_LABEL[field]}</span>
      <div className="mt-1.5">
        {top ? (
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition hover:opacity-80"
            style={tintStyle(color)}
          >
            <span>
              {top.label} {pct}%
            </span>
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        ) : (
          <span className="text-xs text-slate-400">-</span>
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
      className="mt-4 rounded-2xl bg-[#f8f8fa] p-5"
      style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 24 }}
    >
      <div style={{ width: 140, height: 140, flexShrink: 0 }}>
        <Donut entries={display} size={140} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="mb-2 text-xs font-semibold text-[#6e6e73]">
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
                    <div className="flex items-center gap-2">
                      <span
                        style={{
                          display: "inline-block",
                          width: 10,
                          height: 10,
                          borderRadius: 9999,
                          backgroundColor: c,
                        }}
                      />
                      <span className="font-medium text-[#1d1d1f]">{e.label}</span>
                    </div>
                  </td>
                  <td className="py-2 pr-4 text-right text-[#6e6e73]" style={{ width: 80 }}>
                    {e.count}건
                  </td>
                  <td
                    className="py-2 text-right font-bold text-[#1d1d1f]"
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
    <div className="rounded-2xl bg-white p-5 shadow-[0_1px_8px_rgba(0,0,0,0.05)]">
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-sm font-bold text-[#1d1d1f]">{title}</h3>
        <span className="text-xs text-[#6e6e73]">{rows.length}건</span>
      </div>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-[#8e8e93]">데이터 없음</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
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
    <div className="min-h-screen bg-[#f2f2f7] text-[#1d1d1f]">
      <header className="border-b border-black/5 bg-white/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <div className="flex items-center gap-4">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-[0_4px_14px_rgba(20,40,160,0.35)]"
              style={{ backgroundColor: "#1428A0" }}
            >
              <Search className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[28px] font-bold leading-tight tracking-tight text-[#1d1d1f]">
                재난안전예산 사업 검색
              </h1>
              <p className="mt-1 text-sm text-[#6e6e73]">
                사업명 키워드로 빠르게 조회하세요
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-8 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8e8e93]" />
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="예: 하천 정비, 산사태, 소방차량 …"
                className="h-14 rounded-2xl border-transparent bg-[#f2f2f7] pl-12 pr-4 text-base shadow-none focus-visible:ring-2 focus-visible:ring-[#1428A0]"
              />
            </div>
            <Button
              type="submit"
              className="h-14 rounded-2xl px-8 text-base font-semibold text-white hover:opacity-90"
              style={{ backgroundColor: "#1428A0" }}
            >
              검색
            </Button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {!keyword && (
          <div className="rounded-2xl border border-dashed border-black/10 bg-white px-6 py-16 text-center shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            <p className="text-[#6e6e73]">검색어를 입력하면 관련 사업을 찾아드립니다.</p>
          </div>
        )}

        {keyword && isFetching && (
          <div className="flex items-center justify-center gap-2 py-16 text-[#6e6e73]">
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
          <div className="rounded-2xl bg-white px-6 py-16 text-center shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            <p className="text-lg font-semibold">일치하는 사업이 없습니다</p>
            <p className="mt-2 text-sm text-[#6e6e73]">다른 키워드로 다시 시도해 보세요.</p>
          </div>
        )}

        {keyword && !isFetching && hasAny && (
          <div className="space-y-8">
            {/* Stats */}
            <section className="rounded-2xl bg-white p-5 shadow-[0_1px_8px_rgba(0,0,0,0.05)]">
              <button
                type="button"
                onClick={() => setStatsOpen((v) => !v)}
                className="flex w-full items-center justify-between"
              >
                <h2 className="text-base font-bold text-[#1d1d1f]">검색 결과 통계</h2>
                {statsOpen ? (
                  <ChevronUp className="h-4 w-4 text-[#6e6e73]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#6e6e73]" />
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
        <h2 className="text-lg font-bold text-[#1d1d1f]">{title}</h2>
        <span className="text-sm text-[#6e6e73]">({rows.length}건)</span>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/10 bg-white px-6 py-10 text-center text-sm text-[#6e6e73]">
          {emptyText}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-[0_1px_8px_rgba(0,0,0,0.05)]">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#f8f8fa] text-[#3a3a3c]">
                <th className="border-b border-black/5 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">사업명</th>
                <th className="border-b border-black/5 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">분야</th>
                <th className="border-b border-black/5 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">유형</th>
                <th className="border-b border-black/5 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">법정분류</th>
                <th className="border-b border-black/5 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">재난관리단계</th>
                <th className="border-b border-black/5 px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide">상세</th>
                <th className="border-b border-black/5 px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide">예산·집행</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr
                  key={idx}
                  className="border-b border-black/5 transition hover:bg-[#f2f2f7]"
                >
                  <td className="px-4 py-3 font-medium text-[#1d1d1f]">
                    {row.ProjectName ?? "(사업명 없음)"}
                  </td>
                  <td className="px-4 py-3">
                    <Pill value={row.Sector} color={row.Sector ? colorFor(row.Sector, SECTOR_PALETTE) : "#8E8E93"} />
                  </td>
                  <td className="px-4 py-3">
                    <Pill value={row.Type} color={row.Type ? colorFor(row.Type, TYPE_PALETTE) : "#8E8E93"} />
                  </td>
                  <td className="px-4 py-3">
                    <Pill value={row.LegalCategory} color={row.LegalCategory ? colorFor(row.LegalCategory, LEGAL_PALETTE) : "#8E8E93"} />
                  </td>
                  <td className="px-4 py-3">
                    <Pill value={row.ManagementStage} color={stageColor(row.ManagementStage)} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => onSelect(row)}
                      className="h-8 rounded-lg px-3 text-xs font-semibold transition hover:opacity-80"
                      style={{
                        backgroundColor: "rgba(20,40,160,0.10)",
                        color: "#1428A0",
                      }}
                    >
                      상세
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => onBudget(row)}
                      className="h-8 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition hover:opacity-80"
                      style={{
                        backgroundColor: "rgba(20,40,160,0.10)",
                        color: "#1428A0",
                      }}
                    >
                      예산·집행
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
              <dt className="text-xs font-medium uppercase tracking-wide text-[#6e6e73]">
                {label}
              </dt>
              <dd className="mt-1 text-sm text-[#1d1d1f]">
                {value || <span className="text-[#c7c7cc]">-</span>}
              </dd>
            </div>
          ))}
        </dl>

        <DialogFooter>
          <Button
            onClick={onClose}
            className="rounded-xl text-white hover:opacity-90"
            style={{ backgroundColor: "#1428A0" }}
          >
            닫기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
