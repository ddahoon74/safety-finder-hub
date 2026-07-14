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

function Index() {
  const [input, setInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<ProjectRow | null>(null);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["projects", keyword],
    queryFn: () => searchProjects(keyword),
    enabled: keyword.length > 0,
  });

  const results = useMemo(() => data ?? [], [data]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setKeyword(input.trim());
  };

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

        {keyword && !isFetching && !isError && results.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <p className="text-lg font-medium">일치하는 사업이 없습니다</p>
            <p className="mt-2 text-sm text-muted-foreground">
              다른 키워드로 다시 시도해 보세요.
            </p>
          </div>
        )}

        {keyword && !isFetching && results.length > 0 && (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              총 <span className="font-semibold text-foreground">{results.length}</span>건의
              사업을 찾았습니다
            </p>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-primary text-primary-foreground">
                    <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">사업명</th>
                    <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">분야</th>
                    <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">유형</th>
                    <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">법정분류</th>
                    <th className="border-b border-slate-200 px-4 py-3 text-left font-semibold">관리단계</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((row, idx) => (
                    <tr
                      key={idx}
                      onClick={() => setSelected(row)}
                      className={`cursor-pointer border-b border-slate-200 transition hover:bg-primary/5 ${
                        idx % 2 === 0 ? "bg-white" : "bg-slate-50"
                      }`}
                    >
                      <td className="px-4 py-3 font-medium text-foreground">
                        {row.ProjectName ?? "(사업명 없음)"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{row.Sector || "-"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.Type || "-"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.LegalCategory || "-"}</td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>

      <DetailDialog row={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function ProjectCard({
  row,
  onClick,
}: {
  row: ProjectRow;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="line-clamp-2 flex-1 text-base font-semibold leading-snug text-foreground group-hover:text-primary">
          {row.ProjectName ?? "(사업명 없음)"}
        </h3>
        {row.ManagementStage && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${stageClass(row.ManagementStage)}`}
          >
            {row.ManagementStage}
          </span>
        )}
      </div>

      <div className="mt-4 space-y-2 text-sm text-muted-foreground">
        <Row icon={<MapPin className="h-4 w-4" />}>
          {[row.Province, row.District].filter(Boolean).join(" · ") || "-"}
        </Row>
        <Row icon={<Building2 className="h-4 w-4" />}>
          {[row.Bureau, row.Department].filter(Boolean).join(" · ") || "-"}
        </Row>
        <Row icon={<Layers className="h-4 w-4" />}>{row.Sector || "-"}</Row>
        <Row icon={<Tag className="h-4 w-4" />}>{row.Type || "-"}</Row>
      </div>
    </button>
  );
}

function Row({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-slate-400">{icon}</span>
      <span className="line-clamp-1">{children}</span>
    </div>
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
        ["국/실", row.Bureau],
        ["부서", row.Department],
        ["회계 유형", row.AccountType],
        ["분야", row.Sector],
        ["유형", row.Type],
        ["법정 분류", row.LegalCategory],
        ["관리단계", row.ManagementStage],
      ]
    : [];

  return (
    <Dialog open={!!row} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left text-xl leading-snug">
            {row?.ProjectName ?? ""}
          </DialogTitle>
          <DialogDescription className="text-left">
            사업 상세 정보
          </DialogDescription>
        </DialogHeader>

        {row?.ManagementStage && (
          <div>
            <span
              className={`inline-block rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${stageClass(row.ManagementStage)}`}
            >
              {row.ManagementStage}
            </span>
          </div>
        )}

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
      </DialogContent>
    </Dialog>
  );
}
