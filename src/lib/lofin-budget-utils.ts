export function formatKoreanCurrency(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return "0원";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.round(Math.abs(amount));

  const jo = Math.floor(abs / 1_0000_0000_0000);
  const eok = Math.floor((abs % 1_0000_0000_0000) / 1_0000_0000);
  const man = Math.floor((abs % 1_0000_0000) / 1_0000);
  const rest = abs % 1_0000;

  const parts: string[] = [];
  if (jo > 0) parts.push(`${jo.toLocaleString("ko-KR")}조`);
  if (eok > 0) parts.push(`${eok.toLocaleString("ko-KR")}억`);
  if (man > 0) parts.push(`${man.toLocaleString("ko-KR")}만`);
  if (parts.length === 0) {
    return `${sign}${rest.toLocaleString("ko-KR")}원`;
  }
  return `${sign}${parts.join(" ")} 원`;
}

export function formatExactWon(amount: number): string {
  if (!Number.isFinite(amount)) return "0원";
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function formatAsOfDate(yyyymmdd: string | null | undefined): string {
  const clean = (yyyymmdd ?? "").replace(/\D/g, "");
  if (clean.length !== 8) return "";
  return `${clean.slice(0, 4)}. ${clean.slice(4, 6)}. ${clean.slice(6, 8)}. 기준`;
}

export function calcExecutionRate(spent: number, budget: number): number {
  if (!Number.isFinite(spent) || !Number.isFinite(budget) || budget <= 0) return 0;
  return (spent / budget) * 100;
}

export function summarizeBudgetRows(
  rows: ReadonlyArray<{ budget: number; spent: number }>,
): { totalBudget: number; totalSpent: number; executionRate: number } {
  let totalBudget = 0;
  let totalSpent = 0;
  for (const r of rows) {
    totalBudget += Number.isFinite(r.budget) ? r.budget : 0;
    totalSpent += Number.isFinite(r.spent) ? r.spent : 0;
  }
  return {
    totalBudget,
    totalSpent,
    executionRate: calcExecutionRate(totalSpent, totalBudget),
  };
}