import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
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
import { getLofinBudget } from "@/lib/lofin-budget.functions";
import {
  calcExecutionRate,
  formatAsOfDate,
  formatExactWon,
  formatKoreanCurrency,
  type LofinBudgetRow,
} from "@/lib/lofin-budget-utils";
import type { ProjectRow } from "@/lib/supabase-search";

const FUNDING_SERIES = [
  { key: "bdg_ntep", label: "국비", color: "#1428A0" },
  { key: "capep", label: "시도비", color: "#4D67C3" },
  { key: "sggep", label: "시군구비", color: "#8093D5" },
  { key: "etc_amt", label: "기타", color: "#B3BFE7" },
] as const;

function BudgetItemCard({ item, asOf, showHeader }: { item: LofinBudgetRow; asOf: string | null; showHeader: boolean }) {
  const totalFunding =
    Math.max(0, item.bdg_ntep) +
    Math.max(0, item.capep) +
    Math.max(0, item.sggep) +
    Math.max(0, item.etc_amt);
  const execRate = calcExecutionRate(item.ep_amt, item.bdg_cash_amt);
  const execBarWidth = Math.min(100, Math.max(0, execRate));
  const dateLabel = formatAsOfDate(item.exe_ymd || asOf);
  const sectorPart = [item.fld_nm, item.part_nm].filter(Boolean).join(" · ");

  return (
    <div className="space-y-5 rounded-2xl border border-black/5 bg-[#f8f8fa] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#6e6e73]">
          {showHeader && item.laf_hg_nm && (
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
              {item.laf_hg_nm}
            </span>
          )}
          {showHeader && item.acnt_dv_nm && (
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[#6e6e73] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
              {item.acnt_dv_nm}
            </span>
          )}
        </div>
        {dateLabel && <span className="text-xs font-medium text-[#6e6e73]">{dateLabel}</span>}
      </div>

      {/* 예산현액 */}
      <div>
        <div className="text-xs font-medium text-[#6e6e73]">예산현액</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="text-2xl font-bold tracking-tight text-[#1428A0]">
            {formatKoreanCurrency(item.bdg_cash_amt)}
          </span>
          <span className="text-sm font-medium text-[#6e6e73]">
            ({formatExactWon(item.bdg_cash_amt)})
          </span>
        </div>
      </div>

      {/* 재원 구성 */}
      <div>
        <div className="mb-2 text-xs font-semibold text-[#6e6e73]">재원 구성</div>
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
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          {FUNDING_SERIES.map((s) => {
            const val = item[s.key];
            return (
              <div key={s.key} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[#3a3a3c]">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.label}
                </span>
                <span className="font-semibold text-[#1d1d1f]">
                  {formatKoreanCurrency(val)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 지출액 및 집행률 */}
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-[#6e6e73]">지출액 · 집행률</span>
          <span className="text-sm font-bold text-[#1428A0]">{execRate.toFixed(1)}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${execBarWidth}%`, backgroundColor: "#1428A0" }}
          />
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#6e6e73]">
          <span>
            지출액 <strong className="font-semibold text-[#1d1d1f]">{formatKoreanCurrency(item.ep_amt)}</strong> ({formatExactWon(item.ep_amt)})
          </span>
        </div>
      </div>

      {/* 분야명 · 부문명 */}
      {sectorPart && (
        <div className="border-t border-black/5 pt-3 text-xs text-[#6e6e73]">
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
  const fetchBudgetFn = useServerFn(getLofinBudget);

  const { data, isPending, isError, error } = useQuery({
    queryKey: ["lofin-budget", row?.ProjectName ?? "", row?.Province ?? "", row?.District ?? ""],
    queryFn: () =>
      fetchBudgetFn({
        data: {
          name: row?.ProjectName ?? "",
          province: row?.Province ?? null,
          district: row?.District ?? null,
        },
      }),
    enabled: !!row && !!row.ProjectName?.trim(),
    retry: false,
  });

  const regionText = [row?.Province, row?.District].filter((v) => v && v !== "-").join(" ");
  const subtitle = [regionText, row?.AccountType].filter(Boolean).join(", ");
  const rows = data?.rows ?? [];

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

          {!isPending && (isError || data?.debug) && (
            <div>
              <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-6 text-center text-sm text-red-700">
                예산 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
              </div>
              <div className="mt-3 space-y-1.5 rounded-xl bg-black/5 p-3 text-left text-xs leading-relaxed text-[#6e6e73]">
                <div className="font-semibold">임시 디버그 정보</div>
                <div>
                  <span className="font-medium">HTTP 상태:</span>{" "}
                  {data?.debug?.httpStatus ?? "응답 없음"}
                </div>
                <div className="whitespace-pre-wrap break-words">
                  <span className="font-medium">응답 앞 200자:</span>{" "}
                  {data?.debug?.responsePreview ||
                    (error instanceof Error ? error.message.slice(0, 200) : "응답 본문 없음")}
                </div>
                <div>
                  <span className="font-medium">오류 종류:</span>{" "}
                  {data?.debug?.errorKind ||
                    (error instanceof Error ? error.name : "UNKNOWN_ERROR")}
                </div>
              </div>
            </div>
          )}

          {!isPending && !isError && !data?.debug && (!data?.matched || rows.length === 0) && (
            <div className="rounded-2xl bg-[#f8f8fa] px-5 py-8 text-center text-sm text-[#6e6e73]">
              지방재정365에서 일치하는 사업을 찾지 못했습니다. 사업명이 다르거나 아직 반영되지 않았을 수 있습니다.
            </div>
          )}

          {!isPending && !isError && !data?.debug && rows.length > 0 && (
            <div className="space-y-4">
              {rows.length > 1 && (
                <div className="text-xs font-medium text-[#6e6e73]">
                  일치하는 세부사업 {rows.length}건
                </div>
              )}
              {rows.map((item, idx) => (
                <BudgetItemCard
                  key={`${item.dbiz_cd}-${item.acnt_dv_nm}-${idx}`}
                  item={item}
                  asOf={data?.asOf ?? null}
                  showHeader={rows.length > 1 || !!item.acnt_dv_nm}
                />
              ))}
            </div>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3 text-xs text-[#6e6e73]">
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