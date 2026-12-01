import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  calcExecutionRate,
  formatAsOfDate,
  formatExactWon,
  formatKoreanCurrency,
  summarizeBudgetRows,
} from "@/lib/lofin-budget-utils";
import {
  fetchLofinBudget2026,
  type LofinBudget2026Row,
  type ProjectRow,
} from "@/lib/supabase-search";

const FUNDING_SERIES = [
  { key: "national", label: "국비", color: "#1428A0" },
  { key: "province_fund", label: "시도비", color: "#4D67C3" },
  { key: "local_fund", label: "시군구비", color: "#8093D5" },
  { key: "etc_fund", label: "기타", color: "#B3BFE7" },
] as const;

function BudgetSummaryCard({ rows }: { rows: LofinBudget2026Row[] }) {
  const { totalBudget, totalSpent, executionRate } = summarizeBudgetRows(rows);
  const execBarWidth = Math.min(100, Math.max(0, executionRate));
  const dateLabel = formatAsOfDate(rows.find((r) => r.base_date)?.base_date);

  return (
    <div className="space-y-4 rounded-2xl border border-[#1428A0]/15 bg-[#1428A0]/[0.04] p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:flex-wrap sm:justify-between">
        <span className="text-[13px] font-bold text-[#1428A0]">합계 ({rows.length}건)</span>
        {dateLabel && <span className="text-[13px] font-medium text-[#6e6e73]">{dateLabel}</span>}
      </div>

      <div>
        <div className="text-[13px] font-medium text-[#6e6e73]">총 예산현액</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="text-2xl font-bold tracking-tight text-[#1428A0]">
            {formatKoreanCurrency(totalBudget)}
          </span>
          <span className="text-sm font-medium text-[#6e6e73]">
            ({formatExactWon(totalBudget)})
          </span>
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#6e6e73]">총 지출액 · 집행률</span>
          <span className="text-sm font-bold text-[#1428A0]">{executionRate.toFixed(1)}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${execBarWidth}%`, backgroundColor: "#1428A0" }}
          />
        </div>
        <div className="mt-1.5 text-[13px] text-[#6e6e73]">
          지출액{" "}
          <strong className="font-semibold text-[#1d1d1f]">
            {formatKoreanCurrency(totalSpent)}
          </strong>{" "}
          ({formatExactWon(totalSpent)})
        </div>
      </div>
    </div>
  );
}

function BudgetItemCard({ item }: { item: LofinBudget2026Row }) {
  const totalFunding =
    Math.max(0, item.national) +
    Math.max(0, item.province_fund) +
    Math.max(0, item.local_fund) +
    Math.max(0, item.etc_fund);
  const execRate = calcExecutionRate(item.spent, item.budget);
  const execBarWidth = Math.min(100, Math.max(0, execRate));
  const dateLabel = formatAsOfDate(item.base_date);
  const sectorPart = [item.field, item.sector].filter(Boolean).join(" · ");
  const isNonExact = !!item.match_type && item.match_type !== "exact";

  return (
    <div className="space-y-5 rounded-2xl border border-black/5 bg-[#f8f8fa] p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:flex-wrap sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[13px] font-medium text-[#6e6e73]">
          {item.org_name && (
            <span className="whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
              {item.org_name}
            </span>
          )}
          {item.account && (
            <span className="whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 text-[#6e6e73] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
              {item.account}
            </span>
          )}
        </div>
        {dateLabel && <span className="text-[13px] font-medium text-[#6e6e73]">{dateLabel}</span>}
      </div>

      {isNonExact && item.project_name && (
        <p className="text-[13px] leading-relaxed text-[#6e6e73]">
          지방재정365 사업명: {item.project_name} (표기가 달라 유사한 사업명으로 연결)
        </p>
      )}

      {/* 예산현액 */}
      <div>
        <div className="text-[13px] font-medium text-[#6e6e73]">예산현액</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="text-2xl font-bold tracking-tight text-[#1428A0]">
            {formatKoreanCurrency(item.budget)}
          </span>
          <span className="text-sm font-medium text-[#6e6e73]">
            ({formatExactWon(item.budget)})
          </span>
        </div>
      </div>

      {/* 재원 구성 */}
      <div>
        <div className="mb-2 text-[13px] font-semibold text-[#6e6e73]">재원 구성</div>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-black/5">
          {totalFunding > 0 ? (
            FUNDING_SERIES.map((s) => {
              const val = Math.max(0, item[s.key]);
              const pct = (val / totalFunding) * 100;
              if (pct <= 0) return null;
              return (
                <div
                  key={s.key}
                  style={{ width: `${pct}%`, backgroundColor: s.color }}
                  title={`${s.label}: ${formatExactWon(val)}`}
                />
              );
            })
          ) : (
            <div className="h-full w-full bg-black/5" />
          )}
        </div>
        <div className="mt-3 grid grid-cols-1 gap-x-5 gap-y-2 text-[13px] sm:grid-cols-2">
          {FUNDING_SERIES.map((s) => {
            const val = item[s.key];
            return (
              <div key={s.key} className="flex items-baseline justify-between gap-2">
                <span className="flex shrink-0 items-center gap-1.5 text-[#3a3a3c]">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.label}
                </span>
                <span className="text-right font-semibold text-[#1d1d1f]">
                  <span className="whitespace-nowrap">{formatKoreanCurrency(val)}</span>
                  {val !== 0 && (
                    <span className="ml-1 whitespace-nowrap font-normal text-[#6e6e73]">
                      ({formatExactWon(val)})
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 지출액 및 집행률 */}
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#6e6e73]">지출액 · 집행률</span>
          <span className="text-sm font-bold text-[#1428A0]">{execRate.toFixed(1)}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${execBarWidth}%`, backgroundColor: "#1428A0" }}
          />
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2 text-[13px] text-[#6e6e73]">
          <span>
            지출액{" "}
            <strong className="font-semibold text-[#1d1d1f]">
              {formatKoreanCurrency(item.spent)}
            </strong>{" "}
            ({formatExactWon(item.spent)})
          </span>
        </div>
      </div>

      {/* 분야명 · 부문명 */}
      {sectorPart && (
        <div className="border-t border-black/5 pt-3 text-[13px] text-[#6e6e73]">
          <span className="font-medium text-[#3a3a3c]">분야 · 부문:</span> {sectorPart}
        </div>
      )}
    </div>
  );
}

