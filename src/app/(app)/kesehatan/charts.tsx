"use client";

import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate } from "@/lib/date";
import { formatNumber } from "@/lib/format";

type TipProps = { active?: boolean; label?: string; payload?: { name?: string; value?: number; color?: string }[]; unit: string };

function Tip({ active, label, payload, unit }: TipProps) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{formatDate(label, { weekday: "short", day: "numeric", month: "short" })}</p>
      {payload
        .filter((p) => p.value != null)
        .map((p) => (
          <p key={p.name} className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
            {p.name}: <span className="tabular font-medium">{formatNumber(p.value, 1)} {unit}</span>
          </p>
        ))}
    </div>
  );
}

const tick = { fontSize: 11, fill: "var(--muted-foreground)" };
const shortDate = (d: string) => formatDate(d, { day: "numeric", month: "short" });

export function WeightChart({
  data,
  goal,
}: {
  data: { date: string; value: number; average: number }[];
  goal: number | null;
}) {
  const values = data.flatMap((d) => [d.value, d.average]).concat(goal ? [goal] : []);
  const min = Math.floor(Math.min(...values) - 1);
  const max = Math.ceil(Math.max(...values) + 1);
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="date" tickFormatter={shortDate} tick={tick} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis domain={[min, max]} tick={tick} tickLine={false} axisLine={false} width={48} />
          <Tooltip content={<Tip unit="kg" />} />
          {goal && <ReferenceLine y={goal} stroke="var(--success)" strokeDasharray="4 4" label={{ value: "Target", fontSize: 11, fill: "var(--success)", position: "insideTopRight" }} />}
          <Scatter name="Berat" dataKey="value" fill="var(--chart-5)" />
          <Line name="Rata-rata 7 hari" type="monotone" dataKey="average" stroke="var(--chart-1)" strokeWidth={2.5} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CalorieChart({ data, target }: { data: { date: string; intake: number; burned: number }[]; target: number | null }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="date" tickFormatter={shortDate} tick={tick} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tick={tick} tickLine={false} axisLine={false} width={48} />
          <Tooltip cursor={{ fill: "var(--accent)", opacity: 0.5 }} content={<Tip unit="kkal" />} />
          {target && <ReferenceLine y={target} stroke="var(--warning)" strokeDasharray="4 4" />}
          <Bar name="Masuk" dataKey="intake" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={18} />
          <Bar name="Terbakar" dataKey="burned" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={18} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
