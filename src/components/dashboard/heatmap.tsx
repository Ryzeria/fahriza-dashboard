import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/date";

type Cell = { date: string; value: number; count: number; scheduled: number };

function level(value: number): string {
  if (value < 0) return "bg-transparent";
  if (value === 0) return "bg-muted";
  if (value < 0.34) return "bg-success/30";
  if (value < 0.67) return "bg-success/55";
  if (value < 1) return "bg-success/75";
  return "bg-success";
}

/** Heatmap ala GitHub: kolom = minggu, baris = hari. */
export function Heatmap({ weeks, color, className }: { weeks: Cell[][]; color?: string; className?: string }) {
  const months: { index: number; label: string }[] = [];
  weeks.forEach((w, i) => {
    const first = w[0]?.date;
    if (first && (i === 0 || first.slice(5, 7) !== weeks[i - 1][0].date.slice(5, 7))) {
      months.push({ index: i, label: formatDate(first, { month: "short" }) });
    }
  });
  return (
    <div className={cn("scrollbar-thin overflow-x-auto pb-1", className)}>
      <div className="inline-flex flex-col gap-1">
        <div className="relative h-4 text-[10px] text-muted-foreground" style={{ width: weeks.length * 14 }}>
          {months
            .filter((m, i) => i > 0 || m.index < weeks.length - 3)
            .map((m) => (
              <span key={m.index} className="absolute" style={{ left: m.index * 14 }}>
                {m.label}
              </span>
            ))}
        </div>
        <div className="flex gap-[3px]">
          {weeks.map((w, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {w.map((c) => (
                <div
                  key={c.date}
                  className={cn("size-[11px] rounded-[3px]", !color && level(c.value))}
                  style={
                    color && c.value >= 0
                      ? {
                          backgroundColor: c.value === 0 ? "var(--muted)" : color,
                          opacity: c.value === 0 ? 1 : 0.25 + 0.75 * c.value,
                        }
                      : undefined
                  }
                  title={
                    c.value < 0
                      ? undefined
                      : `${formatDate(c.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}: ${c.count}x`
                  }
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
