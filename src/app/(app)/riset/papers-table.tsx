"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { PAPER_STATUS_LABELS, type PaperStatus } from "@/lib/research/constants";
import { shortAuthors, sortPapers, type SortKey } from "@/lib/research/papers";
import { QuartileBadge, ScopusBadge, STATUS_ACCENT, YesNo, type Paper } from "./shared";

const COLUMNS: { key: SortKey | null; label: string; className?: string }[] = [
  { key: "title", label: "Judul" },
  { key: "status", label: "Status" },
  { key: "journal_name", label: "Jurnal" },
  { key: "quartile", label: "Q" },
  { key: null, label: "Scopus" },
  { key: null, label: "OA" },
  { key: "target_date", label: "Target" },
  { key: null, label: "Sitasi", className: "text-right" },
];

export function PapersTable({ papers, onOpen }: { papers: Paper[]; onOpen: (p: Paper) => void }) {
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "status", dir: "asc" });
  const rows = React.useMemo(() => sortPapers(papers, sort.key, sort.dir), [papers, sort]);

  const toggle = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  return (
    <div className="scrollbar-thin overflow-x-auto rounded-2xl border bg-card shadow-card">
      <table className="w-full min-w-[920px] text-sm">
        <thead>
          <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
            {COLUMNS.map((c) => (
              <th key={c.label} className={cn("px-3 py-2.5 font-medium", c.className)}>
                {c.key ? (
                  <button
                    type="button"
                    onClick={() => toggle(c.key!)}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    {c.label}
                    {sort.key === c.key ? (
                      sort.dir === "asc" ? (
                        <ArrowUp className="size-3" />
                      ) : (
                        <ArrowDown className="size-3" />
                      )
                    ) : (
                      <ArrowUpDown className="size-3 opacity-40" />
                    )}
                  </button>
                ) : (
                  c.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className="border-b last:border-0 hover:bg-muted/30">
              <td className="max-w-[360px] px-3 py-2.5">
                <button type="button" onClick={() => onOpen(p)} className="text-left font-medium hover:underline">
                  {p.title}
                </button>
                {shortAuthors(p.authors) && (
                  <p className="truncate text-xs text-muted-foreground">{shortAuthors(p.authors, 3)}</p>
                )}
              </td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", STATUS_ACCENT[p.status as PaperStatus])} />
                  {PAPER_STATUS_LABELS[p.status]}
                </span>
              </td>
              <td className="max-w-[240px] truncate px-3 py-2.5 text-muted-foreground">{p.journal_name ?? "-"}</td>
              <td className="px-3 py-2.5">
                <QuartileBadge quartile={p.quartile} />
                {!p.quartile && <span className="text-muted-foreground">-</span>}
              </td>
              <td className="px-3 py-2.5">
                <ScopusBadge indexed={p.scopus_indexed} />
              </td>
              <td className="px-3 py-2.5">
                <YesNo value={p.open_access} />
              </td>
              <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">
                {p.target_date ? formatDate(p.target_date, { day: "numeric", month: "short", year: "numeric" }) : "-"}
              </td>
              <td className="tabular px-3 py-2.5 text-right">{p.citation_count == null ? "-" : formatNumber(p.citation_count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
