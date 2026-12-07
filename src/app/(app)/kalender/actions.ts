"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, requireUser } from "@/lib/supabase/server";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna tidak valid");

const eventSchema = z
  .object({
    title: z.string().trim().min(1, "Judul acara wajib diisi").max(200),
    description: z.preprocess(emptyToNull, z.string().trim().max(5000).nullable()),
    location: z.preprocess(emptyToNull, z.string().trim().max(300).nullable()),
    all_day: z.boolean(),
    start_date: z.iso.date("Tanggal mulai tidak valid"),
    start_time: z.preprocess(
      emptyToNull,
      z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .nullable(),
    ),
    end_date: z.iso.date("Tanggal selesai tidak valid"),
    end_time: z.preprocess(
      emptyToNull,
      z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .nullable(),
    ),
    color,
    recurrence: z.preprocess((v) => (v === "none" ? null : v), z.enum(["daily", "weekly", "monthly"]).nullable()),
    recurrence_until: z.preprocess(emptyToNull, z.iso.date().nullable()),
  })
  .transform((v) => {
    const start = v.all_day ? `${v.start_date}T00:00:00+07:00` : `${v.start_date}T${v.start_time ?? "09:00"}:00+07:00`;
    const end = v.all_day ? `${v.end_date}T23:59:00+07:00` : `${v.end_date}T${v.end_time ?? "10:00"}:00+07:00`;
    return {
      title: v.title,
      description: v.description,
      location: v.location,
      all_day: v.all_day,
      color: v.color,
      recurrence: v.recurrence,
      recurrence_until: v.recurrence ? v.recurrence_until : null,
      start_at: new Date(start).toISOString(),
      end_at: new Date(end).toISOString(),
    };
  })
  .refine((v) => v.end_at >= v.start_at, { message: "Waktu selesai tidak boleh sebelum waktu mulai" });

export type EventInput = {
  title: string;
  description?: string | null;
  location?: string | null;
  all_day: boolean;
  start_date: string;
  start_time?: string | null;
  end_date: string;
  end_time?: string | null;
  color: string;
  recurrence: string;
  recurrence_until?: string | null;
};

function refresh() {
  revalidatePath("/kalender");
  revalidatePath("/");
}

export async function saveEvent(id: string | null, input: EventInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("events").update(parsed.data).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase.from("events").insert(parsed.data).select("id").single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

const moveSchema = z.object({
  source: z.enum(["event", "task", "assignment"]),
  id: z.uuid(),
  deltaMs: z.number().int(),
});

/**
 * Memindahkan item hasil drag and drop. Acara digeser sebesar delta (seluruh seri
 * untuk acara berulang); tugas dan tugas kuliah digeser tenggatnya.
 */
export async function moveCalendarItem(input: z.input<typeof moveSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { source, id, deltaMs } = parsed.data;
  if (deltaMs === 0) return { ok: true };
  const supabase = await createClient();
  const shift = (iso: string) => new Date(Date.parse(iso) + deltaMs).toISOString();

  if (source === "event") {
    const { data: ev } = await supabase.from("events").select("start_at, end_at").eq("id", id).maybeSingle();
    if (!ev) return fail("Acara tidak ditemukan");
    const { error } = await supabase
      .from("events")
      .update({ start_at: shift(ev.start_at), end_at: shift(ev.end_at) })
      .eq("id", id);
    if (error) return fail(error.message);
  } else {
    const table = source === "task" ? "tasks" : "course_assignments";
    const { data: row } = await supabase.from(table).select("due_at").eq("id", id).maybeSingle();
    if (!row?.due_at) return fail("Item tidak ditemukan");
    const { error } = await supabase
      .from(table)
      .update({ due_at: shift(row.due_at) })
      .eq("id", id);
    if (error) return fail(error.message);
    revalidatePath(source === "task" ? "/proyek" : "/akademik");
  }
  refresh();
  return { ok: true };
}
