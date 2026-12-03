export type ActionResult = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type FinanceChartPoint = {
  month: string;
  income: number;
  expense: number;
};
