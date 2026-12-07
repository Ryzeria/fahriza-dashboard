import { ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Row } from "@/lib/supabase/types";
import { scopusVerdict } from "@/lib/research/papers";
import type { PaperStatus } from "@/lib/research/constants";

export type Paper = Row<"papers">;
export type Revision = Row<"paper_revisions">;
export type Journal = Row<"journals">;

export const STATUS_ACCENT: Record<PaperStatus, string> = {
  idea: "bg-muted-foreground/50",
  literature_review: "bg-chart-5",
  data_processing: "bg-chart-4",
  writing: "bg-info",
  internal_review: "bg-chart-3",
  submitted: "bg-primary",
  under_review: "bg-warning",
  revision: "bg-chart-2",
  accepted: "bg-success",
  rejected: "bg-destructive",
  published: "bg-success",
};

export const DECISION_LABELS: Record<string, string> = {
  minor: "Minor revision",
  major: "Major revision",
  reject_resubmit: "Reject & resubmit",
  accept: "Accept",
  reject: "Reject",
};

export function ScopusBadge({ indexed, className }: { indexed: boolean | null | undefined; className?: string }) {
  const v = scopusVerdict(indexed);
  if (v === "indexed")
    return (
      <Badge variant="success" className={className}>
        <ShieldCheck /> Scopus
      </Badge>
    );
  if (v === "not_indexed")
    return (
      <Badge variant="destructive" className={className}>
        <ShieldAlert /> Non-Scopus
      </Badge>
    );
  return (
    <Badge variant="secondary" className={className}>
      <ShieldQuestion /> Belum dicek
    </Badge>
  );
}

export function QuartileBadge({ quartile, className }: { quartile: string | null | undefined; className?: string }) {
  if (!quartile) return null;
  const tone = quartile === "Q1" ? "success" : quartile === "Q2" ? "info" : quartile === "Q3" ? "warning" : "secondary";
  return (
    <Badge variant={tone} className={cn("tabular", className)}>
      {quartile}
    </Badge>
  );
}

export function YesNo({ value, yes = "Ya", no = "Tidak" }: { value: boolean | null | undefined; yes?: string; no?: string }) {
  if (value === true) return <span>{yes}</span>;
  if (value === false) return <span>{no}</span>;
  return <span className="text-muted-foreground">-</span>;
}
