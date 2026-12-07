import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/date";
import { AcademicClient, type AcademicView } from "./academic-client";

export const metadata: Metadata = { title: "Akademik S2" };

const VIEWS: AcademicView[] = ["jadwal", "tugas", "nilai"];

export default async function AkademikPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; course?: string; assignment?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const [courses, assignments] = await Promise.all([
    supabase.from("courses").select("*").order("semester", { ascending: false }).order("day_of_week").order("start_time"),
    supabase.from("course_assignments").select("*").order("due_at", { ascending: true, nullsFirst: false }),
  ]);
  const err = courses.error ?? assignments.error;
  if (err) throw new Error(err.message);

  const view = VIEWS.includes(params.view as AcademicView) ? (params.view as AcademicView) : "jadwal";

  return (
    <AcademicClient
      today={todayJakarta()}
      courses={courses.data ?? []}
      assignments={assignments.data ?? []}
      initialView={view}
      initialCourseId={params.course ?? null}
      initialAssignmentId={params.assignment ?? null}
    />
  );
}
