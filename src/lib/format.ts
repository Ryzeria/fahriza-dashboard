import { APP_LOCALE } from "@/lib/date";

export function formatNumber(value: number | null | undefined, maximumFractionDigits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat(APP_LOCALE, { maximumFractionDigits }).format(value);
}

export function formatCurrency(value: number | null | undefined, currency = "IDR"): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat(APP_LOCALE, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "IDR" ? 0 : 2,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, fractionDigits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat(APP_LOCALE, {
    style: "percent",
    maximumFractionDigits: fractionDigits,
  }).format(value);
}