export function BudgetDialog({
  row,
  onClose,
}: {
  row: ProjectRow | null;
  onClose: () => void;
}) {
  const { data: rows = [], isPending, isError } = useQuery({
    queryKey: [
      "lofin-budget-2026",
      row?.id ?? null,
      row?.ProjectName ?? "",
      row?.Province ?? "",
      row?.District ?? "",
      row?.Department ?? "",
      row?.AccountType ?? "",
    ],
    queryFn: () => row ? fetchLofinBudget2026(row) : Promise.resolve([]),
    enabled: !!row && (typeof row.id === "number" || !!row.ProjectName?.trim()),
    retry: false,
  });

  const regionText = [row?.Province, row?.District].filter((v) => v && v !== "-").join(" ");
  const subtitle = [regionText, row?.AccountType].filter(Boolean).join(", ");

  return (
    <Dialog open={!!row} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left text-xl leading-snug tracking-tight text-[#1d1d1f]">
            {row?.ProjectName ?? "예산·집행 정보"}
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-[#6e6e73]">
            {subtitle || "지방재정365 예산·집행 현황"}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-4">
          {isPending && (
            <div className="space-y-3 rounded-2xl bg-[#f8f8fa] p-6">
              <div className="flex items-center justify-center gap-2 text-sm text-[#6e6e73]">
                <Loader2 className="h-4 w-4 animate-spin text-[#1428A0]" />
                조회 중...
              </div>
              <div className="space-y-2 pt-2">
                <div className="h-7 w-1/2 animate-pulse rounded-lg bg-black/5" />
                <div className="h-3 w-full animate-pulse rounded-full bg-black/5" />
                <div className="h-3 w-4/5 animate-pulse rounded-full bg-black/5" />
              </div>
            </div>
          )}

          {!isPending && isError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-6 text-center text-sm text-red-700">
              예산 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
            </div>
          )}

          {!isPending && !isError && rows.length === 0 && (
            <div className="rounded-2xl bg-[#f8f8fa] px-5 py-8 text-center text-sm text-[#6e6e73]">
              지방재정365에서 일치하는 사업을 찾지 못했습니다.
            </div>
          )}

          {!isPending && !isError && rows.length > 0 && (
            <div className="space-y-4">
              {rows.length > 1 && <BudgetSummaryCard rows={rows} />}
              {rows.map((item, idx) => (
                <BudgetItemCard key={`${item.id}-${idx}`} item={item} />
              ))}
            </div>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3 text-[13px] text-[#6e6e73]">
          <span>출처: 지방재정365 (행정안전부)</span>
          <a
            href="https://www.lofin365.go.kr"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#1428A0] hover:underline"
          >
            지방재정365 바로가기
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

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