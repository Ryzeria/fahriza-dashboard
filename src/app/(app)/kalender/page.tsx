import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { endOfJakartaDay, startOfJakartaDay, todayJakarta } from "@/lib/date";
import { viewRange, type CalendarView } from "@/lib/calendar/grid";
import { buildCalendarItems } from "@/lib/calendar/items";
import { CalendarClient } from "./calendar-client";

export const metadata: Metadata = { title: "Kalender" };

const VIEWS: CalendarView[] = ["month", "week", "day"];

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>;
}) {
  const params = await searchParams;
  const today = todayJakarta();
  const view: CalendarView = VIEWS.includes(params.view as CalendarView) ? (params.view as CalendarView) : "month";
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today;

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("week_starts_on").maybeSingle();
  const weekStartsOn = profile?.week_starts_on ?? 1;
  const range = viewRange(view, date, weekStartsOn);
  const startIso = startOfJakartaDay(range.start).toISOString();
  const endIso = endOfJakartaDay(range.end).toISOString();

  const [events, tasks, courses, assignments, papers, revisions, projects] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, description, location, start_at, end_at, all_day, color, recurrence, recurrence_until")
      .lte("start_at", endIso)
      .or(`end_at.gte.${startIso},recurrence.not.is.null`),
    supabase
      .from("tasks")
      .select("id, title, due_at, status, projects(color)")
      .neq("status", "cancelled")
      .gte("due_at", startIso)
      .lte("due_at", endIso),
    supabase
      .from("courses")
      .select("id, name, room, color, day_of_week, start_time, end_time, start_date, end_date")
      .not("day_of_week", "is", null),
    supabase
      .from("course_assignments")
      .select("id, title, due_at, status, courses(name, color)")
      .gte("due_at", startIso)
      .lte("due_at", endIso),
    supabase
      .from("papers")
      .select("id, title, target_date, status")
      .gte("target_date", range.start)
      .lte("target_date", range.end)
      .not("status", "in", "(submitted,under_review,accepted,rejected,published)"),
    supabase
      .from("paper_revisions")
      .select("id, due_at, submitted_at, papers(title)")
      .is("submitted_at", null)
      .gte("due_at", range.start)
      .lte("due_at", range.end),
    supabase
      .from("projects")
      .select("id, name, due_date, color, status")
      .gte("due_date", range.start)
      .lte("due_date", range.end)
      .not("status", "in", "(completed,archived)"),
  ]);

  const firstError = [events, tasks, courses, assignments, papers, revisions, projects].find((r) => r.error)?.error;
  if (firstError) throw new Error(firstError.message);

  const items = buildCalendarItems(
    {
      events: events.data ?? [],
      tasks: (tasks.data ?? []).map((t) => ({ ...t, project_color: t.projects?.color ?? null })),
      courses: courses.data ?? [],
      assignments: (assignments.data ?? []).map((a) => ({
        ...a,
        course_name: a.courses?.name ?? null,
        course_color: a.courses?.color ?? null,
      })),
      papers: (papers.data ?? []).map((p) => ({ id: p.id, title: `Target: ${p.title}`, date: p.target_date })),
      revisions: (revisions.data ?? []).map((r) => ({
        id: r.id,
        title: `Revisi: ${r.papers?.title ?? "paper"}`,
        date: r.due_at,
      })),
      projects: (projects.data ?? []).map((p) => ({
        id: p.id,
        title: `Tenggat proyek: ${p.name}`,
        date: p.due_date,
        color: p.color,
      })),
    },
    range.start,
    range.end,
  );

  return (
    <CalendarClient
      key={`${view}-${date}`}
      view={view}
      date={date}
      today={today}
      weekStartsOn={weekStartsOn}
      items={items}
      events={events.data ?? []}
    />
  );
}
