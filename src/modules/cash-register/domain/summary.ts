import type { CashSession, PaymentMethod } from "@/types/domain"

export interface CashSummary {
  opening: number
  cashSales: number
  otherSales: Record<Exclude<PaymentMethod, "cash">, number>
  totalSales: number
  income: number
  expenses: number
  refunds: number
  /** Cash that should be physically in the drawer */
  expectedCash: number
  difference: number | null
}

/** Cash flow of a register session. Non-cash payments do not affect the drawer. */
export function summarizeSession(session: CashSession): CashSummary {
  const summary: CashSummary = {
    opening: session.openingAmount,
    cashSales: 0,
    otherSales: { card: 0, transfer: 0, nequi: 0 },
    totalSales: 0,
    income: 0,
    expenses: 0,
    refunds: 0,
    expectedCash: 0,
    difference: null,
  }
  for (const m of session.movements) {
    if (m.type === "sale") {
      summary.totalSales += m.amount
      if (m.paymentMethod === "cash") summary.cashSales += m.amount
      else summary.otherSales[m.paymentMethod] += m.amount
    } else if (m.type === "income") summary.income += m.amount
    else if (m.type === "expense") summary.expenses += m.amount
    else if (m.type === "refund" && m.paymentMethod === "cash") summary.refunds += m.amount
  }
  summary.expectedCash = summary.opening + summary.cashSales + summary.income - summary.expenses - summary.refunds
  summary.difference = session.countedAmount !== undefined ? session.countedAmount - summary.expectedCash : null
  return summary
}
