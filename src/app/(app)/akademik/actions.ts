"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";
import { createClient, requireUser } from "@/lib/supabase/server";
import { composeDueAt } from "@/lib/tasks/dates";
import { ASSIGNMENT_KINDS, ASSIGNMENT_STATUSES, GRADE_LETTERS } from "@/lib/academic/grades";

const uuid = z.uuid("ID tidak valid");
const optionalDate = z.preprocess(emptyToNull, z.iso.date("Tanggal tidak valid").nullable());
const optionalTime = z.preprocess(emptyToNull, z.string().regex(/^\d{2}:\d{2}$/, "Jam tidak valid").nullable());
const optionalText = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable());
const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : Number(v)),
    z.number().min(min).max(max).nullable(),
  );

function refresh() {
  revalidatePath("/akademik");
  revalidatePath("/kalender");
  revalidatePath("/");
}

const courseSchema = z.object({
  code: optionalText(30),
  name: z.string().trim().min(1, "Nama mata kuliah wajib diisi").max(200),
  lecturer: optionalText(200),
  semester: optionalText(60),
  credits: optionalNumber(0, 12),
  room: optionalText(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna tidak valid"),
  day_of_week: z.preprocess(
    (v) => (v === "" || v === "none" || v === undefined || v === null ? null : Number(v)),
    z.number().int().min(0).max(6).nullable(),
  ),
  start_time: optionalTime,
  end_time: optionalTime,
  start_date: optionalDate,
  end_date: optionalDate,
  final_grade: z.preprocess((v) => (v === "" || v === "none" ? null : v), z.enum(GRADE_LETTERS as [string, ...string[]]).nullable()),
  final_score: optionalNumber(0, 100),
});

export type CourseInput = z.input<typeof courseSchema>;

export async function saveCourse(id: string | null, input: CourseInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = courseSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const d = parsed.data;
  if (d.start_time && d.end_time && d.end_time <= d.start_time) return fail("Jam selesai harus setelah jam mulai");
  if (d.start_date && d.end_date && d.end_date < d.start_date) return fail("Akhir perkuliahan tidak boleh sebelum awal");
  const supabase = await createClient();
  if (id) {
    if (!uuid.safeParse(id).success) return fail("ID tidak valid");
    const { error } = await supabase.from("courses").update(d).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase.from("courses").insert(d).select("id").single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteCourse(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("courses").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

const assignmentSchema = z.object({
  course_id: uuid,
  title: z.string().trim().min(1, "Judul wajib diisi").max(300),
  description: optionalText(10000),
  kind: z.enum(ASSIGNMENT_KINDS),
  due_date: optionalDate,
  due_time: optionalTime,
  status: z.enum(ASSIGNMENT_STATUSES),
  score: optionalNumber(0, 10000),
  max_score: optionalNumber(0.01, 10000),
  weight: optionalNumber(0, 100),
});

export type AssignmentInput = z.input<typeof assignmentSchema>;

export async function saveAssignment(id: string | null, input: AssignmentInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = assignmentSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { due_date, due_time, ...rest } = parsed.data;
  if (rest.score != null && rest.max_score != null && rest.score > rest.max_score) {
    return fail("Nilai tidak boleh melebihi nilai maksimal");
  }
  const row = {
    ...rest,
    max_score: rest.max_score ?? 100,
    status: rest.score != null ? "graded" : rest.status,
    due_at: composeDueAt(due_date, due_time),
  };
  const supabase = await createClient();
  if (id) {
    if (!uuid.safeParse(id).success) return fail("ID tidak valid");
    const { error } = await supabase.from("course_assignments").update(row).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase.from("course_assignments").insert(row).select("id").single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function setAssignmentStatus(id: string, status: string): Promise<ActionResult> {
  await requireUser();
  const parsed = z.object({ id: uuid, status: z.enum(ASSIGNMENT_STATUSES) }).safeParse({ id, status });
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("course_assignments").update({ status: parsed.data.status }).eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteAssignment(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("course_assignments").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
