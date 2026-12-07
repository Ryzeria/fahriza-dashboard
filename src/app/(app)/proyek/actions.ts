"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, requireUser } from "@/lib/supabase/server";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";
import { composeDueAt } from "@/lib/tasks/dates";
import { PROJECT_STATUSES, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/tasks/constants";

const uuid = z.uuid("ID tidak valid");
const optionalUuid = z.preprocess(emptyToNull, z.uuid().nullable());
const optionalDate = z.preprocess(emptyToNull, z.iso.date("Tanggal tidak valid").nullable());
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna tidak valid");

function refresh() {
  revalidatePath("/proyek");
  revalidatePath("/");
}

// ---------------------------------------------------------------------------
// Proyek
// ---------------------------------------------------------------------------
const projectSchema = z.object({
  name: z.string().trim().min(1, "Nama proyek wajib diisi").max(120),
  description: z.preprocess(emptyToNull, z.string().trim().max(2000).nullable()),
  color,
  status: z.enum(PROJECT_STATUSES),
  start_date: optionalDate,
  due_date: optionalDate,
  goal_id: optionalUuid,
});

export type ProjectInput = z.input<typeof projectSchema>;

export async function saveProject(id: string | null, input: ProjectInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const data = parsed.data;
  if (data.start_date && data.due_date && data.due_date < data.start_date) {
    return fail("Tanggal selesai tidak boleh sebelum tanggal mulai");
  }
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("projects").update(data).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data: row, error } = await supabase.from("projects").insert(data).select("id").single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: row.id } };
}

