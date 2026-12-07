"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPercent } from "@/lib/format";
import type { Row } from "@/lib/supabase/types";

export type Watch = Row<"watchlist">;

export function priceDecimals(market: string, price: number | null | undefined): number {
  if (market === "idx") return 0;
  if (price != null && price < 1) return 6;
  return 2;
}

export function Change({ pct, className }: { pct: number | null | undefined; className?: string }) {
  if (pct == null) return <span className={cn("text-muted-foreground", className)}>-</span>;
  const up = pct >= 0;
  return (
    <span className={cn("tabular inline-flex items-center gap-0.5", up ? "text-success" : "text-destructive", className)}>
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {up ? "+" : ""}
      {formatPercent(pct, 2)}
    </span>
  );
}

