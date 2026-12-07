import type { Metadata } from "next";
import { CandlestickChart } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Trading" };

export default function TradingPage() {
  return (
    <ModulePlaceholder
      icon={CandlestickChart}
      title="Trading"
      description="Watchlist, sinyal teknikal, backtest, dan paper trading."
      stage={6}
      features={[
        "Watchlist crypto dan saham (termasuk IDX)",
        "Grafik candlestick",
        "Sinyal SMA/EMA, RSI, MACD, Bollinger, Stochastic, ADX, volume, dan lainnya",
        "Skor gabungan dengan alasan tiap sinyal",
        "Backtest sederhana per strategi",
        "Paper trading dan jurnal trading",
        "Cache sisi server untuk batas API gratis",
      ]}
    />
  );
}
