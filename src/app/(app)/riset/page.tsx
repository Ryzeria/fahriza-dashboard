import type { Metadata } from "next";
import { createClient, requireUser } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/date";
import { ResearchClient, type ResearchView } from "./research-client";

export const metadata: Metadata = { title: "Research Tracker" };

const VIEWS: ResearchView[] = ["kanban", "tabel", "jurnal"];

export default async function RisetPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; paper?: string }>;
}) {
  const params = await searchParams;
  const user = await requireUser();
  const supabase = await createClient();

  const [papers, revisions, goals, profile, journalTotal, sjrCount, scopusCount] = await Promise.all([
    supabase.from("papers").select("*").order("sort_order").order("created_at"),
    supabase.from("paper_revisions").select("*").order("round"),
    supabase.from("goals").select("id, title").in("status", ["active", "paused"]).order("title"),
    supabase.from("profiles").select("non_scopus_policy").eq("id", user.id).maybeSingle(),
    supabase.from("journals").select("id", { count: "exact", head: true }),
    supabase.from("journals").select("id", { count: "exact", head: true }).eq("data_source", "csv_sjr"),
    supabase.from("journals").select("id", { count: "exact", head: true }).eq("data_source", "csv_scopus"),
  ]);
  const firstError = [papers, revisions, goals].find((r) => r.error)?.error;
  if (firstError) throw new Error(firstError.message);

  const view = VIEWS.includes(params.view as ResearchView) ? (params.view as ResearchView) : "kanban";

  return (
    <ResearchClient
      userId={user.id}
      today={todayJakarta()}
      papers={papers.data ?? []}
      revisions={revisions.data ?? []}
      goals={goals.data ?? []}
      policy={profile.data?.non_scopus_policy === "block" ? "block" : "warn"}
      journalCounts={{ total: journalTotal.count ?? 0, sjr: sjrCount.count ?? 0, scopus: scopusCount.count ?? 0 }}
      initialView={view}
      initialPaperId={params.paper ?? null}
    />
  );
}