export async function deleteProject(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Label
// ---------------------------------------------------------------------------
const labelSchema = z.object({ name: z.string().trim().min(1, "Nama label wajib diisi").max(40), color });

export async function saveLabel(
  id: string | null,
  input: z.input<typeof labelSchema>,
): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = labelSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("labels").update(parsed.data).eq("id", id);
    if (error) return fail(error.code === "23505" ? "Label dengan nama itu sudah ada" : error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase.from("labels").insert(parsed.data).select("id").single();
  if (error) return fail(error.code === "23505" ? "Label dengan nama itu sudah ada" : error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteLabel(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("labels").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tugas
// ---------------------------------------------------------------------------
const taskSchema = z.object({
  title: z.string().trim().min(1, "Judul tugas wajib diisi").max(300),
  description: z.preprocess(emptyToNull, z.string().trim().max(10000).nullable()),
  project_id: optionalUuid,
  parent_id: optionalUuid,
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  start_date: optionalDate,
  due_date: optionalDate,
  due_time: z.preprocess(
    emptyToNull,
    z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .nullable(),
  ),
  estimate_minutes: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().int().min(1).max(100000).nullable(),
  ),
  label_ids: z.array(z.uuid()).max(20).default([]),
});

export type TaskInput = {
  title: string;
  description?: string | null;
  project_id?: string | null;
  parent_id?: string | null;
  status: (typeof TASK_STATUSES)[number];
  priority: (typeof TASK_PRIORITIES)[number];
  start_date?: string | null;
  due_date?: string | null;
  due_time?: string | null;
  estimate_minutes?: string | number | null;
  label_ids?: string[];
};

export async function saveTask(id: string | null, input: TaskInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { due_date, due_time, label_ids, ...rest } = parsed.data;
  if (id && rest.parent_id === id) return fail("Tugas tidak bisa menjadi subtugas dirinya sendiri");
  if (rest.start_date && due_date && due_date < rest.start_date) {
    return fail("Tenggat tidak boleh sebelum tanggal mulai");
  }

  const supabase = await createClient();
  const record = {
    ...rest,
    due_at: composeDueAt(due_date, due_time),
  };

  let taskId = id;
  if (id) {
    const { data: current } = await supabase.from("tasks").select("status, completed_at").eq("id", id).maybeSingle();
    const completed_at =
      rest.status === "done" ? (current?.status === "done" ? current.completed_at : new Date().toISOString()) : null;
    const { error } = await supabase
      .from("tasks")
      .update({ ...record, completed_at })
      .eq("id", id);
    if (error) return fail(error.message);
  } else {
    const { data: last } = await supabase
      .from("tasks")
      .select("sort_order")
      .eq("status", rest.status)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        ...record,
        sort_order: (last?.sort_order ?? 0) + 1000,
        completed_at: rest.status === "done" ? new Date().toISOString() : null,
      })
      .select("id")
      .single();
    if (error) return fail(error.message);
    taskId = data.id;
  }

  // Sinkronkan label tugas.
  const { error: delError } = await supabase.from("task_labels").delete().eq("task_id", taskId!);
  if (delError) return fail(delError.message);
  if (label_ids.length) {
    const { error: insError } = await supabase
      .from("task_labels")
      .insert(label_ids.map((label_id) => ({ task_id: taskId!, label_id })));
    if (insError) return fail(insError.message);
  }

  refresh();
  return { ok: true, data: { id: taskId! } };
}

const moveSchema = z.object({
  id: uuid,
  status: z.enum(TASK_STATUSES),
  sort_order: z.number(),
});

/** Memindahkan tugas antar kolom kanban atau mengubah urutannya. */
export async function moveTask(input: z.input<typeof moveSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("tasks")
    .select("status, completed_at")
    .eq("id", parsed.data.id)
    .maybeSingle();
  const completed_at =
    parsed.data.status === "done"
      ? current?.status === "done"
        ? current.completed_at
        : new Date().toISOString()
      : null;
  const { error } = await supabase
    .from("tasks")
    .update({ status: parsed.data.status, sort_order: parsed.data.sort_order, completed_at })
    .eq("id", parsed.data.id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function setTaskDone(id: string, done: boolean): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteTask(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Pencatat waktu dan pomodoro
// ---------------------------------------------------------------------------
const startSchema = z.object({
  task_id: optionalUuid,
  kind: z.enum(["timer", "pomodoro"]),
  note: z.preprocess(emptyToNull, z.string().max(300).nullable()),
});

export async function startTimer(
  input: z.input<typeof startSchema>,
): Promise<ActionResult<{ id: string; started_at: string }>> {
  await requireUser();
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();

  // Hentikan timer lain yang masih berjalan.
  const { data: running } = await supabase.from("time_entries").select("id, started_at").is("ended_at", null);
  const nowIso = new Date().toISOString();
  for (const r of running ?? []) {
    await supabase
      .from("time_entries")
      .update({
        ended_at: nowIso,
        duration_seconds: Math.max(0, Math.round((Date.parse(nowIso) - Date.parse(r.started_at)) / 1000)),
      })
      .eq("id", r.id);
  }

  let project_id: string | null = null;
  if (parsed.data.task_id) {
    const { data: task } = await supabase
      .from("tasks")
      .select("project_id")
      .eq("id", parsed.data.task_id)
      .maybeSingle();
    project_id = task?.project_id ?? null;
  }

  const { data, error } = await supabase
    .from("time_entries")
    .insert({ ...parsed.data, project_id, started_at: nowIso })
    .select("id, started_at")
    .single();
  if (error) return fail(error.message);
  revalidatePath("/proyek");
  return { ok: true, data };
}

/** Menghentikan timer. Sesi di bawah 30 detik dibuang agar statistik tetap bersih. */
export async function stopTimer(id: string): Promise<ActionResult<{ seconds: number }>> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { data: entry } = await supabase.from("time_entries").select("started_at").eq("id", id).maybeSingle();
  if (!entry) return fail("Sesi tidak ditemukan");
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(entry.started_at)) / 1000));
  if (seconds < 30) {
    await supabase.from("time_entries").delete().eq("id", id);
  } else {
    const { error } = await supabase
      .from("time_entries")
      .update({ ended_at: new Date().toISOString(), duration_seconds: seconds })
      .eq("id", id);
    if (error) return fail(error.message);
  }
  revalidatePath("/proyek");
  return { ok: true, data: { seconds } };
}

const manualSchema = z.object({
  task_id: optionalUuid,
  date: z.iso.date(),
  minutes: z.preprocess(
    (v) => Number(v),
    z
      .number()
      .int()
      .min(1)
      .max(24 * 60),
  ),
  note: z.preprocess(emptyToNull, z.string().max(300).nullable()),
});

export async function addManualEntry(input: z.input<typeof manualSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = manualSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  let project_id: string | null = null;
  if (parsed.data.task_id) {
    const { data: task } = await supabase
      .from("tasks")
      .select("project_id")
      .eq("id", parsed.data.task_id)
      .maybeSingle();
    project_id = task?.project_id ?? null;
  }
  const started = new Date(`${parsed.data.date}T09:00:00+07:00`);
  const seconds = parsed.data.minutes * 60;
  const { error } = await supabase.from("time_entries").insert({
    task_id: parsed.data.task_id,
    project_id,
    kind: "manual",
    note: parsed.data.note,
    started_at: started.toISOString(),
    ended_at: new Date(started.getTime() + seconds * 1000).toISOString(),
    duration_seconds: seconds,
  });
  if (error) return fail(error.message);
  revalidatePath("/proyek");
  return { ok: true };
}

export async function deleteTimeEntry(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("time_entries").delete().eq("id", id);
  if (error) return fail(error.message);
  revalidatePath("/proyek");
  return { ok: true };
}
