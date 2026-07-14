import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Loader2 } from "lucide-react";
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

export const Route = createFileRoute("/")({
  component: Index,
});

const STAGE_STYLES: Record<string, string> = {
  예방: "bg-sky-100 text-sky-700 ring-sky-200",
  대비: "bg-teal-100 text-teal-700 ring-teal-200",
  대응: "bg-orange-100 text-orange-700 ring-orange-200",
  복구: "bg-violet-100 text-violet-700 ring-violet-200",
};

function stageClass(stage: string | null) {
  if (!stage) return "bg-slate-100 text-slate-600 ring-slate-200";
  for (const key of Object.keys(STAGE_STYLES)) {
    if (stage.includes(key)) return STAGE_STYLES[key];
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

// Column-scoped palettes (Sector=blue, Type=purple, LegalCategory=neutral)
const SECTOR_PALETTE = [
  "bg-blue-100 text-blue-700 ring-blue-200",
  "bg-sky-100 text-sky-700 ring-sky-200",
  "bg-indigo-100 text-indigo-700 ring-indigo-200",
  "bg-cyan-100 text-cyan-700 ring-cyan-200",
  "bg-blue-50 text-blue-800 ring-blue-200",
  "bg-sky-50 text-sky-800 ring-sky-200",
  "bg-indigo-50 text-indigo-800 ring-indigo-200",
];
const TYPE_PALETTE = [
  "bg-purple-100 text-purple-700 ring-purple-200",
  "bg-fuchsia-100 text-fuchsia-700 ring-fuchsia-200",
  "bg-violet-100 text-violet-700 ring-violet-200",
  "bg-pink-100 text-pink-700 ring-pink-200",
  "bg-purple-50 text-purple-800 ring-purple-200",
  "bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200",
  "bg-violet-50 text-violet-800 ring-violet-200",
];
const LEGAL_PALETTE = [
  "bg-slate-100 text-slate-700 ring-slate-200",
  "bg-stone-100 text-stone-700 ring-stone-200",
  "bg-zinc-100 text-zinc-700 ring-zinc-200",
  "bg-gray-100 text-gray-700 ring-gray-200",
  "bg-neutral-100 text-neutral-700 ring-neutral-200",
  "bg-slate-200 text-slate-800 ring-slate-300",
  "bg-stone-200 text-stone-800 ring-stone-300",
];

function hashIdx(value: string, len: number) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h % len;
}

function colorFor(value: string, palette: string[]) {
  return palette[hashIdx(value, palette.length)];
}

function Pill({ value, palette }: { value: string | null; palette: string[] }) {
  if (!value) return <span className="text-slate-400">-</span>;
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${colorFor(value, palette)}`}
    >
      {value}
    </span>
  );
}

function Index() {
  const [input, setInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<ProjectRow | null>(null);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["projects", keyword],
    queryFn: () => searchProjects(keyword),
    enabled: keyword.length > 0,
  });

  const results = useMemo(() => data ?? { exact: [], similar: [] }, [data]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setKeyword(input.trim());
  };

  const hasAny = results.exact.length + results.similar.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-foreground">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                재난안전예산 사업 검색
              </h1>
              <p className="text-sm text-muted-foreground">
                사업명 키워드로 빠르게 조회하세요
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-8 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="예: 하천 정비, 산사태, 소방차량 …"
                className="h-14 rounded-xl border-slate-200 bg-white pl-12 pr-4 text-base shadow-sm focus-visible:ring-primary"
              />
            </div>
            <Button
              type="submit"
              className="h-14 rounded-xl bg-primary px-8 text-base font-semibold text-primary-foreground hover:bg-primary/90"
            >
              검색
            </Button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {!keyword && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <p className="text-muted-foreground">
              검색어를 입력하면 관련 사업을 찾아드립니다.
            </p>
          </div>
        )}

        {keyword && isFetching && (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            검색 중…
          </div>
        )}

        {keyword && isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-6 py-8 text-center text-red-700">
            검색 중 오류가 발생했습니다: {(error as Error).message}
          </div>
        )}

        {keyword && !isFetching && !isError && !hasAny && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <p className="text-lg font-medium">일치하는 사업이 없습니다</p>
            <p className="mt-2 text-sm text-muted-foreground">
              다른 키워드로 다시 시도해 보세요.
            </p>
          </div>
        )}

        {keyword && !isFetching && hasAny && (
          <div className="space-y-10">
            <ResultSection
              title="일치 사업"
              rows={results.exact}
              onSelect={setSelected}
              emptyText="정확히 포함된 사업이 없습니다."
            />
            <div className="border-t border-slate-200" />
            <ResultSection
              title="유사 사업"
              rows={results.similar}
              onSelect={setSelected}
              emptyText="유사한 사업이 없습니다."
            />
          </div>
        )}
      </main>

      <DetailDialog row={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function ResultSection({
  title,
  rows,
  onSelect,
  emptyText,
}: {
  title: string;
  rows: ProjectRow[];
  onSelect: (r: ProjectRow) => void;
  emptyText: string;
}) {
  return (
    <section>
      <div className="mb-4 flex items-baseline gap-2">
        <h2 className="text-lg font-bold text-foreground">{title}</h2>
        <span className="text-sm text-muted-foreground">({rows.length}건)</span>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-primary text-primary-foreground">
                <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">사업명</th>
                <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">분야</th>
                <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">유형</th>
                <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">법정분류</th>
                <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">재난관리단계</th>
                <th className="border-b border-slate-200 px-4 py-3 text-center font-semibold">상세</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr
                  key={idx}
                  className={`border-b border-slate-200 transition hover:bg-primary/5 ${
                    idx % 2 === 0 ? "bg-white" : "bg-slate-50"
                  }`}
                >
                  <td className="px-4 py-3 font-medium text-foreground">
                    {row.ProjectName ?? "(사업명 없음)"}
                  </td>
                  <td className="px-4 py-3">
                    <Pill value={row.Sector} palette={SECTOR_PALETTE} />
                  </td>
                  <td className="px-4 py-3">
                    <Pill value={row.Type} palette={TYPE_PALETTE} />
                  </td>
                  <td className="px-4 py-3">
                    <Pill value={row.LegalCategory} palette={LEGAL_PALETTE} />
                  </td>
                  <td className="px-4 py-3">
                    {row.ManagementStage ? (
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${stageClass(row.ManagementStage)}`}
                      >
                        {row.ManagementStage}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onSelect(row)}
                      className="h-8 rounded-md px-3 text-xs"
                    >
                      상세
                    </Button>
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
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left text-xl leading-snug">
            {row?.ProjectName ?? "사업 상세"}
          </DialogTitle>
          <DialogDescription className="text-left">
            소관 부서 및 회계 정보
          </DialogDescription>
        </DialogHeader>

        <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className="border-b border-slate-100 pb-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {label}
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {value || <span className="text-slate-400">-</span>}
              </dd>
            </div>
          ))}
        </dl>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
